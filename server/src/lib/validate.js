// Input rules from docs/api.md. Messages match client/src/api/mock.ts because the UI shows them.
import { badRequest } from './errors.js';
import { ACTIVITIES } from './constants.js';

const ILLINOIS_EMAIL = /^[^\s@]+@illinois\.edu$/i;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

const isString = (v) => typeof v === 'string';

export function body(req) {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
}

export function weeklyGoal(n) {
  if (!Number.isInteger(n) || n < 1 || n > 14) throw badRequest('Weekly goal must be between 1 and 14 workouts.');
  return n;
}

export function name(value, { emptyMessage = 'Please enter your name.' } = {}) {
  const v = isString(value) ? value.trim() : '';
  if (!v) throw badRequest(emptyMessage);
  if (v.length > 60) throw badRequest('Name must be 60 characters or fewer.');
  return v;
}

export function email(value) {
  const v = isString(value) ? value.trim().toLowerCase() : '';
  if (!ILLINOIS_EMAIL.test(v)) throw badRequest('Use your @illinois.edu email address.');
  return v;
}

export function newPassword(value) {
  if (!isString(value) || value.length < 8) throw badRequest('Password must be at least 8 characters.');
  if (value.length > 128) throw badRequest('Password must be 128 characters or fewer.');
  return value;
}

export function bio(value) {
  if (!isString(value)) throw badRequest('Bio must be text.');
  if (value.length > 160) throw badRequest('Bio must be 160 characters or fewer.');
  return value.trim();
}

export function activity(value, message = 'Pick an activity.') {
  if (!ACTIVITIES.includes(value)) throw badRequest(message);
  return value;
}

export function favoriteActivities(value) {
  if (!Array.isArray(value) || !value.every((a) => ACTIVITIES.includes(a))) throw badRequest('Unknown activity.');
  return [...new Set(value)];
}

export function reminders(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('Reminder settings are missing.');
  if (!isString(value.time) || !CLOCK.test(value.time)) throw badRequest('Reminder time must look like 19:00.');
  if (!Array.isArray(value.days) || !value.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
    throw badRequest('Unknown reminder day.');
  }
  const flags = ['daily', 'weeklySummaryEmail', 'commentNotifications', 'newMemberNotifications'];
  for (const f of flags) {
    if (typeof value[f] !== 'boolean') throw badRequest('Reminder switches must be on or off.');
  }
  return {
    daily: value.daily,
    time: value.time,
    days: [...new Set(value.days)].sort((a, b) => a - b),
    weeklySummaryEmail: value.weeklySummaryEmail,
    commentNotifications: value.commentNotifications,
    newMemberNotifications: value.newMemberNotifications,
  };
}

export function durationMin(n) {
  if (!Number.isInteger(n) || n < 1 || n > 600) throw badRequest('Duration must be between 1 and 600 minutes.');
  return n;
}

export function reflection(value) {
  if (value === undefined || value === null) return '';
  if (!isString(value)) throw badRequest('Reflection must be text.');
  if (value.length > 280) throw badRequest('Reflection must be 280 characters or fewer.');
  return value.trim();
}

export function commentText(value) {
  const v = isString(value) ? value.trim() : '';
  if (!v) throw badRequest('Write something before sending.');
  if (v.length > 500) throw badRequest('Comments must be 500 characters or fewer.');
  return v;
}
