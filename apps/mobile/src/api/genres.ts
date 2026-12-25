import { useQuery } from '@tanstack/react-query'
import { genreSchema, lenientArray } from '@truyenoi/api/schemas'
import { api } from './client'
import { qk } from './queries'

export const genresSchema = lenientArray(genreSchema)

/** All genres. They change rarely, so one load an hour is enough. */
export const useGenres = () => useQuery({ queryKey: qk.genres, queryFn: ({ signal }) => api('/api/v1/genres', genresSchema, { signal }), staleTime: 3600_000 })
