import { DateTime } from 'luxon';
import { config } from '../config.js';

/** Monday 00:00 (America/Chicago) of the week containing `now`, and the next Monday. */
export function currentWeek(now = new Date()) {
  const start = DateTime.fromJSDate(now, { zone: config.timeZone }).startOf('week'); // luxon weeks start Monday
  return { start: start.toJSDate(), end: start.plus({ weeks: 1 }).toJSDate() };
}

/** 0 = Monday … 6 = Sunday, in America/Chicago. */
export function dayIndex(date) {
  return DateTime.fromJSDate(date, { zone: config.timeZone }).weekday - 1;
}
