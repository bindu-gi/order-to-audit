const express = require("express");
const router = express.Router();
const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");
const PDFDocument = require("pdfkit");
// GET all sales orders
// Create sales order (salesman)
router.post(
    "/",
    authenticateToken,
    authorizeRoles("salesman"),
    async (req, res) => {
        const { customer_id, items, notes } = req.body;

        if (
            !customer_id ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                status: "error",
                message: "Customer and order items are required"
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const orderNo = `ORD-${Date.now()}`;

            const orderResult = await client.query(
                `INSERT INTO sales_orders
                    (order_no, customer_id, salesman_id,
                     order_date, status, notes)
                 VALUES ($1, $2, $3, CURRENT_DATE, 'pending_approval', $4)
                 RETURNING order_id, order_no`,
                [
                    orderNo,
                    customer_id,
                    req.user.user_id,
                    notes || null
                ]
            );

            const order = orderResult.rows[0];

            for (const item of items) {
                if (
                    !item.product_id ||
                    !item.quantity ||
                    Number(item.quantity) <= 0
                ) {
                    throw new Error("Invalid product or quantity");
                }

                const productResult = await client.query(
                    `SELECT product_id, selling_price, gst_rate
                     FROM products
                     WHERE product_id = $1
                     AND is_active = true`,
                    [item.product_id]
                );

                if (productResult.rows.length === 0) {
                    throw new Error("Invalid or inactive product");
                }

                const product = productResult.rows[0];

                const quantity = Number(item.quantity);
                const price = Number(product.selling_price);
                const lineTotal = quantity * price;

                await client.query(
                    `INSERT INTO sales_order_items
(order_id, product_id, quantity, unit_price, gst_rate)
VALUES ($1, $2, $3, $4, $5)`,
                    [
                        order.order_id,
                        product.product_id,
                        quantity,
                        price,
                        product.gst_rate,
                        
                    ]
                );
            }

            await client.query("COMMIT");

            res.status(201).json({
                status: "success",
                message: "Sales order submitted for approval",
                data: order
            });

        } catch (error) {
            await client.query("ROLLBACK");

            console.error("Create order error:", error.message);

            res.status(400).json({
                status: "error",
                message: error.message
            });

        } finally {
            client.release();
        }
    }
);
// Get customers for order entry
router.get(
    "/customers",
    authenticateToken,
    authorizeRoles("admin", "salesman"),
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT customer_id, customer_name, customer_type,
                        state, gstin
                 FROM customers
                 ORDER BY customer_name`
            );

            res.json({
                status: "success",
                data: result.rows
            });

        } catch (error) {
            console.error("Customers error:", error.message);

            res.status(500).json({
                status: "error",
                message: "Failed to fetch customers"
            });
        }
    }
);

// Get active products for order entry
router.get(
    "/products",
    authenticateToken,
    authorizeRoles("admin", "salesman"),
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT product_id, product_name, sku,
                        selling_price, gst_rate
                 FROM products
                 WHERE is_active = true
                 ORDER BY product_name`
            );

            res.json({
                status: "success",
                data: result.rows
            });

        } catch (error) {
            console.error("Products error:", error.message);

            res.status(500).json({
                status: "error",
                message: "Failed to fetch products"
            });
        }
    }
);
// Admin approves or rejects a sales order
router.patch(
    "/:orderId/approval",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        const { decision, remarks } = req.body;
        const orderId = req.params.orderId;

        if (!["approved", "rejected"].includes(decision)) {
            return res.status(400).json({
                status: "error",
                message: "Decision must be approved or rejected"
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the order to prevent simultaneous approvals
            const orderResult = await client.query(
                `SELECT
    so.order_id,
    so.status,
    c.state AS customer_state
FROM sales_orders so
JOIN customers c ON c.customer_id = so.customer_id
WHERE so.order_id = $1
FOR UPDATE OF so`,
                [orderId]
            );

            if (orderResult.rows.length === 0) {
                throw new Error("Sales order not found");
            }

            const order = orderResult.rows[0];

            if (order.status !== "pending_approval") {
                throw new Error(
                    `Order cannot be reviewed. Current status: ${order.status}`
                );
            }

            // Stock check before approval
            if (decision === "approved") {
                const stockCheck = await client.query(
                    `SELECT
                        soi.product_id,
                        p.product_name,
                        soi.quantity AS ordered_quantity,
                        COALESCE(iss.current_stock, 0) AS available_stock
                     FROM sales_order_items soi
                     JOIN products p
                        ON p.product_id = soi.product_id
                     LEFT JOIN inventory_stock_summary iss
                        ON iss.item_id = p.product_id
                       AND iss.item_type = 'finished_good'
                     WHERE soi.order_id = $1`,
                    [orderId]
                );

                for (const item of stockCheck.rows) {
                    if (
                        Number(item.ordered_quantity) >
                        Number(item.available_stock)
                    ) {
                        throw new Error(
                            `Insufficient stock for ${item.product_name}. ` +
                            `Available: ${item.available_stock}, ` +
                            `Required: ${item.ordered_quantity}`
                        );
                    }
                }
            }

            // Update order status
            await client.query(
                `UPDATE sales_orders
                 SET status = $1
                 WHERE order_id = $2`,
                [decision, orderId]
            );

            // Record approval decision
            await client.query(
                `INSERT INTO sales_order_approvals
                    (order_id, approved_by, decision, remarks)
                 VALUES ($1, $2, $3, $4)`,
                [
                    orderId,
                    req.user.user_id,
                    decision,
                    remarks || null
                ]
            );
            // Generate GST invoice automatically when order is approved
if (decision === "approved") {

    // Prevent duplicate invoice generation
    const existingInvoice = await client.query(
        `SELECT invoice_id
         FROM sales_invoices
         WHERE order_id = $1`,
        [orderId]
    );

    if (existingInvoice.rows.length > 0) {
        throw new Error("Invoice already exists for this order");
    }

    // Fetch order items and GST rates
    const invoiceItems = await client.query(
        `SELECT
            soi.line_total,
            soi.gst_rate
         FROM sales_order_items soi
         WHERE soi.order_id = $1`,
        [orderId]
    );

    let taxableAmount = 0;
    let totalTax = 0;

    for (const item of invoiceItems.rows) {
        const lineTotal = Number(item.line_total);
        const gstRate = Number(item.gst_rate);

        taxableAmount += lineTotal;
        totalTax += lineTotal * gstRate / 100;
    }

    taxableAmount = Number(taxableAmount.toFixed(2));
    totalTax = Number(totalTax.toFixed(2));

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    // Intra-state supply: Tamil Nadu
    if (
        (order.customer_state || "")
            .trim()
            .toLowerCase() === "tamil nadu"
    ) {
        cgst = Number((totalTax / 2).toFixed(2));
        sgst = Number((totalTax - cgst).toFixed(2));
    } else {
        // Inter-state supply
        igst = totalTax;
    }

    const totalAmount = Number(
        (taxableAmount + cgst + sgst + igst).toFixed(2)
    );

    // Ensure invoice numbers are generated sequentially
    await client.query(
        `SELECT pg_advisory_xact_lock(987654321)`
    );

    const lastInvoice = await client.query(
        `SELECT invoice_no
         FROM sales_invoices
         ORDER BY invoice_id DESC
         LIMIT 1`
    );

    let nextInvoiceNumber = 1;

    if (lastInvoice.rows.length > 0) {
        const lastNumber = parseInt(
            lastInvoice.rows[0].invoice_no.replace("INV-", ""),
            10
        );

        nextInvoiceNumber = lastNumber + 1;
    }

    const invoiceNo = `INV-${String(nextInvoiceNumber).padStart(3, "0")}`;

    // Save invoice
    await client.query(
        `INSERT INTO sales_invoices (
            invoice_no,
            order_id,
            invoice_date,
            taxable_amount,
            cgst_amount,
            sgst_amount,
            igst_amount,
            total_amount,
            status
        )
        VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, $6, $7, 'issued')`,
        [
            invoiceNo,
            orderId,
            taxableAmount,
            cgst,
            sgst,
            igst,
            totalAmount
        ]
    );
}
            await client.query("COMMIT");

            res.json({
                status: "success",
                message: `Order ${decision} successfully`,
                data: {
                    order_id: orderId,
                    decision
                }
            });

        } catch (error) {
            await client.query("ROLLBACK");

            console.error("Order approval error:", error.message);

            res.status(400).json({
                status: "error",
                message: error.message
            });

        } finally {
            client.release();
        }
    }
);
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin", "salesman", "production", "auditor", "owner"),
    async (req, res) => {
    try {
       const result = await pool.query(`
    SELECT
        so.order_id,
        so.order_no,
        so.order_date,
        so.status,
        c.customer_name,
        u.full_name AS salesman_name,
        COALESCE(SUM(soi.quantity), 0) AS total_quantity,
        COALESCE(SUM(soi.line_total), 0) AS taxable_amount
    FROM sales_orders so
    JOIN customers c
        ON so.customer_id = c.customer_id
    JOIN users u
        ON so.salesman_id = u.user_id
    LEFT JOIN sales_order_items soi
        ON so.order_id = soi.order_id

    WHERE (
        $1::INTEGER IS NULL
        OR so.salesman_id = $1
    )

    GROUP BY
        so.order_id,
        so.order_no,
        so.order_date,
        so.status,
        c.customer_name,
        u.full_name

    ORDER BY so.order_date DESC;
`, [
    req.user.role === "salesman"
        ? req.user.user_id
        : null
]);
        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Sales orders error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch sales orders"
        });
    }
});

router.get(
    "/invoices",
    authenticateToken,
    authorizeRoles("admin", "salesman", "auditor", "owner"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    si.invoice_id,
                    si.invoice_no,
                    si.invoice_date,
                    si.taxable_amount,
                    si.cgst_amount,
                    si.sgst_amount,
                    si.igst_amount,
                    si.total_amount,
                    si.status,
                    c.customer_name,
                    c.address,
                    c.gstin,
                    so.order_no,
                    u.full_name AS salesman_name
                FROM sales_invoices si
                JOIN sales_orders so
                    ON si.order_id = so.order_id
                JOIN customers c
                    ON so.customer_id = c.customer_id
                JOIN users u
                    ON so.salesman_id = u.user_id
                WHERE (
                    $1::INTEGER IS NULL
                    OR so.salesman_id = $1
                )
                ORDER BY si.invoice_id DESC;
            `, [
                req.user.role === "salesman"
                    ? req.user.user_id
                    : null
            ]);

            res.json({
                status: "success",
                data: result.rows
            });

        } catch (error) {
            console.error("Invoices error:", error.message);

            res.status(500).json({
                status: "error",
                message: "Failed to fetch invoices"
            });
        }
    }
);
// Download GST invoice as PDF
router.get(
    "/invoices/:invoiceId/pdf",
    authenticateToken,
    authorizeRoles("admin", "salesman", "auditor", "owner"),
    async (req, res) => {
        try {
            const invoiceId = req.params.invoiceId;

            const salesmanId =
                req.user.role === "salesman"
                    ? req.user.user_id
                    : null;

            // Fetch invoice details
            const invoiceResult = await pool.query(
                `SELECT
                    si.*,
                    so.order_no,
                    c.customer_name,
                    c.address,
                    c.gstin
                FROM sales_invoices si
                JOIN sales_orders so
                    ON si.order_id = so.order_id
                JOIN customers c
                    ON so.customer_id = c.customer_id
                WHERE si.invoice_id = $1
                AND ($2::INTEGER IS NULL
                    OR so.salesman_id = $2)`,
                [invoiceId, salesmanId]
            );

            if (invoiceResult.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Invoice not found"
                });
            }

            const invoice = invoiceResult.rows[0];

            // Fetch invoice product details
            const itemsResult = await pool.query(
                `SELECT
                    p.product_name,
                    p.hsn_code,
                    soi.quantity,
                    soi.unit_price,
                    soi.gst_rate,
                    soi.line_total
                FROM sales_order_items soi
                JOIN products p
                    ON soi.product_id = p.product_id
                WHERE soi.order_id = $1`,
                [invoice.order_id]
            );

            // Create PDF
            const doc = new PDFDocument({
                margin: 50,
                size: "A4"
            });

            res.setHeader(
                "Content-Type",
                "application/pdf"
            );

            res.setHeader(
                "Content-Disposition",
                `attachment; filename=${invoice.invoice_no}.pdf`
            );

            doc.pipe(res);

            // Header
            doc.fontSize(20)
                .text("GST TAX INVOICE", {
                    align: "center"
                });

            doc.moveDown();

            doc.fontSize(12)
                .text("Order-to-Audit System");

            doc.text(`Invoice No: ${invoice.invoice_no}`);
            doc.text(`Order No: ${invoice.order_no}`);

            doc.text(
                `Invoice Date: ${
                    new Date(invoice.invoice_date)
                        .toLocaleDateString("en-IN")
                }`
            );

            doc.moveDown();

            // Customer details
            doc.fontSize(14)
                .text("Bill To:");

            doc.fontSize(11)
                .text(invoice.customer_name || "");

            doc.text(invoice.address || "");

            doc.text(
                `GSTIN: ${invoice.gstin || "Not provided"}`
            );

            doc.moveDown();

            // Product table heading
            doc.fontSize(12)
                .text("Invoice Items");

            doc.moveDown(0.5);

            doc.fontSize(9);

            doc.text(
                "Product",
                50,
                doc.y,
                { width: 150 }
            );

            doc.text("HSN", 205, doc.y - 12);

            doc.text("Qty", 260, doc.y - 12);

            doc.text("Rate", 300, doc.y - 12);

            doc.text("GST %", 370, doc.y - 12);

            doc.text("Amount", 430, doc.y - 12);

            doc.moveDown();

            doc.moveTo(50, doc.y)
                .lineTo(545, doc.y)
                .stroke();

            doc.moveDown(0.5);

            // Product rows
            for (const item of itemsResult.rows) {
                const rowY = doc.y;

                doc.text(
                    item.product_name,
                    50,
                    rowY,
                    { width: 150 }
                );

                doc.text(item.hsn_code || "-", 205, rowY);

                doc.text(
                    Number(item.quantity).toString(),
                    260,
                    rowY
                );

                doc.text(
                    Number(item.unit_price).toFixed(2),
                    300,
                    rowY
                );

                doc.text(
                    `${item.gst_rate}%`,
                    370,
                    rowY
                );

                doc.text(
                    Number(item.line_total).toFixed(2),
                    430,
                    rowY
                );

                doc.moveDown(1.5);
            }

            doc.moveDown();

            // Invoice totals
            doc.fontSize(11);

            doc.text(
                `Taxable Amount: Rs. ${Number(invoice.taxable_amount).toFixed(2)}`,
                { align: "right" }
            );

            doc.text(
                `CGST: Rs. ${Number(invoice.cgst_amount).toFixed(2)}`,
                { align: "right" }
            );

            doc.text(
                `SGST: Rs. ${Number(invoice.sgst_amount).toFixed(2)}`,
                { align: "right" }
            );

            doc.text(
                `IGST: Rs. ${Number(invoice.igst_amount).toFixed(2)}`,
                { align: "right" }
            );

            doc.moveDown(0.5);

            doc.fontSize(14)
                .text(
                    `TOTAL: Rs. ${Number(invoice.total_amount).toFixed(2)}`,
                    { align: "right" }
                );

            doc.moveDown(2);

            doc.fontSize(10)
                .text(
                    "Thank you for your business!",
                    { align: "center" }
                );

            doc.end();

        } catch (error) {
            console.error(
                "Invoice PDF error:",
                error
            );

            if (!res.headersSent) {
                res.status(500).json({
                    status: "error",
                    message: "Failed to generate invoice PDF"
                });
            }
        }
    }
);
module.exports = router;