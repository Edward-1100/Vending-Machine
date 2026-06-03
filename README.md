# Vending Machine API

Principles of Software Engineering Mini Capstone Scenario D: Vending Machine

## Quick Start

```bash
npm install
npm run seed
npm start
```

Open `http://localhost:3000` in your browser.

## Run Tests

```bash
npm test
```

45 total tests including unit, boundary, integration, and End to End

## Test Coverage

- **20 Unit tests** - pure algorithms and transaction state machine
- **10 Boundary tests** - price and coin denomination boundaries
- **3 Integration tests** - routes + services + DB together
- **12 E2E tests** - full API-to-DB system paths

## API Usage

```
Base URL: http://localhost:3000
Content-Type: application/json
```

You can use curl, Postman, Brueno, or the browser frontend.

### Example API Commands

1. View all slots
```
curl http://localhost:3000/slots
```
2. Restock a slot
```
curl -X POST http://localhost:3000/slots/restock -H "Content-Type: application/json" -d "{\"slotId\":\"A1\",\"itemName\":\"Water\",\"priceCents\":75,\"addStock\":5,\"coinsToAdd\":{\"25\":10,\"100\":5}}"
```
3. View coin float
```
curl http://localhost:3000/slots/float
```
4. Start a transaction
```
curl -X POST http://localhost:3000/transaction/start -H "Content-Type: application/json" -d "{\"slotId\":\"A1\"}"
```
5. Insert a coin
```
curl -X POST http://localhost:3000/transaction/insert-coin -H "Content-Type: application/json" -d "{\"sessionId\":\"YOUR_SESSION_ID\",\"coinCents\":25}"
```
6. Confirm purchase
```
curl -X POST http://localhost:3000/transaction/confirm -H "Content-Type: application/json" -d "{\"sessionId\":\"YOUR_SESSION_ID\"}"
```
7. View transaction history
```
curl http://localhost:3000/transaction/history
```
Or filter with 
```
curl http://localhost:3000/transaction/history?slotId=A1
```


## Project Structure

```
src/
├── config/
│   ├── database.js - (SQLite setup + wrapper)
│   └── seedData.js - (Default slots & float)
├── constants/
│   └── coins.js - (VALID_DENOMINATIONS)
├── controllers/
│   ├── slotController.js - (GET /slots, POST /slots/restock)
│   └── transactionController.js - (POST /transaction/*, GET /transaction/history)
├── services/
│   ├── changeService.js - (Pure greedy change algorithm)
│   ├── slotService.js - (Slot CRUD, float management)
│   └── transactionService.js - (Full transaction state machine)
├── utils/
│   ├── errorHandler.js - (Global error middleware)
│   └── validators.js - (Coin denomination validator)
├── app.js - (Express app composition)
└── server.js - (HTTP entry point)

public/
├── index.html - (Single-page UI)
├── app.js - (Frontend fetch + DOM)
└── style.css - (Visual theme For website)

tests/
├── unit/
│   ├── changeService.test.js
│   ├── transactionService.test.js
│   └── boundary.test.js
├── integration/
│   └── transaction.test.js
└── e2e/
    └── fullFlow.test.js

scripts/
└── seed.js - (Data seeding)

.github/workflows/
└── ci.yml - (GitHub Actions pipeline)
```

## Architecture

**Controllers** -> **Services** -> **Config (DB)**

- Controllers handle HTTP requests/responses only
- Services contain all business logic (pure functions)
- Database layer is isolated via config/database.js
- No Express logic inside services
- No direct SQL inside controllers

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET    | /slots | List all slots |
| POST   | /slots/restock | Add stock + update float |
| GET    | /slots/float | View coin float |
| POST   | /transaction/start | Begin a transaction |
| POST   | /transaction/insert-coin | Insert coin |
| POST   | /transaction/confirm | Complete purchase |
| GET    | /transaction/history | View past transactions |

## Tech Stack

- **Runtime**: Node.js 20
- **Framework**: Express 4
- **DataBase**: better-sqlite3 (WAL mode) via database wrapper
- **Tests**: Jest + Supertest


## Key Features

- Deterministic vending machine state machine
- Greedy change-making algorithm (testable in isolation)
- Atomic SQLite transactions for consistency
- Stateless service layer (no Express/DB coupling)
- Full test coverage (Unit, Boundary, Integration, and End-to-End)
