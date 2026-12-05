# Tỷ lệ từ mới và từ cũ trên Hôm nay

Mô phỏng bằng catalog TOEIC và các reducer của app với snapshot trống lúc 10:00 ngày 05/12/2026, giờ Việt Nam. Hoàn tất hai lượt trong ngày và mở lượt thứ ba lúc 10:00 hôm sau. Ca chính trả lời đúng hết. Passage đi kèm sách đang draft. Mỗi nghĩa tính là một câu, hạn mức ôn xen tính theo mục từ.

| Lượt         | Trước                     | Câu mới/cũ | Sau             | Câu mới/cũ |
| ------------ | ------------------------- | ---------: | --------------- | ---------: |
| 1, ngày đầu  | Học 5 từ                  |        5/0 | Học 10 từ       |       12/0 |
| 2, cùng ngày | Học 5 từ                  |        7/0 | Học 10 từ       |       10/0 |
| 3, hôm sau   | Bắt đầu tự chuyển sang ôn |       0/12 | Chọn Học từ mới |       10/2 |

Hai câu tăng thêm so với số từ ở lượt 2 trước sửa và lượt 1 sau sửa đến từ hai nghĩa bổ sung của `establish`. Trong ca chính, hai lượt cùng ngày chưa tái hiện từ cũ chen vào. Hôm sau tái hiện việc định học mới nhưng gặp cả lượt từ cũ.

**Nguồn 12 câu cũ.** `Today.begin()` mở lượt ôn với `abide by`, `agreement`, `assurance`, `cancellation`, `determine`, `engage`, `establish` (3 nghĩa), `obligate`, `party` và `provision`. Hai câu cũ sau sửa là `abide by` và `agreement`, theo thứ tự đến hạn. Hai câu ôn xen được ghi dưới mode `practice` và giữ nguyên lịch ôn.

**Kiểm tra riêng các nguồn khác.** Với passage bài 1 đã duyệt và lô loại `abide by`, test đỏ thấy hai `passage-question` vẫn trỏ `abide-by-1`. Bộ lọc mới bỏ hai câu đó. Ca chính không sinh sense repair. Ca phụ cố tình sai ở lượt 1 cho phép từ sai làm một câu ôn xen ở lượt 2.

Hạn mức là `floor(số từ mới / 4)`, tức 10 từ cho tối đa 2 câu cũ. Học từ mới luôn mở lượt học. Khi có cả hai lựa chọn, Học từ mới đứng trước nếu có tối đa 10 từ đến hạn. Lượt ôn mở từ Today giới hạn 15 câu, kể cả ngữ cảnh.
