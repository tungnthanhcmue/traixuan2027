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
