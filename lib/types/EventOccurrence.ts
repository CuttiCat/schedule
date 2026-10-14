import type { DeepReadonly } from "@cutticat/types"
import type { Event } from "./Event.js"

/**
 * One hit from {@link CompiledSchedule.getEvents}.
 *
 * The hit ends at `startMs + event.durationMs`.
 *
 * @template T - Event that occurred.
 */
export type EventOccurrence<T extends Event = Event> = {
  /**
   * Event as stored in the index. For {@link CompiledSchedule} it is the
   * normalized copy from {@link CompiledSchedule.schedule}, not the object
   * passed to the constructor.
   */
  event: DeepReadonly<T>
  /** Epoch milliseconds when this hit starts. May be fractional. */
  startMs: number
}
