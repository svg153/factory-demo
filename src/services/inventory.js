import { DomainError } from '../errors/domain-error.js';

export class Inventory {
  constructor() {
    this.stock = new Map();
  }

  setStock(productId, quantity) {
    this.stock.set(productId, quantity);
  }

  getStock(productId) {
    return this.stock.get(productId) ?? 0;
  }

  reserve(productId, quantity) {
    const available = this.getStock(productId);
    if (available < quantity) {
      throw new DomainError(`Insufficient stock for product ${productId}`);
    }
    this.stock.set(productId, available - quantity);
  }

  release(productId, quantity) {
    this.stock.set(productId, this.getStock(productId) + quantity);
  }
}