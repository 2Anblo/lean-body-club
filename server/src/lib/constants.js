export const ACTIVITIES = ['Running', 'Walking', 'Strength', 'Cycling', 'Yoga', 'Other'];
export const GROUP_CATEGORIES = ['Running', 'Strength', 'Walking', 'Mobility'];

export function defaultReminders() {
  return {
    daily: true,
    time: '19:00',
    days: [0, 1, 2, 3, 4],
    weeklySummaryEmail: true,
    commentNotifications: true,
    newMemberNotifications: false,
  };
}
