# Audit giao diện — 2026-12-03

Mốc khảo sát: `5b200d6`, sau nền tảng, palette và ba màn chính. Danh sách này được commit trước khi sửa phần 4. Đối chiếu brief người dùng, [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) và [Impeccable audit](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/reference/audit.md). Brief đen trắng của người dùng có ưu tiên cao hơn sở thích của các bộ hướng dẫn. Logo tiếp tục giữ màu cam nguyên bản theo chốt sau cùng.

Ảnh trước: `outputs/redesign/part-3` trong thư mục công việc của chat, light/dark, 1440/390px. Axe và kiểm tra không tràn ngang đã pass cho các trang công khai trong phần 3. Đây là audit cấu trúc và tính nhất quán, không tuyên bố mọi trạng thái tài khoản đã được kiểm chứng.

| Màn / thành phần                   | Vị trí                                                                                                        | Vi phạm đã xác nhận                                                                           | Cách sửa                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Điều hướng chung                   | `src/app/Shell.tsx`                                                                                           | Caption in hoa, chấm ở mục đang chọn, khẩu hiệu footer; sidebar như một thẻ nổi               | Bỏ caption/chấm/khẩu hiệu, dùng điều hướng phẳng và giữ đường tới Tiến độ                                              |
| Trạng thái chung                   | `src/shared/ui.tsx`, `src/components/react-bits/StatusMark.tsx`                                               | Nhãn trạng thái và POS còn có nền/bo góc; SVG trạng thái dùng hình vẽ riêng thay vì bộ Lucide | Trạng thái/POS thành chữ thường, trạng thái lưu/đúng/sai dùng Lucide với chữ đi kèm                                    |
| Màn học phụ thuộc thành phần chung | `src/features/Study.tsx`                                                                                      | Nhãn nhỏ in hoa lặp lại nội dung câu hỏi; POS có nền                                          | Bỏ nhãn lặp, giữ từ cần trả lời và hướng dẫn chính; bỏ nền POS                                                         |
| Tiến độ                            | `src/features/Progress.tsx`                                                                                   | Eyebrow, khẩu hiệu, dấu chấm nhấn; ba ô thống kê lớn, khung từng nhóm bài và kỹ năng          | Tiêu đề Tiến độ; số liệu dạng dòng, biểu đồ dữ liệu giữ nguyên; các nhóm cách nhau bằng khoảng trắng/kẻ mảnh           |
| Bảng tu luyện                      | `src/features/Leaderboard.tsx`                                                                                | Eyebrow/khẩu hiệu; podium và danh sách 12 cảnh giới như các thẻ, số hạng trong ô              | Danh sách hàng cho top 3, bảng chi tiết và cảnh giới; giữ hoa văn avatar xám để phân cấp                               |
| Thư viện                           | `src/features/Library.tsx`                                                                                    | Chấm nhấn trong tiêu đề, card từng từ và nhãn bài in hoa; IPA chưa thống nhất font            | Danh sách từ có kẻ mảnh; nghĩa/trạng thái thành chữ, IPA JetBrains Mono; giữ tìm/lọc/phân trang và dialog/drawer       |
| Kiến thức                          | `src/app/knowledge/page.tsx`, `[slug]/page.tsx`                                                               | Eyebrow/tagline/badge; một card bài viết cùng một ô phụ tạo lưới lẻ; class font-serif         | Danh sách bài đọc; thông tin thời lượng/số từ trên một dòng; hướng dẫn đọc thành đoạn thường; giữ toàn bộ nội dung MDX |
| Gốc từ và các trang liên quan      | `src/components/RootsExplorer.tsx`, `RootWordCard.tsx`, `src/app/roots`, `affixes`, `particles`, `core-words` | Card mỗi mục, nhãn trang in hoa, chip nguồn như badge                                         | Các mục dạng dòng; phân tích từ và họ từ dùng section/kẻ mảnh, nguồn sách là chữ; giữ tìm không dấu, lọc, link và quiz |
| Cài đặt                            | `src/features/Settings.tsx`                                                                                   | Tiêu đề dạng khẩu hiệu; nhiều panel bo góc nổi bật; nhãn nhập dữ liệu in hoa                  | Tiêu đề Cài đặt; các section phẳng, nhóm form rõ; giữ xác nhận khôi phục/xem trước và mọi thao tác dữ liệu             |
| Admin                              | `src/features/AdminTools.tsx`, `AdminContent.tsx`, `ContentReviewTools.tsx`                                   | Eyebrow; khung cho từng nhóm, preset/cảnh giới như thẻ; badge chỉnh sửa                       | Tab/dòng và section phẳng, trạng thái sửa/ẩn là chữ; giữ quyền reviewer và hành vi Firestore                           |

## Phạm vi kiểm chứng

- Kiểm tra lại focus 2px/offset 2px, bàn phím, vùng bấm 44px, light/dark, không cuộn ngang ở mobile và axe cho các màn đã sửa.
- Giữ nguyên SRS, ID, luật hai kỹ năng/gợi ý, dữ liệu học và quyền/rules Firestore.
- `/prototype/hanh-trinh` cùng ảnh/palette riêng nằm ngoài phạm vi thay giao diện.
- Admin thực sự cần claim reviewer: ảnh route khi chưa đăng nhập chỉ chứng minh trang chặn quyền. Công cụ bên trong được soát code; không thêm đường tắt quyền vào ứng dụng để chụp ảnh.
- Kết quả và ảnh sau được ghi khi hoàn tất các màn; không đánh dấu đạt chỉ dựa trên việc đã sửa CSS.

## Kết quả phần 4

- Đã sửa từng màn trong bảng bằng commit riêng; giữ logo cam và prototype.
- Ảnh sau: `outputs/redesign/part-4`, đủ light/dark × 1440/390px. Đã xem ảnh thư viện, gốc từ, kiến thức, cài đặt và cảnh giới; sửa thêm viền tối quá sáng và vị trí nhãn cảnh giới từ ảnh.
- Typecheck, lint, Prettier và production build webpack pass; fingerprint vẫn `6beb23bf2d67`.
- 38 unit test liên quan màn và dữ liệu pass; 16 test ô chữ/phím tắt pass.
- E2E các màn: 55 pass, 3 bỏ qua theo thiết bị ở lượt đầu; 4 lỗi đã sửa, nhóm 14 ca chạy lại có 12 pass / 2 bỏ qua. Lượt kiểm tra palette/axe cuối có 4/4 pass trên Chromium.
- Log CI người dùng gửi trùng hai lỗi drawer mobile. Đã dùng selector drawer, chờ drawer vào vị trí trước khi bấm và tắt chuyển động Vaul khi yêu cầu giảm chuyển động. Hai ca flaky được sửa bằng chờ hoàn tất lưu trước phím H và khôi phục caret trong layout effect thay vì frame kế tiếp. Chạy 3 spec liên quan lặp 3 lần trên Chromium: **54/54 pass, không retry**.
- Admin bên trong vẫn chỉ được soát code do chưa có phiên reviewer; không thay quyền hoặc Firestore rules để kiểm chứng.
