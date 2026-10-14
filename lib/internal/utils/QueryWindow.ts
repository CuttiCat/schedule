/**
 * Half-open stretch `[start, end)` to search, on one line of numbers: epoch
 * milliseconds, local stamps, or offsets.
 *
 * When `end` equals `start`, the window is the single point `start`. Build one
 * with {@link QueryWindow.fromPoint}, {@link QueryWindow.fromBounds}, or
 * {@link QueryWindow.fromRange}.
 */
export class QueryWindow {
  // Fields

  /** Inclusive start. */
  readonly start: number

  /** Exclusive end. At least `start`. */
  readonly end: number

  // Constructor

  /**
   * @param start - Inclusive start.
   * @param end - Exclusive end. At least `start`.
   */
  private constructor(start: number, end: number) {
    this.start = start
    this.end = end
  }

  // Properties

  /**
   * Length of the window, `end - start`.
   *
   * Zero when the window is a single point.
   *
   * @returns The length.
   */
  get duration(): number {
    return this.end - this.start
  }

  /**
   * Whether the window is the single point `start`.
   *
   * True when `start` equals `end`, so {@link QueryWindow.duration} is 0.
   *
   * @returns Whether this window is a point.
   */
  get isPoint(): boolean {
    return this.start === this.end
  }

  // Methods

  // - Static

  /**
   * Window of the single point `point`.
   *
   * @param point - The instant to test.
   * @returns A window whose start and end are both `point`.
   */
  static fromPoint(point: number): QueryWindow {
    return new QueryWindow(point, point)
  }

  /**
   * Window covering `[start, end)`.
   *
   * @param start - Inclusive start.
   * @param end - Exclusive end. At least `start`.
   * @returns The window.
   */
  static fromBounds(start: number, end: number): QueryWindow {
    return new QueryWindow(start, end)
  }

  /**
   * Window covering `[start, start + duration)`.
   *
   * An undefined duration, or a duration of 0, is the point `start`, the same as
   * {@link QueryWindow.fromPoint}.
   *
   * @param start - Inclusive start.
   * @param duration - Length of the window. At least 0. Pass `undefined` for a point.
   * @returns The window.
   */
  static fromRange(start: number, duration: number | undefined): QueryWindow {
    return new QueryWindow(start, start + (duration ?? 0))
  }

  // - Public

  /**
   * Whether the range `[start, start + duration)` meets this window.
   *
   * A point window is met when `start <= this.start < start + duration`, so a
   * zero duration meets no point. A wider window is met when the two overlap, so
   * a zero duration meets only its strict interior.
   *
   * @param start - Inclusive start of the range.
   * @param duration - Length of the range. At least 0.
   * @returns Whether the range covers the point or overlaps the window.
   */
  meets(start: number, duration: number): boolean {
    const beginsInTime = start <= this.start || start < this.end
    return beginsInTime && start + duration > this.start
  }

  /**
   * Window moved by `distance`.
   *
   * @param distance - How far to move it. Negative moves it back.
   * @returns A new window. This one stays as it is.
   */
  shift(distance: number): QueryWindow {
    return QueryWindow.fromBounds(this.start + distance, this.end + distance)
  }
}
