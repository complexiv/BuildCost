import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useMoney } from '../money.jsx';
import { FINISH } from '../format.js';
import { Alert, Field, PageHeader, Table } from '../components/ui.jsx';

export default function Calculator({ type }) {
  const isC = type === 'construction';
  const money = useMoney();
  const [prices, setPrices] = useState([]);
  const [regions, setRegions] = useState([]);
  const [f, setF] = useState({ buildingType: '', finishLevel: 'standard', regionId: '', area: 100, floors: 3 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [addr, setAddr] = useState('');
  const [geoMsg, setGeoMsg] = useState('');

  useEffect(() => {
    api.get('/unit-prices?type=' + type).then((p) => {
      setPrices(p);
      setF((s) => ({ ...s, buildingType: p[0]?.buildingType || '' }));
    }).catch((e) => setError(e.message));
    api.get('/regions').then((r) => {
      setRegions(r);
      setF((s) => ({ ...s, regionId: s.regionId || r[0]?.id || '' }));
    }).catch((e) => setError(e.message));
  }, [type]);

  const types = [...new Set(prices.map((p) => p.buildingType))];
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setSaved(false); };
  const payload = () => ({
    type, buildingType: f.buildingType, finishLevel: f.finishLevel,
    regionId: Number(f.regionId), area: Number(f.area), floors: isC ? Number(f.floors) : 1,
  });

  const calc = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true); setSaved(false);
    try { setResult(await api.post('/estimates/preview', payload())); }
    catch (ex) { setError(ex.message); setResult(null); }
    finally { setBusy(false); }
  };

  const save = async () => {
    setError('');
    if (!name.trim()) return setError('Vui lòng đặt tên dự án trước khi lưu');
    try { await api.post('/projects', { ...payload(), name }); setSaved(true); }
    catch (ex) { setError(ex.message); }
  };

  // Dùng OpenStreetMap Nominatim (qua backend) để đoán khu vực từ địa chỉ
  const findRegion = async () => {
    setGeoMsg('');
    try {
      const g = await api.get('/external/geo?q=' + encodeURIComponent(addr));
      if (!g.found) return setGeoMsg('Không tìm thấy địa chỉ này');
      if (g.regionId) setF((s) => ({ ...s, regionId: g.regionId }));
      setGeoMsg('Đã chọn khu vực theo: ' + g.displayName);
    } catch (ex) { setGeoMsg(ex.message); }
  };

  return (
    <>
      <PageHeader
        title={isC ? 'Construction Calculator' : 'Renovation Calculator'}
        sub={isC ? 'Tính chi phí xây dựng nhà ở theo bảng đơn giá' : 'Tính chi phí cải tạo, sửa chữa nhà ở'}
      />
      <div className="calc-grid">
        <form className="card stack" onSubmit={calc}>
          <h2>{isC ? 'Thông tin công trình' : 'Thông tin cải tạo'}</h2>
          <Field label={isC ? 'Loại công trình' : 'Hạng mục cải tạo'}>
            <select value={f.buildingType} onChange={set('buildingType')}>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label={isC ? 'Diện tích xây dựng (m²)' : 'Diện tích (m²)'}>
            <input type="number" min="1" step="0.1" value={f.area} onChange={set('area')} required />
          </Field>
          {isC && (
            <Field label="Số tầng"><input type="number" min="1" max="100" step="1" value={f.floors} onChange={set('floors')} required /></Field>
          )}
          <Field label="Mức hoàn thiện">
            <select value={f.finishLevel} onChange={set('finishLevel')}>
              {Object.entries(FINISH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Khu vực">
            <select value={f.regionId} onChange={set('regionId')}>
              {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <div className="inline">
            <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Hoặc nhập địa chỉ để tự chọn khu vực" />
            <button type="button" className="btn btn-secondary" onClick={findRegion} disabled={addr.trim().length < 3}>Tìm</button>
          </div>
          {geoMsg && <p className="small muted">{geoMsg}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang tính...' : 'Tính chi phí'}</button>
        </form>

        <div className="card stack">
          <Alert>{error}</Alert>
          {!result ? (
            <p className="muted">Nhập thông tin và bấm “Tính chi phí” để xem bảng dự toán.</p>
          ) : (
            <>
              <span className="muted label-sm">{isC ? 'Estimated Construction Cost' : 'Estimated Renovation Cost'}</span>
              <div className="big-number">{money.range(result.totalMin, result.totalMax)}</div>
              <Table head={['Hạng mục', 'Chi phí ước tính']}>
                {result.breakdown.map((b) => (
                  <tr key={b.category}><td>{b.category}</td><td>{money.fmt(b.amount)}</td></tr>
                ))}
              </Table>
              <p className="small muted">Số liệu minh họa, không phải báo giá thị trường. Đơn giá {money.fmt(result.pricePerM2)}/m² (chưa nhân hệ số khu vực).</p>
              <div className="inline">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên dự án để lưu" />
                <button className="btn btn-dark" onClick={save} disabled={saved}>{saved ? 'Đã lưu' : 'Lưu dự án'}</button>
              </div>
              {saved && <Alert kind="success">Đã lưu. Xem tại <Link to="/history">Project History</Link>.</Alert>}
            </>
          )}
        </div>
      </div>
    </>
  );
}
