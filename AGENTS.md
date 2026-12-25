## Quy tắc dự án

Monorepo pnpm: web và API ở `apps/web`, hợp đồng và luật thuần dùng chung với app di động ở `packages/api` (import `@truyenoi/api/<tên file>`). Lệnh `pnpm` chạy ở gốc repo. Trước khi viết code Next.js, đọc `apps/web/AGENTS.md` (`next dev` tự ghi tệp đó).

Chỉ ghi luật khó suy ra từ code. Kế hoạch và spec ở `docs/superpowers/` là nguồn gốc; luật ở đây không thay chúng.

### Kiến trúc

- Trang (Server Component) gọi hàm trong `apps/web/src/server/services/*`; thành phần tương tác gọi `/api/v1/*`. Cả hai đi qua `Repo` (`apps/web/src/server/repo.ts`). Không import ngược chiều, không đọc dữ liệu giả ngoài `apps/web/src/server/mock/`.
- `packages/api` không import React, Next hay `@/`, không dùng API chỉ có ở DOM hoặc Node, và không chứa lớp Tailwind (Tailwind chỉ quét `apps/web`).
- `/api/v1` chỉ đổi theo kiểu thêm (trường, endpoint, tham số không bắt buộc) vì app di động bản cũ còn gọi nó; thay đổi phá vỡ đi vào `/api/v2` (spec API mục 2).
- JSON nhận từ mạng là `unknown`. Chỉ `apiFetch` và route handler định hình nó bằng schema zod; không ép kiểu `as T`.
- Theo mẫu có sẵn trong repo trước khi thêm lớp trừu tượng mới. Không refactor rộng, không lớp tương thích hay shim nếu task không yêu cầu.

### Giao diện

- Dùng primitive shadcn trong `apps/web/src/components/ui/` trước khi tự viết; thêm mới bằng `pnpm dlx shadcn@latest add <tên>` chạy trong `apps/web`.
- Icon chỉ dùng `@phosphor-icons/react`.
- Màu chỉ lấy từ CSS variables của theme; không viết mã màu trực tiếp (trừ nền trình đọc, spec 6.7, 6.9). Mỗi token có màu khai báo ở cả `:root` và `.dark`.
- Không bỏ chỉ báo focus (`outline-none` trên phần tử tương tác phải có `focus-visible` thay thế). Vùng chạm ≥ 44px trên màn cảm ứng. Nút icon có `aria-label`.

### App di động

Mục Giao diện ở trên là cho web. Lý do của các quyết định và những chỗ cố ý khác web: `apps/mobile/README.md`.

- Kiểm tra: `pnpm --filter @truyenoi/mobile lint`, `typecheck`, `test`, và `EXPO_PUBLIC_API_URL=https://example.com pnpm --filter @truyenoi/mobile export`. `pnpm build` và `pnpm e2e` ở gốc không kiểm app.
- Màn cần đăng nhập đặt trong `app/(app)/`: cả nhóm bị gỡ khi phiên kết thúc.
- Hẹn giờ, hàng đợi và dữ liệu của người dùng giữ ngoài React phải được bỏ trong `onSignOut` (`src/api/auth.ts`), nếu không chúng chạy tiếp dưới tên người đăng nhập sau.
- Mỗi `GET` một chương được server tính là một lượt đọc: trong một lần đọc, mỗi chương chỉ tải một lần và không tự gọi lại khi lỗi.
- Không thêm công tắc 18+, không thêm chữ nào về giá, mua hay trả tiền (quy định của hai kho ứng dụng).

### Code

- TypeScript strict, kiểu rõ ràng. Comment trong code viết tiếng Anh, chỉ giải thích lý do; chữ trên giao diện là tiếng Việt.
- File `.ts`/`.tsx` quá khoảng 500 dòng thì tách thành hai module.

### Test và kiểm tra

- Thay đổi hành vi: viết test thất bại trước, rồi mới code.
- Test e2e là hợp đồng: test đỏ thì sửa component, không sửa test cho xanh.
- Trong lúc làm, chạy lệnh kiểm hẹp nhất có ích. Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`.
- Không nói "đã pass" nếu chưa chạy. Bỏ qua bước nào thì nói rõ.

### Commit

- Mỗi nhiệm vụ chức năng ít nhất một commit riêng, không gộp nhiều task.
- Conventional Commits: `feat(scope)`, `fix(scope)`, `refactor(scope)`, `test(scope)`, `docs`, `chore(scope)`, `ci`, `style(scope)`. Tiêu đề tiếng Việt như trong kế hoạch.
- Thân commit ghi lý do và những gì cố ý chưa làm.
- Không dùng `git commit --no-verify`.
