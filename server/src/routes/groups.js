import { Router } from 'express';
import { ignoreDuplicate, notFound } from '../lib/errors.js';
import { peopleById, toCheckIns, toGroup, toGroups } from '../lib/serialize.js';
import { requireAuth } from '../middleware/auth.js';
import { CheckIn, Group, Membership } from '../models/index.js';

export const router = Router();
router.use(requireAuth);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findGroup(id) {
  const g = typeof id === 'string' ? await Group.findById(id).lean() : null;
  if (!g) throw notFound('That group doesn’t exist.');
  return g;
}

router.get('/', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const filter = {};
  if (category) filter.category = category;
  if (q) {
    const re = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: re }, { category: re }, { tagline: re }, { description: re }];
  }
  const groups = await Group.find(filter).sort({ createdAt: 1, _id: 1 }).lean();
  res.json(await toGroups(groups, req.user._id));
});

router.get('/:id', async (req, res) => {
  const g = await findGroup(req.params.id);
  const memberships = await Membership.find({ groupId: g._id }).sort({ joinedAt: 1 }).lean();
  const people = await peopleById(memberships.map((m) => m.userId));
  res.json({
    ...(await toGroup(g, req.user._id)),
    members: memberships.map((m) => people.get(String(m.userId))),
  });
});

// Join. Joining twice is fine (upsert).
router.post('/:id/members', async (req, res) => {
  const g = await findGroup(req.params.id);
  await ignoreDuplicate(
    Membership.updateOne(
      { userId: req.user._id, groupId: g._id },
      { $setOnInsert: { joinedAt: new Date() } },
      { upsert: true },
    ),
  );
  res.json(await toGroup(g, req.user._id));
});

router.delete('/:id/members/me', async (req, res) => {
  const g = await findGroup(req.params.id);
  await Membership.deleteOne({ userId: req.user._id, groupId: g._id });
  res.json(await toGroup(g, req.user._id));
});

// Group feed. Non-members can read it too, as a preview.
router.get('/:id/checkins', async (req, res) => {
  const g = await findGroup(req.params.id);
  const rows = await CheckIn.find({ groupId: g._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json(await toCheckIns(rows, req.user._id));
});
