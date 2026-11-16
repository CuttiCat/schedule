import type { DeepReadonly } from "@cutticat/types"
import { assertFinite, assertNonnegative, assertPositive } from "../utils/assertions.ts"
import { countAtMost } from "../utils/binary-search.ts"
import type { QueryWindow } from "../utils/QueryWindow.ts"
import type { RangeIndex, RangeIndexOptions } from "./RangeIndex.ts"

/** Anchors on a line, numbered by consecutive integers in increasing order. */
export type AnchorScale = {
  /** Number of the latest anchor at or before `position`. */
  indexAt: (position: number) => number
  /** Position of the anchor numbered `index`. */
  anchorAt: (index: number) => number
}

/**
 * Options for {@link AnchoredIndex}. `startOf` gives the offset of each item
 * from its anchor.
 */
export type AnchoredIndexOptions<T> = RangeIndexOptions<T> & {
  /** Anchors every item repeats from. */
  scale: AnchorScale
  /**
   * Shortest distance between two neighbouring anchors. Must be finite and
   * greater than 0. Items at least this long are checked anchor by anchor.
   */
  spacing: number
}

/** One occurrence of a stored item. */
export type AnchoredIndexHit<T> = {
  /** Stored item. */
  item: DeepReadonly<T>
  /** Number of the anchor this occurrence counts from. */
  index: number
  /** Start of this occurrence: the anchor plus the item's offset. */
  start: number
}

/** One stored item. */
type Entry<T> = {
  /** Stored item. */
  item: DeepReadonly<T>
  /** Distance from an anchor to the start. */
  offset: number
  /** Length of the item. */
  duration: number
}

/**
 * Ranges that repeat from every anchor of a scale.
 *
 * An item with offset `offset` occurs at `anchor + offset` for every anchor,
 * each time for its full duration. The offset may be negative or reach past
 * the next anchor. A query returns every occurrence that meets the window.
 *
 * Items shorter than `spacing` are sorted by offset. A query visits each anchor
 * from which one of them can reach the window and binary-searches the offsets
 * there. A longer item meets most windows, so a query walks its anchors on its
 * own.
 *
 * @template T - Stored item.
 */
export class AnchoredIndex<T> implements RangeIndex<AnchoredIndexHit<T>> {
  // Fields

  /** Anchors every item repeats from. */
  private readonly _scale: Readonly<AnchorScale>

  /** Items at least `spacing` long. */
  private readonly _long: readonly Readonly<Entry<T>>[]

  /** Items shorter than `spacing`, by offset. Equal offsets keep their input order. */
  private readonly _short: readonly Readonly<Entry<T>>[]

  /** Offset of each short entry, for the binary search. */
  private readonly _shortOffsets: readonly number[]

  /** Longest duration of short items. */
  private readonly _maxShortDuration: number

  /** Farthest end of a short item past its anchor. */
  private readonly _shortReach: number

  // Constructor

  /**
   * Indexes `items` by their offsets from the anchors of `scale`.
   *
   * Takes O(n log n) time. `n` is the number of items.
   *
   * @param options - Items, accessors, the scale, and its spacing.
   * @throws {Error} When the spacing is not finite and positive, when an offset
   * or duration is not finite, or when a duration is negative.
   */
  constructor({
    items,
    startOf,
    durationOf,
    scale,
    spacing,
  }: DeepReadonly<AnchoredIndexOptions<T>>) {
    assertFinite(spacing, "spacing")
    assertPositive(spacing, "spacing")

    const entries = items.map(item => {
      const offset = startOf(item)
      const duration = durationOf(item)

      assertFinite(offset, "start")
      assertFinite(duration, "duration")
      assertNonnegative(duration, "duration")

      return { item, offset, duration }
    })

    const short = entries.filter(entry => entry.duration < spacing)
    short.sort((left, right) => left.offset - right.offset)

    this._scale = scale
    this._long = entries.filter(entry => entry.duration >= spacing)
    this._short = short
    this._shortOffsets = short.map(entry => entry.offset)
    this._maxShortDuration = short.reduce((max, entry) => Math.max(max, entry.duration), 0)
    this._shortReach = short.reduce(
      (max, entry) => Math.max(max, entry.offset + entry.duration),
      Number.NEGATIVE_INFINITY
    )
  }

  // Methods

  /**
   * Occurrences that meet `window`.
   *
   * Takes O(h + a log n) time. `n` is the number of items. `a` is how many
   * anchors a short item can reach the window from. `h` is how many
   * occurrences are checked: one per anchor of each long item, plus every
   * short item the binary search returns at those anchors. A long item covers
   * about one anchor per `spacing` of its duration.
   *
   * @param window - Query.
   * @returns Occurrences of long items, by item, then of short items, by anchor
   * and offset.
   */
  find(window: QueryWindow): AnchoredIndexHit<T>[] {
    return [...this._findLong(window), ...this._findShort(window)]
  }

  // - Private

  private _findLong(window: QueryWindow): AnchoredIndexHit<T>[] {
    const hits: AnchoredIndexHit<T>[] = []

    for (const entry of this._long) {
      const from = window.start - entry.duration - entry.offset
      const to = window.end - entry.offset

      this._eachAnchor(from, to, (anchor, index) => {
        const start = anchor + entry.offset
        if (window.meets(start, entry.duration)) hits.push({ item: entry.item, index, start })
      })
    }

    return hits
  }

  private _findShort(window: QueryWindow): AnchoredIndexHit<T>[] {
    const hits: AnchoredIndexHit<T>[] = []
    const firstOffset = this._shortOffsets[0]
    if (firstOffset === undefined) return hits

    const from = window.start - this._shortReach
    const to = window.end - firstOffset

    this._eachAnchor(from, to, (anchor, index) => {
      const lower = countAtMost(this._shortOffsets, window.start - this._maxShortDuration - anchor)
      const upper = countAtMost(this._shortOffsets, window.end - anchor)

      for (const entry of this._short.slice(lower, upper)) {
        const start = anchor + entry.offset
        if (window.meets(start, entry.duration)) hits.push({ item: entry.item, index, start })
      }
    })

    return hits
  }

  /**
   * Calls `visit` for every anchor from the latest one at or before `from` to
   * the latest one at or before `to`, in order.
   */
  private _eachAnchor(
    from: number,
    to: number,
    visit: (anchor: number, index: number) => void
  ): void {
    const last = this._scale.indexAt(to)

    for (let index = this._scale.indexAt(from); index <= last; index += 1)
      visit(this._scale.anchorAt(index), index)
  }
}
