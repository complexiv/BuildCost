// Danh mục dùng chung: khu vực + bảng đơn giá (admin CRUD đơn giá)
const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../middleware/auth');
const { FINISH_LEVELS } = require('../services/calc');

router.get('/regions', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT id, name, cost_factor AS costFactor FROM regions ORDER BY id');
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/unit-prices', async (req, res, next) => {
  try {
    const { type } = req.query;
    const [rows] = await db.query(
      `SELECT id, project_type AS projectType, building_type AS buildingType,
              finish_level AS finishLevel, price_per_m2 AS pricePerM2
       FROM unit_prices ${type ? 'WHERE project_type = ?' : ''}
       ORDER BY project_type, building_type, FIELD(finish_level,'basic','standard','premium')`,
      type ? [type] : []
    );
    res.json(rows);
  } catch (e) { next(e); }
});

function checkPrice(b) {
  if (!['construction', 'renovation'].includes(b.projectType)) return 'projectType không hợp lệ';
  if (!b.buildingType?.trim()) return 'Thiếu loại công trình';
  if (!FINISH_LEVELS.includes(b.finishLevel)) return 'finishLevel không hợp lệ';
  if (!(Number(b.pricePerM2) > 0)) return 'Đơn giá phải lớn hơn 0';
  return null;
}

router.post('/unit-prices', auth, adminOnly, async (req, res, next) => {
  try {
    const err = checkPrice(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query(
      'INSERT INTO unit_prices (project_type, building_type, finish_level, price_per_m2) VALUES (?,?,?,?)',
      [b.projectType, b.buildingType.trim(), b.finishLevel, Math.round(b.pricePerM2)]
    );
    res.status(201).json({ id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Đã có đơn giá cho tổ hợp này' });
    next(e);
  }
});

router.put('/unit-prices/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const err = checkPrice(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query(
      'UPDATE unit_prices SET project_type=?, building_type=?, finish_level=?, price_per_m2=? WHERE id=?',
      [b.projectType, b.buildingType.trim(), b.finishLevel, Math.round(b.pricePerM2), req.params.id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy đơn giá' });
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Đã có đơn giá cho tổ hợp này' });
    next(e);
  }
});

router.delete('/unit-prices/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const [r] = await db.query('DELETE FROM unit_prices WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy đơn giá' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
