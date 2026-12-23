import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'
import { PRESETS } from '@truyenoi/api/story-query'

const info = (title: string, slug: string): [string, string] => [title, `/thong-tin/${slug}`]
const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: 'Khám phá', links: (['hot', 'done', 'updated', 'dich'] as const).map((k) => [PRESETS[k].title, `/kham-pha?list=${k}`]) },
  { title: 'Hỗ trợ', links: [info('Hướng dẫn sử dụng', 'huong-dan'), info('Câu hỏi thường gặp', 'cau-hoi'), ['Đăng ký làm tác giả', '/toi/dang-ky-tac-gia'], info('Liên hệ', 'lien-he')] },
  { title: 'Chính sách', links: [info('Điều khoản sử dụng', 'dieu-khoan'), info('Chính sách bảo mật', 'bao-mat'), info('Bản quyền và khiếu nại', 'ban-quyen'), info('Quy định nội dung', 'quy-dinh'), info('Xóa tài khoản', 'xoa-tai-khoan')] },
]

// contactEmail: CONTACT_EMAIL, read on the server; null when it is not set.
export function Footer({ contactEmail }: { contactEmail: string | null }) {
  return (
    <footer className="mt-8 hidden border-t border-bd bg-sf2 md:block">
      <div className="container-page grid grid-cols-[2fr_1fr_1fr_1fr] gap-x-4 gap-y-6 py-6">
        <div>
          <Link href="/" className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-ac"><Logo layout="inline" size="sm" /></Link>
          <p className="mt-1.5 max-w-80 text-body leading-normal text-mu">
            Đọc tiểu thuyết, truyện tranh và nghe truyện audio miễn phí. Truyện do tác giả và nhóm dịch đăng tải.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title} className="flex flex-col items-start">
            <h3 className="mb-1.5 text-2xs font-semibold tracking-wider text-mu uppercase">{c.title}</h3>
            {c.links.map(([label, href]) => (
              <Link key={label} href={href} className="py-1 text-body hover:text-ac focus-visible:outline-2 focus-visible:outline-ac">{label}</Link>
            ))}
          </div>
        ))}
        <div className="col-span-full flex justify-between border-t border-bd pt-3 text-xs text-mu">
          <span>© 2026 truyen.</span>
          <span>{contactEmail ? `Liên hệ: ${contactEmail}` : 'Email liên hệ sẽ được công bố khi ra mắt'}</span>
        </div>
      </div>
    </footer>
  )
}
