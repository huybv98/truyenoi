import nodemailer, { type Transporter } from 'nodemailer'
import { serverEnv } from '@/server/env'

let transport: Transporter | undefined

// Without SMTP (dev, test) the mail goes to the log so reset links stay usable.
export async function sendMail(m: { to: string; subject: string; text: string; headers?: Record<string, string> }): Promise<void> {
  const smtp = serverEnv().smtp
  if (!smtp) {
    console.info('[mail]', m.to, m.subject, m.text)
    return
  }
  transport ??= nodemailer.createTransport(smtp.url)
  await transport.sendMail({ from: smtp.from, to: m.to, subject: m.subject, text: m.text, headers: m.headers })
}

// The server refused this address, as opposed to refusing us or being unreachable (nodemailer's code and SMTP command).
export function isRecipientRejected(e: unknown): boolean {
  return e instanceof Error && 'code' in e && e.code === 'EENVELOPE' && 'command' in e && e.command === 'RCPT TO'
}
