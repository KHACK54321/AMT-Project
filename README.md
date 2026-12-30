# Ôn Tin 12 — Cuối học kì 1 (AMT-Project)

Ứng dụng web tĩnh (HTML + CSS + JavaScript thuần, không cần bước build) hỗ trợ học sinh lớp 12 ôn thi **Cuối học kì 1 môn Tin học** (Bài 6 – Bài 11), tối ưu cho cả **máy tính (PC)** và **điện thoại (PE/Mobile)**.

Truy cập trực tiếp: <https://khack54321.github.io/AMT-Project/>

## Nội dung & cấu trúc bài học (Bài 6 – Bài 11)

| Bài | Nội dung trọng tâm | Trắc nghiệm | Đúng / Sai (4 ý) | Thực hành HTML |
|:---:|:---|:---:|:---:|:---:|
| Bài 6 | Giao tiếp & ứng xử trong không gian mạng, QĐ 874, phòng tránh tin giả & lừa đảo | 24 | 4 | — |
| Bài 7 | HTML, thẻ đôi/thẻ đơn, block/inline, cây phần tử DOM, cấu trúc trang web | 24 | 4 | 2 |
| Bài 8 | Định dạng văn bản, bảng thuộc tính CSS `style`, mã màu, tính kế thừa | 24 | 4 | 2 |
| Bài 9 | Danh sách (`ol`, `ul`, `dl`), bảng (`caption`, `thead/tbody/tfoot`, `rowspan`/`colspan`) | 24 | 4 | 3 |
| Bài 10 | Tạo liên kết (`href`, đường dẫn tương đối `../`, `../../`, `trang.html#id`, `mailto:`, `tel:`, `target="_blank"`) | 24 | 4 | 2 |
| Bài 11 | Đa phương tiện (`<img>` giữ tỉ lệ, `<video>`, `<audio>`, `loop`, `poster`) và `<iframe>` + `target` | 24 | 4 | 3 |
| **Tổng** | **6 bài trọng tâm Cuối học kì 1** | **144 câu** | **24 câu (96 ý)** | **12 bài** |

## Cấu trúc đề thi thử 45 phút (thang 10 điểm)
- **Thời gian:** 45 phút, tự động nộp bài khi hết giờ.
- **Phần I (6,0 điểm):** 24 câu trắc nghiệm nhiều lựa chọn (0,25 điểm/câu), lấy ngẫu nhiên đều **4 câu/bài × 6 bài**.
- **Phần II (4,0 điểm):** 4 câu Đúng/Sai từ 4 bài khác nhau, mỗi câu gồm **4 ý a, b, c, d** (thang điểm chuẩn: đúng 1 ý = 0,1đ · 2 ý = 0,25đ · 3 ý = 0,5đ · 4 ý = 1,0đ).
- Toàn bộ câu sai sau khi nộp bài tự động lưu vào mục **Câu làm sai** để ôn dứt điểm.

## Tính năng nổi bật
- **Theo dõi số người đang xem (Realtime) & tổng lượt xem:**
  - Mặc định chạy ngay không cần đăng ký qua **MQTT 3.1.1 over WSS** (broker công khai EMQX / HiveMQ có Last Will tự gỡ khi đóng tab + đồng bộ tab cục bộ qua `BroadcastChannel`).
  - Tổng lượt xem đếm qua API miễn phí **Abacus** (mỗi phiên truy cập cộng 1 lượt, có lưu cache offline).
- **4 chế độ giao diện & tùy chỉnh cỡ chữ:** Sáng, Tối, Dịu mắt (Sepia), Theo hệ thống + cỡ chữ Nhỏ / Vừa / Lớn, áp dụng tức thì không mất bài thi đang làm.
- **Tối ưu PC & Điện thoại (PE):**
  - PC: thanh bên có thể thu gọn, phím tắt `Tab` / `Ctrl+Enter` trong khung HTML, `Esc` đóng hộp thoại.
  - PE/Mobile: thanh điều hướng dưới cùng hỗ trợ vùng an toàn (`safe-area`), bảng câu hỏi thi dạng drawer, nút câu Đúng/Sai xếp dọc dễ chạm, khung thực hành HTML chia 3 tab (**Đề bài / Viết code / Xem trước**) kèm thanh chèn nhanh thẻ HTML.
- **Tìm kiếm nhanh câu hỏi** theo từ khoá hoặc tên thẻ HTML ngay trong mục Luyện trắc nghiệm.
- **Sao lưu / Khôi phục tiến độ** bằng tệp `.json` (dữ liệu lưu cục bộ trên trình duyệt).

## Tùy chọn nâng cấp Firebase Realtime Database cho bộ đếm online
Nếu sau này muốn dùng database riêng ổn định 100%, bạn chỉ cần 3 bước:
1. Tạo một project miễn phí trên [Firebase Console](https://console.firebase.google.com/) → bật **Realtime Database** (chế độ test hoặc rule cho phép đọc/ghi nhánh `/presence`).
2. Sao chép đường dẫn database (dạng `https://ten-project-default-rtdb.asia-southeast1.firebasedatabase.app`).
3. Dán vào trường `firebaseDatabaseUrl` trong tệp `js/presence.js` rồi commit & push lên GitHub Pages — ứng dụng sẽ tự động chuyển sang dùng Firebase.
