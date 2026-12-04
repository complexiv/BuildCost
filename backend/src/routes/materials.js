const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../middleware/auth');

const COLS = 'id, name, unit, qty_per_m2 AS qtyPerM2, unit_price AS unitPrice';

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT ${COLS} FROM materials ORDER BY id`);
    res.json(rows);
  } catch (e) { next(e); }
});

// Ước tính vật liệu: tổng diện tích sàn = area × floors, cộng hao hụt
router.post('/estimate', async (req, res, next) => {
  try {
    const area = Number(req.body.area);
    const floors = Number(req.body.floors ?? 1);
    const waste = Number(req.body.wastePercent ?? 5);
    if (!(area > 0 && area <= 100000)) return res.status(400).json({ error: 'Diện tích không hợp lệ' });
    if (!Number.isInteger(floors) || floors < 1 || floors > 100) return res.status(400).json({ error: 'Số tầng không hợp lệ' });
    if (!(waste >= 0 && waste <= 50)) return res.status(400).json({ error: 'Hao hụt phải từ 0 đến 50%' });
    const [mats] = await db.query(`SELECT ${COLS} FROM materials ORDER BY id`);
    const totalArea = area * floors;
    const items = mats.map((m) => {
      const quantity = Math.ceil(m.qtyPerM2 * totalArea * (1 + waste / 100));
      return { id: m.id, name: m.name, unit: m.unit, quantity, unitPrice: m.unitPrice, amount: quantity * m.unitPrice };
    });
    res.json({ totalArea, items, total: items.reduce((s, i) => s + i.amount, 0) });
  } catch (e) { next(e); }
});

function check(b) {
  if (!b.name?.trim()) return 'Thiếu tên vật liệu';
  if (!b.unit?.trim()) return 'Thiếu đơn vị';
  if (!(Number(b.qtyPerM2) > 0)) return 'Định mức phải lớn hơn 0';
  if (!(Number(b.unitPrice) >= 0)) return 'Đơn giá không hợp lệ';
  return null;
}

router.post('/', auth, adminOnly, async (req, res, next) => {
  try {
    const err = check(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query('INSERT INTO materials (name, unit, qty_per_m2, unit_price) VALUES (?,?,?,?)',
      [b.name.trim(), b.unit.trim(), b.qtyPerM2, Math.round(b.unitPrice)]);
    res.status(201).json({ id: r.insertId });
  } catch (e) { next(e); }
});

router.put('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const err = check(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const [r] = await db.query('UPDATE materials SET name=?, unit=?, qty_per_m2=?, unit_price=? WHERE id=?',
      [b.name.trim(), b.unit.trim(), b.qtyPerM2, Math.round(b.unitPrice), req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy vật liệu' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    const [r] = await db.query('DELETE FROM materials WHERE id=?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy vật liệu' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
