require('dotenv').config();

const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const fetch = require('node-fetch'); // v2
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// ---------- Config ----------
const APP_BASE_URL = process.env.APP_BASE_URL || 'https://thebitbumper.com';
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]', 'utf8');

// mail transport
const mail = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: String(process.env.SMTP_SECURE) === 'true', // true for 465, false for 587
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// ---------- helpers ----------
const readUsers = () => {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); }
  catch { return []; }
};
const writeUsers = (u) => fs.writeFileSync(USERS_FILE, JSON.stringify(u, null, 2));

const findUser = (email) => {
  const users = readUsers();
  return { users, i: users.findIndex(u => u.email.toLowerCase() === String(email).toLowerCase()) };
};

const newToken = () => crypto.randomBytes(24).toString('hex');
const SESSIONS = new Map();
async function sendVerifyEmail(email, token) {
  const url = `${APP_BASE_URL}/api/verify?token=${encodeURIComponent(token)}`;
  const html = `
    <p>Verify your email for The Bit Bumper.</p>
    <p><a href="${url}">Click here to verify</a></p>
    <p>If you didn’t request this, you can ignore this email.</p>
  `;
  const info = await mail.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: 'Verify your email — The Bit Bumper',
    text: `Verify your email: ${url}`,
    html,
  });
  console.log('Verification email sent:', info && (info.response || info.messageId));
}

async function sendResetEmail(email, token) {
  const url = `${APP_BASE_URL}/reset?token=${encodeURIComponent(token)}`;
  const html = `
    <p>You requested a password reset for The Bit Bumper.</p>
    <p><a href="${url}">Click here to reset your password</a></p>
    <p>If you didn’t request this, ignore this email.</p>
  `;
  const info = await mail.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: 'Reset your password — The Bit Bumper',
    text: `Reset your password: ${url}`,
    html,
  });
  console.log('Reset email sent:', info && (info.response || info.messageId));
}

// ---------- app ----------
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cookieParser());

// IMPORTANT for rate-limit behind nginx
app.set('trust proxy', 1);

// CORS
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://91.98.42.229:5173',
  'https://thebitbumper.com',
  'https://www.thebitbumper.com',
];
app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    return allowedOrigins.includes(origin) ? cb(null, true) : cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Rate limit
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
app.use(limiter);

// ---------- health ----------
app.get('/health', (req, res) => res.json({ ok: true }));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ---------- auth-ish (simple file storage) ----------
app.post('/api/register', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email & password required' });

    const { users, i } = findUser(email);
    if (i !== -1) return res.json({ success: true, message: 'If not verified you will get a new verification email' });

    const token = newToken();
    users.push({ email, password, verified: false, verifyToken: token, resetToken: null, createdAt: Date.now() });
    writeUsers(users);

    await sendVerifyEmail(email, token);
    return res.json({ success: true, message: 'Registration complete. Check your email to verify.' });
  } catch (e) {
    console.error('Register error:', e && e.message);
    return res.status(500).json({ success: false, message: 'Registration failed.' });
  }
});

app.post('/api/resend-verification', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ success: false, message: 'Email required' });

    const { users, i } = findUser(email);
    if (i === -1) return res.status(404).json({ success: false, message: 'User not found' });

    if (users[i].verified) return res.json({ success: true, message: 'Already verified' });

    users[i].verifyToken = users[i].verifyToken || newToken();
    writeUsers(users);
    await sendVerifyEmail(users[i].email, users[i].verifyToken);
    return res.json({ success: true, message: 'Verification email sent' });
  } catch (e) {
    console.error('Resend verify error:', e && e.message);
    return res.status(500).json({ success: false, message: 'Could not send verification email' });
  }
});

app.get('/api/verify', (req, res) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).send('Missing token');

    const users = readUsers();
    const idx = users.findIndex(u => u.verifyToken === token);
    if (idx === -1) return res.status(400).send('Invalid or expired token');

    users[idx].verified = true;
    users[idx].verifyToken = null;
    writeUsers(users);

    // land user on a friendly page
    return res.redirect(302, `${APP_BASE_URL}/verified`);
  } catch (e) {
    console.error('Verify error:', e && e.message);
    return res.status(500).send('Server error');
  }
});



app.post('/api/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email & password required' });

    const { users, i } = findUser(email);
    if (i === -1) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const user = users[i];
    if (typeof user.password !== 'string') return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const ok = bcrypt.compareSync(password, user.password);
    if (!ok) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if (!user.verified) return res.status(403).json({ success: false, message: 'Please verify your email' });

    const sid = newToken();
    SESSIONS.set(sid, { email: user.email, createdAt: Date.now() });
    res.cookie('sid', sid, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 86400 * 1000 });
    return res.json({ success: true, message: 'Logged in' });
  } catch (e) {
    console.error('Login error:', e && e.message);
    return res.status(500).json({ success: false, message: 'Login failed' });
  }
});


app.post('/api/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    const { users, i } = findUser(email);
    if (i === -1) return res.json({ success: true, message: 'If the email exists, a reset link will be sent' });

    users[i].resetToken = newToken();
    users[i].resetExpires = Date.now() + 3600*1000;
    writeUsers(users);
    await sendResetEmail(users[i].email, users[i].resetToken);
    return res.json({ success: true, message: 'Check your email for reset link' });
  } catch (e) {
    console.error('Forgot error:', e && e.message);
    return res.status(500).json({ success: false, message: 'Failed to send reset email' });
  }
});

app.post('/api/reset-password', (req, res) => {
  try {
    const body = req.body || {}; const token = String(body.token||""); const password = body.newPassword || body.password;
    if (!token || !password) return res.status(400).json({ success: false, message: 'Token & new password required' });

    const users = readUsers();
    const idx = users.findIndex(u => u.resetToken === token);
    if (idx === -1) return res.status(400).json({ success: false, message: 'Invalid or expired token' });

    users[idx].password = bcrypt.hashSync(password, 10);
    users[idx].resetToken = null;
    writeUsers(users);
    return res.json({ success: true, message: 'Password updated' });
  } catch (e) {
    console.error('Reset error:', e && e.message);
    return res.status(500).json({ success: false, message: 'Reset failed' });
  }
});

// ---------- start ----------
// session helpers
function getSession(req){ const sid=(req.cookies&&req.cookies.sid)||''; return sid && SESSIONS.get(sid); }

// whoami
app.get('/api/me',(req,res)=>{
  try{ const sess=getSession(req); if(!sess) return res.status(401).json({success:false,message:'Not authenticated'});
    const { users, i } = findUser(sess.email); if(i===-1) return res.status(401).json({success:false,message:'Not authenticated'});
    const u=users[i]; return res.json({ success:true, email:u.email, verified:!!u.verified });
  }catch(e){ console.error('me error:',e&&e.message); return res.status(500).json({success:false,message:'Server error'}); }
});

// logout
app.post('/api/logout',(req,res)=>{
  try{ const sid=(req.cookies&&req.cookies.sid)||''; if(sid) SESSIONS.delete(sid); res.clearCookie('sid',{path:'/'}); return res.json({success:true});
  }catch(e){ console.error('logout error:',e&&e.message); return res.status(500).json({success:false}); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Bit Bumper backend listening on port ${PORT}`);
});
