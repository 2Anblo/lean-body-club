import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  checkInId: { type: mongoose.Schema.Types.ObjectId, ref: 'CheckIn', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now },
});
commentSchema.index({ checkInId: 1, createdAt: 1 });

export const Comment = mongoose.model('Comment', commentSchema);
