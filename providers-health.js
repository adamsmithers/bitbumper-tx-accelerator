const providers = require('./providers.js');

module.exports = function registerProvidersHealth(app, opts) {
  const { fetch } = opts;

  app.get('/api/providers/health', async (req, res) => {
    const list = Array.isArray(providers) ? providers : [];
    const checks = await Promise.all(list.map(async (p) => {
      const url = p.url || p;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        const r = await fetch(url, { method: 'GET', signal: controller.signal });
        clearTimeout(timer);
        return { provider: p.name || url, url, status: r.status, ok: true };
      } catch (e) {
        return { provider: p.name || url, url, error: String(e), ok: false };
      }
    }));

    const totals = {
      count: checks.length,
      ok: checks.filter(c => c.ok).length,
      fail: checks.filter(c => !c.ok).length,
    };
    res.json({ success: true, totals, details: checks });
  });
};
