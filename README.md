# factory-demo

Minimal isolated public repository used as a demonstration target for the
[Canvas Software Factory](https://github.com/svg153/canvas-software-factory)
architecture-driven agentic development pipeline (tracked in
[svg153/canvas-software-factory#453](https://github.com/svg153/canvas-software-factory/issues/453)).

It contains a small dependency-free Node.js "order service" with a handful of
entities (Product, Customer, Order, Inventory) so that architecture
projections and agent harnesses can run a full Discover → Plan → Grill →
Approval → Implement → Review cycle end to end.

## Run

```sh
node src/server.js        # starts an HTTP API on port 3000
node --test               # runs the test suite
```

## Layout

- `src/models/` — entity definitions (Product, Customer, Order)
- `src/services/` — business logic (inventory, fulfillment)
- `src/api/` — HTTP routes
- `test/` — node:test suite

[![CI](https://github.com/svg153/factory-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/svg153/factory-demo/actions/workflows/ci.yml)

## Architecture

```mermaid
flowchart LR
  F[factory-demo] -->|demo target| S[canvas-software-factory pipeline]
```
