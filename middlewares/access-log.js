const fs = require('fs');
const path = require('path');

module.exports = function accessLog(opts = {}) {
  const file = opts.file || '/var/log/bitbumper.access.log';
  fs.mkdirSync(path.dirname(file), { recursive: true });

  return function (req, res, next) {
    const start = process.hrtime.bigint();
    const ip =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.ip ||
      (req.socket && req.socket.remoteAddress) ||
      '';

    res.on('finish', () => {
      try {
        const durMs = Number((process.hrtime.bigint() - start) / 1000000n);
        const line = JSON.stringify({
          ts: new Date().toISOString(),
          ip,
          method: req.method,
          path: req.originalUrl || req.url,
          status: res.statusCode,
          ms: durMs,
          ua: req.headers['user-agent'] || ''
        });
        fs.appendFileSync(file, line + '\n');
      } catch (e) {
        console.error('accessLog error:', e);
      }
    });

    next();
  };
};
