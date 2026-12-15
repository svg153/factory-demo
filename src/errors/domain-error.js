export class DomainError extends Error {
  constructor(message, { httpStatus = 409 } = {}) {
    super(message);
    this.name = 'DomainError';
    this.httpStatus = httpStatus;
  }
}
