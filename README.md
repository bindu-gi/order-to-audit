# Order-to-Audit System for a Small Food Manufacturer

## Overview

The Order-to-Audit System is a full-stack inventory and manufacturing management application designed for small food manufacturing businesses.

It manages the complete business workflow, from raw material procurement and production to sales orders, GST invoicing, dispatch, customer payments, and financial reporting.

The application uses a centralized stock ledger to track inventory movements and provides role-based access for different business users.

## Tech Stack

- **Frontend:** React, Vite, CSS
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Database Management:** pgAdmin
- **Authentication:** JSON Web Tokens (JWT)
- **Password Security:** bcrypt
- **API Communication:** REST APIs

## User Roles

The application supports five user roles with role-based access control.

| Role | Responsibilities |
|---|---|
| Admin | Manage master data, purchases, production, sales orders, invoices, dispatches, payments, and reports |
| Salesman | Create sales orders and access sales-related information |
| Production Supervisor | Manage purchases, inventory, and production operations |
| Auditor | View inventory and business reports |
| Owner | Monitor business performance through dashboard summaries and reports |

Authentication and authorization are implemented using JWT and role-based middleware.

## Key Features

### 1. Master Data Management
- Manage products and their details.
- Maintain customer records.
- Manage raw materials and reorder levels.
- Define and update Bills of Materials (BOM).
- Maintain product-to-material relationships.

### 2. Inventory Management
- Track raw materials and finished goods.
- Maintain current stock quantities.
- Record stock movements through a centralized stock ledger.
- Monitor low-stock items.
- Identify inventory shortages.

### 3. Purchase Management
- Maintain supplier records.
- Record raw material purchases.
- Track purchased quantities and costs.
- Automatically update raw material inventory through stock ledger entries.

### 4. Production Management
- Define product BOMs.
- Calculate planned material requirements.
- Record actual material consumption and damaged quantities.
- Track planned and actual production output.
- Calculate material consumption variance.
- Calculate production costs, including material, labour, and overhead costs.
- Update raw material and finished goods inventory automatically.

### 5. Sales Order Management
- Create customer sales orders.
- Track order approval status.
- Allow administrators to approve or reject orders.
- Check stock availability before order approval.
- Identify stock shortages.
- Maintain order history.

### 6. GST Invoicing
- Generate invoices for approved sales orders.
- Calculate taxable amounts.
- Calculate CGST, SGST, and IGST.
- Generate downloadable PDF invoices.
- Maintain invoice records and sales reports.

### 7. Dispatch Management
- Record dispatches against approved orders.
- Track ordered, dispatched, and remaining quantities.
- Validate available finished goods stock.
- Automatically reduce finished goods inventory after dispatch.
- Maintain dispatch history.

### 8. Customer Payment Management
- Record customer payments.
- Support cash, bank, UPI, cheque, and other payment methods.
- Track paid and outstanding invoice amounts.
- Prevent payments exceeding outstanding balances.
- Monitor customer payment status.

### 9. Reports and Analytics
The reporting module provides:

- Sales Register
- GST Sales Report
- Stock Summary Report
- Stock Ledger Report
- Production Variance Report
- Outstanding Payments Report

Reports support data export for business analysis.

### 10. Dashboard
The dashboard provides:

- Total inventory items
- Finished goods availability
- Low-stock alerts
- Inventory status
- Total invoice revenue
- Payments collected
- Outstanding payments
- Invoice count

Dashboard information is displayed according to the user's role.

### 11. Audit Trail
The application maintains audit records for important business operations, including purchases, production, sales orders, invoices, dispatches, and payments.

Audit records capture action types, affected records, descriptions, and timestamps.

## Project Structure

```text
order-to-audit/
│
├── backend/
│   ├── routes/
│   ├── middleware/
│   ├── utils/
│   │   └── auditLogger.js
│   ├── .env
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── ...
│
└── README.md
```

## Prerequisites

Install the following:

- Node.js and npm
- PostgreSQL
- pgAdmin
- Visual Studio Code

## Installation and Setup

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd order-to-audit
```

