import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { readQuery } from '@/server/route'
import { searchTags } from '@/server/services/stories'

// Added 2026-12-19: up to 10 tags in use whose slug contains the query's slug, most-used first.
export const GET = withRoute(async (req: Request) => json(await searchTags(readQuery(req, z.object({ q: z.string().max(100).default('') })).q)))
