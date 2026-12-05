import Reports from "./pages/Reports";
import Inventory from "./pages/Inventory";
import { useState, useEffect } from "react";
import Purchases from "./pages/Purchases";
import Production from "./pages/Production";
import Login from "./pages/Login";
import { getUser, logout } from "./services/api";
import {
  fetchStockSummary,
  fetchSalesRegister,
  fetchOutstandingPayments,
   fetchSalesOrders
} from "./services/api";
import SalesOrders from "./pages/SalesOrders";
import "./App.css";
import Invoices from "./pages/Invoices";
import Dispatch from "./pages/Dispatch";
import Payments from "./pages/Payments";
import MasterData from "./pages/MasterData";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [stock, setStock] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState("");
const [sales, setSales] = useState([]);
const [payments, setPayments] = useState([]);
const [orders, setOrders] = useState([]);
const [ordersLoading, setOrdersLoading] = useState(true);
const [ordersError, setOrdersError] = useState("");
const [user, setUser] = useState(getUser);
function handleLogout() {
    logout();
    setUser(null);
}
useEffect(() => {
    if (!user) return;

    async function loadStock() {
        try {
           if (["admin", "auditor", "owner", "production"].includes(user.role)) {
                const data = await fetchStockSummary();
                setStock(data);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    loadStock();
}, [user]);

useEffect(() => {
    if (!user) return;

    async function loadFinancialData() {
        if (!["admin", "auditor", "owner"].includes(user.role)) {
            return;
        }

        try {
            const salesData = await fetchSalesRegister();
            const paymentData = await fetchOutstandingPayments();

            setSales(salesData);
            setPayments(paymentData);
        } catch (err) {
            console.error("Financial data error:", err.message);
        }
    }

    loadFinancialData();
}, [user]);
useEffect(() => {
    if (!user) return;

    async function loadOrders() {
        try {
            const data = await fetchSalesOrders();
            setOrders(data);
        } catch (err) {
            setOrdersError(err.message);
        } finally {
            setOrdersLoading(false);
        }
    }

    loadOrders();
}, [user]);

const totalItems = stock.length;

const finishedGoods = stock.find(
  (item) => item.sku === "MUR-200"
);

const finishedStock = finishedGoods
  ? Number(finishedGoods.current_stock)
  : 0;

const lowStockItems = stock.filter(
  (item) => item.stock_status === "LOW STOCK"
).length;

const menuItems = {
   admin: [
    "Dashboard",
    "Products",
    "Customers",
    "Raw Materials",
    "BOM",
    "Inventory",
    "Purchases",
    "Production",
    "Sales Orders",
    "Invoices",
    "Dispatch",
    "Payments",
    "Reports"
],

    salesman: [
        "Dashboard",
        "Sales Orders",
        "Invoices"
    ],

    production: [
        "Dashboard",
        "Inventory",
        "Purchases",
        "Production"
    ],

    auditor: [
        "Dashboard",
        "Inventory",
        "Reports"
    ],

    owner: [
        "Dashboard",
        "Inventory",
        "Reports"
    ]
};


const totalSales = sales.reduce(
  (sum, invoice) => sum + Number(invoice.total_amount || 0),
  0
);

const totalCollected = sales.reduce(
  (sum, invoice) => sum + Number(invoice.amount_paid || 0),
  0
);

const totalOutstanding = payments.reduce(
  (sum, invoice) => sum + Number(invoice.outstanding_amount || 0),
  0
);

const invoiceCount = sales.length;

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount);
};

if (!user) {
    return <Login onLogin={setUser} />;
}
  return (
    <div className="app-layout">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">O</div>
          <div>
            <h2>OrderAudit</h2>
            <p>MANAGEMENT SYSTEM</p>
          </div>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav>
          {(menuItems[user.role] || []).map((item) => (
            <button
              key={item}
              className={`menu-item ${
                activePage === item ? "active" : ""
              }`}
              onClick={() => setActivePage(item)}
            >
              <span>{item}</span>
            </button>
          ))}
        </nav>
<div className="sidebar-bottom">
    <div className="user-profile">
        <div className="avatar">
            {user.full_name.charAt(0).toUpperCase()}
        </div>

        <div>
            <strong>{user.full_name}</strong>
            <p>{user.role}</p>
        </div>
    </div>

    <button className="logout-btn" onClick={handleLogout}>
        Logout
    </button>
</div>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header className="topbar">
          <div>
            <p className="breadcrumb">Workspace / {activePage}</p>
            <h1>{activePage}</h1>
          </div>

          <div className="topbar-right">
            <span className="status-dot"></span>
            <span>System Online</span>
          </div>
        </header>

        <section className="page-content">
          <div className="welcome-card">
            <div>
              <p className="welcome-label">ORDER-TO-AUDIT MANAGEMENT</p>
              <h2>Welcome to your workspace 👋</h2>
              <p>
                Monitor inventory, production, sales and financial
                operations from one place.
              </p>
            </div>
          </div>

<div className="stats-grid">

  <div className="stat-card">
    <div className="stat-top">
      <span className="stat-label">Inventory Items</span>
      <span className="stat-icon blue">📦</span>
    </div>

    <h2>{totalItems}</h2>
    <p>Different stock items</p>
  </div>

  <div className="stat-card">
    <div className="stat-top">
      <span className="stat-label">Finished Goods</span>
      <span className="stat-icon green">🏭</span>
    </div>

    <h2>{finishedStock}</h2>
    <p>Murukku packets available</p>
  </div>

  <div className="stat-card">
    <div className="stat-top">
      <span className="stat-label">Low Stock Alerts</span>
      <span className="stat-icon orange">⚠️</span>
    </div>

    <h2>{lowStockItems}</h2>
    <p>Items below reorder level</p>
  </div>

  <div className="stat-card">
    <div className="stat-top">
      <span className="stat-label">Inventory Status</span>
      <span className="stat-icon purple">📊</span>
    </div>

    <h2>{stock.length > 0 ? "Healthy" : "Loading"}</h2>
    <p>Inventory data connectivity</p>
  </div>
  {/* Total Sales */}
<div className="stat-card">
  <div className="stat-top">
    <span className="stat-label">Total Sales</span>
    <span className="stat-icon blue">💰</span>
  </div>

  <h2>{formatCurrency(totalSales)}</h2>
  <p>Invoice revenue</p>
</div>

{/* Amount Collected */}
<div className="stat-card">
  <div className="stat-top">
    <span className="stat-label">Collected</span>
    <span className="stat-icon green">💵</span>
  </div>

  <h2>{formatCurrency(totalCollected)}</h2>
  <p>Payments received</p>
</div>

{/* Outstanding */}
<div className="stat-card">
  <div className="stat-top">
    <span className="stat-label">Outstanding</span>
    <span className="stat-icon orange">⏳</span>
  </div>

  <h2>{formatCurrency(totalOutstanding)}</h2>
  <p>Pending customer payments</p>
</div>

{/* Invoices */}
<div className="stat-card">
  <div className="stat-top">
    <span className="stat-label">Invoices</span>
    <span className="stat-icon purple">📄</span>
  </div>

  <h2>{invoiceCount}</h2>
  <p>Total issued invoices</p>
</div>
</div>

         {activePage === "Dashboard" && (
  <Inventory
    stock={stock}
    loading={loading}
    error={error}
  />
)}

{activePage === "Inventory" && (
  <Inventory
    stock={stock}
    loading={loading}
    error={error}
  />
)}
{activePage === "Sales Orders" && (
    <SalesOrders
        orders={orders}
        loading={ordersLoading}
        error={ordersError}
    />
)}
{activePage === "Reports" && <Reports />}
{activePage === "Purchases" && <Purchases />}
{activePage === "Production" && <Production />}
{activePage === "Dispatch" && <Dispatch />}
{activePage === "Payments" && <Payments />}
{activePage === "Invoices" && <Invoices />}
{["Products", "Customers", "Raw Materials", "BOM"].includes(activePage) && (
    <MasterData activePage={activePage} />
)}
{activePage !== "Dashboard" &&
 activePage !== "Inventory" &&
 activePage !== "Sales Orders" &&
 activePage !== "Reports" &&
 activePage !== "Dispatch" &&
 activePage !== "Invoices" &&
 activePage !== "Production" &&
 activePage !== "Purchases" &&
 activePage !== "Products" &&
activePage !== "Customers" &&
activePage !== "Raw Materials" &&
activePage !== "BOM" &&
 activePage !== "Payments" && (
    <div className="placeholder-card">
        <h2>{activePage}</h2>
        <p>
            The {activePage} module is under development.
            We will connect it to your database next.
        </p>
    </div>
)}

        </section>

      </main>
    </div>
  );
}

export default App;