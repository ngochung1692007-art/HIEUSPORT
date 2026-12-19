HIEUSPORT V5.0 - SECURITY FOUNDATION (LOCAL TEST BUILD)
=======================================================

V5 duoc tao tren nen ma nguon V4.3. Giao dien website va Admin, quan ly san pham,
don hang, ton kho, yeu cau huy, cai dat va sao luu duoc giu lai.

CHAY TREN WINDOWS
1. Cai Node.js LTS (>=18).
2. Giai nen thu muc HIEUSPORT-V5 vao noi rieng, khong ghi de V4.3.
3. Neu muon giu du lieu dang dung, chi sau khi da backup V4.3: copy data\store.json
   va toan bo tep trong uploads\ tu V4.3 sang HIEUSPORT-V5 cung vi tri.
4. Nhan dup START-HIEUSPORT.bat va giu cua so den mo.
5. Website: http://localhost:3000 ; Admin: http://localhost:3000/admin
6. Tai khoan local mac dinh: admin / HieuSport@2026.

CAC CAI TIEN V5.0 TRONG BAN NAY
- Gioi han thu dang nhap: toi da 8 lan / 15 phut / IP.
- Gioi han tra cuu don: toi da 20 lan / 10 phut / IP.
- Gioi han tao don: toi da 10 lan / 10 phut / IP.
- Tra cuu tren hosting cong khai bat buoc co ca so dien thoai va ma don hang;
  khong cho xem toan bo don chi bang so dien thoai nhu V4.3.
- Ho tro ADMIN_PASSWORD_HASH (PBKDF2-SHA256) thay cho mat khau ro khi deploy.
- Them mot so HTTP security headers.
- Health endpoint hien phien ban va trang thai moi truong.

QUAN TRONG - GIOI HAN CUA BAN V5.0 NAY
- Du lieu van dang luu trong data\store.json. PostgreSQL chua duoc tich hop.
- Anh van dang luu trong uploads\ tren may chu. Chua co object storage.
- Chua co OTP/tai khoan khach hang, thanh toan, van chuyen, email/SMS.
- Rate limit hien tai dung bo nho tien trinh; khi chay nhieu instance can Redis/gateway.
- Day la ban nen de tiep tuc phat trien va kiem thu, CHUA duoc coi la san sang
  de nhan don that tren Internet.

BAO MAT KHI THU NGHIEM
- Khong dung mat khau local mac dinh tren hosting.
- Khong dua file data/store.json, uploads/ hay backup co du lieu khach hang len Git cong khai.
- Khong xoa V4.3 va ban backup cu cho den khi da xac nhan V5 hoat dong dung.

KE HOACH CAC BUOC TIEP THEO
V5.1: tach lop luu tru va chuyen du lieu sang PostgreSQL, co migration/rollback.
V5.2: luu anh ben ngoai (object storage), phan quyen va quan ly secret.
V5.3: xac thuc tra cuu bang OTP hoac tai khoan khach hang; kiem thu bao mat.
V5.4: kiem thu hosting, backup tu dong va quy trinh phuc hoi du lieu.
