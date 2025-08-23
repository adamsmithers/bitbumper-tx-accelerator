require('dotenv').config({path:'/root/tx-accelerator/.env'});
const nm = require('nodemailer');

(async () => {
  try {
    const t = nm.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: String(process.env.SMTP_SECURE) === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await t.verify();
    const to = process.env.TEST_TO || process.env.SMTP_USER;
    const info = await t.sendMail({
      from: process.env.SMTP_USER,
      to,
      subject: 'Bit Bumper SMTP test',
      text: 'If you got this, SMTP works.',
      html: '<p>If you got this, <b>SMTP works</b>.</p>',
    });
    console.log('sent:', info.messageId || info);
  } catch (e) {
    console.error('send failed:', e && e.message, e && e.response);
    process.exit(1);
  }
})();
