/**
 * Pluggable data source for match events (POC uses API-Football; swap for Stats Perform later).
 * @typedef {Object} NormalizedCardEvent
 * @property {'yellow'|'red'} type
 * @property {number} minute - Match minute (integer part)
 * @property {number|null} extra - Stoppage time minutes if any
 * @property {'home'|'away'} team
 * @property {string|null} player - Display name or null
 * @property {string|null} playerLastName - Optional short name
 */

/** @typedef {{ fetchCardEvents(fixtureId: number): Promise<NormalizedCardEvent[]> }} EventsSourceAdapter */