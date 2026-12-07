import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  groupId: { type: String, ref: 'Group', required: true, index: true },
  joinedAt: { type: Date, default: Date.now },
});
membershipSchema.index({ userId: 1, groupId: 1 }, { unique: true });

export const Membership = mongoose.model('Membership', membershipSchema);
