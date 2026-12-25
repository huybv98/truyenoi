import { lenientArray, storySummarySchema } from '@truyenoi/api/schemas'

/** The stories that the story page shows below the chapters and the info. */
export const relatedSchema = lenientArray(storySummarySchema)
