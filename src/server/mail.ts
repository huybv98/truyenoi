import nodemailer, { type Transporter } from 'nodemailer'
import { serverEnv } from '@/server/env'

let transport: Transporter | undefined

// Without SMTP (dev, test) the mail goes to the log so reset links stay usable.
export async function sendMail(m: { to: string; subject: string; text: string }): Promise<void> {
  const smtp = serverEnv().smtp
  if (!smtp) {
    console.info('[mail]', m.to, m.subject, m.text)
    return
  }
  transport ??= nodemailer.createTransport(smtp.url)
  await transport.sendMail({ from: smtp.from, to: m.to, subject: m.subject, text: m.text })
}
