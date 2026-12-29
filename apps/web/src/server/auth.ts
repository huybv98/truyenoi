import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware, isAPIError } from 'better-auth/api'
import { and, eq, exists, ne } from 'drizzle-orm'
import { BANNED_MESSAGE } from '@truyenoi/api/auth-errors'
import { canLinkAccount, LINK_BLOCKED_MESSAGE, providerName } from '@/server/auth-policy'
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

// Only the mailbox owner can open a reset link, so a reset confirms the email. Whoever was in the account before that may be
// a squatter with a provider account that merely claims this email: everything but the new password goes.
// Sessions go after every reset: Better Auth ended them before it stored the new password, and a sign-in may have slipped in between.
// Any other way of confirming the email of an existing user (verification mail, email change; both off) must do the same.
async function confirmEmail(userId: string): Promise<void> {
  const { user, account, session } = schema
  await baseDb().transaction(async (tx) => {
    const confirmed = await tx.update(user).set({ emailVerified: true }).where(and(eq(user.id, userId), eq(user.emailVerified, false))).returning({ id: user.id })
    if (confirmed.length) await tx.delete(account).where(and(eq(account.userId, userId), ne(account.providerId, 'credential')))
    await tx.delete(session).where(eq(session.userId, userId))
  })
}

const linkBlocked = () => new APIError('FORBIDDEN', { code: 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL', message: LINK_BLOCKED_MESSAGE })

// `for share` waits for a ban that is being written, so whoever asks after the ban has ended the sessions gets its outcome.
async function refuseBanned(userId: string): Promise<void> {
  const { user } = schema
  const [u] = await baseDb().select({ bannedAt: user.bannedAt }).from(user).where(eq(user.id, userId)).for('share')
  if (u?.bannedAt) throw new APIError('FORBIDDEN', { code: 'ACCOUNT_BANNED', message: BANNED_MESSAGE })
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
    // of the state (login CSRF). No client calls the other two: one would let whoever is in the account overwrite the
    // owner's new password, the other stores any name and picture URL past the rules of PATCH /me.
    disabledPaths: ['/expo-authorization-proxy', '/change-password', '/update-user'],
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
      // squatter keeps the account the reset just verified (and that Google or Apple can now link into).
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: ({ user }) => confirmEmail(user.id),
    },
    socialProviders: {
      // The app's idToken has the web client as its audience on both systems, so it needs no client id of its own here.
      ...(env.google && { google: { clientId: env.google.clientId, clientSecret: env.google.clientSecret, mapProfileToUser: (p) => ({ name: providerName(p.name) }) } }),
      ...(env.apple && {
        apple: {
          // No clientSecret: only the app signs in with Apple, by idToken (see hooks.before).
          clientId: env.apple.clientId,
          appBundleIdentifier: env.apple.bundleId,
          // Apple tells the app the name once, at the first sign-in ever, and the app passes on what it likes.
          mapProfileToUser: (p) => ({ name: providerName(p.name) }),
        },
      }),
    },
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
    hooks: {
      // The browser flow would store the caller's state and then fail for want of a clientSecret.
      before: createAuthMiddleware(async ({ path, body }) => {
        if ((path === '/sign-in/social' || path === '/link-social') && body?.provider === 'apple' && !body.idToken) {
          throw new APIError('NOT_FOUND', { code: 'PROVIDER_NOT_FOUND', message: 'Provider not found' })
        }
      }),
      // Better Auth refuses the implicit link before our account hook runs, and tells an idToken sign-in so in English.
      // Only the body changes: the answer keeps the 401 of the refusal.
      after: createAuthMiddleware(async ({ path, body, context: { returned, newSession, responseHeaders, internalAdapter, password } }) => {
        if (path === '/sign-in/social' && isAPIError(returned) && returned.body?.code === 'OAUTH_LINK_ERROR' && returned.body.message === 'account not linked') throw linkBlocked()
        // The owner may have reset the password after it was checked and before this session was stored, so it is checked
        // again. Whoever knows the old one gets the answer to a wrong password, without the cookie of the deleted session.
        if (path === '/sign-in/email' && newSession) {
          const hash = (await internalAdapter.findCredentialAccount(newSession.user.id))?.password
          if (hash && (await password.verify({ hash, password: body.password }))) return
          await internalAdapter.deleteSession(newSession.session.token)
          for (const name of ['set-cookie', 'location']) responseHeaders?.delete(name)
          throw new APIError('UNAUTHORIZED', { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' })
        }
      }),
    },
    databaseHooks: {
      // Every way to sign in stores its session through here, after it has checked who it is, and gives the cookie out later.
      session: {
        create: {
          before: ({ userId }) => refuseBanned(userId),
          // Again once stored: a ban that ended the sessions in between did not see this one.
          after: async ({ id, userId }) => {
            try {
              await refuseBanned(userId)
            } catch (e) {
              await baseDb().delete(schema.session).where(eq(schema.session.id, id))
              throw e
            }
          },
        },
      },
      user: {
        create: {
          // The sign-up forms keep to the rule for names and send no picture; other callers may not. The name is cleaned, not
          // refused, because the forms have no words for a refused one. A provider's name and picture come from its token.
          before: async ({ name }, ctx) => (ctx?.path === '/sign-up/email' ? { data: { name: providerName(name), image: null } } : undefined),
        },
      },
      account: {
        create: {
          // Better Auth already refuses implicit linking into an unverified user; this also covers every other
          // path that creates an account and carries the message the sign-in page shows.
          before: async (account) => {
            // Before the session is refused, or the refused sign-in would leave its provider linked. A reset may still store a password.
            if (account.providerId !== 'credential') await refuseBanned(account.userId)
            if (!canLinkAccount(await linkTarget(account.userId), account.providerId)) {
              throw linkBlocked()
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
