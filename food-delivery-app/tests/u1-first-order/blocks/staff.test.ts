import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { PASSWORD_WORK, createPasswords } from '../../../server/blocks/staff/passwords.ts';
import { finishWithin } from '../../../server/platform/finishing-time.ts';
import { createBlocks, expectRefused, type Blocks } from '../support/blocks.ts';
import { DAY, HOUR, MINUTE, ORDINARY_EVENING, SECOND } from '../support/test-clock.ts';

let app: Blocks;
beforeAll(async () => {
  app = await createBlocks();
});
afterAll(() => app.close());
beforeEach(async () => {
  app.clock.set(ORDINARY_EVENING);
  app.limitsReached.length = 0;
  app.signInRecords.length = 0;
  await app.own.look.query('DELETE FROM sign_in_limit');
});

const whoIs = (signIn: string | undefined) =>
  app.database.oneReading((reading) => app.staff.whoIsAsking(reading, signIn));

test('BR1.2: the right username and password sign someone in, whatever the capital letters', async () => {
  const { password } = await app.newPerson('administrator', 'meera-admin');
  const { me, signIn } = await app.signIn('  Meera-ADMIN ', password);
  expect(me).toEqual({
    username: 'meera-admin',
    role: 'administrator',
    endsAt: '2027-01-06T05:00:00.000+05:30',
  });
  await expect(whoIs(signIn)).resolves.toMatchObject({ username: 'meera-admin' });
  await expectRefused(app.signIn('meera-admin', password.toUpperCase()), 'NOT_ALLOWED');
  const stored = await app.own.look.query<{ copy: Buffer }>(
    'SELECT sign_in_copy AS copy FROM sign_in',
  );
  for (const row of stored.rows) expect(row.copy.toString('base64url')).not.toBe(signIn);
});

test('BR1.3: every wrong sign-in gets the same message, and a typed username is not written down', async () => {
  await app.newPerson('rider', 'kiran-rider');
  app.signInRecords.length = 0;
  const wrongPassword = await expectRefused(app.signIn('kiran-rider', 'wrong'), 'NOT_ALLOWED');
  const wrongName = await expectRefused(app.signIn('my-password-7', 'wrong'), 'NOT_ALLOWED');
  expect(wrongPassword.refusals).toEqual(wrongName.refusals);
  expect(wrongName.refusals[0]?.message).toBe('That username or password is not right');
  expect(JSON.stringify(app.signInRecords)).not.toContain('my-password-7');
  const limits = await app.own.look.query('SELECT limit_key FROM sign_in_limit');
  expect(limits.rows).toHaveLength(3);
  expect(JSON.stringify(limits.rows)).not.toMatch(/my-password-7|kiran|192\.0\.2/);
});

test('BR1.4: after 5 wrong tries a device waits 15 minutes, and then starts from zero', async () => {
  const { password } = await app.newPerson('rider', 'waiting-rider');
  for (let tries = 0; tries < 5; tries += 1) {
    await expectRefused(app.signIn('waiting-rider', 'wrong'), 'NOT_ALLOWED');
    app.clock.forward(MINUTE);
  }
  // The fifth try was at 7:04, so the wait ends at 7:19.
  const refused = await expectRefused(app.signIn('waiting-rider', password), 'TOO_MANY_TRIES');
  expect(refused.tryAgainAt).toEqual(new Date('2027-01-04T19:19:00+05:30'));
  // Trying again does not make the wait longer. Another household is not affected.
  app.clock.set('2027-01-04T19:18:59+05:30');
  await expectRefused(app.signIn('waiting-rider', password), 'TOO_MANY_TRIES');
  await app.signIn('waiting-rider', password, { internetAddress: '192.0.2.9' });
  app.clock.set('2027-01-04T19:19:00+05:30');
  for (let tries = 0; tries < 4; tries += 1) {
    await expectRefused(app.signIn('waiting-rider', 'wrong'), 'NOT_ALLOWED');
  }
  await expect(app.signIn('waiting-rider', password)).resolves.toBeDefined();
  expect(app.limitsReached).toEqual([{ kind: 'device' }]);
});

test('BR1.4: wrong tries stop counting after 15 minutes, and a right one does not clear them', async () => {
  const { password } = await app.newPerson('rider', 'forgetful-rider');
  for (let tries = 0; tries < 4; tries += 1) {
    await expectRefused(app.signIn('forgetful-rider', 'wrong'), 'NOT_ALLOWED');
  }
  await app.signIn('forgetful-rider', password);
  app.clock.forward(15 * MINUTE - SECOND);
  await expectRefused(app.signIn('forgetful-rider', 'wrong'), 'NOT_ALLOWED');
  await expectRefused(app.signIn('forgetful-rider', password), 'TOO_MANY_TRIES');

  await app.own.look.query('DELETE FROM sign_in_limit');
  for (let tries = 0; tries < 4; tries += 1) {
    await expectRefused(app.signIn('forgetful-rider', 'wrong'), 'NOT_ALLOWED');
  }
  app.clock.forward(15 * MINUTE);
  await expectRefused(app.signIn('forgetful-rider', 'wrong'), 'NOT_ALLOWED');
  await expect(app.signIn('forgetful-rider', password)).resolves.toBeDefined();
});

test('FD8: 50 wrong passwords at once from one device, at most 5 are checked', async () => {
  await app.newPerson('rider', 'attacked-rider');
  app.signInRecords.length = 0;
  const all = await Promise.allSettled(
    Array.from({ length: 50 }, (_, index) => app.signIn('attacked-rider', `wrong ${index}`)),
  );
  expect(all.every((one) => one.status === 'rejected')).toBe(true);
  const events = app.signInRecords.map((record) => record.event);
  expect(events.filter((event) => event === 'wrongTry')).toHaveLength(5);
  expect(events.filter((event) => event === 'refusedByLimit')).toHaveLength(45);
  await expectRefused(app.signIn('attacked-rider', 'wrong'), 'TOO_MANY_TRIES');
});

test('MC6: 20 wrong passwords from several devices make a username wait, and nobody learns which limit', async () => {
  const { password, signIn } = await app.newPerson('administrator', 'target-admin');
  for (let tries = 0; tries < 20; tries += 1) {
    const internetAddress = `198.51.100.${Math.floor(tries / 4)}`;
    await expectRefused(app.signIn('target-admin', 'wrong', { internetAddress }), 'NOT_ALLOWED');
  }
  const refused = await expectRefused(
    app.signIn('target-admin', password, { internetAddress: '203.0.113.1' }),
    'TOO_MANY_TRIES',
  );
  expect(refused.refusals[0]?.message).toBe('Too many tries. Try again in 15 minutes.');
  expect(app.limitsReached).toEqual([
    { kind: 'username', staffNumber: expect.any(Number) as number },
  ]);
  // People who are signed in carry on.
  await expect(whoIs(signIn)).resolves.toBeDefined();
  // The same way for a username that does not exist, but nobody is warned.
  app.limitsReached.length = 0;
  for (let tries = 0; tries < 20; tries += 1) {
    const internetAddress = `198.51.100.${100 + Math.floor(tries / 4)}`;
    await expectRefused(app.signIn('nobody-here', 'wrong', { internetAddress }), 'NOT_ALLOWED');
  }
  await expectRefused(
    app.signIn('nobody-here', 'wrong', { internetAddress: '203.0.113.2' }),
    'TOO_MANY_TRIES',
  );
  expect(app.limitsReached).toEqual([]);
});

test('NFR7.5: a device that signed in before keeps its own count, for the same username only', async () => {
  const { password, device } = await app.newPerson('rider', 'known-rider');
  for (let tries = 0; tries < 5; tries += 1) {
    await expectRefused(app.signIn('someone-else', 'wrong'), 'NOT_ALLOWED');
  }
  await expectRefused(app.signIn('known-rider', password), 'TOO_MANY_TRIES');
  await expectRefused(app.signIn('someone-else', 'wrong', { device }), 'TOO_MANY_TRIES');
  await expectRefused(app.signIn('known-rider', password, { device: 'made-up' }), 'TOO_MANY_TRIES');
  const again = await app.signIn('known-rider', password, { device });
  expect(again.device).toBe(device);
  // After 90 days without signing in, the device is a stranger again.
  app.clock.forward(90 * DAY);
  const later = await app.signIn('known-rider', password, { device });
  expect(later.device).not.toBe(device);
});

test('FD4: signed in on Monday at 6 pm, still in on Wednesday at 4:59 am, and out at 5 am', async () => {
  app.clock.set('2027-01-04T18:00:00+05:30');
  const { signIn } = await app.newPerson('rider');
  app.clock.set('2027-01-06T04:59:59+05:30');
  await expect(whoIs(signIn)).resolves.toBeDefined();
  app.clock.set('2027-01-06T05:00:00+05:30');
  await expectRefused(whoIs(signIn), 'SIGNED_OUT');
  await expectRefused(whoIs('made-up'), 'SIGNED_OUT');
  await expectRefused(whoIs(undefined), 'SIGNED_OUT');
});

test('BR1.7: signing out ends one device, and a new password ends them all and forgets them', async () => {
  const { password, signIn: phone, device } = await app.newPerson('rider', 'two-phones');
  const { signIn: tablet } = await app.signIn('two-phones', password);
  await app.database.change((change) => app.staff.signOut(change, phone));
  await expectRefused(whoIs(phone), 'SIGNED_OUT');
  await expect(whoIs(tablet)).resolves.toBeDefined();
  // Twice is the same as once.
  await app.database.change((change) => app.staff.signOut(change, phone));

  app.clock.forward(MINUTE);
  await app.database.change((change) =>
    app.staff.setPassword(change, 'two-phones', 'another-word'),
  );
  await expectRefused(whoIs(tablet), 'SIGNED_OUT');
  await expectRefused(app.signIn('two-phones', password), 'NOT_ALLOWED');
  const next = await app.signIn('two-phones', 'another-word', { device });
  expect(next.device).not.toBe(device);
});

test('UC4: a removed person is refused at the next request, everywhere', async () => {
  const { person, password, signIn } = await app.newPerson('rider', 'leaving-rider');
  await app.own.look.query('UPDATE staff_member SET removed_at = now() WHERE username = $1', [
    'leaving-rider',
  ]);
  await expectRefused(whoIs(signIn), 'SIGNED_OUT');
  await expectRefused(app.signIn('leaving-rider', password), 'NOT_ALLOWED');
  const hold = app.database.change((change) =>
    app.staff.holdRider(change, { riderId: person.staffId, orderNumber: 1 }),
  );
  await expectRefused(hold, 'RIDER_UNAVAILABLE');
});

test('BR1.8: an administrator may do everything except pick up, and a rider only their own part', async () => {
  const { person: administrator } = await app.newPerson('administrator');
  const { person: rider } = await app.newPerson('rider');
  const allowed = (by: typeof rider, action: Parameters<typeof app.staff.mayDo>[1]): boolean => {
    try {
      app.staff.mayDo(by, action);
      return true;
    } catch {
      return false;
    }
  };
  for (const action of ['tellKitchen', 'assignRider', 'deliver', 'cancel', 'seeOrders'] as const) {
    expect(allowed(administrator, action)).toBe(true);
  }
  expect(allowed(administrator, 'pickUp')).toBe(false);
  expect(allowed(rider, 'pickUp')).toBe(true);
  expect(allowed(rider, 'deliver')).toBe(true);
  for (const action of ['tellKitchen', 'assignRider', 'cancel', 'seeOrders', 'setMark'] as const) {
    expect(allowed(rider, action)).toBe(false);
  }
  // A person that nobody signed in is not accepted, however right it looks.
  expect(allowed({ ...administrator }, 'seeOrders')).toBe(false);
});

test('C4: an order holds one rider at most, and releasing twice does no harm', async () => {
  const { person: administrator } = await app.newPerson('administrator');
  const { person: first } = await app.newPerson('rider');
  const { person: second } = await app.newPerson('rider');
  const { number: orderNumber } = await app.place();
  const hold = (riderId: string) =>
    app.database.change((change) => app.staff.holdRider(change, { riderId, orderNumber }));
  const holdsOf = (staffId: string) =>
    app.database.oneReading((reading) => app.staff.holdsOf(reading, staffId));
  await hold(first.staffId);
  expect(await holdsOf(first.staffId)).toEqual([String(orderNumber)]);
  await hold(second.staffId);
  expect(await holdsOf(first.staffId)).toEqual([]);
  expect(await holdsOf(second.staffId)).toEqual([String(orderNumber)]);
  await expectRefused(hold(administrator.staffId), 'RIDER_UNAVAILABLE');
  for (let times = 0; times < 2; times += 1) {
    await app.database.change((change) => app.staff.releaseRider(change, orderNumber));
  }
  expect(await holdsOf(second.staffId)).toEqual([]);
});

test('listRiders gives only riders who can still sign in, and only to an administrator', async () => {
  const { person: administrator } = await app.newPerson('administrator');
  const { person: rider } = await app.newPerson('rider', 'listed-rider');
  await app.newPerson('rider', 'unlisted-rider');
  await app.own.look.query(
    `UPDATE staff_member SET removed_at = now() WHERE username = 'unlisted-rider'`,
  );
  const list = await app.database.oneReading((reading) =>
    app.staff.listRiders(reading, administrator),
  );
  expect(list).toContainEqual({ staffId: rider.staffId, username: 'listed-rider' });
  expect(list.map((one) => one.username)).not.toContain('unlisted-rider');
  expect(list.map((one) => one.username)).not.toContain(administrator.username);
  await expectRefused(
    app.database.oneReading((reading) => app.staff.listRiders(reading, rider)),
    'NOT_ALLOWED',
  );
});

test('BR1.11: a username has 3 to 40 characters and is never used twice, a password has at least 8', async () => {
  const create = (username: string, password = 'long-enough') =>
    app.database.change((change) =>
      app.staff.createPerson(change, { username, role: 'rider', password }),
    );
  await expect(create('ab')).rejects.toThrow('3 to 40 characters');
  await expect(create('a'.repeat(41))).rejects.toThrow('3 to 40 characters');
  await expect(create('short-word', '1234567')).rejects.toThrow('at least 8 characters');
  await create('only-once');
  await app.own.look.query(
    `UPDATE staff_member SET removed_at = now() WHERE username = 'only-once'`,
  );
  await expect(create(' Only-Once ')).rejects.toThrow('is or was used');
  const rows = await app.own.look.query(
    `SELECT count(*)::int AS n FROM staff_member WHERE username IN ('ab', 'short-word', 'only-once')`,
  );
  expect(rows.rows).toEqual([{ n: 1 }]);
});

test('NFR8.3: with the real settings, a password is stored so that nobody can read it, and 2 run at once', async () => {
  const passwords = createPasswords(PASSWORD_WORK);
  const stored = await passwords.protect('a-made-up-word');
  expect(stored).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  expect(stored).not.toContain('a-made-up-word');
  expect(await passwords.protect('a-made-up-word')).not.toBe(stored);
  expect(await passwords.isRight('a-made-up-word', stored, finishWithin())).toBe(true);
  const start = performance.now();
  expect(await passwords.isRight('another-word', stored, finishWithin())).toBe(false);
  const one = performance.now() - start;
  expect(one).toBeLessThan(500);
  // Nobody has this username: it is refused, after the same work.
  expect(await passwords.isRight('a-made-up-word', null, finishWithin())).toBe(false);
  // Whoever cannot get a turn in time gets a fault instead of waiting for ever.
  const crowd = Array.from({ length: 40 }, () => passwords.isRight('x', stored, finishWithin(one)));
  const results = await Promise.allSettled(crowd);
  expect(results.some((result) => result.status === 'rejected')).toBe(true);
});

test('the daily tidy-up deletes only what nobody needs any more', async () => {
  // Other tests in this file sign in at much later times.
  await app.own.look.query('DELETE FROM sign_in');
  await app.own.look.query('DELETE FROM known_device');
  const { signIn: old } = await app.newPerson('rider', 'tidy-rider');
  await expectRefused(app.signIn('tidy-rider', 'wrong'), 'NOT_ALLOWED');
  const counts = async (): Promise<unknown> =>
    (
      await app.own.look.query(`
        SELECT (SELECT count(*)::int FROM sign_in) AS sign_ins,
               (SELECT count(*)::int FROM known_device) AS devices,
               (SELECT count(*)::int FROM sign_in_limit WHERE wrong_try_times <> '{}') AS limits`)
    ).rows[0];
  const before = (await counts()) as { sign_ins: number; devices: number };
  const tidy = () => app.database.change((change) => app.staff.tidy(change));
  await tidy();
  expect(await counts()).toMatchObject({ limits: 2, devices: before.devices });
  await app.database.change((change) => app.staff.signOut(change, old));
  app.clock.forward(HOUR);
  await tidy();
  expect(await counts()).toEqual({ ...before, limits: 0 });
  app.clock.forward(7 * DAY);
  await tidy();
  expect(((await counts()) as typeof before).sign_ins).toBeLessThan(before.sign_ins);
  app.clock.forward(90 * DAY);
  await tidy();
  expect(await counts()).toEqual({ sign_ins: 0, devices: 0, limits: 0 });
});
