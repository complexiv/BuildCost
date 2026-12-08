const RAW = import.meta.env.VITE_API_URL || '';
// Có VITE_API_URL: bỏ dấu / và /api ở cuối rồi thêm /api. Không có: dùng proxy /api của Vite.
const BASE = RAW ? RAW.replace(/\/+$/, '').replace(/\/api$/, '') + '/api' : '/api';

export const tokenStore = {
  get: () => localStorage.getItem('bc_token'),
  set: (t) => localStorage.setItem('bc_token', t),
  clear: () => localStorage.removeItem('bc_token'),
};

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t = tokenStore.get();
  if (t) headers.Authorization = 'Bearer ' + t;
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Không kết nối được máy chủ. Backend đã chạy chưa?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Có lỗi xảy ra (mã ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, b) => request(p, { method: 'POST', body: b }),
  put: (p, b) => request(p, { method: 'PUT', body: b }),
  del: (p) => request(p, { method: 'DELETE' }),
};