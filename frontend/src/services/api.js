
const API_BASE_URL = "https://order-to-audit-api.onrender.com/api";

// Authentication helpers

export function getToken() {
    return localStorage.getItem("token");
}

export function saveAuth(token, user) {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
}

export function getUser() {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
}

export function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
}

export async function loginUser(email, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Login failed");
    }

    saveAuth(result.token, result.user);

    return result.user;
}

// Common API request helper
export async function apiFetch(url, options = {}) {
    const token = getToken();

    const headers = {
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const requestUrl = url.startsWith("http")
        ? url
        : `${API_BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;

    return fetch(requestUrl, {
        ...options,
        headers
    });
}

// Reports APIs

export async function fetchStockSummary() {
    const response = await apiFetch("/reports/stock-summary");

    if (!response.ok) {
        throw new Error("Failed to fetch stock data");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchSalesRegister() {
    const response = await apiFetch("/reports/sales-register");

    if (!response.ok) {
        throw new Error("Failed to fetch sales data");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchOutstandingPayments() {
    const response = await apiFetch("/reports/outstanding");

    if (!response.ok) {
        throw new Error("Failed to fetch outstanding payments");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchSalesOrders() {
    const response = await apiFetch("/orders");

    if (!response.ok) {
        throw new Error("Failed to fetch sales orders");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchGSTReport() {
    const response = await apiFetch("/reports/gst");

    if (!response.ok) {
        throw new Error("Failed to fetch GST report");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchStockLedger() {
    const response = await apiFetch("/reports/stock-ledger");

    if (!response.ok) {
        throw new Error("Failed to fetch stock ledger");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchProductionVariance() {
    const response = await apiFetch("/reports/production-variance");

    if (!response.ok) {
        throw new Error("Failed to fetch production variance");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchOutstandingReport() {
    const response = await apiFetch("/reports/outstanding");

    if (!response.ok) {
        throw new Error("Failed to fetch outstanding report");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchSalesReport() {
    const response = await apiFetch("/reports/sales-register");

    if (!response.ok) {
        throw new Error("Failed to fetch sales report");
    }

    const result = await response.json();
    return result.data;
}

// Purchase APIs

export async function fetchPurchases() {
    const response = await apiFetch("/purchases");

    if (!response.ok) {
        throw new Error("Failed to fetch purchases");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchPurchaseOptions() {
    const response = await apiFetch("/purchases/options");

    if (!response.ok) {
        throw new Error("Failed to fetch purchase options");
    }

    const result = await response.json();
    return result;
}

export async function recordPurchase(purchaseData) {
    const response = await apiFetch("/purchases", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(purchaseData)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Failed to record purchase");
    }

    return result;
}

// Production APIs

export async function fetchProductionRuns() {
    const response = await apiFetch("/production");

    if (!response.ok) {
        throw new Error("Failed to fetch production runs");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchProductionOptions() {
    const response = await apiFetch("/production/options");

    if (!response.ok) {
        throw new Error("Failed to fetch production options");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchBomIngredients(bomId) {
    const response = await apiFetch(`/production/bom/${bomId}`);

    if (!response.ok) {
        throw new Error("Failed to fetch BOM ingredients");
    }

    const result = await response.json();
    return result.data;
}

export async function recordProduction(productionData) {
    const response = await apiFetch("/production", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(productionData)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Failed to record production");
    }

    return result.data;
}

// Invoice APIs

export async function fetchInvoices() {
    const response = await apiFetch("/orders/invoices");

    if (!response.ok) {
        throw new Error("Failed to fetch invoices");
    }

    const result = await response.json();
    return result.data;
}

export async function downloadInvoicePDF(invoiceId) {
    const response = await apiFetch(
        `/orders/invoices/${invoiceId}/pdf`
    );

    if (!response.ok) {
        throw new Error("Failed to download invoice PDF");
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `Invoice-${invoiceId}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(url);
}

// Sales order APIs

export async function fetchOrderCustomers() {
    const response = await apiFetch("/orders/customers");

    if (!response.ok) {
        throw new Error("Failed to fetch customers");
    }

    const result = await response.json();
    return result.data;
}

export async function fetchOrderProducts() {
    const response = await apiFetch("/orders/products");

    if (!response.ok) {
        throw new Error("Failed to fetch products");
    }

    const result = await response.json();
    return result.data;
}

export async function createSalesOrder(orderData) {
    const response = await apiFetch("/orders", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(orderData)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Failed to submit order");
    }

    return result.data;
}

export async function decideSalesOrder(orderId, decision, remarks = "") {
    const response = await apiFetch(
        `/orders/${orderId}/approval`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                decision,
                remarks
            })
        }
    );

    const text = await response.text();

    let result = {};

    try {
        result = text ? JSON.parse(text) : {};
    } catch {
        result = { message: text };
    }

    if (!response.ok) {
        throw new Error(
            result.message ||
            `Request failed with status ${response.status}`
        );
    }

    return result.data;
}
