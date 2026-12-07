import { Router } from 'express';
import { badRequest } from '../lib/errors.js';
import { toUser } from '../lib/serialize.js';
import * as v from '../lib/validate.js';
import { currentWeek, dayIndex } from '../lib/week.js';
import { requireAuth } from '../middleware/auth.js';
import { CheckIn, Group } from '../models/index.js';

export const router = Router();
router.use(requireAuth);

router.patch('/me', async (req, res) => {
  const b = v.body(req);
  const user = req.user;
  const allowed = ['name', 'weeklyGoal', 'bio', 'favoriteActivities', 'reminders'];
  if (!allowed.some((k) => b[k] !== undefined)) throw badRequest('Nothing to update.');

  if (b.name !== undefined) user.name = v.name(b.name, { emptyMessage: 'Name can’t be empty.' });
  if (b.weeklyGoal !== undefined) user.weeklyGoal = v.weeklyGoal(b.weeklyGoal);
  if (b.bio !== undefined) user.bio = v.bio(b.bio);
  if (b.favoriteActivities !== undefined) user.favoriteActivities = v.favoriteActivities(b.favoriteActivities);
  if (b.reminders !== undefined) user.reminders = v.reminders(b.reminders);

  await user.save();
  res.json(toUser(user));
});

router.get('/me/week', async (req, res) => {
  const user = req.user;
  const { start, end } = currentWeek();
  const rows = await CheckIn.find({ userId: user._id, createdAt: { $gte: start, $lt: end } })
    .sort({ createdAt: -1 })
    .lean();
  const groupIds = [...new Set(rows.map((c) => c.groupId).filter(Boolean))];
  const groups = await Group.find({ _id: { $in: groupIds } }, { name: 1 }).lean();
  const groupNames = new Map(groups.map((g) => [g._id, g.name]));

  const minutesByDay = new Array(7).fill(0);
  const activeDays = new Array(7).fill(false);
  for (const c of rows) {
    const i = dayIndex(c.createdAt);
    minutesByDay[i] += c.durationMin;
    activeDays[i] = true;
  }

  res.json({
    weekStart: start.toISOString(),
    goal: user.weeklyGoal,
    count: rows.length,
    totalMinutes: minutesByDay.reduce((a, b) => a + b, 0),
    minutesByDay,
    activeDays,
    entries: rows.map((c) => ({
      id: String(c._id),
      activity: c.activity,
      durationMin: c.durationMin,
      createdAt: c.createdAt.toISOString(),
      groupName: c.groupId ? (groupNames.get(c.groupId) ?? null) : null,
    })),
  });
});
