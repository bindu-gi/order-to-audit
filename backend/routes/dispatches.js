const express = require("express");
const router = express.Router();

const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");
// GET: Orders available for dispatch
router.get(
    "/eligible-orders",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    so.order_id,
                    so.order_no,
                    c.customer_name,
                    si.invoice_id,
                    si.invoice_no,
                    soi.order_item_id,
                    p.product_id,
                    p.product_name,
                    p.sku,
                    soi.quantity AS ordered_quantity,
                    COALESCE(
                        (
                            SELECT SUM(di.quantity_dispatched)
                            FROM dispatch_items di
                            JOIN dispatches d
                                ON d.dispatch_id = di.dispatch_id
                            WHERE di.order_item_id = soi.order_item_id
                              AND d.status = 'dispatched'
                        ), 0
                    ) AS already_dispatched,
                    COALESCE(iss.current_stock, 0) AS available_stock
                FROM sales_orders so
                JOIN customers c
                    ON c.customer_id = so.customer_id
                JOIN sales_invoices si
                    ON si.order_id = so.order_id
                JOIN sales_order_items soi
                    ON soi.order_id = so.order_id
                JOIN products p
                    ON p.product_id = soi.product_id
                LEFT JOIN inventory_stock_summary iss
                    ON iss.item_id = p.product_id
                   AND iss.item_type = 'finished_good'
                WHERE so.status = 'approved'
                ORDER BY so.order_date, so.order_id
            `);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error("Eligible dispatch orders error:", error);
            res.status(500).json({
                success: false,
                message: "Failed to fetch eligible orders"
            });
        }
    }
);

// GET: Dispatch history
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    d.dispatch_id,
                    d.dispatch_no,
                    d.dispatch_date,
                    d.status,
                    d.notes,
                    so.order_no,
                    c.customer_name,
                    si.invoice_no,
                    COALESCE(SUM(di.quantity_dispatched), 0)
                        AS total_quantity
                FROM dispatches d
                JOIN sales_orders so
                    ON so.order_id = d.order_id
                JOIN customers c
                    ON c.customer_id = so.customer_id
                LEFT JOIN sales_invoices si
                    ON si.invoice_id = d.invoice_id
                LEFT JOIN dispatch_items di
                    ON di.dispatch_id = d.dispatch_id
                GROUP BY
                    d.dispatch_id,
                    d.dispatch_no,
                    d.dispatch_date,
                    d.status,
                    d.notes,
                    so.order_no,
                    c.customer_name,
                    si.invoice_no
                ORDER BY d.dispatch_id DESC
            `);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error("Dispatch history error:", error);
            res.status(500).json({
                success: false,
                message: "Failed to fetch dispatch history"
            });
        }
    }
);

// POST: Create a dispatch and reduce finished stock
router.post(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        const { order_id, items, notes } = req.body;

        if (!order_id || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Order and dispatch items are required"
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the order to prevent simultaneous dispatches
            const orderResult = await client.query(
                `
                SELECT order_id, status
                FROM sales_orders
                WHERE order_id = $1
                FOR UPDATE
                `,
                [order_id]
            );

            if (orderResult.rows.length === 0) {
                throw new Error("Sales order not found");
            }

            if (orderResult.rows[0].status !== "approved") {
                throw new Error("Only approved orders can be dispatched");
            }

            // Find invoice linked to this order
            const invoiceResult = await client.query(
                `
                SELECT invoice_id
                FROM sales_invoices
                WHERE order_id = $1
                LIMIT 1
                `,
                [order_id]
            );

            if (invoiceResult.rows.length === 0) {
                throw new Error("Invoice not found for this order");
            }

            const invoiceId = invoiceResult.rows[0].invoice_id;

            // Fetch order items and previous dispatch quantities
            const orderItemsResult = await client.query(
                `
                SELECT
                    soi.order_item_id,
                    soi.product_id,
                    p.product_name,
                    soi.quantity AS ordered_quantity,
                    COALESCE(
                        (
                            SELECT SUM(di.quantity_dispatched)
                            FROM dispatch_items di
                            JOIN dispatches d
                                ON d.dispatch_id = di.dispatch_id
                            WHERE di.order_item_id = soi.order_item_id
                              AND d.status = 'dispatched'
                        ), 0
                    ) AS already_dispatched
                FROM sales_order_items soi
                JOIN products p
                    ON p.product_id = soi.product_id
                WHERE soi.order_id = $1
                `,
                [order_id]
            );

            // Validate each dispatch item
            for (const item of items) {
                const orderItem = orderItemsResult.rows.find(
                    row => Number(row.order_item_id) ===
                        Number(item.order_item_id)
                );

                if (!orderItem) {
                    throw new Error("Invalid order item selected");
                }

                const dispatchQuantity = Number(item.quantity_dispatched);

                if (
                    !Number.isInteger(dispatchQuantity) ||
                    dispatchQuantity <= 0
                ) {
                    throw new Error(
                        `Invalid dispatch quantity for ${orderItem.product_name}`
                    );
                }

                const remainingQuantity =
                    Number(orderItem.ordered_quantity) -
                    Number(orderItem.already_dispatched);

                if (dispatchQuantity > remainingQuantity) {
                    throw new Error(
                        `${orderItem.product_name}: Only ${remainingQuantity} ` +
                        `quantity remaining to dispatch`
                    );
                }

                // Prevent concurrent stock dispatches for this product
                await client.query(
                    `SELECT pg_advisory_xact_lock($1)`,
                    [Number(orderItem.product_id)]
                );

                // Check available finished goods stock
                const stockResult = await client.query(
                    `
                    SELECT COALESCE(current_stock, 0) AS current_stock
                    FROM inventory_stock_summary
                    WHERE item_id = $1
                      AND item_type = 'finished_good'
                    `,
                    [orderItem.product_id]
                );

                const availableStock = Number(
                    stockResult.rows[0]?.current_stock || 0
                );

                if (dispatchQuantity > availableStock) {
                    throw new Error(
                        `Insufficient stock for ${orderItem.product_name}. ` +
                        `Available: ${availableStock}, ` +
                        `Requested: ${dispatchQuantity}`
                    );
                }
            }

            // Create dispatch record
            const dispatchNo = `DISP-${Date.now()}`;

            const dispatchResult = await client.query(
                `
                INSERT INTO dispatches (
                    dispatch_no,
                    order_id,
                    invoice_id,
                    dispatch_date,
                    dispatched_by,
                    status,
                    notes
                )
                VALUES ($1, $2, $3, CURRENT_DATE, $4, 'dispatched', $5)
                RETURNING dispatch_id, dispatch_no
                `,
                [
                    dispatchNo,
                    order_id,
                    invoiceId,
                    req.user.user_id,
                    notes || null
                ]
            );

            const dispatchId = dispatchResult.rows[0].dispatch_id;

            // Insert dispatch items and stock ledger OUT entries
            for (const item of items) {
                const orderItem = orderItemsResult.rows.find(
                    row => Number(row.order_item_id) ===
                        Number(item.order_item_id)
                );

                const quantity = Number(item.quantity_dispatched);
                const productId = orderItem.product_id;

                await client.query(
                    `
                    INSERT INTO dispatch_items (
                        dispatch_id,
                        order_item_id,
                        quantity_dispatched
                    )
                    VALUES ($1, $2, $3)
                    `,
                    [
                        dispatchId,
                        item.order_item_id,
                        quantity
                    ]
                );

                // Calculate weighted average cost from stock IN entries
                const costResult = await client.query(
                    `
                    SELECT
                        CASE
                            WHEN SUM(quantity) = 0 THEN 0
                            ELSE SUM(quantity * unit_cost) / SUM(quantity)
                        END AS average_cost
                    FROM stock_ledger
                    WHERE product_id = $1
                      AND direction = 'IN'
                    `,
                    [productId]
                );

                const unitCost = Number(
                    costResult.rows[0].average_cost || 0
                );

                // Stock ledger is the source of truth
                await client.query(
                    `
                    INSERT INTO stock_ledger (
                        product_id,
                        movement_type,
                        direction,
                        quantity,
                        unit_cost,
                        reference,
                        notes
                    )
                    VALUES ($1, 'dispatch', 'OUT', $2, $3, $4, $5)
                    `,
                    [
                        productId,
                        quantity,
                        unitCost,
                        dispatchNo,
                        `Dispatch against order ${order_id}`
                    ]
                );
            }

            // Mark order fulfilled only when all quantities are dispatched
            const remainingResult = await client.query(
                `
                SELECT COUNT(*) AS remaining_items
                FROM sales_order_items soi
                WHERE soi.order_id = $1
                  AND soi.quantity > COALESCE(
                      (
                          SELECT SUM(di.quantity_dispatched)
                          FROM dispatch_items di
                          JOIN dispatches d
                              ON d.dispatch_id = di.dispatch_id
                          WHERE di.order_item_id = soi.order_item_id
                            AND d.status = 'dispatched'
                      ), 0
                  )
                `,
                [order_id]
            );

            if (Number(remainingResult.rows[0].remaining_items) === 0) {
                await client.query(
                    `
                    UPDATE sales_orders
                    SET status = 'fulfilled'
                    WHERE order_id = $1
                    `,
                    [order_id]
                );
            }

            await client.query("COMMIT");

            res.status(201).json({
                success: true,
                message: "Dispatch created and stock updated successfully",
                data: dispatchResult.rows[0]
            });

        } catch (error) {
            await client.query("ROLLBACK");

            console.error("Dispatch creation error:", error);

            res.status(400).json({
                success: false,
                message: error.message
            });
        } finally {
            client.release();
        }
    }
);

module.exports = router;