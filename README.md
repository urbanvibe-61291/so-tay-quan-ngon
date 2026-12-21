# 🍜 Sổ tay quán ngon

Web app nhỏ để lưu lại những quán đã ăn thấy ngon và những quán muốn thử, kèm ghi chú.

## Tính năng
- Lưu quán: tên, trạng thái (đã ăn ngon / muốn thử), loại món, khu vực, địa chỉ, link Google Maps, toạ độ, điểm 1–5 sao, món nên gọi, giá, giờ mở cửa, ghi chú, ảnh.
- Tìm kiếm không dấu, lọc theo trạng thái, loại món, khu vực; sắp xếp theo mới thêm, điểm, tên.
- Bản đồ (OpenStreetMap) hiện các quán có toạ độ. Toạ độ lấy từ link Google Maps dạng dài hoặc nút "Lấy vị trí hiện tại".
- Nút 🎲 "Hôm nay ăn gì?" chọn ngẫu nhiên một quán ngon.
- Nút "Đã thử, ngon!" chuyển quán từ muốn thử sang đã ăn.
- Xuất / nhập file JSON để sao lưu hoặc chuyển máy.
- Giao diện ưu tiên điện thoại, có thể "Thêm vào màn hình chính".

## Dữ liệu
Dữ liệu lưu trong `localStorage` của trình duyệt, chỉ nằm trên máy đang dùng. Nên xuất file sao lưu định kỳ.

## Chạy
Không cần cài đặt. Mở `index.html` bằng trình duyệt, hoặc chạy:

```bash
python3 -m http.server 8000
```

rồi vào http://localhost:8000. Có thể đưa lên GitHub Pages để dùng trên điện thoại.

## Danh sách quán chung (`data/quan.json`)
App tự đọc file `data/quan.json` mỗi lần mở, nên quán thêm vào file này sẽ hiện trên mọi máy. Quán thêm trực tiếp trên app vẫn lưu riêng trên máy đó. Nếu sửa một quán chung trên app, bản sửa chỉ áp dụng cho máy đó.

Mỗi quán là một mục như sau (chỉ `id` và `name` là bắt buộc):

```json
{
  "id": "pho-thin-lo-duc",
  "name": "Phở Thìn Lò Đúc",
  "status": "loved",
  "type": "Phở",
  "area": "Hai Bà Trưng",
  "address": "13 Lò Đúc",
  "maps": "https://maps.app.goo.gl/...",
  "lat": 21.0170,
  "lng": 105.8540,
  "rating": 5,
  "dishes": "Phở tái lăn",
  "price": "70k/bát",
  "hours": "6h–21h",
  "note": "Đông vào buổi sáng",
  "photos": [],
  "addedAt": "2026-12-21"
}
```

`status`: `loved` (đã ăn, ngon) hoặc `wish` (muốn thử). Ảnh có thể để trong thư mục `photos/` và ghi đường dẫn, ví dụ `"photos/pho-thin.jpg"`.

`photoCredit`: ghi nguồn ảnh. Ảnh bìa dẫn link gốc từ trang Google Maps của quán, không chép file vào kho.

## Khi sửa code
Mỗi lần sửa `app.js` hoặc `style.css`, đổi số `?v=` trong `index.html` để trình duyệt không dùng bản cũ lẫn với bản mới.
