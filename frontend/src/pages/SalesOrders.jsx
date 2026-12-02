import { useState, useEffect } from "react";
import {
    fetchOrderCustomers,
    fetchOrderProducts,
    createSalesOrder,
    decideSalesOrder,
    getUser
} from "../services/api";

function SalesOrders({ orders, loading, error }) {

    const user = getUser();
    const isSalesman = user?.role === "salesman";

    const [customers, setCustomers] = useState([]);
    const [products, setProducts] = useState([]);

    const [customerId, setCustomerId] = useState("");
    const [items, setItems] = useState([
        { product_id: "", quantity: 1 }
    ]);
    const [notes, setNotes] = useState("");

    const [formLoading, setFormLoading] = useState(false);
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");
    const isAdmin = user?.role === "admin";

const [decisionUpdates, setDecisionUpdates] = useState({});
const [decisionLoading, setDecisionLoading] = useState(null);
const [decisionError, setDecisionError] = useState("");

    useEffect(() => {

        async function loadOptions() {
            try {
                const [customerData, productData] =
                    await Promise.all([
                        fetchOrderCustomers(),
                        fetchOrderProducts()
                    ]);

                setCustomers(customerData);
                setProducts(productData);

            } catch (err) {
                setFormError(err.message);
            }
        }

        if (isSalesman) {
            loadOptions();
        }

    }, [isSalesman]);

    function updateItem(index, field, value) {
        setItems(previous =>
            previous.map((item, i) =>
                i === index
                    ? { ...item, [field]: value }
                    : item
            )
        );
    }

    function addItem() {
        setItems(previous => [
            ...previous,
            { product_id: "", quantity: 1 }
        ]);
    }

    function removeItem(index) {
        setItems(previous =>
            previous.filter((_, i) => i !== index)
        );
    }

    const taxableTotal = items.reduce((total, item) => {
        const product = products.find(
            p => p.product_id === Number(item.product_id)
        );

        if (!product) return total;

        return total +
            Number(item.quantity || 0) *
            Number(product.selling_price);
    }, 0);

    async function handleSubmit(event) {
        event.preventDefault();

        setFormError("");
        setSuccess("");

        if (!customerId) {
            setFormError("Please select a customer.");
            return;
        }

        if (items.some(item =>
            !item.product_id ||
            Number(item.quantity) <= 0
        )) {
            setFormError(
                "Please select products and enter valid quantities."
            );
            return;
        }

        try {
            setFormLoading(true);

            const result = await createSalesOrder({
                customer_id: Number(customerId),
                items: items.map(item => ({
                    product_id: Number(item.product_id),
                    quantity: Number(item.quantity)
                })),
                notes
            });

            setSuccess(
                `Order ${result.order_no} submitted successfully for admin approval!`
            );

            setCustomerId("");
            setItems([{ product_id: "", quantity: 1 }]);
            setNotes("");

        } catch (err) {
            setFormError(err.message);

        } finally {
            setFormLoading(false);
        }
    }
    async function handleDecision(orderId, decision) {
    setDecisionError("");

    try {
        setDecisionLoading(orderId);

        await decideSalesOrder(orderId, decision);

        setDecisionUpdates(previous => ({
            ...previous,
            [orderId]: decision
        }));

    } catch (err) {
        setDecisionError(err.message);
    } finally {
        setDecisionLoading(null);
    }
}
    return (
        <div className="page-section">

            <div className="section-heading">
                <div>
                    <h2>Sales Orders</h2>
                    <p>Track customer orders and approval status.</p>
                </div>
            </div>

            {/* Salesman Order Entry */}

            {isSalesman && (
                <div className="placeholder-card">

                    <h3>Create Sales Order</h3>

                    <form onSubmit={handleSubmit}>

                        <div className="form-group">
                            <label>Customer</label>

                            <select
                                value={customerId}
                                onChange={e =>
                                    setCustomerId(e.target.value)
                                }
                                required
                            >
                                <option value="">
                                    Select customer
                                </option>

                                {customers.map(customer => (
                                    <option
                                        key={customer.customer_id}
                                        value={customer.customer_id}
                                    >
                                        {customer.customer_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <h4>Order Items</h4>

                        {items.map((item, index) => {

                            const selectedProduct = products.find(
                                product =>
                                    product.product_id ===
                                    Number(item.product_id)
                            );

                            return (
                                <div
                                    key={index}
                                    className="form-group"
                                >

                                    <label>
                                        Product {index + 1}
                                    </label>

                                    <select
                                        value={item.product_id}
                                        onChange={e =>
                                            updateItem(
                                                index,
                                                "product_id",
                                                e.target.value
                                            )
                                        }
                                        required
                                    >
                                        <option value="">
                                            Select product
                                        </option>

                                        {products.map(product => (
                                            <option
                                                key={product.product_id}
                                                value={product.product_id}
                                            >
                                                {product.product_name}
                                                {" - ₹"}
                                                {Number(
                                                    product.selling_price
                                                ).toFixed(2)}
                                            </option>
                                        ))}
                                    </select>

                                    <label>Quantity</label>

                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={item.quantity}
                                        onChange={e =>
                                            updateItem(
                                                index,
                                                "quantity",
                                                e.target.value
                                            )
                                        }
                                        required
                                    />

                                    {selectedProduct && (
                                        <p>
                                            Unit price: ₹
                                            {Number(
                                                selectedProduct.selling_price
                                            ).toFixed(2)}
                                            {" | GST: "}
                                            {selectedProduct.gst_rate}%
                                        </p>
                                    )}

                                    {items.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeItem(index)
                                            }
                                        >
                                            Remove Item
                                        </button>
                                    )}

                                </div>
                            );
                        })}

                        <button
                            type="button"
                            onClick={addItem}
                        >
                            + Add Product
                        </button>

                        <div className="form-group">
                            <label>Notes (Optional)</label>

                            <textarea
                                value={notes}
                                onChange={e =>
                                    setNotes(e.target.value)
                                }
                                rows="3"
                            />
                        </div>

                        <h4>
                            Taxable Amount: ₹
                            {taxableTotal.toLocaleString("en-IN", {
                                minimumFractionDigits: 2
                            })}
                        </h4>

                        {formError && (
                            <p className="error-message">
                                {formError}
                            </p>
                        )}

                        {success && (
                            <p className="success-message">
                                {success}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={formLoading}
                        >
                            {formLoading
                                ? "Submitting..."
                                : "Submit Order for Approval"}
                        </button>

                    </form>

                </div>
            )}

            {/* Existing Orders Table */}

            {loading && <p>Loading sales orders...</p>}

            {error && (
                <p className="error-message">{error}</p>
            )}

            {!loading && !error && (
                <div className="placeholder-card">
                    {decisionError && (
    <p className="error-message">
        {decisionError}
    </p>
)}
                    <div className="inventory-table-wrapper">

                        <table className="inventory-table">

                            <thead>
                                <tr>
                                    <th>Order No.</th>
                                    <th>Customer</th>
                                    <th>Salesman</th>
                                    <th>Date</th>
                                    <th>Quantity</th>
                                    <th>Taxable Amount</th>
                                    <th>Status</th>
                                    {isAdmin && <th>Actions</th>}
                                </tr>
                            </thead>

                            <tbody>
                                {orders.map(order => (
                                    <tr key={order.order_id}>

                                        <td>{order.order_no}</td>

                                        <td>{order.customer_name}</td>

                                        <td>{order.salesman_name}</td>

                                        <td>
                                            {new Date(
                                                order.order_date
                                            ).toLocaleDateString("en-IN")}
                                        </td>

                                        <td>
                                            {Number(
                                                order.total_quantity
                                            ).toLocaleString()}
                                        </td>

                                        <td>
                                            ₹{Number(
                                                order.taxable_amount
                                            ).toLocaleString("en-IN")}
                                        </td>

                                        <td>
    <span
        className={`stock-badge ${
            (decisionUpdates[order.order_id] || order.status)
                === "approved"
                ? "available"
                : "low-stock"
        }`}
    >
        {(decisionUpdates[order.order_id] || order.status)
            .replaceAll("_", " ")
            .toUpperCase()}
    </span>
</td>

{isAdmin && (
    <td>
        {(decisionUpdates[order.order_id] || order.status)
            === "pending_approval" ? (
            <div style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap"
            }}>
                <button
                    type="button"
                    disabled={decisionLoading === order.order_id}
                    onClick={() =>
                        handleDecision(order.order_id, "approved")
                    }
                >
                    {decisionLoading === order.order_id
                        ? "Processing..."
                        : "Approve"}
                </button>

                <button
                    type="button"
                    disabled={decisionLoading === order.order_id}
                    onClick={() =>
                        handleDecision(order.order_id, "rejected")
                    }
                >
                    Reject
                </button>
            </div>
        ) : (
            "—"
        )}
    </td>
)}

                                    </tr>
                                ))}

                                {orders.length === 0 && (
                                    <tr>
                                        <td colSpan={isAdmin ? 8 : 7}>
                                            No sales orders found.
                                        </td>
                                    </tr>
                                )}

                            </tbody>

                        </table>

                    </div>

                </div>
            )}

        </div>
    );
}

export default SalesOrders;