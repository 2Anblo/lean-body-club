// Turn database rows into the JSON shapes in docs/api.md / client/src/types.ts.
// Counts are always computed from the source collections so they can't drift.
import { CheckIn, Comment, Group, Like, Membership, User } from '../models/index.js';
import { initialsOf } from './people.js';
import { currentWeek } from './week.js';

const FORMER_MEMBER = 'Former member';

export function toUser(u) {
  const r = u.reminders ?? {};
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    weeklyGoal: u.weeklyGoal,
    bio: u.bio ?? '',
    favoriteActivities: [...(u.favoriteActivities ?? [])],
    reminders: {
      daily: Boolean(r.daily),
      time: r.time ?? '19:00',
      days: [...(r.days ?? [])],
      weeklySummaryEmail: Boolean(r.weeklySummaryEmail),
      commentNotifications: Boolean(r.commentNotifications),
      newMemberNotifications: Boolean(r.newMemberNotifications),
    },
    createdAt: new Date(u.createdAt).toISOString(),
  };
}

export function toPerson(id, name) {
  const n = name ?? FORMER_MEMBER;
  return { id: String(id), name: n, initials: initialsOf(n) };
}

/** Map of userId -> PersonSummary for a set of ids, in one query. */
export async function peopleById(ids) {
  const unique = [...new Set(ids.map(String))];
  const users = await User.find({ _id: { $in: unique } }, { name: 1 }).lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return new Map(unique.map((id) => [id, toPerson(id, names.get(id))]));
}

/** Count rows per value of `field`, for rows matching `match`. Returns Map<String(value), number>. */
async function countBy(model, field, match) {
  const rows = await model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

export async function toGroups(groups, viewerId) {
  if (groups.length === 0) return [];
  const ids = groups.map((g) => g._id);
  const { start } = currentWeek();
  const [memberCounts, mine, weekStats] = await Promise.all([
    countBy(Membership, 'groupId', { groupId: { $in: ids } }),
    Membership.find({ groupId: { $in: ids }, userId: viewerId }, { groupId: 1 }).lean(),
    CheckIn.aggregate([
      { $match: { groupId: { $in: ids }, createdAt: { $gte: start } } },
      { $group: { _id: '$groupId', checkIns: { $sum: 1 }, authors: { $addToSet: '$userId' } } },
    ]),
  ]);
  const joined = new Set(mine.map((m) => m.groupId));
  const week = new Map(weekStats.map((w) => [w._id, { checkIns: w.checkIns, active: w.authors.length }]));
  return groups.map((g) => ({
    id: g._id,
    name: g.name,
    initials: g.initials,
    category: g.category,
    level: g.level,
    description: g.description,
    tagline: g.tagline,
    imageUrl: g.imageUrl,
    typicalGoal: g.typicalGoal,
    memberCount: memberCounts.get(g._id) ?? 0,
    checkInsThisWeek: week.get(g._id)?.checkIns ?? 0,
    activeMembersThisWeek: week.get(g._id)?.active ?? 0,
    isMember: joined.has(g._id),
  }));
}

export async function toGroup(group, viewerId) {
  const [g] = await toGroups([group], viewerId);
  return g;
}

export async function toCheckIns(rows, viewerId) {
  if (rows.length === 0) return [];
  const ids = rows.map((c) => c._id);
  const groupIds = [...new Set(rows.map((c) => c.groupId).filter(Boolean))];
  const [people, groups, likeCounts, myLikes, commentCounts] = await Promise.all([
    peopleById(rows.map((c) => c.userId)),
    Group.find({ _id: { $in: groupIds } }, { name: 1 }).lean(),
    countBy(Like, 'checkInId', { checkInId: { $in: ids } }),
    Like.find({ checkInId: { $in: ids }, userId: viewerId }, { checkInId: 1 }).lean(),
    countBy(Comment, 'checkInId', { checkInId: { $in: ids } }),
  ]);
  const groupNames = new Map(groups.map((g) => [g._id, g.name]));
  const liked = new Set(myLikes.map((l) => String(l.checkInId)));
  return rows.map((c) => {
    const id = String(c._id);
    const groupName = c.groupId ? groupNames.get(c.groupId) : undefined;
    return {
      id,
      group: c.groupId && groupName !== undefined ? { id: c.groupId, name: groupName } : null,
      author: people.get(String(c.userId)),
      activity: c.activity,
      durationMin: c.durationMin,
      reflection: c.reflection ?? '',
      createdAt: new Date(c.createdAt).toISOString(),
      likeCount: likeCounts.get(id) ?? 0,
      likedByMe: liked.has(id),
      commentCount: commentCounts.get(id) ?? 0,
    };
  });
}

export async function toCheckIn(row, viewerId) {
  const [c] = await toCheckIns([row], viewerId);
  return c;
}

export function toComment(m, person) {
  return {
    id: String(m._id),
    checkInId: String(m.checkInId),
    author: person,
    text: m.text,
    createdAt: new Date(m.createdAt).toISOString(),
  };
}
