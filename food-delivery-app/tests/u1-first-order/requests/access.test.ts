import Fastify from 'fastify';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createDoor } from '../../../server/http/door.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { REQUEST_LIST, type RequestKind } from '../../../server/platform/request-list.ts';
import { ASHA, type SignedInPerson } from '../support/blocks.ts';
import { createRequestTests, ORDER, type Asking, type RequestTests } from '../support/requests.ts';

/**
 * NFR7.1: every request is sent as each kind of person. The requests come from the request list, so a
 * new one is tested without anyone having to remember it.
 */
const PEOPLE = [
  'nobody',
  'customerWithKey',
  'customerWithOtherKey',
  'administrator',
  'ridersOwn',
  'riderBefore',
  'otherRider',
  'removedPerson',
] as const;
type Kind = (typeof PEOPLE)[number];

let app: RequestTests;
let administrator: SignedInPerson;
let rider: SignedInPerson;
let formerRider: SignedInPerson;
let otherRider: SignedInPerson;
let removed: SignedInPerson;
beforeAll(async () => {
  app = await createRequestTests();
  const { blocks } = app;
  administrator = await blocks.newPerson('administrator');
  rider = await blocks.newPerson('rider');
  formerRider = await blocks.newPerson('rider');
  otherRider = await blocks.newPerson('rider');
  removed = await blocks.newPerson('administrator');
  await blocks.own.look.query('UPDATE staff_member SET removed_at = now() WHERE staff_id = $1', [
    Number(removed.person.staffId),
  ]);
});
afterAll(() => app.close());

/** An order that is on its way with the rider, and was with another one before. */
async function orderOnItsWay(): Promise<{ number: number; key: string; otherKey: string }> {
  const { blocks } = app;
  const people = { administrator: administrator.person, rider: formerRider.person };
  const { viewingKey: otherKey } = await blocks.place();
  const { number, viewingKey: key } = await blocks.place();
  await blocks.tellKitchen(number, people.administrator);
  await blocks.act({
    orderNumber: number,
    action: 'assignRider',
    expectedStep: 'kitchenTold',
    by: people.administrator,
    details: { riderId: formerRider.person.staffId },
  });
  await blocks.move({
    orderNumber: number,
    action: 'changeRider',
    expectedStep: 'riderAssigned',
    by: people.administrator,
    details: { fromRiderId: formerRider.person.staffId, riderId: rider.person.staffId },
  });
  // U7 builds Delivery's part of changing the rider.
  await blocks.own.look.query(
    `UPDATE delivery_assignment SET ended_at = $2, ended_because = 'givenToAnother' WHERE order_number = $1`,
    [number, blocks.clock.now()],
  );
  await blocks.own.look.query(
    'INSERT INTO delivery_assignment (order_number, rider_id, assigned_at) VALUES ($1, $2, $3)',
    [number, Number(rider.person.staffId), blocks.clock.now()],
  );
  await blocks.act({
    orderNumber: number,
    action: 'pickUp',
    expectedStep: 'riderAssigned',
    by: rider.person,
  });
  return { number, key, otherKey };
}

const bodyFor = (kind: RequestKind): unknown => {
  if (kind === 'placeOrder') return { ...ORDER, checkoutKey: newKey() };
  if (kind === 'signIn') return { username: rider.person.username, password: rider.password };
  if (kind === 'orderAction') {
    return {
      action: 'deliver',
      requestKey: newKey(),
      expectedStep: 'onItsWay',
      cashConfirmed: 340,
    };
  }
  return {};
};

/** What each kind of person gets. Where a request is about one order, the order decides too. */
function expected(kind: RequestKind, who: string, person: Kind): number {
  if (kind === 'placeOrder') return 201;
  if (who === 'anyone') return 200;
  if (who === 'viewingKey') return person === 'customerWithKey' ? 200 : 404;
  if (kind === 'orderAction') {
    // Until U7, an administrator cannot mark an order as delivered for a rider.
    const answers: Partial<Record<Kind, number>> = {
      administrator: 403,
      ridersOwn: 200,
      riderBefore: 409,
      otherRider: 403,
    };
    return answers[person] ?? 401;
  }
  if (kind === 'staffOrder' && person === 'otherRider') return 403;
  const isStaff = ['administrator', 'ridersOwn', 'riderBefore', 'otherRider'].includes(person);
  if (!isStaff) return 401;
  const done = kind === 'signOut' ? 204 : 200;
  if (who === 'signedIn') return done;
  return (who === 'administrator') === (person === 'administrator') ? done : 403;
}

test.each(REQUEST_LIST)(
  'NFR7.1: $kind, asked by all eight kinds of person',
  async ({ kind, who }) => {
    for (const person of PEOPLE) {
      const { number, key, otherKey } = await orderOnItsWay();
      const signIns: Partial<Record<Kind, SignedInPerson>> = {
        administrator,
        ridersOwn: rider,
        riderBefore: formerRider,
        otherRider,
        removedPerson: removed,
      };
      let signIn = signIns[person]?.signIn;
      if (kind === 'signOut' && person !== 'removedPerson' && signIns[person] !== undefined) {
        // A sign-in of its own, so that the others can go on.
        const { person: staffMember, password } = signIns[person];
        signIn = (await app.blocks.signIn(staffMember.username, password)).signIn;
      }
      const viewingKey = { customerWithKey: key, customerWithOtherKey: otherKey }[person as string];
      const asking: Asking = { orderNumber: number, signIn, viewingKey, body: bodyFor(kind) };
      const answer = await app.ask(kind, asking);
      expect([person, answer.statusCode]).toEqual([person, expected(kind, who, person)]);

      // Details that this person may not see are never sent.
      const maySeeAddress =
        (kind === 'customerOrder' && person === 'customerWithKey') ||
        (kind === 'staffOrder' && ['administrator', 'ridersOwn'].includes(person)) ||
        (kind === 'deliveries' && person === 'ridersOwn');
      const maySeeNumber = maySeeAddress && kind !== 'customerOrder';
      expect([person, answer.body.includes(ASHA.address)]).toEqual([person, maySeeAddress]);
      expect([person, answer.body.includes(ASHA.mobileNumber)]).toEqual([person, maySeeNumber]);
      const step = await app.blocks.step(number);
      expect(step).toBe(
        kind === 'orderAction' && person === 'ridersOwn' ? 'delivered' : 'onItsWay',
      );
    }
  },
);

test('NFR7.2: a request that nobody described stops the program from starting', () => {
  const fastify = Fastify();
  createDoor(fastify, {} as Parameters<typeof createDoor>[1]);
  expect(() => fastify.get('/api/staff/secrets', () => 'x')).toThrow('Nobody has said who may use');
  expect(() => fastify.post('/api/menu', () => 'x')).toThrow('Nobody has said who may use');
});
