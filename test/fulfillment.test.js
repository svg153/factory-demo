import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Inventory } from '../src/services/inventory.js';
import { FulfillmentService, isCancellable } from '../src/services/fulfillment.js';
import { Order, ORDER_STATUS } from '../src/models/order.js';

test('inventory reserve and release keep stock consistent', () => {
  const inventory = new Inventory();
  inventory.setStock('widget-1', 10);
  inventory.reserve('widget-1', 4);
  assert.equal(inventory.getStock('widget-1'), 6);
  inventory.release('widget-1', 4);
  assert.equal(inventory.getStock('widget-1'), 10);
});

test('confirmOrder reserves stock and confirms the order', () => {
  const inventory = new Inventory();
  inventory.setStock('widget-1', 10);
  const fulfillment = new FulfillmentService({ inventory });
  const order = new Order({ id: 'o1', customerId: 'c1', items: [{ productId: 'widget-1', quantity: 3 }] });
  fulfillment.confirmOrder(order);
  assert.equal(order.status, ORDER_STATUS.CONFIRMED);
  assert.equal(inventory.getStock('widget-1'), 7);
});

test('isCancellable allows pending and confirmed orders only', () => {
  const pending = new Order({ id: 'o1', customerId: 'c1' });
  const confirmed = new Order({ id: 'o2', customerId: 'c1' });
  confirmed.confirm();
  const shipped = new Order({ id: 'o3', customerId: 'c1' });
  shipped.confirm();
  shipped.ship();
  assert.equal(isCancellable(pending), true);
  assert.equal(isCancellable(confirmed), true);
  assert.equal(isCancellable(shipped), false);
});