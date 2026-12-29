import { json, withRoute } from '@/server/http'
import { authProviders } from '@/server/services/account'

// Added 2026-12-29: which providers' idToken sign-in this server takes. Public: the app asks before anyone is signed in.
export const GET = withRoute(async () => json(authProviders()))
