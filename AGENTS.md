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

- Bảng màu nằm ở `public/theme-tokens.css`: mận (chữ, sidebar cả 2 theme), cam san hô (nút chính), xanh nhạt (khối hôm nay, bài đang học), vàng chanh (từ đang học, mục đang mở), xanh ngọc (cảnh giới), cam mơ (chuỗi ngày). Mỗi trang có khối màu riêng trong `src/shared/identity.css`; màn học để nền yên. Icon chỉ lấy từ `src/shared/icons.tsx`, không thêm thư viện icon. Dùng `/lessons` làm chuẩn giao diện toàn app với tiêu đề Be Vietnam Pro, hàng bài có số màu muted và WordDots. Giữ bố cục dashboard, Ctrl+K và passages. Mỗi cảnh giới có một khung vẽ riêng trong `RealmOrnament.tsx`; chỉ cảnh giới cao nhất có vương miện.
- Không gradient, không bóng đổ mờ khi đứng yên, không quầng sáng (glow), không kính mờ (backdrop blur). Cần nhấn thì dùng nền đặc, viền đặc hoặc vòng spread không mờ. Bóng chỉ dùng khi hover hoặc với lớp nổi (dialog, menu).
- Chữ: tiêu đề tối đa 2 dòng ở mọi cỡ màn hình. Đoạn văn dài giới hạn khoảng 38em (45–75 ký tự/dòng; `ch` của phông này rộng nên 70ch vẫn quá dài). Không dùng chữ đơn cách ngoài code.
- Tương phản: đạt WCAG AA (axe trong E2E). Không giảm `opacity` cho chữ để làm nhạt; dùng `var(--muted)`.
- Chuyển động: chỉ `transform`/`opacity`, luôn có `prefers-reduced-motion`. Màn học giữ yên để tập trung; không thêm animation cho đủ số lượng.
- Bố cục: chạy được ở 360px, không cuộn ngang. Vùng bấm tối thiểu 44px. Ô tìm kiếm tự vẽ nút xoá thì dùng `type="text"` + `role="searchbox"` để không trùng nút của trình duyệt.
- Dùng tiêu đề mô tả nội dung. Bỏ eyebrow in hoa, tagline, chấm tô màu ở tiêu đề và ô số bài theo màu chủ đề. Chỉ chạy taste-skill đầy đủ cho trang giới thiệu/marketing riêng nếu có.
- Dùng thang chữ chung: số chính 48px/500, tối đa một điểm nhấn số mỗi trang; tiêu đề 26px/500, tracking −0,02em; tiêu đề mục 15px/500; nội dung 14px; thông tin phụ 12px màu muted. Số dùng tabular-nums.
- Ba tầng nền: `bg`, `surface`, `surface-emphasis` (accent-soft). Mỗi trang tối đa một khối nhấn. Đánh dấu khối chính bằng viền trái accent 3px.
- Dùng `IconTile` 34px, bo 9px. Nền tint theo ý nghĩa: ngọc cho học/nghe, hổ phách cho ôn, danger cho sai, success cho tự viết, surface-2 cho trung tính.
- Dùng `Chip` 11px có viền, bo 5px cho trạng thái, loại từ/bài và số lần sai. Chỉ dùng tint khi màu mang nghĩa.
- Dùng `SegmentedProgress` với nhãn Ôn, Mới, Xong. Thể hiện số lượng bằng chữ cho trình đọc màn hình và không phụ thuộc riêng vào màu.
- Hiện gợi ý phím tắt ở tác vụ có hỗ trợ. So sánh nhịp học với cùng kỳ tuần trước từ số câu đúng thực tế. Tô từ đích trong câu ví dụ bằng accent.
- Kiểm tra: chụp màn hình sáng và tối ở 1440 và 390 trước khi commit đổi giao diện.

### Bắt buộc dùng skill

- Mỗi lượt làm frontend dùng đủ Impeccable, UI UX Pro Max và Taste Skill. Dùng UI UX Pro Max cho bố cục, phân cấp và responsive, Taste Skill cho chi tiết thị giác, Impeccable để rà giao diện đã render.
- Trao đổi và công việc chung ngoài frontend mặc định dùng Ponytail và Superpowers.
- Nêu tên skill ở cập nhật đầu, đọc `SKILL.md` trước khi triển khai và ghi skill đã áp dụng trong báo cáo cuối.
- Ưu tiên bản đã cài. Nếu chưa có, đọc `SKILL.md` từ nguồn của skill.

| Việc                                                     | Skill                                                                                                                                                                                                                                    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mọi lượt làm frontend                                    | [Impeccable](https://github.com/pbakaus/impeccable) + [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) + [Taste Skill](https://github.com/Leonxlnx/taste-skill/tree/main/skills/taste-skill)                     |
| Trao đổi và công việc chung                              | [Ponytail](https://github.com/DietrichGebert/ponytail) + [Superpowers](https://github.com/obra/superpowers)                                                                                                                              |
| Component React/Next.js, hiệu năng render                | [Vercel `react-best-practices`](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices)                                                                                                                       |
| Rà UI sau khi làm                                        | [Vercel `web-design-guidelines`](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) + [Impeccable](https://github.com/pbakaus/impeccable)                                                               |
| Component shadcn                                         | [shadcn](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn)                                                                                                                                                                        |
| Chuyển động                                              | [Animate UI](https://github.com/imskyleen/animate-ui/tree/main/skills/animate-ui)                                                                                                                                                        |
| Trước khi merge thay đổi giao diện                       | [`web-quality-audit`](https://github.com/addyosmani/web-quality-skills/tree/main/skills/web-quality-audit) để kiểm tra khả năng truy cập và Core Web Vitals. Ghi LCP và CLS của Today, Lessons, Library trong báo cáo, kèm điều kiện đo. |
| Viết hoặc sửa E2E Playwright                             | [Anthropic `webapp-testing`](https://github.com/anthropics/skills/tree/main/skills/webapp-testing)                                                                                                                                       |
| Debug, test hồi quy                                      | [Superpowers](https://github.com/obra/superpowers)                                                                                                                                                                                       |
| Giảm code mới, tái sử dụng component, token và logic     | [Ponytail](https://github.com/DietrichGebert/ponytail)                                                                                                                                                                                   |
| Rà phân cấp thị giác, khoảng cách và giao diện đã render | [Taste Skill `design-taste-frontend`](https://github.com/Leonxlnx/taste-skill/tree/main/skills/taste-skill). Áp dụng quy trình đầy đủ cho trang giới thiệu hoặc marketing riêng.                                                         |

Luôn ưu tiên yêu cầu của người dùng, phạm vi thay đổi và hợp đồng dữ liệu của repo.

### Git

- Làm trực tiếp trên `main` (v2 đã thay v1; bản v1 cũ lưu ở tag `v1-final`).
- Mỗi mục một commit, message tiếng Anh ngắn.
- Không commit `.agents/`, `.claude/`, `test-results/`, `playwright-report/`.
