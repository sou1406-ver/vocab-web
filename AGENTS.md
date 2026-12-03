<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Quy tắc làm việc

### Phạm vi

- Chỉ làm đúng mục được giao. Không refactor, đổi tên hoặc format file ngoài phạm vi.
- Chỉ đọc file liên quan. Dùng `rg` để tìm, không đọc cả thư mục.
- Không đọc: `node_modules/` (trừ docs Next khi cần), `public/exercises/`, `src/content/books/**/*.json`, `data/generated/`, `package-lock.json`.
- Yêu cầu mơ hồ hoặc đụng schema/migration: dừng lại và hỏi, không tự đoán.

### Kiểm tra

- Trong lúc sửa: chỉ chạy test liên quan (`npx vitest run <file>`) và `npm run typecheck`.
- Lint, format, build chạy một lần ở cuối, trước commit.
- Chỉ chạy E2E khi có đổi UI, và chỉ chạy spec liên quan.
- Test fail: sửa tối đa 2 lần, vẫn fail thì dừng và báo lỗi.

### Báo cáo

- Báo cáo cuối tối đa 10 dòng: file đã đổi, lệnh đã chạy và kết quả, việc còn lại. Không dán lại code hay diff.
- Không tạo file mới trong `docs/superpowers/`. Chỉ cập nhật `docs/implementation/LEARNING-CONTRACTS.md` khi đổi hợp đồng dữ liệu.

### Hợp đồng dữ liệu (không tự ý đổi)

- Giữ nguyên: tên IndexedDB `vocab-learn-v2`, `schemaVersion` của snapshot, ID từ, ID event `sessionId:index`.
- Nhiều quyển: ID từ quyển mới bắt đầu bằng `<bookId>:`; `toeic-600` giữ ID cũ (`legacyWordIds`) và luôn là quyển mặc định. Không đọc catalog toàn cục: lấy quyển qua `activeBook`, `bookById` hoặc `bookOfWord` trong `src/data/catalog.ts`.
- Fingerprint catalog chỉ đổi khi nội dung words/lessons/topics thực sự thay đổi. Thêm dạng bài hoặc UI không được làm đổi catalog/fingerprint.
- Thêm field vào event/question: để optional, validator phải đọc được dữ liệu cũ, kèm test tương thích. Đổi cách chấm thì tăng `scoringVersion`.
- Practice và Match không tăng box, không đổi `dueAt`/`reviewedDay`.
- Gợi ý ô chữ: `hintLimit = floor(số chữ cái × 0.3)`. Vượt hạn mức thì `assisted`.
- Builder nội dung: dọn thư mục output trước khi ghi, không để lại file sinh thừa.

### Thiết kế giao diện

- Giữ bố cục dashboard, các khối Tiến độ, bảng tu luyện và lưới thẻ của bản 387cb76. Mỗi màn một hành động chính, một điểm nhấn.
- Bảng màu ấm: light bg #FAF9F5, surface #F0EEE6, border #E3DFD3, fg #141413, muted #6C6B65; dark bg #262624, surface #1F1E1D, border #3E3E38, fg #FAF9F5, muted #A6A39A. Muted light được làm đậm hơn mã tham chiếu #73726C để đạt AA cả trên surface.
- Một accent cam đất #C96442 (light) / #D97757 (dark), chỉ dùng cho nút chính, tiến độ, bài đang học và chấm đến hạn. Nút chính dùng biến thể cùng tông #B45132 (hover #AC4C30), chữ trắng để đạt ≥4.5:1; cam gốc không dùng làm chữ trên nền sáng. Không dùng tên/logo Claude trong sản phẩm; logo vocab giữ màu cũ.
- Success #4D7C3A / #7FB069 và danger #B3261E / #E46962 chỉ cho đúng/sai/lỗi, luôn có chữ/icon. Prototype /prototype/hanh-trinh giữ nguyên.
- Không eyebrow, tagline/khẩu hiệu, ký tự tô màu trong tiêu đề, font có chân, emoji làm icon.
- Không số trong ô màu, pill/badge trạng thái, chấm màu trước tiêu đề, màu theo chủ đề/nhóm/kỹ năng.
- Danh sách bài giữ dạng thẻ, lưới 3/2/1 theo màn hình và trải kín hàng cuối. Chỉ bài tiếp theo có viền accent. Số bài dùng chữ muted, không nền. Không gradient hay glow trang trí.
- Dùng Be Vietnam Pro và giữ cỡ chữ, khoảng cách, bo góc theo bố cục 387cb76. Từ xem trước ở thẻ bài dùng 13px, phần còn lại giữ thứ bậc của từng màn.
- Thẻ bài có 4 từ xem trước dùng Be Vietnam Pro 13px màu muted. WordDots là dữ liệu: 8px, cách 4px; trạng thái theo thứ tự từ trong sách, có nhãn tổng đã học/đến hạn; không đổi SRS. Tính chung một lần bằng useMemo, hover chỉ dùng CSS.
- Chuyển động 150–200ms chỉ phản hồi, chỉ transform/opacity; tôn trọng prefers-reduced-motion. Mọi luồng dùng được hoàn toàn bằng bàn phím.
- Đối chiếu https://github.com/vercel-labs/web-interface-guidelines và Impeccable audit: focus/focus return, nhãn, tương phản, responsive, trạng thái lỗi/rỗng và kiểm tra render thực tế. Brief người dùng có ưu tiên cao hơn hướng dẫn thẩm mỹ.
- Tương phản chữ ≥4.5:1, viền/icon tương tác ≥3:1; focus outline 2px màu fg offset 2px. Không dùng opacity làm nhạt chữ.
- Chạy được ở 360px, không cuộn ngang; vùng bấm ≥44px. Nút xoá tìm kiếm tự vẽ dùng type="text" + role="searchbox".
- Mỗi phần: test, lint, typecheck, format check, build và E2E desktop/mobile phải pass trước push. Chụp trước/sau light/dark ở 1440 và 390.

### Git

- Làm trực tiếp trên `main` (v2 đã thay v1; bản v1 cũ lưu ở tag `v1-final`).
- Riêng đợt khôi phục giao diện dùng nhánh `ui/restore-refine`. Chỉ merge sau khi người dùng duyệt ảnh.
- Mỗi mục một commit, message tiếng Anh ngắn.
- Không commit `.agents/`, `.claude/`, `test-results/`, `playwright-report/`.
