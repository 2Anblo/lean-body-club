// Demo data: the same groups, people, check-ins and comments as the client's mock
// (client/src/api/mockDb.ts), plus a few extra members so the group numbers feel lived-in.
// Every count the API returns is computed from these rows, nothing is faked.
import bcrypt from 'bcryptjs';
import { DateTime } from 'luxon';
import mongoose from 'mongoose';
import { config } from './config.js';
import { defaultReminders } from './lib/constants.js';
import { CheckIn, Comment, Group, Like, Membership, Session, User } from './models/index.js';

export const DEMO_ACCOUNT = { email: 'zhanboc2@illinois.edu', password: 'password123' };

const GROUPS = [
  {
    _id: 'g-morning-runners',
    name: 'Morning Runners',
    initials: 'MR',
    category: 'Running',
    level: 'Beginner-friendly',
    description: 'Easy-pace runs around campus. Any distance counts — show up, check in, and cheer each other on.',
    tagline: 'Easy-pace runs around campus',
    imageUrl: '/images/morning-runners.jpg',
    typicalGoal: 3,
  },
  {
    _id: 'g-gym-beginners',
    name: 'Gym Beginners',
    initials: 'GB',
    category: 'Strength',
    level: 'Beginner-friendly',
    description: 'New to lifting? Learn the basics together — form tips, simple routines, no ego.',
    tagline: 'New to lifting? Start here',
    imageUrl: '/images/gym-beginners.jpg',
    typicalGoal: 2,
  },
  {
    _id: 'g-campus-walkers',
    name: 'Campus Walkers',
    initials: 'CW',
    category: 'Walking',
    level: 'All levels',
    description: 'Walks between classes count! Log your strolls and keep each other moving.',
    tagline: 'Walks between classes count',
    imageUrl: '/images/campus-walkers.jpg',
    typicalGoal: 4,
  },
  {
    _id: 'g-yoga-stretch',
    name: 'Yoga & Stretch',
    initials: 'YS',
    category: 'Mobility',
    level: 'Beginner-friendly',
    description: 'Gentle stretching and yoga to recover, de-stress, and stay mobile.',
    tagline: 'Recover, de-stress, stay mobile',
    imageUrl: '/images/yoga-stretch.jpg',
    typicalGoal: 2,
  },
];

// [key, name, email]
const PEOPLE = [
  ['zhanbo', 'Zhanbo Chen', DEMO_ACCOUNT.email],
  ['alex', 'Alex Kim', 'alexk3@illinois.edu'],
  ['priya', 'Priya Shah', 'priyas7@illinois.edu'],
  ['jordan', 'Jordan Lee', 'jlee212@illinois.edu'],
  ['maya', 'Maya Torres', 'mtorres9@illinois.edu'],
  ['sam', 'Sam Patel', 'spatel44@illinois.edu'],
  ['lena', 'Lena Wu', 'lenawu2@illinois.edu'],
  ['diego', 'Diego Ramirez', 'dramir12@illinois.edu'],
  ['hannah', 'Hannah Okafor', 'hokafor2@illinois.edu'],
  ['kevin', 'Kevin Zhang', 'kzhang88@illinois.edu'],
  ['olivia', 'Olivia Brooks', 'obrooks3@illinois.edu'],
  ['ravi', 'Ravi Menon', 'rmenon5@illinois.edu'],
];

const MEMBERSHIPS = {
  'g-morning-runners': ['alex', 'priya', 'jordan', 'maya', 'sam', 'diego', 'kevin', 'olivia'],
  'g-gym-beginners': ['maya', 'jordan', 'kevin', 'ravi', 'hannah'],
  'g-campus-walkers': ['sam', 'priya', 'lena', 'hannah', 'olivia', 'ravi'],
  'g-yoga-stretch': ['lena', 'alex', 'hannah'],
};

/** Insert the demo data. Assumes empty collections. */
export async function seed(now = new Date()) {
  const ago = (minutes) => new Date(now.getTime() - minutes * 60_000);
  const weekStart = DateTime.fromJSDate(now, { zone: config.timeZone }).startOf('week');
  // A time earlier this week (so the demo user starts at 2 of 3), never in the future.
  const earlierThisWeek = (day, hour, fallbackMinutesAgo) => {
    const d = weekStart.plus({ days: day }).set({ hour }).toJSDate();
    if (d < now) return d;
    return new Date(Math.max(weekStart.toMillis() + 60_000, now.getTime() - fallbackMinutesAgo * 60_000));
  };

  const passwordHash = await bcrypt.hash(DEMO_ACCOUNT.password, 10);
  const ids = Object.fromEntries(PEOPLE.map(([key]) => [key, new mongoose.Types.ObjectId()]));

  await User.insertMany(
    PEOPLE.map(([key, name, email]) => ({
      _id: ids[key],
      name,
      email,
      passwordHash,
      weeklyGoal: 3,
      bio: key === 'zhanbo' ? 'Trying to run 3x a week this semester.' : '',
      favoriteActivities: key === 'zhanbo' ? ['Running', 'Strength'] : [],
      reminders: defaultReminders(),
      createdAt: ago(60 * 24 * (key === 'zhanbo' ? 12 : 40)),
    })),
  );

  await Group.insertMany(GROUPS.map((g, i) => ({ ...g, createdAt: ago(60 * 24 * 60 - i) })));

  await Membership.insertMany(
    Object.entries(MEMBERSHIPS).flatMap(([groupId, keys]) =>
      keys.map((key) => ({ userId: ids[key], groupId, joinedAt: ago(60 * 24 * 20) })),
    ),
  );

  // [key, author, group, activity, minutes, reflection, createdAt]
  const checkIns = [
    ['alex-1', 'alex', 'g-morning-runners', 'Running', 25, 'First 5K without stopping! Slow and steady.', ago(120)],
    ['priya-1', 'priya', 'g-morning-runners', 'Running', 40, 'Rainy loop around the Quad. Showing up is the hard part.', ago(60 * 26)],
    ['jordan-1', 'jordan', 'g-morning-runners', 'Running', 35, 'Early loop before my 9am. Legs felt fresh today.', ago(60 * 50)],
    ['diego-1', 'diego', 'g-morning-runners', 'Running', 20, 'Short shakeout run. Better than nothing!', ago(60 * 30)],
    ['maya-1', 'maya', 'g-gym-beginners', 'Strength', 45, 'Finally finished a full bodyweight squat set. Small wins!', ago(300)],
    ['kevin-1', 'kevin', 'g-gym-beginners', 'Strength', 50, 'Learned the deadlift hinge today. Light weight, good form.', ago(60 * 28)],
    ['sam-1', 'sam', 'g-campus-walkers', 'Walking', 30, 'Walked to the ARC instead of taking the bus. Nice sunset.', ago(60)],
    ['hannah-1', 'hannah', 'g-campus-walkers', 'Walking', 25, 'Took the long way to the library.', ago(60 * 20)],
    ['lena-1', 'lena', 'g-yoga-stretch', 'Yoga', 20, 'Short evening flow after a long study day. My back feels so much better.', ago(180)],
    // The demo user's own private workouts earlier this week (2 of 3).
    ['me-1', 'zhanbo', null, 'Running', 30, 'Easy jog around the block.', earlierThisWeek(0, 7, 180)],
    ['me-2', 'zhanbo', null, 'Strength', 45, 'First time trying the leg press.', earlierThisWeek(2, 18, 90)],
  ];
  const checkInIds = Object.fromEntries(checkIns.map(([key]) => [key, new mongoose.Types.ObjectId()]));
  await CheckIn.insertMany(
    checkIns.map(([key, author, groupId, activity, durationMin, reflection, createdAt]) => ({
      _id: checkInIds[key],
      userId: ids[author],
      groupId,
      activity,
      durationMin,
      reflection,
      createdAt,
    })),
  );

  // Likes from fellow group members.
  const likes = {
    'alex-1': ['priya', 'jordan', 'maya', 'sam', 'diego', 'olivia'],
    'priya-1': ['alex', 'jordan', 'maya', 'sam', 'kevin'],
    'jordan-1': ['alex', 'priya', 'olivia'],
    'diego-1': ['alex'],
    'maya-1': ['jordan', 'kevin', 'ravi', 'hannah'],
    'kevin-1': ['maya', 'ravi'],
    'sam-1': ['priya', 'lena', 'hannah', 'olivia', 'ravi'],
    'hannah-1': ['sam', 'lena'],
    'lena-1': ['alex', 'hannah'],
  };
  await Like.insertMany(
    Object.entries(likes).flatMap(([checkIn, keys]) =>
      keys.map((key) => ({ userId: ids[key], checkInId: checkInIds[checkIn], createdAt: ago(30) })),
    ),
  );

  // [checkIn, author, text, minutesAgo]
  const comments = [
    ['alex-1', 'priya', 'Huge! Want to join our easy 5K on Saturday?', 60],
    ['alex-1', 'jordan', 'Slow and steady is the way. Proud of you!', 45],
    ['priya-1', 'jordan', 'Rain runs count double. Nice work!', 180],
    ['priya-1', 'alex', 'The Quad loop is my favorite. Join us Saturday?', 120],
    ['priya-1', 'maya', 'Showing up is everything. Proud of you!', 60],
    ['maya-1', 'jordan', 'Your form looked great today!', 240],
    ['sam-1', 'priya', 'That walk is so underrated.', 50],
    ['sam-1', 'lena', 'Sunsets by the ARC are the best.', 30],
    ['lena-1', 'alex', 'Needed this after midterms.', 120],
  ];
  await Comment.insertMany(
    comments.map(([checkIn, author, text, minutesAgo]) => ({
      checkInId: checkInIds[checkIn],
      userId: ids[author],
      text,
      createdAt: ago(minutesAgo),
    })),
  );
}

/** Seed only when there are no groups yet. Returns true if it seeded. */
export async function seedIfEmpty() {
  if (await Group.exists({})) return false;
  await seed();
  return true;
}

/** Wipe every collection and seed again. */
export async function resetAndSeed() {
  await Promise.all([User, Session, Group, Membership, CheckIn, Like, Comment].map((m) => m.deleteMany({})));
  await seed();
}
