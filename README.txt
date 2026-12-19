HIEUSPORT V4.3 - WEBSITE + ADMIN RIENG
=================================

1. CAI DAT
- Cai Node.js LTS tu https://nodejs.org/ (Windows Installer .msi).
- Giai nen toan bo thu muc nay vao mot noi co the ghi du lieu, vi du Documents\HIEUSPORT.
- Nhan dup START-HIEUSPORT.bat de chay website.
- Hoac mo thu muc admin va nhan dup OPEN-ADMIN.bat: file nay se tu khoi dong may chu neu can va mo trang quan tri tren trinh duyet.

2. DIA CHI
- Website khach hang: http://localhost:3000
- Trang quan tri rieng: http://localhost:3000/admin
- Mo nhanh: admin\OPEN-ADMIN.bat
- Kiem tra may chu: http://localhost:3000/api/health

3. TAI KHOAN LOCAL MAC DINH
- Ten dang nhap: admin
- Mat khau: HieuSport@2026
- Chi su dung mat khau nay tren may local. Khong dua website len Internet voi mat khau mac dinh.

4. CAU TRUC
- public/       Giao dien cua hang
- admin/        Giao dien quan tri tach rieng (mo nhanh bang OPEN-ADMIN.bat)
- data/         Du lieu cua hang (store.json)
- uploads/      Anh san pham tai len tu Admin
- backups/      Ban sao luu du lieu JSON
- server.js     Backend API va may chu local

5. CHUC NANG
- Admin: tong quan, san pham (them/sua/an), tai anh, ton kho, lich su dieu chinh, quan ly don hang, loc theo trang thai, tim kiem, xuat CSV, duyet/tu choi yeu cau huy, cap nhat tien do, cai dat cua hang, sao luu JSON.
- Storefront: doc san pham tu backend; gui don dat hang; backend kiem tra ton kho, tinh gia tu du lieu may chu, tru kho khi tao don.
- Huy don trong Admin se hoan lai so luong kho; he thong chan huy don da chuyen sang giao/da giao/hoan tat.
- Khach tra cuu tat ca don bang so dien thoai; don moi co the huy truc tiep, don da xac nhan/dang chuan bi gui yeu cau huy de Admin duyet.
- Moi don co lich su cap nhat trang thai; yeu cau huy duoc ghi nhan ly do va ket qua xu ly.

6. DU LIEU VA SAO LUU
- Du lieu hien duoc luu trong data/store.json (JSON file), chua phai SQLite/PostgreSQL.
- Nen sao chep ca thu muc data/ va uploads/ ra noi khac thuong xuyen.
- Nut Sao luu du lieu tao ban sao JSON trong backups/.
- Khong xoa data/store.json neu muon giu san pham va don hang.

7. GIOI HAN / TRUOC KHI DUA LEN HOSTING
Day la ban local de phat trien va thu nghiem, KHONG phai he thong san sang cho Internet.
Truoc khi public can: thay JSON bang SQLite/PostgreSQL; ma hoa mat khau va quan ly tai khoan; cau hinh secret qua bien moi truong; gioi han dang nhap; HTTPS; phan quyen; kiem tra bao mat upload; chinh sach du lieu va sao luu tu dong; kiem thu thanh toan/giao hang.
Chua tich hop cong thanh toan, don vi van chuyen, email/SMS, tai khoan khach hang hay hoa don dien tu.

8. DOI TAI KHOAN LOCAL (TAM THOI)
Co the dat bien moi truong ADMIN_USER va ADMIN_PASSWORD truoc khi chay server. Vi du trong PowerShell:
$env:ADMIN_USER="quantri"
$env:ADMIN_PASSWORD="MatKhauRiengDaiVaManh"
node server.js
Luu y: bien moi truong chi ap dung cho cua so hien tai. Nen doi co che xac thuc truoc khi trien khai Internet.

9. TRA CUU, HUY VA THEO DOI DON HANG (V4.3)
- Khach vao muc TRA CUU DON HANG va chi can nhap so dien thoai da dung khi dat hang.
- Hien tat ca don hang cua so dien thoai, san pham, tong tien, dia chi, trang thai va lich su xu ly.
- Don o trang thai Moi co the huy truc tiep; he thong hoan kho va ghi nhat ky.
- Don Da xac nhan/ Dang chuan bi co the gui yeu cau huy; Admin duyet hoac tu choi kem ly do.
- Don Dang giao/Da giao/Hoan thanh khong the huy tu giao dien khach.
- Admin co the tim kiem, loc trang thai, xuat danh sach don CSV va xu ly yeu cau huy.
- Sau dat hang, website tu dong mo trang tra cuu va hien tat ca don cua so dien thoai vua dat.

10. CAP NHAT TU V4.2 LEN V4.3 - GIU NGUYEN DU LIEU
- Dung may chu cu bang cach dong cua so den dang chay START-HIEUSPORT.bat.
- Giai nen ban V4 vao mot thu muc moi, khong giai nen de ghi de len thu muc cu.
- Tu thu muc V3 dang dung, sao chep data\store.json va toan bo noi dung thu muc uploads\ sang thu muc V4.3 tuong ung.
- Neu Windows hoi ghi de data\store.json trong thu muc V4, chon Replace file in the destination. Chi lam viec nay sau khi da dong may chu cu.
- Khong xoa thu muc V3 cho den khi da mo V4, thay du san pham/anh/don hang va kiem tra hoat dong.
- Chay START-HIEUSPORT.bat trong thu muc V4.3 moi; Admin: http://localhost:3000/admin.

CANH BAO BAO MAT
- Tra cuu bang so dien thoai la thiet ke tien loi cho ban local/thu nghiem; nguoi biet so dien thoai co the xem thong tin don. Truoc khi dua len Internet phai them OTP hoac tai khoan khach hang, HTTPS va gioi han tan suat tra cuu.
- Ban hien tai chua tich hop thanh toan online, doi tac van chuyen, ma van don tu dong, hoan tien online hoac email/SMS thong bao.
