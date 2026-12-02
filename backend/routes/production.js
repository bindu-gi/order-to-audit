const { logAudit } = require("../utils/auditLogger");
const express = require("express");
const router = express.Router();
const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Get all production runs
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin", "production", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                pr.production_id,
                pr.production_no,
                pr.production_date,
                pr.planned_output,
                pr.actual_good_output,
                pr.labor_cost,
                pr.overhead_cost,
                pr.status,
                b.bom_name,
                p.product_name,
                p.sku
            FROM production_runs pr
            JOIN bom b ON pr.bom_id = b.bom_id
            JOIN products p ON b.product_id = p.product_id
            ORDER BY pr.production_id DESC
        `);

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Production fetch error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch production runs"
        });
    }
});


// Get BOMs and raw material options
router.get(
    "/options",
    authenticateToken,
    authorizeRoles("admin", "production"),
    async (req, res) => {
    try {

        const bomResult = await pool.query(`
            SELECT
                b.bom_id,
                b.bom_name,
                b.standard_output,
                b.version,
                p.product_id,
                p.product_name,
                p.sku,
                p.pack_unit
            FROM bom b
            JOIN products p
                ON b.product_id = p.product_id
            WHERE b.is_active = true
            ORDER BY b.bom_id
        `);

        const materialResult = await pool.query(`
            SELECT
                rm.material_id,
                rm.material_name,
                rm.sku,
                rm.base_unit,
                COALESCE(s.current_stock, 0) AS current_stock
            FROM raw_materials rm
           LEFT JOIN inventory_stock_summary s
    ON s.sku = rm.sku
            WHERE rm.is_active = true
            ORDER BY rm.material_name
        `);

        res.json({
            status: "success",
            data: {
                boms: bomResult.rows,
                materials: materialResult.rows
            }
        });

    } catch (error) {
        console.error("Production options error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch production options"
        });
    }
});


// Get ingredients for a selected BOM
router.get(
    "/bom/:bomId",
    authenticateToken,
    authorizeRoles("admin", "production"),
    async (req, res) => {
    try {

        const { bomId } = req.params;

        const result = await pool.query(`
            SELECT
                bi.bom_item_id,
                bi.material_id,
                rm.material_name,
                rm.base_unit,
                bi.quantity_required,
                bi.unit,
                COALESCE(s.current_stock, 0) AS current_stock
            FROM bom_items bi
            JOIN raw_materials rm
                ON bi.material_id = rm.material_id
           LEFT JOIN inventory_stock_summary s
    ON s.sku = rm.sku
            WHERE bi.bom_id = $1
            ORDER BY bi.bom_item_id
        `, [bomId]);

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("BOM fetch error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch BOM ingredients"
        });
    }
});
// POST: Create a production batch
router.post(
    "/",
    authenticateToken,
    authorizeRoles("admin", "production"),
    async (req, res) => {
    const {
        bomId,
        plannedOutput,
        actualOutput,
        productionDate,
        laborCost,
        overheadCost,
        notes,
        actualMaterials
    } = req.body;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Validate basic inputs
        if (!bomId || plannedOutput <= 0 || actualOutput <= 0) {
            throw new Error("Invalid production details");
        }

        if (laborCost < 0 || overheadCost < 0) {
            throw new Error("Costs cannot be negative");
        }

        // Fetch BOM details
        const bomResult = await client.query(
            `SELECT 
                b.bom_id,
                b.product_id,
                b.standard_output,
                p.product_name
             FROM bom b
             JOIN products p ON b.product_id = p.product_id
             WHERE b.bom_id = $1`,
            [bomId]
        );

        if (bomResult.rows.length === 0) {
            throw new Error("BOM not found");
        }

        const bom = bomResult.rows[0];

        // Fetch BOM ingredients
        const ingredientsResult = await client.query(
            `SELECT 
                bi.material_id,
                rm.material_name,
            rm.base_unit AS unit,
                bi.quantity_required
             FROM bom_items bi
             JOIN raw_materials rm 
                ON bi.material_id = rm.material_id
             WHERE bi.bom_id = $1`,
            [bomId]
        );

        // Create production number
        const productionNo = `PROD-${Date.now()}`;

        // Insert production run
      const productionResult = await client.query(
    `INSERT INTO production_runs (
        production_no,
        bom_id,
        planned_output,
        actual_good_output,
        production_date,
        labor_cost,
        overhead_cost,
        status,
        notes
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,'completed',$8)
    RETURNING production_id`,
    [
        productionNo,
        bomId,
        plannedOutput,
        actualOutput,
        productionDate,
        laborCost,
        overheadCost,
        notes
    ]
);

const productionRunId =
    productionResult.rows[0].production_id;

        let totalMaterialCost = 0;

        // Process every ingredient
        for (const ingredient of ingredientsResult.rows) {

            const enteredMaterial =
                actualMaterials[ingredient.material_id];

            if (!enteredMaterial) {
                throw new Error(
                    `Missing actual quantity for ${ingredient.material_name}`
                );
            }

            const actualQuantity = Number(
                enteredMaterial.actualQuantity
            );

            const damagedQuantity = Number(
                enteredMaterial.damagedQuantity || 0
            );

            if (
                !Number.isFinite(actualQuantity) ||
                !Number.isFinite(damagedQuantity) ||
                actualQuantity < 0 ||
                damagedQuantity < 0
            ) {
                throw new Error(
                    `Invalid quantity for ${ingredient.material_name}`
                );
            }

            const totalUsed =
                actualQuantity + damagedQuantity;

            // Calculate standard quantity for this batch
            const standardQuantity =
                Number(ingredient.quantity_required) *
                Number(plannedOutput) /
                Number(bom.standard_output);

            // Fetch current stock
            const stockResult = await client.query(
                `SELECT current_stock
                 FROM inventory_stock_summary
                 WHERE sku = (
                    SELECT sku
                    FROM raw_materials
                    WHERE material_id = $1
                 )`,
                [ingredient.material_id]
            );

            const availableStock = Number(
                stockResult.rows[0]?.current_stock || 0
            );

            if (totalUsed > availableStock) {
                throw new Error(
                    `Insufficient stock for ${ingredient.material_name}. 
                     Available: ${availableStock}, Required: ${totalUsed}`
                );
            }

            // Calculate weighted average cost
            const costResult = await client.query(
                `SELECT
                    CASE
                        WHEN SUM(quantity) = 0 THEN 0
                        ELSE SUM(quantity * unit_cost) / SUM(quantity)
                    END AS average_cost
                 FROM stock_ledger
                 WHERE material_id = $1
                   AND direction = 'IN'
                   AND unit_cost IS NOT NULL`,
                [ingredient.material_id]
            );

            const unitCost = Number(
                costResult.rows[0].average_cost || 0
            );

            const materialCost =
                totalUsed * unitCost;

            totalMaterialCost += materialCost;

            // Save material details
            await client.query(
                `INSERT INTO production_run_materials (
    production_id,
    material_id,
    standard_quantity,
    actual_quantity,
    damaged_quantity,
    unit_cost,
    notes
)
                VALUES ($1,$2,$3,$4,$5,$6,$7)`,
                [
                    productionRunId,
                    ingredient.material_id,
                    standardQuantity,
                    actualQuantity,
                    damagedQuantity,
                    unitCost,
                    enteredMaterial.notes || null
                ]
            );

            // Actual consumption OUT movement
            if (actualQuantity > 0) {
                await client.query(
                    `INSERT INTO stock_ledger (
                        material_id,
                        movement_type,
                        direction,
                        quantity,
                        unit_cost,
                        reference,
                        notes
                    )
                    VALUES ($1,'production_consumption','OUT',$2,$3,$4,$5)`,
                    [
                        ingredient.material_id,
                        actualQuantity,
                        unitCost,
                        productionNo,
                        `Consumed for ${productionNo}`
                    ]
                );
            }

            // Damage OUT movement
            if (damagedQuantity > 0) {
                await client.query(
                    `INSERT INTO stock_ledger (
                        material_id,
                        movement_type,
                        direction,
                        quantity,
                        unit_cost,
                        reference,
                        notes
                    )
                    VALUES ($1,'damage','OUT',$2,$3,$4,$5)`,
                    [
                        ingredient.material_id,
                        damagedQuantity,
                        unitCost,
                        productionNo,
                        `Damaged during ${productionNo}`
                    ]
                );
            }
        }

        // Calculate total production cost
        const totalProductionCost =
            totalMaterialCost +
            Number(laborCost) +
            Number(overheadCost);

        const costPerUnit =
            totalProductionCost / Number(actualOutput);

        // Finished goods stock IN movement
        await client.query(
            `INSERT INTO stock_ledger (
                product_id,
                movement_type,
                direction,
                quantity,
                unit_cost,
                reference,
                notes
            )
            VALUES ($1,'production_output','IN',$2,$3,$4,$5)`,
            [
                bom.product_id,
                actualOutput,
                costPerUnit,
                productionNo,
                `Finished goods from ${productionNo}`
            ]
        );
        await logAudit(
    client,
    "PRODUCTION_COMPLETED",
    "production_runs",
    productionRunId,
    `Production ${productionNo} completed. Planned: ${plannedOutput}, Good output: ${actualOutput}, Labor: ${laborCost}, Overhead: ${overheadCost}`
);

        await client.query("COMMIT");

        res.status(201).json({
            status: "success",
            message: "Production batch completed successfully",
            data: {
                productionNo,
                plannedOutput,
                actualOutput,
                totalMaterialCost,
                totalProductionCost,
                costPerUnit
            }
        });

    } catch (error) {

        await client.query("ROLLBACK");

        console.error("Production error:", error.message);

        res.status(400).json({
            status: "error",
            message: error.message
        });

    } finally {
        client.release();
    }
});

module.exports = router;