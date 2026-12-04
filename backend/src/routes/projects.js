// Dự toán (preview, không cần đăng nhập) + dự án đã lưu (CRUD, cần đăng nhập)
const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');
const { computeEstimate, validateInput } = require('../services/calc');

async function estimateFrom(conn, b) {
  const [prices] = await conn.query(
    'SELECT price_per_m2 FROM unit_prices WHERE project_type=? AND building_type=? AND finish_level=?',
    [b.type, b.buildingType, b.finishLevel]
  );
  if (!prices[0]) throw Object.assign(new Error('Chưa có đơn giá cho lựa chọn này'), { status: 400 });
  const [regions] = await conn.query('SELECT cost_factor FROM regions WHERE id=?', [b.regionId]);
  if (!regions[0]) throw Object.assign(new Error('Khu vực không tồn tại'), { status: 400 });
  return computeEstimate({
    type: b.type,
    pricePerM2: prices[0].price_per_m2,
    regionFactor: regions[0].cost_factor,
    area: Number(b.area),
    floors: Number(b.floors ?? 1),
  });
}

const insertEstimate = (conn, projectId, e) =>
  conn.query(
    'INSERT INTO estimates (project_id, price_per_m2, total_min, total_max, breakdown) VALUES (?,?,?,?,?)',
    [projectId, e.pricePerM2, e.totalMin, e.totalMax, JSON.stringify(e.breakdown)]
  );

const parseBreakdown = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

// Tính thử, không lưu
router.post('/estimates/preview', async (req, res, next) => {
  try {
    const errors = validateInput(req.body);
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });
    res.json(await estimateFrom(db, req.body));
  } catch (e) { next(e); }
});

router.use('/projects', auth);

router.get('/projects', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.name, p.project_type AS projectType, p.building_type AS buildingType,
              p.finish_level AS finishLevel, p.area, p.floors, p.notes, p.created_at AS createdAt,
              r.id AS regionId, r.name AS regionName, e.total_min AS totalMin, e.total_max AS totalMax
       FROM projects p
       JOIN regions r ON r.id = p.region_id
       LEFT JOIN estimates e ON e.id = (SELECT MAX(id) FROM estimates WHERE project_id = p.id)
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC, p.id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

router.get('/projects/:id', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.name, p.project_type AS projectType, p.building_type AS buildingType,
              p.finish_level AS finishLevel, p.area, p.floors, p.notes, p.created_at AS createdAt,
              r.id AS regionId, r.name AS regionName
       FROM projects p JOIN regions r ON r.id = p.region_id
       WHERE p.id = ? AND p.user_id = ?`,
      [req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Không tìm thấy dự án' });
    const [ests] = await db.query(
      `SELECT id, price_per_m2 AS pricePerM2, total_min AS totalMin, total_max AS totalMax,
              breakdown, created_at AS createdAt
       FROM estimates WHERE project_id = ? ORDER BY id DESC`,
      [req.params.id]
    );
    res.json({ ...rows[0], estimates: ests.map((x) => ({ ...x, breakdown: parseBreakdown(x.breakdown) })) });
  } catch (e) { next(e); }
});

router.post('/projects', async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const b = req.body;
    const errors = validateInput(b);
    if (!b.name?.trim()) errors.push('Vui lòng đặt tên dự án');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });
    const est = await estimateFrom(conn, b);
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO projects (user_id, region_id, name, project_type, building_type, finish_level, area, floors, notes)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [req.user.id, b.regionId, b.name.trim(), b.type, b.buildingType, b.finishLevel, b.area, b.type === 'construction' ? b.floors : 1, b.notes || null]
    );
    await insertEstimate(conn, r.insertId, est);
    await conn.commit();
    res.status(201).json({ id: r.insertId, ...est });
  } catch (e) {
    await conn.rollback().catch(() => {});
    next(e);
  } finally { conn.release(); }
});

router.put('/projects/:id', async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const [rows] = await conn.query('SELECT * FROM projects WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    const p = rows[0];
    if (!p) return res.status(404).json({ error: 'Không tìm thấy dự án' });
    const b = req.body;
    const merged = {
      type: p.project_type,
      buildingType: b.buildingType ?? p.building_type,
      finishLevel: b.finishLevel ?? p.finish_level,
      regionId: b.regionId ?? p.region_id,
      area: b.area ?? p.area,
      floors: b.floors ?? p.floors,
    };
    const errors = validateInput(merged);
    const name = b.name !== undefined ? String(b.name).trim() : p.name;
    if (!name) errors.push('Tên dự án không được để trống');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });
    const changed = ['buildingType', 'finishLevel', 'regionId', 'area', 'floors'].some((k) => b[k] !== undefined);
    const est = changed ? await estimateFrom(conn, merged) : null;
    await conn.beginTransaction();
    await conn.query(
      `UPDATE projects SET name=?, notes=?, building_type=?, finish_level=?, region_id=?, area=?, floors=? WHERE id=?`,
      [name, b.notes !== undefined ? b.notes : p.notes, merged.buildingType, merged.finishLevel, merged.regionId, merged.area, merged.type === 'construction' ? merged.floors : 1, p.id]
    );
    if (est) await insertEstimate(conn, p.id, est);
    await conn.commit();
    res.json({ ok: true, recalculated: !!est });
  } catch (e) {
    await conn.rollback().catch(() => {});
    next(e);
  } finally { conn.release(); }
});

router.delete('/projects/:id', async (req, res, next) => {
  try {
    const [r] = await db.query('DELETE FROM projects WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Không tìm thấy dự án' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
