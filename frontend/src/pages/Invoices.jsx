import { useEffect, useState } from "react";
import {
    fetchInvoices,
    downloadInvoicePDF
} from "../services/api";

function Invoices() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadInvoices() {
            try {
                const data = await fetchInvoices();
                setInvoices(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        loadInvoices();
    }, []);

    return (
        <div className="page-section">

            <div className="section-heading">
                <div>
                    <h2>Invoices</h2>
                    <p>View generated GST invoices.</p>
                </div>
            </div>

            {loading && <p>Loading invoices...</p>}

            {error && (
                <p className="error-message">{error}</p>
            )}

            {!loading && !error && (
                <div className="placeholder-card">
                    <div className="inventory-table-wrapper">

                        <table className="inventory-table">

                            <thead>
                                <tr>
                                    <th>Invoice No.</th>
                                    <th>Order No.</th>
                                    <th>Customer</th>
                                    <th>Salesman</th>
                                    <th>Date</th>
                                    <th>Taxable</th>
                                    <th>GST</th>
                                    <th>Total</th>
                                    <th>Status</th>
                                    <th>Download</th>
                                </tr>
                            </thead>

                            <tbody>
                                {invoices.map(invoice => (
                                    <tr key={invoice.invoice_id}>
                                        <td>{invoice.invoice_no}</td>
                                        <td>{invoice.order_no}</td>
                                        <td>{invoice.customer_name}</td>
                                        <td>{invoice.salesman_name}</td>

                                        <td>
                                            {new Date(
                                                invoice.invoice_date
                                            ).toLocaleDateString("en-IN")}
                                        </td>

                                        <td>
                                            ₹{Number(
                                                invoice.taxable_amount
                                            ).toLocaleString("en-IN")}
                                        </td>

                                        <td>
                                            ₹{(
                                                Number(invoice.cgst_amount) +
                                                Number(invoice.sgst_amount) +
                                                Number(invoice.igst_amount)
                                            ).toLocaleString("en-IN")}
                                        </td>

                                        <td>
                                            ₹{Number(
                                                invoice.total_amount
                                            ).toLocaleString("en-IN")}
                                        </td>

                                        <td>
                                            {invoice.status}
                                        </td>
                                        <td>
    <button
        onClick={() => downloadInvoicePDF(invoice.invoice_id)}
    >
        Download PDF
    </button>
</td>
                                    </tr>
                                ))}
                            </tbody>

                        </table>

                    </div>
                </div>
            )}
        </div>
    );
}

export default Invoices;