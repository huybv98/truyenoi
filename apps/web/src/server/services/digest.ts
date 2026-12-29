import { noticeText } from '@/lib/notice-text'
import { serverEnv } from '@/server/env'
import { isRecipientRejected, openMailRun, sendMail, type MailRun } from '@/server/mail'
import { getRepo, isMockMode, type DigestRow } from '@/server/repo'
import { unsubscribeToken } from '@/server/unsubscribe'

const DAY_SEC = 86_400
const MAIL_TIMEOUT_MS = 10_000

function digestMail({ userId, email, total, items }: DigestRow) {
  const link = (path: string) => new URL(path, serverEnv().siteUrl).href
  const query = new URLSearchParams({ u: userId, t: unsubscribeToken(userId) })
  const lines = items.map((n) => { const { text, publicHref } = noticeText(n); return `- ${text}\n  ${link(publicHref)}` })
  return {
    to: email,
    subject: `Bạn có ${total} thông báo mới trên Truyện Ơi`,
    text: [
      'Thông báo bạn chưa đọc:', lines.join('\n'),
      ...(total > items.length ? [`và ${total - items.length} thông báo khác: ${link('/thong-bao')}`] : []),
      `Không muốn nhận email này nữa: ${link(`/huy-email?${query}`)}`,
    ].join('\n\n'),
    // Gmail and Yahoo show their own unsubscribe button from these and POST to the address without opening a page.
    headers: { 'List-Unsubscribe': `<${link(`/api/v1/email/unsubscribe?${query}`)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  }
}

// A hung mail server must not hold the function until the platform kills it. false: no answer in time, so the mail may have gone out.
async function sendInTime(row: DigestRow, run: MailRun): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<false>((resolve) => { timer = setTimeout(() => { resolve(false) }, MAIL_TIMEOUT_MS) })
  try {
    return await Promise.race([sendMail(digestMail(row), run).then(() => true), late])
  } finally {
    clearTimeout(timer)
  }
}

// Error text from a mail server often repeats the recipient's address, so only the codes reach the log.
function logFailure(what: string, e: unknown) {
  const { name, code, command, responseCode } = Object(e) as Record<string, unknown>
  console.error(what, { name, code, command, responseCode })
}

// One email per person with what they have not read since the last one, longest wait first. `deadline` (Date.now() clock):
// no email starts after it. Whoever is left keeps their place for tomorrow.
export async function sendDigests(now: string, deadline: number): Promise<void> {
  if (isMockMode()) return
  const { smtp, digestDailyMax: max } = serverEnv()
  if (!smtp || max === 0) return
  const repo = getRepo()
  const left = max - (await repo.hitRateLimit('digest', DAY_SEC, now, 0))
  if (left <= 0) return
  const rows = await repo.listDigests(left, now)
  const run = openMailRun(smtp.url)
  try {
    for (const row of rows) {
      if (Date.now() >= deadline) return
      // Counted before sending: a second cron run at the same time can neither repeat a person nor pass the daily limit,
      // which protects the quota password-reset emails share.
      if ((await repo.hitRateLimit(`digest:${row.userId}`, DAY_SEC, now)) > 1) continue
      if ((await repo.hitRateLimit('digest', DAY_SEC, now)) > max) return
      let answered = true
      try {
        answered = await sendInTime(row, run)
      } catch (e) {
        logFailure('digest email failed', e)
        // The server or the account is the problem, not this person: everyone keeps their place and tomorrow tries again.
        if (!isRecipientRejected(e)) return
      }
      // Also after a refused address, or it would stay first in line and block the people behind it; and after no answer in time,
      // because the same items twice are worse than one digest lost.
      await repo.finishDigest(row.userId, now)
      if (!answered) {
        console.error('digest email: no answer from the mail server in time')
        return
      }
    }
  } finally {
    // A mail still on its way is finished first, then its connection closes too.
    run.close()
  }
}
