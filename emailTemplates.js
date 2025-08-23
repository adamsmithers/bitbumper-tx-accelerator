// emailTemplates.js
const baseStyles = `
  body{margin:0;padding:0;background:#0b0b0b;color:#eaeaea;font-family:Segoe UI,Arial,Helvetica,sans-serif}
  .wrap{max-width:560px;margin:0 auto;padding:28px}
  .card{background:#121212;border:1px solid #242424;border-radius:12px;padding:24px}
  .h1{margin:0 0 8px 0;font-size:22px;font-weight:700;color:#fff}
  .p{margin:0 0 14px 0;line-height:1.6}
  .btn{display:inline-block;padding:12px 18px;border-radius:8px;text-decoration:none}
  .btn-primary{background:#16a34a;color:#0b0b0b;font-weight:700}
  .muted{color:#a3a3a3;font-size:12px;margin-top:12px}
  .hr{height:1px;background:#242424;border:0;margin:18px 0}
`;

function layout(innerHtml) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="color-scheme" content="dark light">
    <meta name="supported-color-schemes" content="dark light">
    <style>${baseStyles}</style>
  </head>
  <body>
    <div class="wrap">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <div style="width:28px;height:28px;border-radius:6px;background:#16a34a"></div>
        <div style="font-weight:700;color:#fff">The Bit Bumper</div>
      </div>
      <div class="card">
        ${innerHtml}
        <div class="hr"></div>
        <div class="muted">If you didn’t request this, please ignore this email.</div>
      </div>
    </div>
  </body>
</html>`;
}

exports.verifyEmail = ({ verifyUrl }) =>
  layout(`
    <div class="h1">Verify your email</div>
    <p class="p">Click the button below to verify your email and finish setting up your Bit Bumper account.</p>
    <p class="p"><a class="btn btn-primary" href="${verifyUrl}">Verify Email</a></p>
    <p class="muted">Or open this link:<br>${verifyUrl}</p>
  `);

exports.txConfirmed = ({ txid, confirmations, explorerUrl }) =>
  layout(`
    <div class="h1">Transaction confirmed</div>
    <p class="p">Your transaction <span style="font-family:monospace">${txid}</span> is confirmed with <b>${confirmations}</b> confirmation(s).</p>
    <p class="p"><a class="btn btn-primary" href="${explorerUrl}">View on mempool.space</a></p>
  `);

exports.resetPassword = ({ resetUrl }) =>
  layout(`
    <div class="h1">Reset your password</div>
    <p class="p">Click the button below to set a new password for your Bit Bumper account.</p>
    <p class="p"><a class="btn btn-primary" href="${resetUrl}">Reset Password</a></p>
    <p class="muted">This link expires in 60 minutes.<br>Or open this link:<br>${resetUrl}</p>
  `);

exports.text = {
  verifyEmail: ({ verifyUrl }) =>
    `Verify your email:\n${verifyUrl}\n\n— The Bit Bumper`,
  txConfirmed: ({ txid, confirmations, explorerUrl }) =>
    `Your transaction ${txid} is confirmed with ${confirmations} confirmations.\n${explorerUrl}\n\n— The Bit Bumper`,
  resetPassword: ({ resetUrl }) =>
    `Reset your password:\n${resetUrl}\n\nThis link expires in 60 minutes.\n— The Bit Bumper`
};
