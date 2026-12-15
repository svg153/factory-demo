import { createServer } from 'node:http';
import { Inventory } from './services/inventory.js';
import { FulfillmentService } from './services/fulfillment.js';
import { Order } from './models/order.js';
import { DomainError } from './errors/domain-error.js';

const orders = new Map();

export function createServer_({ fulfillment: injectedFulfillment } = {}) {
  const inventory = new Inventory();
  const fulfillment =
    injectedFulfillment ?? new FulfillmentService({ inventory });
  inventory.setStock('widget-1', 10);
  inventory.setStock('widget-2', 5);
  return createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/orders') {
      const body = await readJson(req);
      if (!body) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid JSON body' }));
        return;
      }
      let id = body.id;
      if (id == null) {
        let nextOrderNumber = orders.size + 1;
        id = `order-${nextOrderNumber}`;
        while (orders.has(id)) id = `order-${++nextOrderNumber}`;
      } else if (orders.has(id)) {
        res.writeHead(409, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'order already exists' }));
        return;
      }
      const order = new Order({
        id,
        customerId: body.customerId,
        items: body.items ?? [],
      });
      orders.set(order.id, order);
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end(JSON.stringify(order));
      return;
    }

    const orderMatch = url.pathname.match(/^\/orders\/([^/]+)$/);
    if (req.method === 'GET' && orderMatch) {
      let orderId;
      try {
        orderId = decodeURIComponent(orderMatch[1]);
      } catch {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid order ID encoding' }));
        return;
      }
      const order = orders.get(orderId);
      if (!order) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'order not found' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(order));
      return;
    }

    const confirmMatch = url.pathname.match(/^\/orders\/([^/]+)\/confirm$/);
    if (req.method === 'POST' && confirmMatch) {
      let orderId;
      try {
        orderId = decodeURIComponent(confirmMatch[1]);
      } catch {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid order ID encoding' }));
        return;
      }
      const order = orders.get(orderId);
      if (!order) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'order not found' }));
        return;
      }
      try {
        fulfillment.confirmOrder(order);
      } catch (error) {
        if (error instanceof DomainError) {
          res.writeHead(error.httpStatus, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: error.message }));
          return;
        }
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'internal error' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(order));
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
}

const MAX_BODY_BYTES = 64 * 1024;

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return null;
  }
}

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  createServer_().listen(process.env.PORT ?? 3000, () => {
    console.log(`factory-demo listening on port ${process.env.PORT ?? 3000}`);
  });
}
