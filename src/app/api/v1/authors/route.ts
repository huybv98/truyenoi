import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { readQuery } from '@/server/route'
import { searchAuthors } from '@/server/services/stories'

export const GET = withRoute(async (req: Request) => json(await searchAuthors(readQuery(req, z.object({ q: z.string().default('') })).q)))
