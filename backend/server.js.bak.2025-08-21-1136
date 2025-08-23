const express = require('express');
const app = express();
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, ts: Date.now() });
});

app.post('/api/accelerate', (req, res) => {
  const { txid } = req.body || {};
  if (!txid || typeof txid !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid TXID' });
  }
  const trimmed = txid.trim();
  if (!/^[A-F-a-f0-9]{64}$/.test(trimmed)) {
    return res.status(400).json({ error: 'TXID must be 64 hex characters' });
  }
  console.log(`[bitbumper] accelerating txid=${trimmed}`);
  res.json({
    success: true,
    message: 'TXID accepted for rebroadcast',
    txid: trimmed,
    relayedTo: ['node1.example', 'node2.example'],
    receivedAt: new Date().toISOString(),
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Not found' });
});

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
app.listen( PORT, HOST, () => {
  console.log(`[bitbumper] backend listening on http://${HOST}:${PORT}`);
});
