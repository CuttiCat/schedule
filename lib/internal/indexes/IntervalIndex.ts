import type { DeepReadonly } from "@cutticat/types"
import { assertFinite, assertNonnegative } from "../utils/assertions.js"
import { countAtMost } from "../utils/binary-search.js"
import type { QueryWindow } from "../utils/QueryWindow.js"
import type { RangeIndex, RangeIndexOptions } from "./RangeIndex.js"

/** Options for {@link IntervalIndex}. */
export type IntervalIndexOptions<T> = RangeIndexOptions<T>

/** One stored range. */
type Entry<T> = {
  /** Stored item. */
  item: DeepReadonly<T>
  /** Start of the item. */
  start: number
  /** Length of the item. */
  duration: number
}

/**
 * Ranges on a line, sorted by start.
 *
 * A query binary-searches the starts that can reach the window, from the
 * longest duration before it, and keeps the ranges that meet it. One long range
 * widens every search, so keep durations of one order in one index.
 *
 * @template T - Stored item.
 */
export class IntervalIndex<T> implements RangeIndex<DeepReadonly<T>> {
  // Fields

  /** Ranges by start. Equal starts keep their input order. */
  private readonly _entries: readonly Readonly<Entry<T>>[]

  /** Start of each entry, for the binary search. */
  private readonly _starts: readonly number[]

  /** Longest duration. */
  private readonly _maxDuration: number

  // Constructor

  /**
   * Indexes `items` by start.
   *
   * Takes O(n log n) time. `n` is the number of items.
   *
   * @param options - Items and accessors.
   * @throws {Error} When a start or duration is not finite, or a duration is negative.
   */
  constructor({ items, startOf, durationOf }: DeepReadonly<IntervalIndexOptions<T>>) {
    const entries = items.map(item => {
      const start = startOf(item)
      const duration = durationOf(item)

      assertFinite(start, "start")
      assertFinite(duration, "duration")
      assertNonnegative(duration, "duration")

      return { item, start, duration }
    })

    entries.sort((left, right) => left.start - right.start)

    this._entries = entries
    this._starts = entries.map(entry => entry.start)
    this._maxDuration = entries.reduce((max, entry) => Math.max(max, entry.duration), 0)
  }

  // Methods

  /**
   * Items whose range meets `window`.
   *
   * Takes O(log n + w) time. `w` is how many ranges start between the longest
   * duration before the window and its end.
   *
   * @param window - Query.
   * @returns Matching items, in start order.
   */
  find(window: QueryWindow): DeepReadonly<T>[] {
    const lower = countAtMost(this._starts, window.start - this._maxDuration)
    const upper = countAtMost(this._starts, window.end)

    return this._entries
      .slice(lower, upper)
      .filter(entry => window.meets(entry.start, entry.duration))
      .map(entry => entry.item)
  }
}
