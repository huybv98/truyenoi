// Vietnam has no daylight saving time, so its calendar day is always the UTC day of `at` + 7 hours.
export const vnDay = (at: Date, daysAgo = 0): string => new Date(at.getTime() + 7 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10)
