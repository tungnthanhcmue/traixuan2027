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
