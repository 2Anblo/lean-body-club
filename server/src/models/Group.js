import mongoose from 'mongoose';
import { GROUP_CATEGORIES } from '../lib/constants.js';

// Groups use readable string ids ("g-morning-runners") so links stay stable across reseeds.
const groupSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true },
    category: { type: String, required: true, enum: GROUP_CATEGORIES },
    level: { type: String, default: 'All levels' },
    description: { type: String, default: '' },
    tagline: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    typicalGoal: { type: Number, default: 3 },
  },
  { timestamps: true },
);

export const Group = mongoose.model('Group', groupSchema);
