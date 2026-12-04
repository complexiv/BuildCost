const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, auth } = require('../middleware/auth');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, currency: u.currency });
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Vui lòng nhập họ tên' });
    if (!emailOk(email)) return res.status(400).json({ error: 'Email không hợp lệ' });
    if (!password || password.length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });
    const [exist] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (exist.length) return res.status(409).json({ error: 'Email đã được đăng ký' });
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)', [name.trim(), email, hash]);
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [r.insertId]);
    res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email || '']);
    const u = rows[0];
    if (!u || !(await bcrypt.compare(password || '', u.password_hash))) {
      return res.status(401).json({ error: 'Sai email hoặc mật khẩu' });
    }
    res.json({ token: sign(u), user: publicUser(u) });
  } catch (e) { next(e); }
});

router.get('/me', auth, async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    res.json(publicUser(rows[0]));
  } catch (e) { next(e); }
});

router.put('/me', auth, async (req, res, next) => {
  try {
    const { name, currency, password } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const u = rows[0];
    if (!u) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    const newName = name?.trim() || u.name;
    const newCur = /^[A-Z]{3}$/.test(currency || '') ? currency : u.currency;
    let hash = u.password_hash;
    if (password) {
      if (password.length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });
      hash = await bcrypt.hash(password, 10);
    }
    await db.query('UPDATE users SET name=?, currency=?, password_hash=? WHERE id=?', [newName, newCur, hash, u.id]);
    res.json(publicUser({ ...u, name: newName, currency: newCur }));
  } catch (e) { next(e); }
});

module.exports = router;
