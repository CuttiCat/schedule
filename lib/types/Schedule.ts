import type { Event } from "./Event.ts"

/**
 * A list of events in one time zone.
 *
 * What an event means is up to the caller. Use {@link EventBase.key} to label
 * it. When each kind of event starts is described on {@link Event}.
 */
export type Schedule = {
  /** IANA time zone, for example `Asia/Yerevan`. Periodic events follow its clock. */
  timeZone: string
  /** Events that make up the schedule. */
  events: Event[]
}
