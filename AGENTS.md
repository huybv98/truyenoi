<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Quy tắc dự án

Chỉ ghi luật khó suy ra từ code. Kế hoạch và spec ở `docs/superpowers/` là nguồn gốc; luật ở đây không thay chúng.

### Kiến trúc

- Trang (Server Component) gọi hàm trong `src/server/services/*`; thành phần tương tác gọi `/api/v1/*`. Cả hai đi qua `Repo` (`src/server/repo.ts`). Không import ngược chiều, không đọc dữ liệu giả ngoài `src/server/mock/`.
- `/api/v1` chỉ đổi theo kiểu thêm (trường, endpoint, tham số không bắt buộc) vì app di động bản cũ còn gọi nó; thay đổi phá vỡ đi vào `/api/v2` (spec API mục 2).
- JSON nhận từ mạng là `unknown`. Chỉ `apiFetch` và route handler định hình nó bằng schema zod; không ép kiểu `as T`.
- Theo mẫu có sẵn trong repo trước khi thêm lớp trừu tượng mới. Không refactor rộng, không lớp tương thích hay shim nếu task không yêu cầu.

### Giao diện

- Dùng primitive shadcn trong `src/components/ui/` trước khi tự viết; thêm mới bằng `pnpm dlx shadcn@latest add <tên>`.
- Icon chỉ dùng `@phosphor-icons/react`.
- Màu chỉ lấy từ CSS variables của theme; không viết mã màu trực tiếp (trừ nền trình đọc, spec 6.7, 6.9). Mỗi token có màu khai báo ở cả `:root` và `.dark`.
- Không bỏ chỉ báo focus (`outline-none` trên phần tử tương tác phải có `focus-visible` thay thế). Vùng chạm ≥ 44px trên màn cảm ứng. Nút icon có `aria-label`.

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
