import { DomainError } from '../errors/domain-error.js';

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  SHIPPED: 'shipped',
  CANCELLED: 'cancelled',
});

export class Order {
  constructor({ id, customerId, items = [] }) {
    this.id = id;
    this.customerId = customerId;
    this.items = items;
    this.status = ORDER_STATUS.PENDING;
  }

  confirm() {
    if (this.status !== ORDER_STATUS.PENDING) {
      throw new DomainError(`Order ${this.id} cannot be confirmed from ${this.status}`);
    }
    this.status = ORDER_STATUS.CONFIRMED;
  }

  ship() {
    if (this.status !== ORDER_STATUS.CONFIRMED) {
      throw new Error(`Order ${this.id} cannot be shipped from ${this.status}`);
    }
    this.status = ORDER_STATUS.SHIPPED;
  }
}