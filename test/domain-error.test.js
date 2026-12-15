import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { DomainError } from '../src/errors/domain-error.js';
import { createServer_ } from '../src/server.js';

test('DomainError defaults to 409 and accepts a custom httpStatus', () => {
  const conflict = new DomainError('boom');
  assert.ok(conflict instanceof Error);
  assert.equal(conflict.name, 'DomainError');
  assert.equal(conflict.httpStatus, 409);

  const badRequest = new DomainError('bad input', { httpStatus: 400 });
  assert.equal(badRequest.httpStatus, 400);
});

test('unexpected failures on confirm return a generic 500 without leaking the message', async () => {
  const throwingFulfillment = {
    confirmOrder() {
      throw new Error('secret internal detail');
    },
  };
  const server = createServer_({ fulfillment: throwingFulfillment });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const created = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'boom-order', customerId: 'customer-boom', items: [] }),
    });
    assert.equal(created.status, 201);

    const confirmed = await fetch(`${baseUrl}/orders/boom-order/confirm`, {
      method: 'POST',
    });
    assert.equal(confirmed.status, 500);
    assert.deepEqual(await confirmed.json(), { error: 'internal error' });

    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});