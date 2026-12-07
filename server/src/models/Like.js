import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  checkInId: { type: mongoose.Schema.Types.ObjectId, ref: 'CheckIn', required: true, index: true },
  createdAt: { type: Date, default: Date.now },
});
likeSchema.index({ userId: 1, checkInId: 1 }, { unique: true });

export const Like = mongoose.model('Like', likeSchema);
