'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { STORY_REPORT_REASONS, USER_REPORT_REASONS } from '@truyenoi/api/content-report'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ReportForm } from './ReportForm'

// login: where the list around it sends a guest, when coming back takes more than the path (a chapter, an order).
interface Look { signedIn: boolean; className: string; login?: () => void }

// Reports need an account (the API answers 401), so a guest is sent to sign in before choosing a reason.
function ReportButton({ label, title, promise, url, question, reasons, signedIn, className, login: listLogin }: Look & {
  label: string; title: string; promise: string; url: string; question: string; reasons: { value: string; label: string }[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const login = listLogin ?? (() => router.push(`/dang-nhap?next=${encodeURIComponent(pathname)}`))
  return (
    <>
      <button type="button" className={className} onClick={() => (signedIn ? setOpen(true) : login())}>{label}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="pr-8">
            <DialogTitle className="break-words">{title}</DialogTitle>
            <DialogDescription>{promise}</DialogDescription>
          </DialogHeader>
          <ReportForm url={url} question={question} reasons={reasons} submitLabel="Gửi báo cáo" sent="Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét." onExpired={login} />
        </DialogContent>
      </Dialog>
    </>
  )
}

// Not for the viewer's own story or the viewer: the server refuses those, so callers leave the button out.
export const ReportStory = ({ slug, ...look }: Look & { slug: string }) => (
  <ReportButton
    {...look} label="Báo cáo truyện" title="Báo cáo truyện" promise="Tác giả không biết ai đã báo cáo." question="Truyện này vi phạm điều gì?"
    url={`/api/v1/stories/${encodeURIComponent(slug)}/report`} reasons={STORY_REPORT_REASONS}
  />
)

export const ReportUser = ({ user, ...look }: Look & { user: { id: string; name: string } }) => (
  <ReportButton
    {...look} label="Báo cáo người này" title={`Báo cáo ${user.name}`} promise="Người này không biết ai đã báo cáo." question="Người này vi phạm điều gì?"
    url={`/api/v1/users/${encodeURIComponent(user.id)}/report`} reasons={USER_REPORT_REASONS}
  />
)
