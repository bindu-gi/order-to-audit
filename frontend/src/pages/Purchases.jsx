import { useState, useEffect } from "react";
import {
    fetchPurchases,
    fetchPurchaseOptions,
    recordPurchase
} from "../services/api";

function Purchases() {

    const [purchases, setPurchases] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [materials, setMaterials] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [supplierId, setSupplierId] = useState("");
const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().split("T")[0]
);

const [materialId, setMaterialId] = useState("");
const [quantity, setQuantity] = useState("");
const [unitCost, setUnitCost] = useState("");
const [gstRate, setGstRate] = useState("5");

const [submitting, setSubmitting] = useState(false);
const [successMessage, setSuccessMessage] = useState("");
const [submitError, setSubmitError] = useState("");

const lineTotal = Number(quantity || 0) * Number(unitCost || 0);

const gstAmount = lineTotal * Number(gstRate || 0) / 100;

const grandTotal = lineTotal + gstAmount;
async function handlePurchaseSubmit() {

    setSuccessMessage("");
    setSubmitError("");

    if (!supplierId || !materialId || !quantity || !unitCost || !purchaseDate) {
        setSubmitError("Please fill in all required fields.");
        return;
    }

    if (Number(quantity) <= 0 || Number(unitCost) < 0) {
        setSubmitError("Enter a valid quantity and unit cost.");
        return;
    }

    try {
        setSubmitting(true);

        const purchaseData = {
            supplierId: Number(supplierId),
            supplierInvoiceNo,
            purchaseDate,
            materialId: Number(materialId),
            quantity: Number(quantity),
            unitCost: Number(unitCost),
            gstRate: Number(gstRate)
        };

        const result = await recordPurchase(purchaseData);

        setSuccessMessage(
            `${result.message}. Purchase number: ${result.data.purchase_no}`
        );

        // Refresh purchase history
        const updatedPurchases = await fetchPurchases();
        setPurchases(updatedPurchases);

        // Reset form
        setSupplierId("");
        setSupplierInvoiceNo("");
        setMaterialId("");
        setQuantity("");
        setUnitCost("");
        setGstRate("5");

    } catch (err) {

        setSubmitError(err.message);

    } finally {

        setSubmitting(false);

    }
}
    useEffect(() => {

        async function loadPurchaseData() {

            try {
                const purchaseData = await fetchPurchases();
                const optionsData = await fetchPurchaseOptions();

                setPurchases(purchaseData);
                setSuppliers(optionsData.suppliers);
                setMaterials(optionsData.materials);

            } catch (err) {
                setError(err.message);

            } finally {
                setLoading(false);
            }
        }

        loadPurchaseData();

    }, []);


    return (
        <div className="page-section">

            <div className="section-heading">
                <div>
                    <h2>Purchases</h2>
                    <p>Manage raw material purchases and supplier records.</p>
                </div>
            </div>

            {loading && <p>Loading purchase data...</p>}

            {error && <p className="error-message">{error}</p>}

          {!loading && !error && (

    <div className="purchase-layout">

        {/* Purchase Form */}

        <div className="placeholder-card purchase-form-card">

            <h3>New Purchase Entry</h3>
            {successMessage && (
    <div className="success-message">
        {successMessage}
    </div>
)}

{submitError && (
    <div className="error-message">
        {submitError}
    </div>
)}
            <p className="form-description">
                Record incoming raw materials from suppliers.
            </p>

            <div className="purchase-form">

                {/* Supplier */}

                <div className="form-group">
                    <label>Supplier</label>

                    <select
                        value={supplierId}
                        onChange={(e) => setSupplierId(e.target.value)}
                    >
                        <option value="">Select Supplier</option>

                        {suppliers.map(supplier => (
                            <option
                                key={supplier.supplier_id}
                                value={supplier.supplier_id}
                            >
                                {supplier.supplier_name}
                            </option>
                        ))}
                    </select>
                </div>


                {/* Supplier Invoice */}

                <div className="form-group">
                    <label>Supplier Invoice Number</label>

                    <input
                        type="text"
                        value={supplierInvoiceNo}
                        onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                        placeholder="e.g. SUP-INV-002"
                    />
                </div>


                {/* Purchase Date */}

                <div className="form-group">
                    <label>Purchase Date</label>

                    <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                    />
                </div>


                {/* Raw Material */}

                <div className="form-group">
                    <label>Raw Material</label>

                    <select
                        value={materialId}
                        onChange={(e) => setMaterialId(e.target.value)}
                    >
                        <option value="">Select Material</option>

                        {materials.map(material => (
                            <option
                                key={material.material_id}
                                value={material.material_id}
                            >
                                {material.material_name} ({material.base_unit})
                            </option>
                        ))}
                    </select>
                </div>


                {/* Quantity */}

                <div className="form-group">
                    <label>Quantity</label>

                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="Enter quantity"
                    />
                </div>


                {/* Unit Cost */}

                <div className="form-group">
                    <label>Unit Cost (₹)</label>

                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={unitCost}
                        onChange={(e) => setUnitCost(e.target.value)}
                        placeholder="Enter cost per unit"
                    />
                </div>


                {/* GST */}

                <div className="form-group">
                    <label>GST Rate (%)</label>

                    <select
                        value={gstRate}
                        onChange={(e) => setGstRate(e.target.value)}
                    >
                        <option value="0">0%</option>
                        <option value="5">5%</option>
                        <option value="12">12%</option>
                        <option value="18">18%</option>
                        <option value="28">28%</option>
                    </select>
                </div>

            </div>


            {/* Price Summary */}

            <div className="purchase-summary">

                <div>
                    <span>Taxable Amount</span>
                    <strong>₹{lineTotal.toFixed(2)}</strong>
                </div>

                <div>
                    <span>GST Amount</span>
                    <strong>₹{gstAmount.toFixed(2)}</strong>
                </div>

                <div className="grand-total">
                    <span>Total Amount</span>
                    <strong>₹{grandTotal.toFixed(2)}</strong>
                </div>

            </div>


         <button
    className="purchase-submit-btn"
    type="button"
    onClick={handlePurchaseSubmit}
    disabled={submitting}
>
    {submitting ? "Recording Purchase..." : "Record Purchase"}
</button>

        </div>  {/* Purchase Form ends here */}


        {/* PURCHASE HISTORY STARTS HERE */}

        <div className="placeholder-card purchase-history-card">

            <div className="report-header">
                <div>
                    <h3>Purchase History</h3>
                    <p className="form-description">
                        Recent raw material purchases.
                    </p>
                </div>

                <span className="report-count">
                    {purchases.length} Purchases
                </span>
            </div>

            <div className="inventory-table-wrapper">

                <table className="inventory-table">

                    <thead>
                        <tr>
                            <th>Purchase No.</th>
                            <th>Supplier</th>
                            <th>Supplier Invoice</th>
                            <th>Date</th>
                            <th>Quantity</th>
                            <th>Purchase Value</th>
                            <th>Status</th>
                        </tr>
                    </thead>

                    <tbody>

                        {purchases.map(purchase => (

                            <tr key={purchase.purchase_id}>

                                <td>{purchase.purchase_no}</td>

                                <td>{purchase.supplier_name}</td>

                                <td>
                                    {purchase.supplier_invoice_no || "-"}
                                </td>

                                <td>
                                    {new Date(purchase.purchase_date).toLocaleDateString("en-IN")}
                                </td>

                                <td>
                                    {Number(purchase.total_quantity).toLocaleString("en-IN")}
                                </td>

                                <td>
                                    ₹{Number(purchase.total_amount).toLocaleString("en-IN", {
                                        minimumFractionDigits: 2
                                    })}
                                </td>

                                <td>
                                    <span className="stock-badge available">
                                        {purchase.status.toUpperCase()}
                                    </span>
                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>

            </div>

        </div>

        {/* PURCHASE HISTORY ENDS HERE */}


    </div>

)}

        </div>
    );
}

export default Purchases;