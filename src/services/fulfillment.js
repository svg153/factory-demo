import { ORDER_STATUS } from '../models/order.js';

export class FulfillmentService {
  constructor({ inventory }) {
    this.inventory = inventory;
  }

  confirmOrder(order) {
    for (const item of order.items) {
      this.inventory.reserve(item.productId, item.quantity);
    }
    order.confirm();
    return order;
  }

  shipOrder(order) {
    order.ship();
    return order;
  }
}

export function isCancellable(order) {
  return order.status === ORDER_STATUS.PENDING || order.status === ORDER_STATUS.CONFIRMED;
}