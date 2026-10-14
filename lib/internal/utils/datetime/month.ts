/**
 * Month of a wall time, counted from January 1970.
 *
 * January 1970 is 0, January 1971 is 12, and December 1969 is -1.
 *
 * @param wallTime - Wall time, as from {@link wallTimeAt}.
 * @returns Month number that contains `wallTime`.
 */
export function monthAt(wallTime: number): number {
  const date = new Date(Math.floor(wallTime))
  return (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth()
}

/**
 * Wall time of midnight on the 1st of a month.
 *
 * @param month - Month number, counted from January 1970 as in {@link monthAt}.
 * Any integer.
 * @returns Wall time where that month starts.
 */
export function monthStart(month: number): number {
  return Date.UTC(1970, month, 1)
}
