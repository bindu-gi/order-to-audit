import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

const API_URL = "https://order-to-audit-api.onrender.com/api/dispatches";

function Dispatch() {
    const [orders, setOrders] = useState([]);
    const [dispatches, setDispatches] = useState([]);
    const [selectedOrderId, setSelectedOrderId] = useState("");
    const [quantities, setQuantities] = useState({});
    const [notes, setNotes] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    async function fetchData() {
        try {
            setLoading(true);
            setError("");

            const [ordersResponse, dispatchResponse] = await Promise.all([
                apiFetch(`${API_URL}/eligible-orders`),
                apiFetch(`${API_URL}/`)
            ]);

            const ordersData = await ordersResponse.json();
            const dispatchData = await dispatchResponse.json();

            if (!ordersResponse.ok) {
                throw new Error(ordersData.message || "Failed to load orders");
            }

            if (!dispatchResponse.ok) {
                throw new Error(dispatchData.message || "Failed to load dispatches");
            }

            setOrders(ordersData.data || []);
            setDispatches(dispatchData.data || []);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchData();
    }, []);

    // Group order items by sales order
    const groupedOrders = {};

    orders.forEach((item) => {
        if (!groupedOrders[item.order_id]) {
            groupedOrders[item.order_id] = {
                order_id: item.order_id,
                order_no: item.order_no,
                customer_name: item.customer_name,
                invoice_no: item.invoice_no,
                items: []
            };
        }

        groupedOrders[item.order_id].items.push(item);
    });

    const selectedOrder = groupedOrders[selectedOrderId];

    function handleOrderChange(orderId) {
        setSelectedOrderId(orderId);
        setQuantities({});
        setSuccess("");
        setError("");
    }

    function handleQuantityChange(orderItemId, value) {
        setQuantities((previous) => ({
            ...previous,
            [orderItemId]: value
        }));
    }

    async function handleDispatch(event) {
        event.preventDefault();

        if (!selectedOrder) {
            setError("Please select an order");
            return;
        }

        const itemsToDispatch = selectedOrder.items
            .map((item) => {
                const remaining =
                    Number(item.ordered_quantity) -
                    Number(item.already_dispatched);

                const quantity = Number(
                    quantities[item.order_item_id] || 0
                );

                return {
                    order_item_id: item.order_item_id,
                    quantity_dispatched: quantity,
                    remaining
                };
            })
            .filter((item) => item.quantity_dispatched > 0);

        if (itemsToDispatch.length === 0) {
            setError("Enter a dispatch quantity for at least one product");
            return;
        }

        for (const item of itemsToDispatch) {
            if (
                !Number.isInteger(item.quantity_dispatched) ||
                item.quantity_dispatched <= 0
            ) {
                setError("Dispatch quantities must be positive whole numbers");
                return;
            }

            if (item.quantity_dispatched > item.remaining) {
                setError("Dispatch quantity cannot exceed the remaining order quantity");
                return;
            }
        }

        try {
            setSubmitting(true);
            setError("");
            setSuccess("");

            const response = await apiFetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    order_id: selectedOrder.order_id,
                    items: itemsToDispatch.map((item) => ({
                        order_item_id: item.order_item_id,
                        quantity_dispatched: item.quantity_dispatched
                    })),
                    notes
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Dispatch failed");
            }

            setSuccess(result.message || "Dispatch created successfully");
            setSelectedOrderId("");
            setQuantities({});
            setNotes("");

            await fetchData();

        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return <div className="page-container">Loading dispatches...</div>;
    }

    return (
        <div className="page-container">
            <h2>Dispatch</h2>

            {error && (
                <div className="error-message">
                    {error}
                </div>
            )}

            {success && (
                <div className="success-message">
                    {success}
                </div>
            )}

            {/* Create Dispatch */}
            <div className="card">
                <h3>Create Dispatch</h3>

                {Object.keys(groupedOrders).length === 0 ? (
                    <p>No approved orders available for dispatch.</p>
                ) : (
                    <form onSubmit={handleDispatch}>
                        <label>Select Order</label>

                        <select
                            value={selectedOrderId}
                            onChange={(e) => handleOrderChange(e.target.value)}
                            required
                        >
                            <option value="">-- Select Order --</option>

                            {Object.values(groupedOrders).map((order) => (
                                <option
                                    key={order.order_id}
                                    value={order.order_id}
                                >
                                    {order.order_no} - {order.customer_name}
                                </option>
                            ))}
                        </select>

                        {selectedOrder && (
                            <>
                                <p>
                                    <strong>Invoice:</strong>{" "}
                                    {selectedOrder.invoice_no}
                                </p>

                                <table>
                                    <thead>
                                        <tr>
                                            <th>Product</th>
                                            <th>Ordered</th>
                                            <th>Dispatched</th>
                                            <th>Remaining</th>
                                            <th>Available Stock</th>
                                            <th>Dispatch Now</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {selectedOrder.items.map((item) => {
                                            const remaining =
                                                Number(item.ordered_quantity) -
                                                Number(item.already_dispatched);

                                            return (
                                                <tr key={item.order_item_id}>
                                                    <td>{item.product_name}</td>
                                                    <td>{item.ordered_quantity}</td>
                                                    <td>{item.already_dispatched}</td>
                                                    <td>{remaining}</td>
                                                    <td>{item.available_stock}</td>
                                                    <td>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max={remaining}
                                                            value={
                                                                quantities[item.order_item_id] || ""
                                                            }
                                                            onChange={(e) =>
                                                                handleQuantityChange(
                                                                    item.order_item_id,
                                                                    e.target.value
                                                                )
                                                            }
                                                            placeholder="0"
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                <label>Notes</label>

                                <textarea
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Optional dispatch notes"
                                />

                                <button
                                    type="submit"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? "Processing..."
                                        : "Confirm Dispatch"}
                                </button>
                            </>
                        )}
                    </form>
                )}
            </div>

            {/* Dispatch History */}
            <div className="card">
                <h3>Dispatch History</h3>

                {dispatches.length === 0 ? (
                    <p>No dispatch records found.</p>
                ) : (
                    <table>
                        <thead>
                            <tr>
                                <th>Dispatch No</th>
                                <th>Order No</th>
                                <th>Customer</th>
                                <th>Invoice</th>
                                <th>Date</th>
                                <th>Quantity</th>
                                <th>Status</th>
                            </tr>
                        </thead>

                        <tbody>
                            {dispatches.map((dispatch) => (
                                <tr key={dispatch.dispatch_id}>
                                    <td>{dispatch.dispatch_no}</td>
                                    <td>{dispatch.order_no}</td>
                                    <td>{dispatch.customer_name}</td>
                                    <td>{dispatch.invoice_no || "-"}</td>
                                    <td>
                                        {dispatch.dispatch_date
                                            ? new Date(
                                                dispatch.dispatch_date
                                            ).toLocaleDateString()
                                            : "-"}
                                    </td>
                                    <td>{dispatch.total_quantity}</td>
                                    <td>{dispatch.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

export default Dispatch;