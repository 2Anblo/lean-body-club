/** Throw this from a route; the error handler sends `{ message }` with `status`. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const unauthorized = (message = 'Your session has ended. Please sign in again.') => new HttpError(401, message);
export const forbidden = (message) => new HttpError(403, message);
export const notFound = (message) => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

/** Two identical upserts can race on a unique index; the second one losing is fine. */
export async function ignoreDuplicate(promise) {
  try {
    return await promise;
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return null;
  }
}
