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
