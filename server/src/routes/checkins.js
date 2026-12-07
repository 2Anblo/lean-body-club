import { Router } from 'express';
import { forbidden, ignoreDuplicate, notFound } from '../lib/errors.js';
import { objectId } from '../lib/ids.js';
import { peopleById, toCheckIn, toCheckIns, toComment } from '../lib/serialize.js';
import * as v from '../lib/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { CheckIn, Comment, Group, Like, Membership } from '../models/index.js';

export const router = Router();
router.use(requireAuth);

const FEED_SIZE = 6;

/** A check-in the viewer may see: any group check-in, or their own private one. Otherwise 404. */
async function findVisible(id, viewerId) {
  const _id = objectId(id);
  const c = _id ? await CheckIn.findById(_id).lean() : null;
  if (!c || (c.groupId === null && !c.userId.equals(viewerId))) throw notFound('That check-in doesn’t exist.');
  return c;
}

router.post('/', async (req, res) => {
  const b = v.body(req);
  const activity = v.activity(b.activity);
  const durationMin = v.durationMin(b.durationMin);
  const reflection = v.reflection(b.reflection);
  const groupId = b.groupId === undefined || b.groupId === null || b.groupId === '' ? null : b.groupId;

  if (groupId !== null) {
    if (typeof groupId !== 'string' || !(await Group.exists({ _id: groupId }))) {
      throw notFound('That group doesn’t exist.');
    }
    if (!(await Membership.exists({ groupId, userId: req.user._id }))) {
      throw forbidden('Join the group before posting to it.');
    }
  }

  const row = await CheckIn.create({ userId: req.user._id, groupId, activity, durationMin, reflection });
  res.status(201).json(await toCheckIn(row.toObject(), req.user._id));
});

// Home feed: the newest check-ins from groups I belong to.
router.get('/feed', async (req, res) => {
  const mine = await Membership.find({ userId: req.user._id }, { groupId: 1 }).lean();
  const groupIds = mine.map((m) => m.groupId);
  const rows = groupIds.length
    ? await CheckIn.find({ groupId: { $in: groupIds } }).sort({ createdAt: -1 }).limit(FEED_SIZE).lean()
    : [];
  res.json(await toCheckIns(rows, req.user._id));
});

router.get('/:id', async (req, res) => {
  const c = await findVisible(req.params.id, req.user._id);
  res.json(await toCheckIn(c, req.user._id));
});

// Liking twice is fine.
router.post('/:id/like', async (req, res) => {
  const c = await findVisible(req.params.id, req.user._id);
  await ignoreDuplicate(
    Like.updateOne(
      { userId: req.user._id, checkInId: c._id },
      { $setOnInsert: { createdAt: new Date() } },
      { upsert: true },
    ),
  );
  res.json(await toCheckIn(c, req.user._id));
});

router.delete('/:id/like', async (req, res) => {
  const c = await findVisible(req.params.id, req.user._id);
  await Like.deleteOne({ userId: req.user._id, checkInId: c._id });
  res.json(await toCheckIn(c, req.user._id));
});

router.get('/:id/comments', async (req, res) => {
  const c = await findVisible(req.params.id, req.user._id);
  const rows = await Comment.find({ checkInId: c._id }).sort({ createdAt: 1, _id: 1 }).lean();
  const people = await peopleById(rows.map((m) => m.userId));
  res.json(rows.map((m) => toComment(m, people.get(String(m.userId)))));
});

router.post('/:id/comments', async (req, res) => {
  const c = await findVisible(req.params.id, req.user._id);
  const text = v.commentText(v.body(req).text);
  const row = await Comment.create({ checkInId: c._id, userId: req.user._id, text });
  const people = await peopleById([req.user._id]);
  res.status(201).json(toComment(row, people.get(String(req.user._id))));
});
