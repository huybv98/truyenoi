import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { and, eq, exists } from 'drizzle-orm'
import { canLinkAccount, LINK_BLOCKED_MESSAGE } from '@/server/auth-policy'
import { baseDb } from '@/server/db/client'
import * as schema from '@/server/db/schema'
import { serverEnv } from '@/server/env'
import { sendMail } from '@/server/mail'

// The user an account is being linked into. A user with no account yet is being created in this same
// sign-up (Better Auth inserts the user, then its first account), so it counts as a new account: null.
async function linkTarget(userId: string): Promise<{ emailVerified: boolean } | null> {
  const { user, account } = schema
  const [u] = await baseDb().select({ emailVerified: user.emailVerified }).from(user)
    .where(and(eq(user.id, userId), exists(baseDb().select({ id: account.id }).from(account).where(eq(account.userId, userId)))))
  return u ?? null
}

function createAuth() {
  const env = serverEnv()
  return betterAuth({
    baseURL: env.siteUrl,
    secret: env.betterAuthSecret,
    trustedOrigins: [env.siteUrl, 'truyenoi://'],
    // The app has no Origin header; the plugin takes it from expo-origin. Its init only adds exp:// (Expo Go) to
    // the trusted origins in development, and the app ships as its own build, so it is dropped. Recheck on upgrade.
    plugins: [{ ...expo(), init: undefined }],
    // The plugin's proxy signs an OAuth state cookie for whoever opens the link, which undoes the browser binding
    // of the state (login CSRF).
    disabledPaths: ['/expo-authorization-proxy'],
    // baseDb(): this instance outlives any test transaction that is open when it is first built.
    database: drizzleAdapter(baseDb(), { provider: 'pg', schema }),
    emailAndPassword: {
      enabled: true,
      sendResetPassword: async ({ user, url }) => {
        // The caller picks redirectTo without logging in, and truyenoi:// is trusted: any app claiming that scheme
        // would receive the live token. The mail always opens the web page.
        const link = new URL(url)
        link.searchParams.set('callbackURL', '/dat-lai-mat-khau')
        await sendMail({
          to: user.email,
          subject: 'Đặt lại mật khẩu Truyện Ơi',
          text: `Chào ${user.name},\n\nBấm vào liên kết sau để đặt lại mật khẩu (hết hạn sau 1 giờ):\n${link.href}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`,
        })
      },
      // A squatter who signed up first is signed in; the owner's reset must end that session, or the
      // squatter keeps the account the reset just verified (and that Google can now link into).
      revokeSessionsOnPasswordReset: true,
      // Only the mailbox owner can open the reset link, which is the email proof Google linking waits for.
      onPasswordReset: async ({ user }) => {
        await baseDb().update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, user.id))
      },
    },
    ...(env.google && { socialProviders: { google: { clientId: env.google.clientId, clientSecret: env.google.clientSecret } } }),
    user: {
      additionalFields: {
        // input: false — sign-up bodies cannot set these; role changes go through PATCH /admin/users/{id}.
        role: { type: 'string', defaultValue: 'reader', input: false },
        imageQuotaBytes: { type: 'number', required: false, input: false },
        audioQuotaBytes: { type: 'number', required: false, input: false },
      },
    },
    rateLimit: { storage: 'database' },
    advanced: { database: { generateId: () => crypto.randomUUID() } },
    databaseHooks: {
      account: {
        create: {
          // Better Auth already refuses implicit linking into an unverified user; this also covers every other
          // path that creates an account and carries the message the sign-in page shows.
          before: async (account) => {
            if (!canLinkAccount(await linkTarget(account.userId), account.providerId)) {
              throw new APIError('FORBIDDEN', { code: 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL', message: LINK_BLOCKED_MESSAGE })
            }
          },
        },
      },
    },
  })
}

export type Auth = ReturnType<typeof createAuth>

let auth: Auth | undefined
// Lazy: importing this module reads no env and opens no connection; only backend mode (MOCK=0) calls it.
export const getAuth = (): Auth => (auth ??= createAuth())
