# Hình minh họa

Hình 10 chủ đề và các trạng thái trống, ôn xong, học xong được vẽ bằng SVG trong `src/components/SceneArt.tsx`, tên cảnh trùng id chủ đề trong catalog. Màu lấy từ các lớp `.art-*` trong `src/shared/scene-art.css`: mận, cam san hô, vàng chanh, xanh nhạt, xanh ngọc. Mỗi cảnh nằm trong khung 200 x 200, hình khối phẳng, không gradient, đọc được ở 84 px.

Service worker cần file tĩnh nên cảnh mất mạng có thêm bản `public/illustrations/states/offline.webp`, xuất từ cảnh `offline` cùng file.
