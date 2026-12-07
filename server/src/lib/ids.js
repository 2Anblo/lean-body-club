import mongoose from 'mongoose';

/** Parse a route param as an ObjectId, or return null (callers turn that into a 404). */
export function objectId(value) {
  return typeof value === 'string' && mongoose.isValidObjectId(value) && /^[a-f\d]{24}$/i.test(value)
    ? new mongoose.Types.ObjectId(value)
    : null;
}
