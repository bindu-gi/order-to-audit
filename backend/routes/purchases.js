const express = require("express");
const router = express.Router();
const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// GET all purchase records
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin", "production", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.purchase_id,
                p.purchase_no,
                p.supplier_invoice_no,
                p.purchase_date,
                p.status,
                s.supplier_name,
                COALESCE(SUM(pi.line_total), 0) AS total_amount,
                COALESCE(SUM(pi.quantity), 0) AS total_quantity
            FROM purchases p
            JOIN suppliers s
                ON p.supplier_id = s.supplier_id
            LEFT JOIN purchase_items pi
                ON p.purchase_id = pi.purchase_id
            GROUP BY
                p.purchase_id,
                p.purchase_no,
                p.supplier_invoice_no,
                p.purchase_date,
                p.status,
                s.supplier_name
            ORDER BY p.purchase_date DESC;
        `);

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Purchases error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch purchases"
        });
    }
});


// GET suppliers and raw materials for purchase form
router.get(
    "/options",
    authenticateToken,
    authorizeRoles("admin", "production"),
    async (req, res) => {
    try {
        const suppliers = await pool.query(`
            SELECT supplier_id, supplier_name, state
            FROM suppliers
            ORDER BY supplier_name;
        `);

        const materials = await pool.query(`
            SELECT material_id, material_name, sku, base_unit
            FROM raw_materials
            WHERE is_active = true
            ORDER BY material_name;
        `);

        res.json({
            status: "success",
            suppliers: suppliers.rows,
            materials: materials.rows
        });

    } catch (error) {
        console.error("Purchase options error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch purchase options"
        });
    }
});


// POST record a new purchase
router.post(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
    const {
        supplierId,
        supplierInvoiceNo,
        purchaseDate,
        materialId,
        quantity,
        unitCost,
        gstRate
    } = req.body;

    // Validate input
    if (
        !supplierId ||
        !materialId ||
        !quantity ||
        !purchaseDate ||
        unitCost === undefined ||
        unitCost === "" ||
        gstRate === undefined
    ) {
        return res.status(400).json({
            status: "error",
            message: "Please provide all required purchase details"
        });
    }

    const qty = Number(quantity);
    const cost = Number(unitCost);
    const gst = Number(gstRate);

    if (
        !Number.isFinite(qty) || qty <= 0 ||
        !Number.isFinite(cost) || cost < 0 ||
        !Number.isFinite(gst) || gst < 0
    ) {
        return res.status(400).json({
            status: "error",
            message: "Invalid quantity, unit cost, or GST rate"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Generate unique purchase number
        const purchaseNo = `PUR-${Date.now()}`;

        // 1. Create purchase record
        const purchaseResult = await client.query(
            `INSERT INTO purchases
                (purchase_no, supplier_id, supplier_invoice_no, purchase_date, status)
             VALUES ($1, $2, $3, $4, 'received')
             RETURNING purchase_id, purchase_no`,
            [
                purchaseNo,
                supplierId,
                supplierInvoiceNo || null,
                purchaseDate
            ]
        );

        const purchase = purchaseResult.rows[0];

        // 2. Create purchase item
        await client.query(
            `INSERT INTO purchase_items
                (purchase_id, material_id, quantity, unit_cost, gst_rate)
             VALUES ($1, $2, $3, $4, $5)`,
            [
                purchase.purchase_id,
                materialId,
                qty,
                cost,
                gst
            ]
        );

        // 3. Add stock to stock ledger
        await client.query(
            `INSERT INTO stock_ledger
                (material_id, movement_type, direction, quantity,
                 unit_cost, reference, notes)
             VALUES ($1, 'purchase', 'IN', $2, $3, $4, $5)`,
            [
                materialId,
                qty,
                cost,
                purchase.purchase_no,
                "Stock received through purchase"
            ]
        );

        // Commit all operations
        await client.query("COMMIT");

        res.status(201).json({
            status: "success",
            message: "Purchase recorded and stock updated successfully",
            data: purchase
        });

    } catch (error) {

        await client.query("ROLLBACK");

        console.error("Purchase creation error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to record purchase"
        });

    } finally {
        client.release();
    }
});
module.exports = router;