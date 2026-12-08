// Run with the server + DB up:  node smoke-test.js
// Checks the exam rules end to end against http://localhost:PORT/api/v1.
require('dotenv').config({ quiet: true });
const assert = require('assert');

const BASE = `http://localhost:${process.env.PORT || 5001}/api/v1`;
const call = async (method, path, { token, body } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, cache: res.headers.get('x-cache'), data: await res.json() };
};
let n = 0;
const check = (name, cond) => { assert(cond, `FAIL: ${name}`); console.log(`ok ${++n} ${name}`); };

(async () => {
  const id = Date.now();
  const alice = { name: 'Alice', email: `alice${id}@test.com`, password: 'secret12', phone: '9111111111' };
  const bob = { name: 'Bob', email: `bob${id}@test.com`, password: 'secret12' };

  // --- auth ---
  let r = await call('POST', '/auth/register', { body: { ...alice, role: 'agent' } });
  check('register -> 201, role forced to customer', r.status === 201 && r.data.customer.role === 'customer');
  check('register response has no password', !JSON.stringify(r.data).includes('password'));
  r = await call('POST', '/auth/register', { body: alice });
  check('duplicate email -> 409', r.status === 409);
  r = await call('POST', '/auth/register', { body: { ...bob, email: 'nope', name: '' } });
  check('invalid register -> 400 with messages list', r.status === 400 && r.data.errors.length >= 2);
  await call('POST', '/auth/register', { body: bob });
  r = await call('POST', '/auth/login', { body: { email: alice.email, password: 'wrong' } });
  check('wrong password -> 401', r.status === 401);
  r = await call('POST', '/auth/login', { body: alice });
  const tA = r.data.token;
  check('login -> 200 + token, no password', r.status === 200 && tA && !JSON.stringify(r.data).includes('password'));
  const tB = (await call('POST', '/auth/login', { body: bob })).data.token;
  const agent = await call('POST', '/auth/login', { body: { email: process.env.SEED_AGENT_EMAIL, password: process.env.SEED_AGENT_PASSWORD } });
  const tG = agent.data.token;
  check('agent login -> role agent', agent.data.customer.role === 'agent');

  // --- hubs + cache ---
  r = await call('GET', '/hubs');
  const hubs = r.data.hubs;
  const good = hubs.find((h) => h.isOperational);
  const bad = hubs.find((h) => !h.isOperational);
  check('>=3 hubs, one not operational', hubs.length >= 3 && bad);
  r = await call('GET', '/hubs');
  check('second GET /hubs -> X-Cache HIT', r.cache === 'HIT');
  r = await call('PATCH', `/hubs/${good._id}`, { token: tA });
  check('customer toggling hub -> 403', r.status === 403);
  r = await call('PATCH', `/hubs/${good._id}`);
  check('no token -> 401', r.status === 401);
  r = await call('PATCH', `/hubs/${bad._id}`, { token: tG });
  check('agent toggles hub -> 200', r.status === 200 && r.data.hub.isOperational === true);
  r = await call('GET', '/hubs');
  check('GET after PATCH -> MISS with updated hub', r.cache === 'MISS' && r.data.hubs.find((h) => h._id === bad._id).isOperational);
  await call('PATCH', `/hubs/${bad._id}`, { token: tG }); // put it back to non-operational
  r = await call('PATCH', '/hubs/not-an-id', { token: tG });
  check('invalid ObjectId -> 400 (CastError)', r.status === 400);

  // --- booking ---
  const parcel = { originHubId: good._id, destinationCity: 'Mumbai', weightKg: 2, serviceType: 'express', charge: 1 };
  r = await call('POST', '/parcels', { token: tA, body: parcel });
  check('book -> 201', r.status === 201);
  check('server charge 135 for 2kg express (client charge ignored)', r.data.parcel.charge === 135);
  check('trackingId starts with SP', /^SP\d+$/.test(r.data.parcel.trackingId));
  const p1 = r.data.parcel;
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, weightKg: 0.1, serviceType: 'standard' } });
  check('0.1kg standard = 52', r.data.parcel.charge === 52);
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, originHubId: bad._id } });
  check('non-operational hub -> 400', r.status === 400);
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, originHubId: '64b7f0f0f0f0f0f0f0f0f0f0' } });
  check('missing hub -> 400', r.status === 400);
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, destinationCity: ' ' } });
  check('blank city -> 400', r.status === 400);
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, weightKg: '2' } });
  check('weight as string -> 400', r.status === 400);
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, weightKg: 31 } });
  check('weight 31 -> 400 (schema max)', r.status === 400 && r.data.errors[0].includes('30'));
  r = await call('POST', '/parcels', { token: tA, body: { ...parcel, serviceType: 'drone' } });
  check('bad serviceType -> 400', r.status === 400);
  r = await call('POST', '/parcels', { token: tG, body: parcel });
  check('agent cannot book -> 403', r.status === 403);

  // --- my parcels ---
  r = await call('GET', '/parcels/my', { token: tA });
  check('my parcels newest first + populated hub', r.data.parcels[0].createdAt >= r.data.parcels[1].createdAt && r.data.parcels[0].originHubId.name);
  r = await call('GET', '/parcels/my', { token: tB });
  check("other customer sees none of Alice's parcels", r.data.parcels.length === 0);
  r = await call('GET', '/parcels/my', { token: 'garbage' });
  check('bad token -> 401', r.status === 401);

  // --- cancel ---
  r = await call('PATCH', `/parcels/${p1._id}/cancel`, { token: tB });
  check('cancel someone else\'s parcel -> 403', r.status === 403);
  r = await call('PATCH', '/parcels/64b7f0f0f0f0f0f0f0f0f0f0/cancel', { token: tA });
  check('cancel unknown parcel -> 404', r.status === 404);
  r = await call('PATCH', `/parcels/${p1._id}/cancel`, { token: tA });
  check('owner cancels booked -> 200 cancelled', r.status === 200 && r.data.parcel.status === 'cancelled');
  r = await call('PATCH', `/parcels/${p1._id}/cancel`, { token: tA });
  check('cancel again -> 400', r.status === 400);
  r = await call('PATCH', `/parcels/${p1._id}/status`, { token: tG, body: { status: 'booked' } });
  check('cancelled parcel cannot be moved -> 400', r.status === 400);

  // --- status flow ---
  r = await call('POST', '/parcels', { token: tA, body: parcel });
  const p2 = r.data.parcel;
  const move = (status, token = tG) => call('PATCH', `/parcels/${p2._id}/status`, { token, body: { status } });
  check('customer cannot change status -> 403', (await move('in-transit', tA)).status === 403);
  check('skip booked -> delivered -> 400', (await move('delivered')).status === 400);
  check('booked -> in-transit -> 200', (await move('in-transit')).status === 200);
  check('backward in-transit -> booked -> 400', (await move('booked')).status === 400);
  check('in-transit -> out-for-delivery -> 200', (await move('out-for-delivery')).status === 200);
  check('agent cannot set cancelled -> 400', (await move('cancelled')).status === 400);
  check('out-for-delivery -> delivered -> 200', (await move('delivered')).status === 200);
  check('delivered -> anything -> 400', (await move('delivered')).status === 400);
  r = await call('PATCH', `/parcels/${p2._id}/cancel`, { token: tA });
  check('cancel delivered parcel -> 400', r.status === 400);

  // --- misc ---
  r = await call('GET', '/nothing-here');
  check('unknown route -> 404 JSON', r.status === 404 && r.data.success === false && !r.data.stack);
  const raw = await fetch(BASE + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  check('malformed JSON -> 400', raw.status === 400);

  console.log(`\nAll ${n} checks passed.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
