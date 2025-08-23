const fs = require('fs');
const path = require('path');

module.exports = function registerRebroadcast(app, opts) {
  const { fetch, DATA_DIR, SESSIONS } = opts;

  // Use the full provider list with method/field info
  const PROVIDERS = require('./providers.js');

  // Only these are used for status/hex lookups
  const STATUS_PROVIDERS = [
    'https://mempool.space/api',
    'https://blockstream.info/api',
  ];

  const QUEUE_FILE = path.join(DATA_DIR, 'rebroadcast-queue.json');
  const LAST_FILE  = path.join(DATA_DIR, 'rebroadcast-last.json');
  if (!fs.existsSync(QUEUE_FILE)) fs.writeFileSync(QUEUE_FILE, '[]', 'utf8');

  const readQueue = () => { try { return JSON.parse(fs.readFileSync(QUEUE_FILE,'utf8')); } catch { return []; } };
  const writeQueue = q => fs.writeFileSync(QUEUE_FILE, JSON.stringify(q, null, 2));
  const readLast  = () => { try { return JSON.parse(fs.readFileSync(LAST_FILE,'utf8')); } catch { return null; } };
  const writeLast = (obj) => fs.writeFileSync(LAST_FILE, JSON.stringify(obj, null, 2));

  async function pushOne(p, raw) {
    const timeout = 20000;
    try {
      if (p.method === 'noop') {
        return { provider: p.name || p.url, status: 0, body: 'skipped (noop)' };
      }
      if (p.method === 'postRaw') {
        const r = await fetch(p.url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: raw,
          timeout
        });
        const text = await r.text();
        return { provider: p.name || p.url, status: r.status, body: text.slice(0, 500) };
      }
      if (p.method === 'jsonBody') {
        const bodyObj = {};
        bodyObj[p.field || 'raw'] = raw;
        const r = await fetch(p.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyObj),
          timeout
        });
        const text = await r.text();
        return { provider: p.name || p.url, status: r.status, body: text.slice(0, 500) };
      }
      if (p.method === 'formUrl') {
        const encoded = encodeURIComponent(raw);
        const r = await fetch(p.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `${encodeURIComponent(p.field || 'tx')}=${encoded}`,
          timeout
        });
        const text = await r.text();
        return { provider: p.name || p.url, status: r.status, body: text.slice(0, 500) };
      }
      // default fallback: try raw
      const r = await fetch(p.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: raw,
        timeout
      });
      const text = await r.text();
      return { provider: p.name || p.url, status: r.status, body: text.slice(0, 500) };
    } catch (e) {
      return { provider: p.name || p.url, error: String(e).slice(0, 500) };
    }
  }

  async function pushToProviders(raw) {
    const tasks = PROVIDERS.map(p => pushOne(p, raw));
    const results = await Promise.all(tasks);
    return results;
  }

  function dequeue() {
    const q = readQueue();
    const item = q.shift();
    writeQueue(q);
    return item;
  }

  function enqueue(item) {
    const q = readQueue();
    const exists = q.some(x => x.raw === item.raw);
    if (!exists) {
      q.push({ raw: item.raw, txid: item.txid || null, queuedAt: item.queuedAt || Date.now(), attempts: item.attempts || 0 });
      writeQueue(q);
    }
  }

  async function workerOnce() {
    const item = dequeue();
    if (!item) return { processed: false };
    const res = await pushToProviders(item.raw);
    const okCount = res.filter(x => String(x.status || '').startsWith('2')).length;
    const success = okCount > 0;
    if (!success) {
      item.attempts = (item.attempts || 0) + 1;
      item.lastError = JSON.stringify(res).slice(0, 800);
      enqueue(item);
    }
    try {
      writeLast({ ts: Date.now(), success, okCount, item: { txid: item.txid || null, bytes: item.raw.length }, details: res });
    } catch {}
    return { processed: true, success, okCount, details: res };
  }

  setInterval(() => { workerOnce().catch(() => {}); }, 15000);

  app.post('/api/tx/rebroadcast', (req, res) => {
    const raw = (req.body && req.body.raw) || '';
    const sid = (req.cookies && req.cookies.sid) || '';
    if (!sid || !SESSIONS.get(sid)) return res.status(401).json({ success: false, message: 'Not authenticated' });
    if (typeof raw !== 'string' || raw.length < 10) return res.status(400).json({ success: false, message: 'raw tx hex required' });
    enqueue({ raw, queuedAt: Date.now(), attempts: 0 });
    return res.json({ success: true, message: 'queued' });
  });

  app.get('/api/tx/queue', (req, res) => {
    const q = readQueue();
    return res.json({ success: true, count: q.length, items: q.slice(0, 50).map(x => ({ queuedAt: x.queuedAt, attempts: x.attempts || 0 })) });
  });

  app.post('/api/tx/worker-kick', async (req, res) => {
    const out = await workerOnce();
    return res.json({ success: true, out });
  });

  app.get('/api/tx/last', (req, res) => {
    return res.json({ success: true, last: readLast() });
  });

  app.get('/api/tx/status', async (req, res) => {
    const txid = String(req.query.txid || '').trim();
    if (!/^[0-9a-fA-F]{64}$/.test(txid)) return res.status(400).json({ success: false, message: 'invalid txid' });
    const out = [];
    let seen = false, confirmed = false;
    for (const base of STATUS_PROVIDERS) {
      try {
        const r = await fetch(`${base}/tx/${txid}`, { timeout: 20000 });
        if (r.status === 200) {
          const b = await r.json();
          const c = !!(b && b.status && b.status.confirmed) || !!b.confirmed;
          out.push({ provider: base, status: 200, confirmed: c, body: b });
          seen = true; confirmed = confirmed || c;
        } else {
          const t = await r.text();
          out.push({ provider: base, status: r.status, confirmed: false, body: t.slice(0,200) });
        }
      } catch (e) {
        out.push({ provider: base, error: String(e).slice(0,200), confirmed: false });
      }
    }
    return res.json({ success: true, txid, confirmed, seen, details: out });
  });

  app.post('/api/tx/rebroadcast-by-txid', async (req, res) => {
    const txid = String((req.body && req.body.txid) || '').trim();
    const sid = (req.cookies && req.cookies.sid) || '';
    if (!sid || !SESSIONS.get(sid)) return res.status(401).json({ success: false, message: 'Not authenticated' });
    if (!/^[0-9a-fA-F]{64}$/.test(txid)) return res.status(400).json({ success: false, message: 'invalid txid' });
    let raw = '';
    for (const base of STATUS_PROVIDERS) {
      try {
        const r = await fetch(`${base}/tx/${txid}/hex`, { timeout: 20000 });
        if (r.status === 200) { raw = await r.text(); break; }
      } catch {}
    }
    if (!raw || raw.length < 10) return res.status(404).json({ success: false, message: 'fetch hex failed', status: 404 });
    enqueue({ raw, txid, queuedAt: Date.now(), attempts: 0 });
    return res.json({ success: true, message: 'queued', txid, bytes: raw.length });
  });
}
