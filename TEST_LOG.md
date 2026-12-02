# Order-to-Audit System – Test Log

## 1. Testing Overview

Testing was performed manually through the React frontend, backend APIs, and PostgreSQL database to verify the application's main workflows and role-based access.

## 2. Functional Testing

| Test Case | Expected Result | Status |
|---|---|---|
| User login | Valid users can log in | Passed |
| Role-based access | Users see permitted modules | Passed |
| Product management | Products can be created and edited | Passed |
| Customer management | Customers can be created and edited | Passed |
| Raw material management | Materials can be created and edited | Passed |
| BOM management | BOM records can be created and edited | Passed |
| Purchase management | Purchase records and options load | Passed |
| Inventory summary | Current stock is displayed | Passed |
| Production | Production runs are displayed and processed | Passed |
| Sales orders | Sales order module loads for permitted users | Passed |
| Invoice management | Invoice records and PDF functionality work | Passed |
| Dispatch | Dispatch records update finished-goods stock | Passed |
| Customer payments | Payments update outstanding balances | Passed |
| Reports | Reports can be viewed and exported | Passed |
| Owner dashboard | Sales, collected amount, outstanding amount, and invoice count display correctly | Passed |

## 3. Role Testing

| Role | Verified Access | Status |
|---|---|---|
| Admin | Business management modules | Passed |
| Salesperson | Dashboard, Sales Orders, Invoices | Passed |
| Production Supervisor | Dashboard, Purchases, Production | Passed |
| Auditor | Dashboard, Inventory, Reports | Passed |
| Owner | Dashboard and business summary | Passed |

## 4. Inventory and Payment Verification

- Verified inventory quantities using stock summaries and ledger records.
- Verified that dispatch transactions reduce finished-goods stock.
- Verified that customer payments update outstanding balances.
- Verified that a fully paid invoice displays zero outstanding balance.
- Verified owner dashboard financial totals against invoice and payment records.

## 5. Testing Environment

- Frontend: React with Vite
- Backend: Node.js and Express.js
- Database: PostgreSQL
- API testing: Application frontend and backend requests
- Database verification: pgAdmin

## 6. Conclusion

The major application modules and user roles were manually tested. The tested workflows produced the expected results in the development environment.