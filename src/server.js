import { createServer } from 'node:http';
import { Inventory } from './services/inventory.js';
import { FulfillmentService } from './services/fulfillment.js';
import { Order } from './models/order.js';

const inventory = new Inventory();
const fulfillment = new FulfillmentService({ inventory });
const orders = new Map();

inventory.setStock('widget-1', 10);
inventory.setStock('widget-2', 5);

export function createServer_() {
  return createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/orders') {
      const body = await readJson(req);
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
      const order = orders.get(decodeURIComponent(orderMatch[1]));
      if (!order) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'order not found' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(order));
      return;
    }

    if (req.method === 'POST' && url.pathname === `/orders/${url.pathname.split('/')[2]}/confirm`) {
      const order = orders.get(url.pathname.split('/')[2]);
      if (!order) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'order not found' }));
        return;
      }
      fulfillment.confirmOrder(order);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(order));
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  createServer_().listen(process.env.PORT ?? 3000, () => {
    console.log(`factory-demo listening on port ${process.env.PORT ?? 3000}`);
  });
}
