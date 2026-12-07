import mongoose from 'mongoose';

// One row per signed-in device. Only a SHA-256 hash of the token is stored,
// so a database leak does not hand out working sessions.
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  createdAt: { type: Date, default: Date.now },
  // TTL index: MongoDB deletes the row once it expires.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export const Session = mongoose.model('Session', sessionSchema);
