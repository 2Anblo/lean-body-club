import mongoose from 'mongoose';
import { ACTIVITIES } from '../lib/constants.js';

const checkInSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // null = private: only the author can see it.
  groupId: { type: String, ref: 'Group', default: null },
  activity: { type: String, required: true, enum: ACTIVITIES },
  durationMin: { type: Number, required: true, min: 1, max: 600 },
  reflection: { type: String, default: '', maxlength: 280 },
  createdAt: { type: Date, default: Date.now },
});
checkInSchema.index({ groupId: 1, createdAt: -1 });
checkInSchema.index({ userId: 1, createdAt: -1 });

export const CheckIn = mongoose.model('CheckIn', checkInSchema);
