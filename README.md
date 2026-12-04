# BuildCost – Construction Cost Estimator

Đồ án Web Design and Development. Stack: React (Vite) + Node.js/Express REST API + MySQL.
Figma: https://www.figma.com/design/LImbDR3UmpuBkRNdD9fEL0

## Chạy dự án

Yêu cầu: Node 18+ và MySQL 8+.

1. **Database**
   ```
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```
2. **Backend**
   ```
   cd backend
   npm install
   cp .env.example .env      # điền DB_PASSWORD, JWT_SECRET, (tuỳ chọn) UNSPLASH_ACCESS_KEY
   npm run seed:admin        # tạo admin@buildcost.local / admin123 + 3 bài hướng dẫn mẫu
   npm run dev
   ```
3. **Frontend**
   ```
   cd frontend
   npm install
   npm run dev               # http://localhost:5173 (proxy /api -> localhost:4000)
   ```

## Đáp ứng yêu cầu đề

| Yêu cầu | Cách làm |
|---|---|
| React.js + React Router | `frontend/src` (10 trang, route bảo vệ bằng đăng nhập, route admin) |
| Node.js + Express REST API | `backend/src/routes/*` |
| MySQL 5-8 bảng có khoá ngoại | 7 bảng: users, regions, unit_prices, materials, projects, estimates, cost_guides |
| JWT + phân quyền | `middleware/auth.js`, role `user` / `admin` |
| CRUD ít nhất 2 đối tượng | projects (user), unit_prices + materials + cost_guides (admin) |
| ≥ 2 API bên thứ ba miễn phí | ExchangeRate (open.er-api.com), Unsplash, OpenStreetMap Nominatim |

## Ghi chú về API bên thứ ba
- **ExchangeRate**: chỉ dùng để *hiển thị* quy đổi tiền tệ (Account chọn USD, EUR...). Chi phí vẫn tính từ bảng `unit_prices` do bạn quản lý.
- **Unsplash**: cần Access Key miễn phí. Không có key thì trang Cost Guide hiển thị ô màu thay ảnh.
- **Google Maps** trong đề được thay bằng **OpenStreetMap Nominatim** vì Google Maps Platform yêu cầu gắn thẻ thanh toán. Dùng để đoán khu vực từ địa chỉ ở trang tính chi phí.

## Công thức dự toán
`đơn giá/m² × hệ số khu vực × diện tích × số tầng` (cải tạo: số tầng = 1). Khoảng giá = -10% đến +20%.
Chia hạng mục theo tỷ lệ cố định trong `backend/src/services/calc.js`.
Toàn bộ đơn giá trong `seed.sql` là **số liệu minh họa**, không phải báo giá thị trường; admin sửa tại trang Admin.

## API chính
- `POST /api/auth/register|login`, `GET|PUT /api/auth/me`
- `GET /api/regions`, `GET /api/unit-prices?type=` (admin: POST/PUT/DELETE)
- `POST /api/estimates/preview` · `GET|POST /api/projects`, `GET|PUT|DELETE /api/projects/:id`
- `GET /api/materials`, `POST /api/materials/estimate` (admin: POST/PUT/DELETE)
- `GET /api/guides[/:id]` (admin: POST/PUT/DELETE)
- `GET /api/external/rates|images|geo`
