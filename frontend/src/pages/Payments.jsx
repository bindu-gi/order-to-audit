
import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";
import "./Payments.css";

function Payments() {
    const [invoices, setInvoices] = useState([]);
    const [selectedInvoice, setSelectedInvoice] = useState("");
    const [amount, setAmount] = useState("");
    const [paymentDate, setPaymentDate] = useState(
        new Date().toISOString().split("T")[0]
    );
    const [paymentMethod, setPaymentMethod] = useState("upi");
    const [referenceNo, setReferenceNo] = useState("");
    const [notes, setNotes] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const loadPayments = async () => {
        try {
            const response = await apiFetch("/payments");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to load payments");
            }

            setInvoices(result.data || []);
        } catch (error) {
            setMessage(error.message);
        }
    };

    useEffect(() => {
        loadPayments();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setLoading(true);

        try {
            const response = await apiFetch("/payments", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    invoice_id: selectedInvoice,
                    amount: Number(amount),
                    payment_date: paymentDate,
                    payment_method: paymentMethod,
                    reference_no: referenceNo,
                    notes
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Payment failed");
            }

            setMessage("Payment recorded successfully!");
            setAmount("");
            setReferenceNo("");
            setNotes("");
            setSelectedInvoice("");

            await loadPayments();
        } catch (error) {
            setMessage(error.message);
        } finally {
            setLoading(false);
        }
    };

    const outstandingInvoices = invoices.filter(
        invoice => Number(invoice.outstanding_amount) > 0
    );

    const formatAmount = (value) =>
        Number(value || 0).toFixed(2);

    return (
        <div className="page-container payments-page">
            <div className="payments-header">
                <h2>Customer Payments</h2>
                <p>Record customer payments and track invoice balances.</p>
            </div>

            <section className="payment-card">
                <div className="payment-section-heading">
                    <h3>Record Payment</h3>
                    <p>Enter the payment details below.</p>
                </div>

                <form className="payment-form" onSubmit={handleSubmit}>
                    <div className="payment-field full-width">
                        <label>Select Invoice</label>
                        <select
                            value={selectedInvoice}
                            onChange={e => setSelectedInvoice(e.target.value)}
                            required
                        >
                            <option value="">Select Invoice</option>
                            {outstandingInvoices.map(invoice => (
                                <option
                                    key={invoice.invoice_id}
                                    value={invoice.invoice_id}
                                >
                                    {invoice.invoice_no} - {invoice.customer_name}
                                    {" (Balance: "}
                                    {formatAmount(invoice.outstanding_amount)}
                                    {")"}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="payment-field">
                        <label>Payment Amount</label>
                        <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            placeholder="Enter amount"
                            required
                        />
                    </div>

                    <div className="payment-field">
                        <label>Payment Date</label>
                        <input
                            type="date"
                            value={paymentDate}
                            onChange={e => setPaymentDate(e.target.value)}
                            required
                        />
                    </div>

                    <div className="payment-field">
                        <label>Payment Method</label>
                        <select
                            value={paymentMethod}
                            onChange={e => setPaymentMethod(e.target.value)}
                            required
                        >
                            <option value="cash">Cash</option>
                            <option value="bank">Bank</option>
                            <option value="upi">UPI</option>
                            <option value="cheque">Cheque</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div className="payment-field">
                        <label>Reference Number</label>
                        <input
                            type="text"
                            value={referenceNo}
                            onChange={e => setReferenceNo(e.target.value)}
                            placeholder="Enter reference number"
                        />
                    </div>

                    <div className="payment-field full-width">
                        <label>Notes</label>
                        <textarea
                            rows="3"
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            placeholder="Additional payment notes"
                        />
                    </div>

                    <div className="payment-form-actions full-width">
                        <button type="submit" disabled={loading}>
                            {loading ? "Recording..." : "Record Payment"}
                        </button>
                    </div>
                </form>

                {message && (
                    <div className={`payment-message ${
                        message.toLowerCase().includes("success")
                            ? "success"
                            : "error"
                    }`}>
                        {message}
                    </div>
                )}
            </section>

            <section className="payment-card payment-summary">
                <div className="payment-section-heading">
                    <h3>Invoice Payment Summary</h3>
                    <p>Overview of received payments and pending balances.</p>
                </div>

                <div className="payment-table-wrapper">
                    <table className="payment-table">
                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Customer</th>
                                <th>Total</th>
                                <th>Paid</th>
                                <th>Outstanding</th>
                            </tr>
                        </thead>

                        <tbody>
                            {invoices.map(invoice => (
                                <tr key={invoice.invoice_id}>
                                    <td className="invoice-number">
                                        {invoice.invoice_no}
                                    </td>
                                    <td>{invoice.customer_name}</td>
                                    <td>{formatAmount(invoice.total_amount)}</td>
                                    <td>{formatAmount(invoice.paid_amount)}</td>
                                    <td>
                                        <span className={
                                            Number(invoice.outstanding_amount) > 0
                                                ? "balance-pending"
                                                : "balance-paid"
                                        }>
                                            {formatAmount(invoice.outstanding_amount)}
                                        </span>
                                    </td>
                                </tr>
                            ))}

                            {invoices.length === 0 && (
                                <tr>
                                    <td colSpan="5" className="payment-empty">
                                        No invoice records available.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

export default Payments;
