import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetAndSeed } from '../src/seed.js';


let mongo;
export const app = createApp();

export async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('lbc-test'));
  await mongoose.connection.syncIndexes();
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export const resetDb = () => resetAndSeed();

/** A supertest agent-ish helper that sends the bearer token. */
export function as(token) {
  const auth = (r) => (token ? r.set('Authorization', `Bearer ${token}`) : r);
  return {
    get: (path) => auth(request(app).get(`/api${path}`)),
    post: (path, body) => auth(request(app).post(`/api${path}`)).send(body),
    patch: (path, body) => auth(request(app).patch(`/api${path}`)).send(body),
    delete: (path) => auth(request(app).delete(`/api${path}`)),
  };
}

export async function login(email = 'zhanboc2@illinois.edu', password = 'password123') {
  const res = await as().post('/auth/login', { email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}

let n = 0;
export async function signUp(overrides = {}) {
  n += 1;
  const res = await as().post('/auth/signup', {
    name: `Test Student ${n}`,
    email: `tester${n}@illinois.edu`,
    password: 'longenough',
    weeklyGoal: 3,
    ...overrides,
  });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
