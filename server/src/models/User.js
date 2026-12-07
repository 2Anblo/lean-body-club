import mongoose from 'mongoose';
import { ACTIVITIES, defaultReminders } from '../lib/constants.js';

const reminderSchema = new mongoose.Schema(
  {
    daily: { type: Boolean, default: true },
    time: { type: String, default: '19:00' },
    days: { type: [Number], default: () => [0, 1, 2, 3, 4] },
    weeklySummaryEmail: { type: Boolean, default: true },
    commentNotifications: { type: Boolean, default: true },
    newMemberNotifications: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // bcrypt hash; never sent to the client (select: false).
    passwordHash: { type: String, required: true, select: false },
    weeklyGoal: { type: Number, required: true, min: 1, max: 14 },
    bio: { type: String, default: '', maxlength: 160 },
    favoriteActivities: { type: [{ type: String, enum: ACTIVITIES }], default: [] },
    reminders: { type: reminderSchema, default: defaultReminders },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
