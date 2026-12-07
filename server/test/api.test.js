import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { User } from '../src/models/index.js';
import { as, login, resetDb, signUp, startDb, stopDb } from './helpers.js';

before(startDb);
after(stopDb);
beforeEach(resetDb);

describe('auth', () => {
  test('sign up returns a session, stores a hash, and lowercases the email', async () => {
    const res = await as().post('/auth/signup', {
      name: '  Ada Lovelace ',
      email: 'ADA2@Illinois.edu',
      password: 'supersecret',
      weeklyGoal: 4,
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'ada2@illinois.edu');
    assert.equal(res.body.user.name, 'Ada Lovelace');
    assert.equal(res.body.user.weeklyGoal, 4);
    assert.equal(res.body.user.password, undefined);
    assert.equal(res.body.user.passwordHash, undefined);
    assert.deepEqual(res.body.user.reminders.days, [0, 1, 2, 3, 4]);

    const row = await User.findOne({ email: 'ada2@illinois.edu' }).select('+passwordHash').lean();
    assert.notEqual(row.passwordHash, 'supersecret');
    assert.match(row.passwordHash, /^\$2[aby]\$/);
  });

  test('sign up validation', async () => {
    const base = { name: 'A', email: 'a@illinois.edu', password: 'longenough', weeklyGoal: 3 };
    const cases = [
      [{ name: '' }, 'Please enter your name.'],
      [{ name: 'x'.repeat(61) }, 'Name must be 60 characters or fewer.'],
      [{ email: 'a@gmail.com' }, 'Use your @illinois.edu email address.'],
      [{ password: 'short' }, 'Password must be at least 8 characters.'],
      [{ weeklyGoal: 0 }, 'Weekly goal must be between 1 and 14 workouts.'],
      [{ weeklyGoal: 2.5 }, 'Weekly goal must be between 1 and 14 workouts.'],
    ];
    for (const [patch, message] of cases) {
      const res = await as().post('/auth/signup', { ...base, ...patch });
      assert.equal(res.status, 400, JSON.stringify(patch));
      assert.equal(res.body.message, message);
    }
  });

  test('duplicate email is 409, case-insensitively', async () => {
    const res = await as().post('/auth/signup', {
      name: 'Copy',
      email: 'ZhanboC2@illinois.edu',
      password: 'longenough',
      weeklyGoal: 3,
    });
    assert.equal(res.status, 409);
  });

  test('login, me, logout', async () => {
    assert.equal((await as().post('/auth/login', { email: 'zhanboc2@illinois.edu', password: 'nope-nope' })).status, 401);
    assert.equal((await as().post('/auth/login', { email: 'ghost@illinois.edu', password: 'whatever1' })).status, 404);

    const token = await login('  ZHANBOC2@illinois.edu ');
    const me = await as(token).get('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.name, 'Zhanbo Chen');

    assert.equal((await as(token).post('/auth/logout')).status, 204);
    assert.equal((await as(token).get('/auth/me')).status, 401);
  });

  test('protected routes need a valid token', async () => {
    assert.equal((await as().get('/groups')).status, 401);
    assert.equal((await as('garbage').get('/groups')).status, 401);
    const res = await as('garbage').get('/auth/me');
    assert.ok(res.body.message);
  });
});

describe('users', () => {
  test('PATCH /users/me updates allowed fields with validation', async () => {
    const token = await login();
    const ok = await as(token).patch('/users/me', {
      name: 'Zhanbo C.',
      weeklyGoal: 5,
      bio: ' Running more. ',
      favoriteActivities: ['Yoga', 'Yoga', 'Running'],
      reminders: {
        daily: false,
        time: '07:30',
        days: [4, 0, 0],
        weeklySummaryEmail: false,
        commentNotifications: true,
        newMemberNotifications: true,
      },
      email: 'hacker@illinois.edu',
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.name, 'Zhanbo C.');
    assert.equal(ok.body.weeklyGoal, 5);
    assert.equal(ok.body.bio, 'Running more.');
    assert.deepEqual(ok.body.favoriteActivities, ['Yoga', 'Running']);
    assert.deepEqual(ok.body.reminders.days, [0, 4]);
    assert.equal(ok.body.email, 'zhanboc2@illinois.edu');

    for (const [patch, message] of [
      [{ name: '  ' }, 'Name can’t be empty.'],
      [{ weeklyGoal: 15 }, 'Weekly goal must be between 1 and 14 workouts.'],
      [{ bio: 'x'.repeat(161) }, 'Bio must be 160 characters or fewer.'],
      [{ favoriteActivities: ['Swimming'] }, 'Unknown activity.'],
    ]) {
      const res = await as(token).patch('/users/me', patch);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, message);
    }
    const badTime = await as(token).patch('/users/me', { reminders: { ...ok.body.reminders, time: '7pm' } });
    assert.equal(badTime.body.message, 'Reminder time must look like 19:00.');
    const badDay = await as(token).patch('/users/me', { reminders: { ...ok.body.reminders, days: [7] } });
    assert.equal(badDay.body.message, 'Unknown reminder day.');
  });

  test('week summary counts this week, private check-ins included', async () => {
    const token = await login();
    const before = (await as(token).get('/users/me/week')).body;
    assert.equal(before.goal, 3);
    assert.equal(before.count, 2);
    assert.equal(before.totalMinutes, 75);
    assert.equal(before.minutesByDay.length, 7);
    assert.equal(before.activeDays.length, 7);

    await as(token).post('/checkins', { groupId: null, activity: 'Cycling', durationMin: 15, reflection: '' });
    const afterRes = (await as(token).get('/users/me/week')).body;
    assert.equal(afterRes.count, 3);
    assert.equal(afterRes.totalMinutes, 90);
    assert.equal(afterRes.entries[0].activity, 'Cycling');
    assert.equal(afterRes.entries[0].groupName, null);
    // Monday 00:00 in Chicago is 05:00 or 06:00 UTC.
    assert.match(afterRes.weekStart, /T0[56]:00:00\.000Z$/);
  });
});

describe('groups', () => {
  test('list, search and filter', async () => {
    const token = await login();
    const all = (await as(token).get('/groups')).body;
    assert.equal(all.length, 4);
    const runners = all.find((g) => g.id === 'g-morning-runners');
    assert.equal(runners.memberCount, 8);
    assert.equal(runners.isMember, false);
    assert.equal(runners.imageUrl, '/images/morning-runners.jpg');

    assert.deepEqual((await as(token).get('/groups?q=LIFTING')).body.map((g) => g.id), ['g-gym-beginners']);
    assert.deepEqual((await as(token).get('/groups?category=Mobility')).body.map((g) => g.id), ['g-yoga-stretch']);
    assert.deepEqual((await as(token).get('/groups?q=(')).body, []);
  });

  test('join twice, detail, leave', async () => {
    const token = await login();
    const joined = await as(token).post('/groups/g-yoga-stretch/members');
    assert.equal(joined.status, 200);
    assert.equal(joined.body.isMember, true);
    assert.equal(joined.body.memberCount, 4);
    const again = await as(token).post('/groups/g-yoga-stretch/members');
    assert.equal(again.body.memberCount, 4);

    const detail = (await as(token).get('/groups/g-yoga-stretch')).body;
    assert.ok(detail.members.some((m) => m.name === 'Zhanbo Chen' && m.initials === 'ZC'));

    const left = await as(token).delete('/groups/g-yoga-stretch/members/me');
    assert.equal(left.body.isMember, false);
    assert.equal(left.body.memberCount, 3);

    assert.equal((await as(token).get('/groups/nope')).status, 404);
    assert.equal((await as(token).post('/groups/nope/members')).status, 404);
  });

  test('non-members can preview the feed; weekly stats count check-ins', async () => {
    const token = await login();
    const feed = (await as(token).get('/groups/g-morning-runners/checkins')).body;
    assert.ok(feed.length >= 3);
    assert.ok(feed[0].createdAt >= feed[1].createdAt);

    const before = (await as(token).get('/groups/g-morning-runners')).body;
    await as(token).post('/groups/g-morning-runners/members');
    await as(token).post('/checkins', { groupId: 'g-morning-runners', activity: 'Running', durationMin: 20, reflection: '' });
    const after = (await as(token).get('/groups/g-morning-runners')).body;
    assert.equal(after.checkInsThisWeek, before.checkInsThisWeek + 1);
    assert.equal(after.activeMembersThisWeek, before.activeMembersThisWeek + 1);
  });
});

describe('check-ins', () => {
  test('posting rules', async () => {
    const token = await login();
    const post = (body) => as(token).post('/checkins', { groupId: null, activity: 'Running', durationMin: 30, reflection: '', ...body });

    assert.equal((await post({ groupId: 'g-gym-beginners' })).status, 403);
    assert.equal((await post({ groupId: 'g-nope' })).status, 404);
    assert.equal((await post({ activity: 'Swimming' })).body.message, 'Pick an activity.');
    assert.equal((await post({ durationMin: 0 })).status, 400);
    assert.equal((await post({ durationMin: 601 })).status, 400);
    assert.equal((await post({ durationMin: '30' })).status, 400);
    assert.equal((await post({ reflection: 'x'.repeat(281) })).status, 400);

    await as(token).post('/groups/g-gym-beginners/members');
    const ok = await post({ groupId: 'g-gym-beginners', activity: 'Strength', reflection: '  Leg day  ' });
    assert.equal(ok.status, 201);
    assert.deepEqual(ok.body.group, { id: 'g-gym-beginners', name: 'Gym Beginners' });
    assert.equal(ok.body.reflection, 'Leg day');
    assert.equal(ok.body.likeCount, 0);
    assert.equal(ok.body.author.name, 'Zhanbo Chen');
  });

  test('private check-ins are only visible to the author', async () => {
    const me = await login();
    const mine = (await as(me).post('/checkins', { groupId: null, activity: 'Yoga', durationMin: 10, reflection: '' })).body;
    assert.equal(mine.group, null);
    assert.equal((await as(me).get(`/checkins/${mine.id}`)).status, 200);

    const other = (await signUp()).token;
    assert.equal((await as(other).get(`/checkins/${mine.id}`)).status, 404);
    assert.equal((await as(other).post(`/checkins/${mine.id}/like`)).status, 404);
    assert.equal((await as(other).get(`/checkins/${mine.id}/comments`)).status, 404);
    assert.equal((await as(other).get('/checkins/not-an-id')).status, 404);
  });

  test('home feed shows the newest 6 from my groups only', async () => {
    const token = (await signUp()).token;
    assert.deepEqual((await as(token).get('/checkins/feed')).body, []);
    await as(token).post('/groups/g-morning-runners/members');
    const feed = (await as(token).get('/checkins/feed')).body;
    assert.ok(feed.length > 0 && feed.length <= 6);
    assert.ok(feed.every((c) => c.group?.id === 'g-morning-runners'));
  });

  test('likes are idempotent and counted', async () => {
    const token = await login();
    const [first] = (await as(token).get('/groups/g-morning-runners/checkins')).body;
    const liked = (await as(token).post(`/checkins/${first.id}/like`)).body;
    assert.equal(liked.likedByMe, true);
    assert.equal(liked.likeCount, first.likeCount + 1);
    const twice = (await as(token).post(`/checkins/${first.id}/like`)).body;
    assert.equal(twice.likeCount, first.likeCount + 1);
    const unliked = (await as(token).delete(`/checkins/${first.id}/like`)).body;
    assert.equal(unliked.likedByMe, false);
    assert.equal(unliked.likeCount, first.likeCount);
  });

  test('comments: oldest first, trimmed, validated', async () => {
    const token = await login();
    const [first] = (await as(token).get('/groups/g-morning-runners/checkins')).body;
    assert.equal((await as(token).post(`/checkins/${first.id}/comments`, { text: '   ' })).body.message, 'Write something before sending.');
    assert.equal((await as(token).post(`/checkins/${first.id}/comments`, { text: 'x'.repeat(501) })).status, 400);

    const created = await as(token).post(`/checkins/${first.id}/comments`, { text: '  Nice run!  ' });
    assert.equal(created.status, 201);
    assert.equal(created.body.text, 'Nice run!');
    assert.equal(created.body.author.initials, 'ZC');

    const list = (await as(token).get(`/checkins/${first.id}/comments`)).body;
    assert.equal(list.at(-1).id, created.body.id);
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].createdAt <= list[i].createdAt);

    const refreshed = (await as(token).get(`/checkins/${first.id}`)).body;
    assert.equal(refreshed.commentCount, first.commentCount + 1);
  });
});

describe('errors', () => {
  test('unknown routes and bad JSON return { message }', async () => {
    const token = await login();
    const missing = await as(token).get('/nope');
    assert.equal(missing.status, 404);
    assert.ok(missing.body.message);

    const bad = await as(token).post('/checkins').set('Content-Type', 'application/json').send('{oops');
    assert.equal(bad.status, 400);
    assert.ok(bad.body.message);
  });
});
