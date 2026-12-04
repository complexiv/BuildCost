const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../middleware/auth');

const COLS = `g.id, g.title, g.summary, g.category, g.content, g.image_url AS imageUrl,
              g.created_at AS createdAt, u.name AS authorName`;

router.get('/', async (req, res, next) => {
  try {
    const { category } = req.query;
    const [rows] = await db.query(
      `SELECT ${COLS} FROM cost_guides g JOIN users u ON u.id = g.author_id
       ${category ? 'WHERE g.category = ?' : ''} ORDER BY g.created_at DESC, g.id DESC`,
      category ? [category] : []
    );
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT ${COLS} FROM cost_guides g JOIN users u ON u.id = g.author_id WHERE g.id = ?`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Không tìm thấy bài viết' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

function check(b) {
  if (!b.title?.trim()) return 'Thiếu tiêu đề';
  if (!b.summary?.trim()) return 'Thiếu tóm tắt';
  if (!b.category?.trim()) return 'Thiếu chuyên mục';
  if (!b.content?.trim()) return 'Thiếu nội dung';
  return null;
}

router.post('/', auth, adminOnly, async (req, res, next) => {
  try {
    const err = check(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query(
      'INSERT INTO cost_guides (author_id, title, summary, category, content, image_url) VALUES (?,?,?,?,?,?)',
      [req.user.id, b.title.trim(), b.summary.trim(), b.category.trim(), b.content, b.imageUrl || null]
    );
    res.status(201).json({ id: r.insertId });
  } catch (e) { next(e); }
});

router.put('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const err = check(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query(
      'UPDATE cost_guides SET title=?, summary=?, category=?, content=?, image_url=? WHERE id=?',
      [b.title.trim(), b.summary.trim(), b.category.trim(), b.content, b.imageUrl || null, req.params.id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy bài viết' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const [r] = await db.query('DELETE FROM cost_guides WHERE id=?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy bài viết' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
