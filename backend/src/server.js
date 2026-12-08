require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');

if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong biến môi trường');
  process.exit(1);
}

const app = express();

// Nhiều link, ngăn cách bằng dấu phẩy. Tự bỏ khoảng trắng và dấu / ở cuối.
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(cors({ origin: origins }));
app.use(express.json({ limit: '200kb' }));

app.get('/', (req, res) => res.send('BuildCost API is running'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Kiểm tra backend đã nối được Aiven chưa
app.get('/api/health/db', async (req, res, next) => {
  try {
    const pool = db.pool || db;
    await pool.query('SELECT 1');
    res.json({ db: 'ok' });
  } catch (e) {
    next(e);
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/catalog'));
app.use('/api', require('./routes/projects'));
app.use('/api/materials', require('./routes/materials'));
app.use('/api/guides', require('./routes/guides'));
app.use('/api/external', require('./routes/external'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy endpoint' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Lỗi máy chủ' });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`BuildCost API chạy ở port ${port}`));