/** How often the event repeats. */
export type Repeat = FixedRepeat | VariableRepeat

/** A month or a year. The length follows the calendar. */
export type VariableRepeat = "monthly" | "yearly"

/** A minute, an hour, a day, or a week. The length stays the same. */
export type FixedRepeat = "minutely" | "hourly" | "daily" | "weekly"
