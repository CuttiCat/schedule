import { QueryWindow } from "@/internal/utils/QueryWindow.js"

/**
 * Query window that starts at `instant` and lasts `spanMs`.
 *
 * @param instant - ISO string or epoch milliseconds.
 * @param spanMs - Window length. 0, the default, tests the instant itself.
 * @returns The window, in epoch milliseconds.
 */
export function windowAt(instant: string | number, spanMs = 0): QueryWindow {
  const start = new Date(instant).getTime()
  return QueryWindow.fromRange(start, spanMs)
}
