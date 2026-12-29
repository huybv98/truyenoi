import nodemailer, { type Transporter } from 'nodemailer'
import { serverEnv } from '@/server/env'

let transport: Transporter | undefined

// Many mails over one connection. The caller closes it, or the connection outlives the run. An unreachable or silent server is a
// definite error after 8 s, below the digest's own limit, which cannot tell whether a mail went out.
export const openMailRun = (url: string) => nodemailer.createTransport({ pool: true, maxConnections: 1, connectionTimeout: 8_000, url })
export type MailRun = ReturnType<typeof openMailRun>

// Without SMTP (dev, test) the mail goes to the log so reset links stay usable.
export async function sendMail(m: { to: string; subject: string; text: string; headers?: Record<string, string> }, run?: MailRun): Promise<void> {
  const smtp = serverEnv().smtp
  if (!smtp) {
    console.info('[mail]', m.to, m.subject, m.text)
    return
  }
  const mail = { from: smtp.from, to: m.to, subject: m.subject, text: m.text, headers: m.headers }
  if (run) { await run.sendMail(mail); return }
  transport ??= nodemailer.createTransport(smtp.url)
  await transport.sendMail(mail)
}

// The server refused this address, as opposed to refusing us or being unreachable (nodemailer's code and SMTP command).
export function isRecipientRejected(e: unknown): boolean {
  return e instanceof Error && 'code' in e && e.code === 'EENVELOPE' && 'command' in e && e.command === 'RCPT TO'
}
