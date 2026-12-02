import { useState, useEffect } from "react";
import {
    fetchProductionRuns,
    fetchProductionOptions,
    fetchBomIngredients,
    recordProduction
} from "../services/api";

function Production() {

    const [productionRuns, setProductionRuns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [boms, setBoms] = useState([]);
const [materials, setMaterials] = useState([]);
const [ingredients, setIngredients] = useState([]);

const [selectedBom, setSelectedBom] = useState("");
const [plannedOutput, setPlannedOutput] = useState("");
const [actualOutput, setActualOutput] = useState("");
const [laborCost, setLaborCost] = useState("");
const [overheadCost, setOverheadCost] = useState("");
const [productionDate, setProductionDate] = useState(
    new Date().toISOString().split("T")[0]
);
const [actualMaterials, setActualMaterials] = useState({});
const [productionNotes, setProductionNotes] = useState("");
   useEffect(() => {
    loadProduction();
    loadProductionOptions();
}, []);

    async function loadProduction() {
        try {
            const data = await fetchProductionRuns();
            setProductionRuns(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }
    async function loadProductionOptions() {
    try {
        const data = await fetchProductionOptions();
        console.log("Production options:", data);
        setBoms(data.boms);
        setMaterials(data.materials);

    } catch (err) {
        console.error("Failed to load production options:", err);
    }
}
async function handleBomChange(bomId) {
    setSelectedBom(bomId);
    setIngredients([]);
    setPlannedOutput("");

    if (!bomId) {
        return;
    }

    try {
        const data = await fetchBomIngredients(bomId);
        setIngredients(data);

    } catch (err) {
        setError(err.message);
    }
}
function handleMaterialChange(materialId, field, value) {
    setActualMaterials(prev => ({
        ...prev,
        [materialId]: {
            ...prev[materialId],
            [field]: value
        }
    }));
}

async function handleProductionSubmit(e) {
    e.preventDefault();

    const productionData = {
        bomId: selectedBom,
        plannedOutput: Number(plannedOutput),
        actualOutput: Number(actualOutput),
        productionDate,
        laborCost: Number(laborCost || 0),
        overheadCost: Number(overheadCost || 0),
        notes: productionNotes,
        actualMaterials
    };

    try {
        const result = await recordProduction(productionData);

        alert(
            `Production completed successfully!\n\n` +
            `Production No: ${result.productionNo}\n` +
            `Total Cost: ₹${result.totalProductionCost.toFixed(2)}\n` +
            `Cost Per Packet: ₹${result.costPerUnit.toFixed(2)}`
        );

        // Refresh production history
        const updatedRuns = await fetchProductionRuns();
        setProductionRuns(updatedRuns);

        // Refresh stock and BOM options
        await loadProductionOptions();

        // Reset form
        setPlannedOutput("");
        setActualOutput("");
        setLaborCost("");
        setOverheadCost("");
        setProductionNotes("");
        setActualMaterials({});
        setIngredients([]);

        setSelectedBom("");

    } catch (err) {
        alert("Production failed: " + err.message);
    }
}

function validateProduction() {

    if (!selectedBom) {
        return "Please select a product / BOM.";
    }

    if (!plannedOutput || Number(plannedOutput) <= 0) {
        return "Planned output must be greater than 0.";
    }

    if (!actualOutput || Number(actualOutput) <= 0) {
        return "Actual good output must be greater than 0.";
    }

    if (Number(laborCost || 0) < 0 || Number(overheadCost || 0) < 0) {
        return "Labour and overhead costs cannot be negative.";
    }

    for (const ingredient of ingredients) {

        const material = actualMaterials[ingredient.material_id];

        if (
            !material ||
            material.actualQuantity === "" ||
            material.actualQuantity === undefined
        ) {
            return `Enter actual consumption for ${ingredient.material_name}.`;
        }

        const actualQuantity = Number(material.actualQuantity);
        const damagedQuantity = Number(material.damagedQuantity || 0);

        if (
            !Number.isFinite(actualQuantity) ||
            !Number.isFinite(damagedQuantity) ||
            actualQuantity < 0 ||
            damagedQuantity < 0
        ) {
            return `Invalid quantity entered for ${ingredient.material_name}.`;
        }

        const totalConsumption = actualQuantity + damagedQuantity;

        if (totalConsumption > Number(ingredient.current_stock)) {
            return `Insufficient stock for ${ingredient.material_name}. Available: ${ingredient.current_stock} ${ingredient.base_unit}.`;
        }
    }

    return "";
}

    const totalBatches = productionRuns.length;

    const totalProduced = productionRuns.reduce(
        (sum, run) => sum + Number(run.actual_good_output || 0),
        0
    );

    const totalPlanned = productionRuns.reduce(
        (sum, run) => sum + Number(run.planned_output || 0),
        0
    );

    const totalProductionCost = productionRuns.reduce(
        (sum, run) =>
            sum + Number(run.labor_cost || 0) + Number(run.overhead_cost || 0),
        0
    );

    return (
        <div className="page-container">

            <div className="page-header">
                <div>
                    <h2>Production Management</h2>
                    <p>Manage manufacturing batches and production output.</p>
                </div>
            </div>

            {loading && <p>Loading production data...</p>}

            {error && (
                <div className="error-message">
                    {error}
                </div>
            )}

            {!loading && !error && (
                <>
                    {/* Production Statistics */}

                    <div className="stats-grid">

                        <div className="stat-card">
                            <div className="stat-label">Total Batches</div>
                            <div className="stat-value">{totalBatches}</div>
                        </div>

                        <div className="stat-card">
                            <div className="stat-label">Planned Output</div>
                            <div className="stat-value">
                                {totalPlanned.toLocaleString("en-IN")}
                            </div>
                        </div>

                        <div className="stat-card">
                            <div className="stat-label">Actual Good Output</div>
                            <div className="stat-value">
                                {totalProduced.toLocaleString("en-IN")}
                            </div>
                        </div>

                        <div className="stat-card">
                            <div className="stat-label">Labour + Overhead</div>
                            <div className="stat-value">
                                ₹{totalProductionCost.toLocaleString("en-IN")}
                            </div>
                        </div>

                    </div>
                    {/* Create Production Batch */}

<form
    className="placeholder-card production-form-card"
    onSubmit={handleProductionSubmit}
>

    <div className="report-header">
        <div>
            <h3>Create Production Batch</h3>
            <p className="form-description">
                Select a recipe and plan your manufacturing batch.
            </p>
        </div>
    </div>

    <div className="production-form">

        {/* Select BOM */}

        <div className="form-group">
            <label>Select Product / BOM</label>

            <select
                value={selectedBom}
                onChange={(e) => handleBomChange(e.target.value)}
            >
                <option value="">Choose a recipe</option>

                {boms.map(bom => (
                    <option key={bom.bom_id} value={bom.bom_id}>
                        {bom.product_name} - {bom.bom_name}
                    </option>
                ))}
            </select>
        </div>

        {/* Planned Output */}

        <div className="form-group">
            <label>Planned Output (Packets)</label>

            <input
                type="number"
                min="1"
                placeholder="Enter planned quantity"
                value={plannedOutput}
                onChange={(e) => setPlannedOutput(e.target.value)}
            />
        </div>

    </div>
{/* Actual Production Details */}

<div className="production-form">

    {/* Good Output */}

    <div className="form-group">
        <label>Actual Good Output (Packets)</label>

        <input
            type="number"
            min="0"
            placeholder="Enter good packets produced"
            value={actualOutput}
            onChange={(e) => setActualOutput(e.target.value)}
        />
    </div>

    {/* Production Date */}

    <div className="form-group">
        <label>Production Date</label>

        <input
            type="date"
            value={productionDate}
            onChange={(e) => setProductionDate(e.target.value)}
        />
    </div>

    {/* Labour Cost */}

    <div className="form-group">
        <label>Labour Cost (₹)</label>

        <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Enter labour cost"
            value={laborCost}
            onChange={(e) => setLaborCost(e.target.value)}
        />
    </div>

    {/* Overhead Cost */}

    <div className="form-group">
        <label>Overhead Cost (₹)</label>

        <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Enter overhead cost"
            value={overheadCost}
            onChange={(e) => setOverheadCost(e.target.value)}
        />
    </div>

    {/* Notes */}

    <div className="form-group">
        <label>Production Notes</label>

        <textarea
            placeholder="Optional production notes..."
            value={productionNotes}
            onChange={(e) => setProductionNotes(e.target.value)}
            rows="3"
        />
    </div>

</div>
{/* Production Cost Preview */}

<div className="purchase-summary production-cost-preview">

    <h4>Production Cost Preview</h4>

    <div className="summary-row">
        <span>Labour Cost</span>
        <strong>₹{Number(laborCost || 0).toLocaleString("en-IN")}</strong>
    </div>

    <div className="summary-row">
        <span>Overhead Cost</span>
        <strong>₹{Number(overheadCost || 0).toLocaleString("en-IN")}</strong>
    </div>

    <div className="summary-row total">
        <span>Total Labour + Overhead</span>
        <strong>
            ₹{(
                Number(laborCost || 0) +
                Number(overheadCost || 0)
            ).toLocaleString("en-IN")}
        </strong>
    </div>

    {Number(actualOutput) > 0 && (
        <div className="summary-row">
            <span>Labour + Overhead per Packet</span>
            <strong>
                ₹{(
                    (Number(laborCost || 0) +
                    Number(overheadCost || 0)) /
                    Number(actualOutput)
                ).toFixed(2)}
            </strong>
        </div>
    )}

</div>
    {/* BOM Ingredients */}

    {ingredients.length > 0 && Number(plannedOutput) > 0 && (

        <div className="production-ingredients">

            <h4>Required Raw Materials</h4>

            <div className="inventory-table-wrapper">

                <table className="inventory-table">

                 <thead>
    <tr>
        <th>Material</th>
        <th>Standard Quantity</th>
        <th>Required for Batch</th>
        <th>Available Stock</th>
        <th>Actual Consumed</th>
        <th>Damaged</th>
    </tr>
</thead>

                    <tbody>

                        {ingredients.map(ingredient => {

                            const selected = boms.find(
                                bom => String(bom.bom_id) === String(selectedBom)
                            );

                            const scale = Number(plannedOutput) /
                                Number(selected?.standard_output || 1);

                            const requiredQuantity =
                                Number(ingredient.quantity_required) * scale;

                            const availableStock =
                                Number(ingredient.current_stock);

                            const insufficient =
                                requiredQuantity > availableStock;

                            return (
                                <tr key={ingredient.bom_item_id}>

                                    <td>{ingredient.material_name}</td>

                                    <td>
                                        {ingredient.quantity_required} {ingredient.unit}
                                    </td>

                                    <td>
                                        {requiredQuantity.toLocaleString("en-IN", {
                                            maximumFractionDigits: 3
                                        })} {ingredient.unit}
                                    </td>

                                    <td>
                                        <span className={`stock-badge ${
                                            insufficient ? "low-stock" : "available"
                                        }`}>
                                            {availableStock.toLocaleString("en-IN")} {ingredient.base_unit}
                                        </span>
                                    </td>
                                    {/* Actual Consumption */}

<td>
    <input
        type="number"
        min="0"
        step="0.001"
        placeholder="Actual used"
        value={
            actualMaterials[ingredient.material_id]?.actualQuantity ?? ""
        }
        onChange={(e) =>
            handleMaterialChange(
                ingredient.material_id,
                "actualQuantity",
                e.target.value
            )
        }
    />
</td>

{/* Damaged Quantity */}

<td>
    <input
        type="number"
        min="0"
        step="0.001"
        placeholder="Damaged"
        value={
            actualMaterials[ingredient.material_id]?.damagedQuantity ?? ""
        }
        onChange={(e) =>
            handleMaterialChange(
                ingredient.material_id,
                "damagedQuantity",
                e.target.value
            )
        }
    />
</td>

                                </tr>
                            );
                        })}

                    </tbody>

                </table>

            </div>
            {ingredients.some(ingredient => {
    const selected = boms.find(
        bom => String(bom.bom_id) === String(selectedBom)
    );

    const required =
        Number(ingredient.quantity_required) *
        (Number(plannedOutput) / Number(selected?.standard_output || 1));

    return required > Number(ingredient.current_stock);
}) && (
    <div className="error-message">
        ⚠️ Insufficient raw materials! Reduce planned output or purchase more materials.
    </div>
)}
        </div>

    )}

        <button
            type="submit"
            className="submit-button"
        >
            Complete Production
        </button>

    </form>

  
                    {/* Production History */}

                    <div className="placeholder-card">

                        <div className="report-header">
                            <div>
                                <h3>Production History</h3>
                                <p className="form-description">
                                    Previously recorded manufacturing batches.
                                </p>
                            </div>

                            <span className="report-count">
                                {productionRuns.length} Batches
                            </span>
                        </div>

                        <div className="inventory-table-wrapper">

                            <table className="inventory-table">

                                <thead>
                                    <tr>
                                        <th>Production No.</th>
                                        <th>Product</th>
                                        <th>BOM</th>
                                        <th>Date</th>
                                        <th>Planned</th>
                                        <th>Good Output</th>
                                        <th>Labour</th>
                                        <th>Overhead</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {productionRuns.length === 0 ? (
                                        <tr>
                                            <td colSpan="9">
                                                No production records found.
                                            </td>
                                        </tr>
                                    ) : (

                                        productionRuns.map(run => (
                                            <tr key={run.production_id}>

                                                <td>{run.production_no}</td>

                                                <td>{run.product_name}</td>

                                                <td>{run.bom_name}</td>

                                                <td>
                                                    {new Date(
                                                        run.production_date
                                                    ).toLocaleDateString("en-IN")}
                                                </td>

                                                <td>
                                                    {Number(
                                                        run.planned_output
                                                    ).toLocaleString("en-IN")}
                                                </td>

                                                <td>
                                                    {Number(
                                                        run.actual_good_output
                                                    ).toLocaleString("en-IN")}
                                                </td>

                                                <td>
                                                    ₹{Number(
                                                        run.labor_cost
                                                    ).toLocaleString("en-IN")}
                                                </td>

                                                <td>
                                                    ₹{Number(
                                                        run.overhead_cost
                                                    ).toLocaleString("en-IN")}
                                                </td>

                                                <td>
                                                    <span className="stock-badge available">
                                                        {run.status.toUpperCase()}
                                                    </span>
                                                </td>

                                            </tr>
                                        ))

                                    )}

                                </tbody>

                            </table>

                        </div>

                    </div>

                </>
            )}

        </div>
    );
}

export default Production;