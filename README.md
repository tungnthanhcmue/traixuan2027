# Hội trại Xuân Đinh Mùi 2027 – Ký túc xá Trường ĐH Sư phạm TP.HCM

Bộ mã nguồn Frontend (Static Web App) đã được tách chuẩn 3 file để lưu trữ trên **GitHub** và triển khai miễn phí trên **Cloudflare Pages** kèm tên miền riêng, kết nối trực tiếp với cơ sở dữ liệu Google Sheets thông qua **Google Apps Script API (`Code.gs`)**.

## Cấu trúc thư mục

- `index.html`: Khung giao diện HTML5 của toàn bộ cổng thông tin Trại sinh & Ban Tổ chức.
- `style.css`: Toàn bộ định dạng giao diện, hiệu ứng chuyển cảnh và tối ưu hiển thị Mobile Card / Bottom Navigation.
- `app.js`: Toàn bộ nghiệp vụ ứng dụng + Cầu nối HTTP Fetch (`GAS_API_URL`) thay thế `google.script.run` khi chạy trên Cloudflare Pages.
- `_headers`: Cấu hình HTTP Header chuẩn cho Cloudflare Pages.

## 3 bước kết nối nhanh

1. Mở Google Apps Script gắn với file Google Sheets, cập nhật toàn bộ nội dung file `Code.gs` mới, nhấn **Deploy -> New deployment -> Web app** (`Execute as: Me`, `Who has access: Anyone`) và sao chép đường dẫn `https://script.google.com/macros/s/.../exec`.
2. Mở file `app.js`, dán đường dẫn `/exec` vừa sao chép vào hằng số `GAS_API_URL` ở dòng 12 rồi lưu và đẩy (`push`) lên GitHub.
3. Trên Cloudflare Dashboard, vào **Workers & Pages -> Create -> Pages -> Import an existing Git repository**, chọn kho GitHub này (để trống `Build command`, đặt `Build output directory` là `/`) và nhấn **Save and Deploy**.

## Nhật ký cập nhật V6.7
- Đã gỡ bỏ hoàn toàn khung **Xem trước Thẻ Trại Xuân 2027** (giữ nguyên tính năng đăng ký size áo và tải ảnh chân dung lưu Google Drive).
- Bổ sung phân hệ **Nộp báo cáo** (`#pane-reports`):
  - **Admin & Thường trực BTC**: Tạo yêu cầu nộp báo cáo mới (có phần ghi chú hướng dẫn và tải tệp biểu mẫu đính kèm), theo dõi tiến độ nộp của 15 Tiểu trại, mở xem/tải tệp báo cáo trên Google Drive, duyệt & nhận xét, xuất Excel tổng hợp.
  - **Trại trưởng, Trại phó & Thành viên BTC phụ trách trại**: Nộp và cập nhật báo cáo (gồm phần Ghi chú & Tải tệp đính kèm lên Google Drive) cho đúng Tiểu trại mình phụ trách.
  - **Trại sinh**: Ẩn hoàn toàn menu Nộp báo cáo và khóa quyền truy cập ở cả Frontend lẫn Backend.

## Cập nhật V6.8 (Duy trì phiên đăng nhập 30 ngày & Không bị đăng xuất khi F5)
- **Lưu phiên đăng nhập dài hạn 30 ngày (tự động gia hạn trượt)**: Cả Sinh viên (OTP Gmail) lẫn Admin, Thường trực BTC, Thành viên BTC, Trại trưởng, Trại phó khi nhấn **F5 / Tải lại trang**, đóng tab hoặc mở lại trình duyệt đều giữ nguyên trạng thái đăng nhập và mở lại đúng mục đang làm việc, không bị nháy màn hình đăng nhập.
- **Bảo mật chữ ký phiên HMAC-SHA256 & đồng bộ quyền tự động (`resumeSavedSessionGas`)**: Tự động cập nhật quyền/tiểu trại mới nhất từ sheet `Users` & `DataSinhVien`; chỉ tự động đăng xuất khi người dùng bấm nút **Thoát**, hết hạn 30 ngày không hoạt động, hoặc tài khoản bị khóa/đổi mật khẩu trên Google Sheets.

## Cập nhật V6.9 (Giữ nguyên 100% File gốc Ảnh chân dung Thẻ trại sắc nét – Tối đa 15MB)
- **Giữ nguyên 100% chất lượng & độ phân giải file ảnh gốc (Không nén / Không thu nhỏ)**: Loại bỏ hoàn toàn bước vẽ lại và nén giảm chất lượng qua Canvas; hệ thống đọc nguyên vẹn dữ liệu byte gốc của file ảnh chân dung từ điện thoại/máy ảnh (`.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.heif`, `.tiff`, `.bmp`) với dung lượng tối đa **15MB** và lưu nguyên bản vào thư mục Google Drive `AnhChanDung_TheTrai_HoiTraiXuan2027` theo từng Tiểu trại.
- **Tải trực tiếp File ảnh gốc sắc nét để in Thẻ trại & Hiển thị mượt**: Bổ sung nút **Tải file ảnh gốc** và **Mở trên Drive** trong hộp thoại xem ảnh chân dung cùng 2 cột link xem/tải trực tiếp file gốc khi xuất Excel cho đội in thẻ, đồng thời dùng ảnh thu nhỏ nhẹ của Drive trên bảng danh sách để trang web vẫn cuộn nhanh trên 4G.

## Cập nhật V7.5 – Sửa lỗi Phân công Lịch trực BTC & Tách Tab `Lịch trực BTC` riêng biệt

1. **Tách `Lịch trực BTC` thành Tab độc lập trên thanh menu chính**:
   - Đưa **`Lịch trực BTC`** ra làm một Tab chính riêng biệt ngay dưới mục `Ban tổ chức` (kèm huy hiệu đếm số ca trực theo thời gian thực và tự động giữ đúng tab khi nhấn `F5`).
   - Trả tab **`Ban tổ chức`** về đúng 3 mục gọn gàng: `1. Phân công BTC`, `2. Kinh phí Hội trại`, `3. In Nghị định 30 & Bằng khen`.
   - Phân quyền: **Admin** và **Thường trực BTC** có toàn quyền tạo/sửa/xóa ca trực, khởi tạo khung trực mẫu `30/12 – 01/01`, cấu hình Trigger tự động nhắc Gmail trước 01 ngày và phát lệnh gửi nhắc ngay; **Thành viên BTC** xem lịch trực toàn đoàn và lọc riêng `Ca trực của tôi`.
2. **Sửa triệt để lỗi Phân công Lịch trực BTC không hoạt động**:
   - Khắc phục dứt điểm lỗi thiếu hàm tiện ích toàn cục (`toggleEl`, `stripVN`) và thứ tự khởi chạy `bootApp()` khiến màn hình Lịch trực BTC và hộp thoại `+ Thêm ca trực BTC` không phản hồi ở bản trước.
   - Bổ sung bộ đếm trực tiếp `Đã chọn: X người trực`, nút `Chọn đang lọc / Bỏ chọn`, tự động tích chọn khi bấm chọn `Trưởng ca`, và tự động ghi nhận người trực nhập tay ở ô `+ Thêm nhanh người trực` khi bấm `Lưu ca trực`.
3. **Lưu ý khi cập nhật `Code.gs` trên Google Apps Script**:
   - Sau khi dán `Code.gs` mới vào trình biên tập Apps Script và bấm **Lưu (`Ctrl + S`)**, hãy vào **Triển khai (Deploy) → Quản lý triển khai (Manage deployments) → Bấm biểu tượng cây bút (Chỉnh sửa) → Phiên bản: chọn "Phiên bản mới (New version)" → Triển khai** để đường dẫn API `/exec` nhận đầy đủ các hàm lưu Lịch trực BTC mới (không bị đổi URL API).

## Cập nhật V7.0 – Chức năng Duyệt Ảnh chân dung làm Thẻ trại
- **Phân quyền duyệt ảnh thẻ nghiêm ngặt (cả giao diện Web App & Backend `Code.gs`)**:
  - **Admin & Thường trực BTC**: Xem và duyệt ảnh thẻ (Duyệt đạt / Yêu cầu tải lại / Duyệt hàng loạt) cho **toàn bộ 15 Tiểu trại (`TT01` – `TT15`)**.
  - **Thành viên BTC, Trại trưởng, Trại phó**: Xem và duyệt ảnh thẻ **trong đúng phạm vi Tiểu trại mình phụ trách**.
  - **Trại sinh**: Không hiển thị menu duyệt; xem trực tiếp trạng thái duyệt ảnh của cá nhân (`Chờ duyệt`, `Đã duyệt`, `Yêu cầu tải lại` kèm lý do) tại mục **Đăng ký size áo - Thẻ trại** và được mở khóa tải lại ảnh mới ngay khi cần chỉnh sửa.
- **Lưu vết trên Google Sheets (`DangKySizeAo` & `DangKyTrai`)**: Tự động bổ sung 4 cột `TrangThaiDuyetAnh`, `NguoiDuyetAnh`, `ThoiGianDuyetAnh`, `GhiChuDuyetAnh` và xuất Excel riêng sheet `AnhThe_DaDuyet_InThe` kèm link tải trực tiếp file ảnh gốc sắc nét (tối đa 15MB) để in thẻ.

## Cập nhật V7.1 – Cột Dung lượng ảnh (300KB – 15MB) & Gửi Mail Đã duyệt / Từ chối Ảnh chân dung
- **Kiểm soát dung lượng file ảnh gốc từ `300KB` đến `15MB`**: Chặn chặt chẽ ở cả giao diện (`app.js`) lẫn máy chủ (`Code.gs`) đối với ảnh bị nén mờ dưới `300KB` hoặc vượt quá `15MB`, đảm bảo 100% file ảnh chân dung in Thẻ trại sắc nét.
- **Cột `Dung lượng ảnh` (`DungLuongAnhKB`) & Tự động đo dung lượng từ Google Drive**: Hiển thị trực tiếp dung lượng thực tế (`KB` / `MB`, kèm cảnh báo cam nếu ảnh cũ `< 300KB`) tại bảng **Đăng ký size áo - Thẻ trại**, trên từng thẻ ảnh ở mục **Duyệt ảnh thẻ trại**, trong hộp thoại xem chi tiết ảnh, trên phiếu cá nhân của Trại sinh và trong file Xuất Excel; tự động đo bổ sung dung lượng từ Google Drive cho các ảnh đã tải lên từ phiên bản trước (`syncPortraitFileSizesFromDriveGas`).
- **Gửi Email thông báo Đã duyệt hoặc Từ chối Ảnh chân dung (đề nghị cập nhật lại)** (`sendPortraitReviewEmailsGas`): Mở cho **Admin & Thường trực BTC** (toàn bộ 15 Tiểu trại) và **Thành viên BTC, Trại trưởng, Trại phó** (Tiểu trại mình phụ trách) với 3 chế độ tiện lợi: tự động gửi ngay khi bấm Từ chối / Duyệt, gửi lẻ 1 chạm trên từng hồ sơ, hoặc gửi hàng loạt theo nhóm kết quả kèm lưu vết vào `NhatKyMail`, `DangKySizeAo` và `DangKyTrai`.

## Cập nhật V7.2 (Từ chối đồng loạt & Duyệt ảnh siêu tốc không trễ)
- **Từ chối đồng loạt ảnh chân dung không đạt**: Tích chọn nhiều thẻ, bấm chọn nhanh `⚡ Chọn < 300KB` hoặc `✕ Từ chối loạt lọc`, nhập lý do chung và gửi đồng loạt Email đề nghị Trại sinh cập nhật lại ảnh chuẩn `300KB – 15MB`.
- **Duyệt ảnh siêu tốc 0ms (chống treo/lag)**: Thumbnail lưới `=w400` giải mã bất đồng bộ nhẹ hơn 15 lần, vá trực tiếp từng thẻ DOM không tải lại lưới ảnh, hàng đợi đồng bộ nền không khóa nút bấm và API `fastDelta` ghi trực tiếp ô Sheet trong ~0.4 giây.

## Cập nhật V7.3 (Sửa lỗi Tạo yêu cầu Báo cáo & Bổ sung Lịch trực Ban Tổ chức + Tự động nhắc Mail trước 1 ngày)
- **Sửa triệt để lỗi tạo/sửa/xóa Yêu cầu nộp báo cáo mới (`Code.gs` & `index.html`, `app.js`)**:
  - Khắc phục lỗi gọi nhầm hàm chưa định nghĩa `writeTableObjects_` trong `saveReportRequestGas`, `deleteReportRequestGas`, `submitCampReportGas`, `reviewCampReportGas` sang hàm chuẩn `writeSheetObjects_` kèm cố định định dạng văn bản cho cột `HanNop` (`YYYY-MM-DDTHH:mm`) và sửa lỗi truyền khóa tìm kiếm `debouncedUiSearch('reports', renderReportsModule)`.
- **Phân hệ mới `2. Lịch trực BTC` trong mục `Ban tổ chức` (`#pane-budget`, sheet `LichTrucBTC`)**:
  - **Admin & Thường trực BTC**: Tạo/sửa/xóa ca trực, khởi tạo nhanh 06 ca trực mẫu bám sát chương trình Hội trại Xuân (30/12/2026 – 01/01/2027), tích chọn nhiều thành viên BTC trực chung 1 ca (tự động điền SĐT & Gmail từ dữ liệu hệ thống), xuất Excel Lịch trực BTC.
  - **Thành viên BTC**: Theo dõi toàn bộ Lịch trực Ban Tổ chức và bấm lọc nhanh **Ca trực của tôi**.
  - **Tự động gửi Email nhắc hẹn trước 1 ngày**: Cài đặt Bộ hẹn giờ Google Apps Script (`autoSendBtcDutyReminderEmailsTrigger`) chạy hàng ngày theo khung giờ chọn trên Web App kết hợp cơ chế quét dự phòng thông minh chống bỏ sót và chống gửi trùng (`NgayDaNhacTuDong`).

### Cập nhật V7.4 – Nộp báo cáo linh hoạt qua File tải lên và/hoặc Link trực tuyến (Không bắt buộc)
- Bổ sung trường lưu trữ độc lập `LinkNopNgoai` trên bảng `NopBaoCao` (tự động nâng cấp cột trên Google Sheets, tương thích ngược 100% với bài nộp cũ).
- Cho phép Trại trưởng, Trại phó, Thành viên BTC phụ trách trại nộp báo cáo qua **Tệp tải lên (tối đa 15MB)**, qua **Link trực tuyến (Google Drive, Docs, Sheets, Canva, OneDrive... – không bắt buộc)**, hoặc gửi **đồng thời cả Tệp lẫn Link** mà không ghi đè nhau.
- Hiển thị trực quan nút mở Tệp và nút mở Link trên thẻ Tiểu trại, bảng điều phối 15 Tiểu trại của BTC, hộp thoại duyệt nhận xét và file xuất Excel tổng hợp.

### Cập nhật V7.6 – Tối ưu hóa Tốc độ Lưu dữ liệu Siêu tốc (Optimistic UI 0ms & Fast-Delta Sync)
- **Phản hồi giao diện 0ms (Optimistic UI) & Hàng đợi lưu nền thông minh**: Bấm **Lưu** tại các phân hệ (Cấu hình, Lịch trình, Điểm danh, Chấm điểm, Kéo co, Bốc thăm, Kinh phí, Phân công, Kho Sinh viên, Lịch trực BTC, Yêu cầu báo cáo, Nộp báo cáo qua Link/Ghi chú, Duyệt báo cáo, Chọn Size áo) cập nhật ngay lập tức trên giao diện và lưu đệm tức thì vào trình duyệt (nhấn `F5` ngay sau khi bấm Lưu vẫn giữ nguyên 100% dữ liệu).
- **Đồng bộ Delta siêu nhẹ trên `Code.gs` (`_fastAck` & `fastDelta`)**: Loại bỏ bước đọc lại toàn bộ 20 bảng Google Sheets sau mỗi lần bấm Lưu; chỉ ghi đúng dòng/bảng thay đổi (`_attDelta` cho Điểm danh, `_studentUpserts` cho Sinh viên, ghi đơn dòng cho Đăng ký Trại & Size áo, nạp lười bảng tra cứu trong Lịch trực BTC, đẩy file Drive không giữ khóa `ScriptLock`), giúp giảm 75%–90% thời gian xử lý của Google Apps Script.

## Điểm mới nổi bật ở Phiên bản V7.7 (Thông báo Web App & Thông báo đẩy Trình duyệt Đẹp mắt)

1. **Trung tâm Thông báo Hội trại thời gian thực (`ThongBaoWeb` + Chuông Header + Ngăn trượt + Tab Bảng tin)**:
   - **Admin & Thường trực BTC**: Phát hành thông báo toàn Hội trại (`15 Tiểu trại`) hoặc chọn riêng nhóm đối tượng (`Tất cả`, `Trại sinh`, `BTC & Trại trưởng/Trại phó`, `Chỉ BTC`) và từng Tiểu trại; hỗ trợ **Ghim băng thông báo nổi bật đầu trang**, **Hộp thoại Spotlight Popup** và **Đẩy thông báo lên Trình duyệt**.
   - **Thành viên BTC phụ trách trại & Trại trưởng**: Phát hành thông báo nội bộ cho đúng Tiểu trại mình phụ trách, tích hợp 6 mẫu soạn nhanh 1 chạm, xem trước trực tiếp (Live Preview) và lưu tức thì `0ms` (`fastDelta`).
2. **Thông báo hiện trên Trình duyệt đẹp mắt (Native Browser Notification + Thẻ nổi Glassmorphic)**:
   - Tích hợp chuẩn HTML5 `Notification` API kèm biểu tượng **Hoa Mai Xuân 2027** sắc nét trên khay thông báo Windows / macOS / Android, bấm vào thông báo tự mở đúng mục cần thực hiện trên Web App.
   - Đi kèm **Thẻ thông báo nổi Glassmorphic** góc trên phải màn hình, thanh đếm ngược thời gian mượt mà và âm báo chuông Xuân nhẹ nhàng (tùy chọn bật/tắt), đảm bảo hiển thị sang trọng trên 100% thiết bị kể cả iOS Safari & trình duyệt trong Zalo.

## 💻 Phiên bản V7.8.1 – Bộ Cài đặt Trực tiếp lên Máy tính (Desktop App & PWA Unicode)

- **Bộ Tool Cài đặt Trực tiếp cho Máy tính (`HoiTraiXuan2027-BoCaiDat-MayTinh-PC.zip`)**:
  - `CaiDat_HoiTraiXuan2027_PC.bat`: Sử dụng giao tiếp **Win32 Unicode `IShellLinkW` (`UTF-16LE`)** tạo biểu tượng **`Hội trại Xuân 2027 - KTX HCMUE`** kèm icon Hoa Mai 2027 (`HoiTraiXuan2027.ico`) ngoài Màn hình chính (Desktop) & Start Menu, tương thích 100% trên cả Windows ngôn ngữ Tiếng Anh (`Windows-1252`) lẫn Tiếng Việt mà không bao giờ lỗi dấu `?` trong tên Shortcut, đồng thời hoạt động kể cả khi bấm chạy trực tiếp trong cửa sổ nén ZIP.
  - `ChayNgay_KhongCanCai_Portable.bat`: Mở ngay cửa sổ phần mềm không cần cài đặt.
  - `GoCaiDat_Uninstall.bat`: Gỡ cài đặt sạch sẽ trong 1 chạm.
  - `CaiDat_macOS.command`: Tự động đóng gói ứng dụng `Hội trại Xuân 2027.app` cho macOS.
- **Tích hợp Công cụ Cài App Máy tính ngay trên Web App (`https://traixuan.ktxhcmue.com`)**:
  - Chuẩn **Desktop & Mobile PWA** (`manifest.webmanifest`, `sw.js` Network-First, `icons/`).
  - Nút **"💻 Cài đặt PC" / "Cài App PC"** ngay tại màn hình Đăng nhập và Thanh Header.
