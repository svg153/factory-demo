import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer_ } from '../src/server.js';

let server;
let baseUrl;

before(async () => {
  server = createServer_();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('creates an order with an unused explicit ID', async () => {
  const expected = {
    id: 'order-2',
    customerId: 'customer-1',
    items: [{ productId: 'widget-1', quantity: 1 }],
    status: 'pending',
  };

  const response = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(expected),
  });

  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), expected);

  const automatic = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customerId: 'customer-auto-collision', items: [] }),
  });
  const generated = await automatic.json();
  assert.equal(automatic.status, 201);
  assert.equal(generated.id, 'order-3');
});

test('rejects a duplicate explicit ID and preserves the original order', async () => {
  const id = `duplicate-${process.pid}`;
  const original = {
    id,
    customerId: 'customer-original',
    items: [{ productId: 'widget-1', quantity: 1 }],
    status: 'pending',
  };
  const replacement = {
    id,
    customerId: 'customer-replacement',
    items: [{ productId: 'widget-2', quantity: 3 }],
  };

  const created = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(original),
  });
  assert.equal(created.status, 201);

  const duplicate = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(replacement),
  });
  assert.equal(duplicate.status, 409);

  const retrieved = await fetch(`${baseUrl}/orders/${encodeURIComponent(id)}`);
  assert.equal(retrieved.status, 200);
  assert.deepEqual(await retrieved.json(), original);
});

test('rejects a malformed JSON body with 400', async () => {
  const response = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"customerId": "customer-bad",',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'invalid JSON body' });
});

test('rejects malformed percent-encoding in GET /orders/:id with 400', async () => {
  const response = await fetch(`${baseUrl}/orders/%zz`);
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'invalid order ID encoding' });
});

test('returns a controlled 409 when confirming with insufficient stock', async () => {
  const id = `confirm-insufficient-${process.pid}`;
  const created = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id,
      customerId: 'customer-stock',
      items: [{ productId: 'widget-1', quantity: 999 }],
    }),
  });
  assert.equal(created.status, 201);

  const confirmed = await fetch(`${baseUrl}/orders/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
  });
  assert.equal(confirmed.status, 409);
  const body = await confirmed.json();
  assert.match(body.error, /Insufficient stock for product widget-1/);

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
});

test('rejects a double confirm with 409 and keeps serving', async () => {
  const id = `confirm-twice-${process.pid}`;
  const created = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id,
      customerId: 'customer-twice',
      items: [{ productId: 'widget-2', quantity: 1 }],
    }),
  });
  assert.equal(created.status, 201);

  const first = await fetch(`${baseUrl}/orders/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
  });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).status, 'confirmed');

  const second = await fetch(`${baseUrl}/orders/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
  });
  assert.equal(second.status, 409);
  assert.match((await second.json()).error, /cannot be confirmed from confirmed/);

  const retrieved = await fetch(`${baseUrl}/orders/${encodeURIComponent(id)}`);
  assert.equal(retrieved.status, 200);
  assert.equal((await retrieved.json()).status, 'confirmed');
});

test('decodes percent-encoded order IDs on confirm like GET', async () => {
  const id = `confirm encoded ${process.pid}`;
  const created = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id,
      customerId: 'customer-encoded',
      items: [],
    }),
  });
  assert.equal(created.status, 201);

  const confirmed = await fetch(
    `${baseUrl}/orders/${encodeURIComponent(id)}/confirm`,
    { method: 'POST' },
  );
  assert.equal(confirmed.status, 200);
  assert.equal((await confirmed.json()).status, 'confirmed');
});

test('rejects malformed percent-encoding in confirm with 400', async () => {
  const response = await fetch(`${baseUrl}/orders/%zz/confirm`, { method: 'POST' });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'invalid order ID encoding' });
});

test('generates an ID when one is omitted', async () => {
  const response = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customerId: 'customer-auto', items: [] }),
  });
  const order = await response.json();

  assert.equal(response.status, 201);
  assert.match(order.id, /^order-\d+$/);
  assert.equal(order.customerId, 'customer-auto');
});
