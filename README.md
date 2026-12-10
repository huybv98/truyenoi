# Truyện Ơi

Web đọc truyện (Next.js App Router, TypeScript, Tailwind v4, shadcn/ui).

## Chạy thử

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

## Lệnh

- `pnpm dev`: chạy dev tại http://localhost:3000
- `pnpm build`: build production
- `pnpm lint`: ESLint
- `pnpm typecheck`: kiểm tra kiểu TypeScript
- `pnpm test`: test đơn vị (Vitest)
- `pnpm e2e`: test e2e (Playwright; lần đầu chạy `pnpm exec playwright install chromium`)
