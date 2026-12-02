
import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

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

    const loadPayments = async () => {
        try {
            const response = await apiFetch("http://localhost:5000/api/payments");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to load payments");
            }

            setInvoices(result.data);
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

        try {
            const response = await apiFetch("http://localhost:5000/api/payments", {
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
        }
    };

    const outstandingInvoices = invoices.filter(
        invoice => Number(invoice.outstanding_amount) > 0
    );

    return (
        <div className="page-container">
            <h2>Customer Payments</h2>

            <h3>Record Payment</h3>

            <form onSubmit={handleSubmit}>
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
                            {Number(invoice.outstanding_amount).toFixed(2)}
                            {")"}
                        </option>
                    ))}
                </select>

                <label>Payment Amount</label>
                <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    required
                />

                <label>Payment Date</label>
                <input
                    type="date"
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                    required
                />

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

                <label>Reference Number</label>
                <input
                    type="text"
                    value={referenceNo}
                    onChange={e => setReferenceNo(e.target.value)}
                />

                <label>Notes</label>
                <textarea
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                />

                <button type="submit">Record Payment</button>
            </form>

            {message && <p>{message}</p>}

            <h3>Invoice Payment Summary</h3>

            <table>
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
                            <td>{invoice.invoice_no}</td>
                            <td>{invoice.customer_name}</td>
                            <td>{Number(invoice.total_amount).toFixed(2)}</td>
                            <td>{Number(invoice.paid_amount).toFixed(2)}</td>
                            <td>
                                {Number(invoice.outstanding_amount).toFixed(2)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default Payments;
