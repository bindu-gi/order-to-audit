# Order-to-Audit System – Design Note

## 1. Project Overview

The Order-to-Audit System is a web-based application designed to manage the business operations of a small food manufacturing company, from purchasing raw materials to processing sales orders, production, invoicing, dispatch, and payment tracking.

## 2. Technology Stack

- **Frontend:** React, Vite, CSS
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Authentication:** JWT and bcrypt
- **API:** REST APIs

## 3. System Architecture

The application follows a three-tier architecture:

1. **Presentation Layer:** React frontend provides role-based screens and user interactions.
2. **Application Layer:** Express backend handles authentication, business logic, validations, and API requests.
3. **Database Layer:** PostgreSQL stores users, master data, transactions, inventory movements, and reports.

## 4. Main Modules

- **Authentication:** Secure login and role-based access.
- **Master Data:** Products, customers, raw materials, and Bills of Materials (BOM).
- **Purchases:** Supplier purchases and raw-material stock updates.
- **Inventory:** Current stock summaries and stock movement ledger.
- **Production:** Material consumption, finished-goods output, wastage, and production variance.
- **Sales Orders:** Order creation, verification, approval, and rejection.
- **Invoicing:** GST invoice generation and PDF export.
- **Dispatch:** Dispatch recording and finished-stock deduction.
- **Payments:** Customer payment recording and outstanding balance tracking.
- **Reports:** Sales, GST, inventory, payment, and production reports.
- **Dashboard:** Business summary and inventory indicators.

## 5. Database Design

PostgreSQL is used to maintain the application's transactional data.

Major database entities include:

- Users and Customers
- Products and Raw Materials
- Suppliers and Purchases
- BOM and BOM Items
- Production Runs and Production Run Materials
- Sales Orders and Sales Order Items
- Sales Invoices
- Dispatches and Dispatch Items
- Customer Payments
- Stock Ledger

The stock ledger records inventory movements such as purchases, production consumption, production output, dispatch, damage, and adjustments.

## 6. Business Workflow

1. Raw materials are purchased from suppliers.
2. Purchase transactions update inventory.
3. Production uses the BOM to calculate planned material requirements.
4. Actual material consumption and production output are recorded.
5. Salespersons create customer orders.
6. Administrators verify and approve or reject orders.
7. GST invoices are generated for approved orders.
8. Dispatch records reduce finished-goods inventory.
9. Customer payments update paid and outstanding amounts.
10. Reports provide information for auditing and business decisions.

## 7. Security and Access Control

JWT-based authentication is used to verify users. Passwords are hashed using bcrypt. Role-based authorization restricts access according to responsibilities such as administrator, salesperson, production supervisor, auditor, and owner.

## 8. Inventory Management

The stock ledger acts as the source of truth for inventory movements. Stock summaries and reports are derived from recorded transactions to support inventory tracking and auditing.

## 9. Conclusion

The system integrates purchasing, inventory, production, sales, invoicing, dispatch, payments, and reporting into one application. It improves transaction tracking, stock visibility, accountability, and audit readiness.