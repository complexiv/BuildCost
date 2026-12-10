// Tích hợp API bên thứ ba (đều miễn phí):
//  1) open.er-api.com (ExchangeRate API)  -> quy đổi tiền tệ
//  2) Unsplash API                         -> ảnh minh họa cho bài hướng dẫn (cần UNSPLASH_ACCESS_KEY)
//  3) OpenStreetMap Nominatim              -> xác định khu vực từ địa chỉ (thay Google Maps vì Google bắt buộc thẻ thanh toán)
const router = require('express').Router();
const db = require('../db');

const cache = new Map(); // key -> { at, data }
const TTL = 60 * 60 * 1000;
const getCache = (k) => { const c = cache.get(k); return c && Date.now() - c.at < TTL ? c.data : null; };
const setCache = (k, data) => cache.set(k, { at: Date.now(), data });

async function getJson(url, headers = {}, timeout = 8000) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw Object.assign(new Error(`API ngoài trả về lỗi ${r.status}`), { status: 502 });
  return r.json();
}

router.get('/rates', async (req, res, next) => {
  try {
    let data = getCache('rates');
    if (!data) {
      const j = await getJson('https://open.er-api.com/v6/latest/VND');
      if (j.result !== 'success') throw Object.assign(new Error('Không lấy được tỷ giá'), { status: 502 });
      data = { base: 'VND', updatedAt: j.time_last_update_utc, rates: j.rates };
      setCache('rates', data);
    }
    res.json(data);
  } catch (e) { e.status = e.status || 502; next(e); }
});

router.get('/images', async (req, res, next) => {
  try {
    const key = process.env.UNSPLASH_ACCESS_KEY;
    if (!key) return res.json({ results: [], note: 'Chưa cấu hình UNSPLASH_ACCESS_KEY' });
    const q = String(req.query.query || 'construction house').slice(0, 80);
    const ck = 'img:' + q;
    let data = getCache(ck);
    if (!data) {
      const j = await getJson(
        `https://api.unsplash.com/search/photos?per_page=6&orientation=landscape&query=${encodeURIComponent(q)}`,
        { Authorization: `Client-ID ${key}` }
      );
      data = { results: j.results.map((p) => ({ id: p.id, url: p.urls.small, alt: p.alt_description, author: p.user.name, link: p.links.html })) };
      setCache(ck, data);
    }
    res.json(data);
  } catch (e) { e.status = e.status || 502; next(e); }
});

const norm = (s) => String(s).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/thanh pho |tp\. ?|tinh /g, '').trim();

const distanceKm = (lat1, lon1, lat2, lon2) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

router.get('/suppliers', async (req, res, next) => {
  try {
    const address = String(req.query.address || '').trim().slice(0, 200);
    const radius = Number(req.query.radius || 5000);
    if (address.length < 3) return res.status(400).json({ error: 'Nhập địa chỉ có ít nhất 3 ký tự' });
    if (!Number.isInteger(radius) || radius < 500 || radius > 10000) {
      return res.status(400).json({ error: 'Bán kính tìm kiếm không hợp lệ' });
    }

    const cacheKey = `suppliers:${address.toLowerCase()}:${radius}`;
    let data = getCache(cacheKey);
    if (!data) {
      const geocoded = await getJson(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&q=${encodeURIComponent(address)}`,
        { 'User-Agent': 'BuildCost-student-project/1.0' }
      );
      if (!geocoded[0]) return res.json({ found: false, location: null, suppliers: [] });

      const lat = Number(geocoded[0].lat);
      const lon = Number(geocoded[0].lon);
      const query = `[out:json][timeout:15];(nwr(around:${radius},${lat},${lon})["shop"~"^(hardware|trade|building_materials)$"];nwr(around:${radius},${lat},${lon})["trade"="building_materials"];);out center;`;
      const places = await getJson(
        `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`,
        { 'User-Agent': 'BuildCost-student-project/1.0' },
        20000
      );
      const suppliers = places.elements
        .map((place) => {
          const point = place.type === 'node' ? place : place.center;
          if (!point) return null;
          const placeLat = Number(point.lat);
          const placeLon = Number(point.lon);
          const tags = place.tags || {};
          const distance = distanceKm(lat, lon, placeLat, placeLon);
          const name = tags.name || tags['name:vi'] || 'Cửa hàng vật liệu xây dựng';
          const category = tags.trade === 'building_materials' || tags.shop === 'building_materials'
            ? 'Vật liệu xây dựng'
            : tags.shop === 'hardware' ? 'Cửa hàng kim khí' : 'Cửa hàng vật liệu';
          const addressParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city']]
            .filter(Boolean);
          const mapUrl = `https://www.openstreetmap.org/?mlat=${placeLat}&mlon=${placeLon}#map=17/${placeLat}/${placeLon}`;
          return {
            id: `${place.type}-${place.id}`,
            name,
            category,
            address: addressParts.join(', '),
            lat: placeLat,
            lon: placeLon,
            distanceKm: Number(distance.toFixed(2)),
            mapUrl,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      data = {
        found: true,
        location: geocoded[0].display_name,
        lat,
        lon,
        searchMapUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`,
        suppliers,
      };
      setCache(cacheKey, data);
    }
    res.json(data);
  } catch (e) { e.status = e.status || 502; next(e); }
});

router.get('/geo', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 3) return res.status(400).json({ error: 'Nhập ít nhất 3 ký tự' });
    const ck = 'geo:' + q.toLowerCase();
    let hit = getCache(ck);
    if (!hit) {
      const arr = await getJson(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&countrycodes=vn&q=${encodeURIComponent(q)}`,
        { 'User-Agent': 'BuildCost-student-project/1.0' }
      );
      hit = arr[0] || null;
      setCache(ck, hit);
    }
    if (!hit) return res.json({ found: false });
    const text = norm(Object.values(hit.address || {}).join(' ') + ' ' + hit.display_name);
    const [regions] = await db.query('SELECT id, name FROM regions');
    const match = regions.find((r) => !/khac/.test(norm(r.name)) && text.includes(norm(r.name)));
    const fallback = regions.find((r) => /khac/.test(norm(r.name)));
    res.json({ found: true, displayName: hit.display_name, lat: Number(hit.lat), lon: Number(hit.lon), regionId: (match || fallback)?.id ?? null });
  } catch (e) { e.status = e.status || 502; next(e); }
});

module.exports = router;
