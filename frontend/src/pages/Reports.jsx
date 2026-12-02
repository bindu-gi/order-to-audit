import { useState, useEffect } from "react";

import {
    fetchSalesReport,
    fetchGSTReport,
    fetchStockLedger,
    fetchProductionVariance,
    fetchOutstandingReport
} from "../services/api";

function Reports() {

    const [activeReport, setActiveReport] = useState("Sales Register");

    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const reportOptions = [
        "Sales Register",
        "GST Report",
        "Stock Ledger",
        "Production Variance",
        "Outstanding Payments"
    ];

    useEffect(() => {

        async function loadReport() {

            setLoading(true);
            setError("");

            try {

                let result;

                switch (activeReport) {

                    case "Sales Register":
                        result = await fetchSalesReport();
                        break;

                    case "GST Report":
                        result = await fetchGSTReport();
                        break;

                    case "Stock Ledger":
                        result = await fetchStockLedger();
                        break;

                    case "Production Variance":
                        result = await fetchProductionVariance();
                        break;

                    case "Outstanding Payments":
                        result = await fetchOutstandingReport();
                        break;

                    default:
                        result = [];
                }

                setData(result);

            } catch (err) {

                setError(err.message);
                setData([]);

            } finally {

                setLoading(false);

            }
        }

        loadReport();

    }, [activeReport]);

function exportCSV() {

    if (data.length === 0) return;

    const headers = Object.keys(data[0]);

    const csvRows = [
        headers.join(","),
        ...data.map(row =>
            headers.map(column => {
                const value = row[column] ?? "";
                return `"${String(value).replace(/"/g, '""')}"`;
            }).join(",")
        )
    ];

    const csvContent = "\uFEFF" + csvRows.join("\n");

    const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `${activeReport.replace(/ /g, "_")}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}
    return (
        
        <div className="page-section">

            <div className="section-heading">
                <div>
                    <h2>Business Reports</h2>
                    <p>Monitor financial performance and operational activity.</p>
                </div>
            </div>


            {/* Report Navigation */}

            <div className="report-tabs">

                {reportOptions.map(report => (

                    <button
                        key={report}
                        className={`report-tab ${
                            activeReport === report ? "active" : ""
                        }`}
                        onClick={() => setActiveReport(report)}
                    >
                        {report}
                    </button>

                ))}

            </div>


            {/* Report Content */}

            <div className="placeholder-card">

              <div className="report-header">

    <h3>{activeReport}</h3>

    <span className="report-count">
        {data.length} Records
    </span>

    <button
        onClick={exportCSV}
        disabled={loading || data.length === 0}
    >
        Export CSV
    </button>

</div>

                {loading && <p>Loading report...</p>}

                {error && (
                    <p className="error-message">{error}</p>
                )}

                {!loading && !error && data.length === 0 && (
                    <p>No records found.</p>
                )}

                {!loading && !error && data.length > 0 && (

                    <div className="inventory-table-wrapper">

                        <table className="inventory-table">

                            <thead>
                                <tr>

                                    {Object.keys(data[0]).map(column => (

                                        <th key={column}>
                                            {column.replace(/_/g, " ").toUpperCase()}
                                        </th>

                                    ))}

                                </tr>
                            </thead>

                            <tbody>

                                {data.map((row, index) => (

                                    <tr key={index}>

                                        {Object.values(row).map((value, cellIndex) => (

                                            <td key={cellIndex}>
                                                {value === null
                                                    ? "-"
                                                    : typeof value === "number"
                                                        ? value.toLocaleString("en-IN")
                                                        : String(value)}
                                            </td>

                                        ))}

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </div>

        </div>
    );
}

export default Reports;