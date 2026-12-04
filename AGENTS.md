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

Rút từ taste-skill (Leonxlnx/taste-skill) và các lần quét impeccable, chỉnh cho app học (không phải trang marketing).

- Navy + ngọc lam, sidebar navy cả 2 theme, accent chỉ cho hành động/tiến độ. Dùng `/lessons` làm chuẩn giao diện toàn app với tiêu đề Be Vietnam Pro, hàng bài có số màu muted và WordDots. Giữ bố cục dashboard, Ctrl+K và passages. Màu khung cảnh giới giữ tông đất, độ bão hoà thấp (ngọc, bạc, vàng, lửa).
- Không gradient, không bóng đổ mờ khi đứng yên, không quầng sáng (glow), không kính mờ (backdrop blur). Cần nhấn thì dùng nền đặc, viền đặc hoặc vòng spread không mờ. Bóng chỉ dùng khi hover hoặc với lớp nổi (dialog, menu).
- Chữ: tiêu đề tối đa 2 dòng ở mọi cỡ màn hình. Đoạn văn dài giới hạn khoảng 38em (45–75 ký tự/dòng; `ch` của phông này rộng nên 70ch vẫn quá dài). Không dùng chữ đơn cách ngoài code.
- Tương phản: đạt WCAG AA (axe trong E2E). Không giảm `opacity` cho chữ để làm nhạt; dùng `var(--muted)`.
- Chuyển động: chỉ `transform`/`opacity`, luôn có `prefers-reduced-motion`. Màn học giữ yên để tập trung; không thêm animation cho đủ số lượng.
- Bố cục: chạy được ở 360px, không cuộn ngang. Vùng bấm tối thiểu 44px. Ô tìm kiếm tự vẽ nút xoá thì dùng `type="text"` + `role="searchbox"` để không trùng nút của trình duyệt.
- Dùng tiêu đề mô tả nội dung. Bỏ eyebrow in hoa, tagline, chấm tô màu ở tiêu đề và ô số bài theo màu chủ đề. Chỉ chạy taste-skill đầy đủ cho trang giới thiệu/marketing riêng nếu có.
- Kiểm tra: chụp màn hình sáng và tối ở 1440 và 390 trước khi commit đổi giao diện.

### Bắt buộc dùng skill

- Mỗi lượt làm việc trong repo phải chọn và áp dụng ít nhất một skill phù hợp. Nêu tên skill ở cập nhật đầu, đọc `SKILL.md` trước khi triển khai và ghi ngắn gọn skill đã áp dụng trong báo cáo cuối.
- Ưu tiên skill đã cài. Nếu skill phù hợp chưa được cài, đọc `SKILL.md` từ repo chính thức hoặc chọn một skill phù hợp khác có thể đọc được.

- Dùng [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) khi cần chọn bố cục, phân cấp chữ hoặc cách hiển thị trên nhiều kích thước màn hình.
- Dùng [Impeccable](https://github.com/pbakaus/impeccable) để rà giao diện đã chạy, gồm khoảng cách, tương phản, thao tác bàn phím và tràn ngang.
- Dùng [shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) khi thêm, chỉnh hoặc rà component shadcn hay registry. Ưu tiên component và token sẵn có của app.
- Dùng [Animate UI](https://github.com/imskyleen/animate-ui/tree/main/skills/animate-ui) khi thiết kế hoặc rà chuyển động. Tuân thủ quy tắc `prefers-reduced-motion` và các giới hạn chuyển động của repo.
- Dùng [Taste Skill](https://github.com/Leonxlnx/taste-skill/tree/main/skills/taste-skill) (`design-taste-frontend`) để tham khảo phân cấp thị giác, khoảng cách và bước kiểm tra trên trình duyệt. Áp dụng quy trình đầy đủ cho trang giới thiệu hoặc marketing riêng.
- Dùng [Superpowers](https://github.com/obra/superpowers) để tìm nguyên nhân lỗi, thiết kế test hồi quy và kiểm tra bản sửa khi công việc cần đến.
- Dùng [Ponytail](https://github.com/DietrichGebert/ponytail) để ưu tiên component, token và logic sẵn có, giảm code mới trong phạm vi yêu cầu.

Luôn ưu tiên yêu cầu của người dùng, phạm vi thay đổi và hợp đồng dữ liệu của repo.

### Git

- Làm trực tiếp trên `main` (v2 đã thay v1; bản v1 cũ lưu ở tag `v1-final`).
- Mỗi mục một commit, message tiếng Anh ngắn.
- Không commit `.agents/`, `.claude/`, `test-results/`, `playwright-report/`.
