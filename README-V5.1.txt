HIEUSPORT V5.1 – BRANDING & SECURITY BASELINE

MOI TRUONG
- Node.js 18 tro len.
- Chay local: nhap dup START-HIEUSPORT.bat.
- Website: http://localhost:3000/ ; Admin: http://localhost:3000/admin

MOI TRUONG QUAN TRI GIAO DIEN
- Admin > Cai dat website > Nhan dien thuong hieu.
- Tai logo va anh nen trang chu (PNG/JPG/WEBP, toi da 2 MB/anh).
- Anh duoc luu trong uploads/ va URL duoc luu vao data/store.json.
- Xem truoc, bam Luu cai dat & giao dien, sau do tai lai website.
- Nut Dung giao dien mac dinh xoa tuy chon logo/nen khi bam Luu.

DU LIEU
- V5.1 van dung JSON local de dam bao tuong thich voi bo du lieu da chuyen tu V4.3/V5.0.
- Chua tu dong ket noi PostgreSQL. Can tao database tren nha cung cap, kiem tra schema, chuyen du lieu va test truoc khi bat DATABASE_URL. Khong dua len hosting cong khai truoc khi hoan tat buoc nay.
- Khong xoa V5.0 hoac ban sao luu.

BAO MAT / HOSTING
- Local default login van la admin / HieuSport@2026 de khong lam gian doan qua trinh test. Chi dung local.
- Truoc production: tao hash bang node tools/generate-admin-hash.js, dat ADMIN_PASSWORD_HASH va ADMIN_USER tren hosting, dat NODE_ENV=production, cau hinh SESSION_SECRET ngau nhien, HTTPS, database va persistent object storage.
- Khong commit .env hoac chia se thong tin dang nhap.
- V5.1 la ban kiem thu local, chua du dieu kien nhan don hang that tren Internet.
