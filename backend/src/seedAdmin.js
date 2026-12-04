// Tạo tài khoản admin + vài bài hướng dẫn mẫu. Chạy: npm run seed:admin
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

(async () => {
  const email = 'admin@buildcost.local';
  const hash = await bcrypt.hash('admin123', 10);
  await db.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Admin', ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE role='admin'`,
    [email, hash]
  );
  const [[admin]] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  const [[{ n }]] = await db.query('SELECT COUNT(*) AS n FROM cost_guides');
  if (n === 0) {
    const guides = [
      ['Chi phí xây nhà phố: cách tính theo m² sàn', 'Hiểu đơn giá, hệ số tầng và khu vực trước khi dự toán', 'Xây mới',
        'Chi phí xây nhà thường được ước tính bằng đơn giá trên mỗi m² sàn nhân tổng diện tích sàn.\n\nĐơn giá phụ thuộc loại công trình, mức hoàn thiện và khu vực. Nên dự trù thêm 10-20% cho chi phí phát sinh.\n\n(Số liệu trong BuildCost chỉ mang tính minh họa.)'],
      ['Cải tạo bếp tốn bao nhiêu?', 'Các hạng mục và khoản dễ phát sinh khi cải tạo bếp', 'Cải tạo',
        'Cải tạo bếp gồm tháo dỡ, điện nước, tủ bếp, ốp lát và sơn. Tủ bếp thường chiếm tỷ trọng lớn nhất.\n\nHãy kiểm tra đường ống cũ trước khi chốt ngân sách.'],
      ['Chọn mức hoàn thiện phù hợp', 'So sánh cơ bản, trung bình và cao cấp', 'Hoàn thiện',
        'Mức hoàn thiện ảnh hưởng mạnh đến tổng chi phí: vật liệu ốp lát, thiết bị vệ sinh, cửa và sơn.\n\nNên chọn cao cấp cho khu vực dùng nhiều (bếp, phòng tắm) và cơ bản cho khu vực phụ.'],
    ];
    for (const [t, s, c, body] of guides) {
      await db.query('INSERT INTO cost_guides (author_id, title, summary, category, content) VALUES (?,?,?,?,?)', [admin.id, t, s, c, body]);
    }
  }
  console.log('Đã tạo admin: admin@buildcost.local / admin123 (hãy đổi mật khẩu sau khi đăng nhập)');
  await db.end();
})().catch((e) => { console.error(e); process.exit(1); });
