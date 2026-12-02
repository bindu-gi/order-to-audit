
const express = require("express");
const router = express.Router();

const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Get invoices with paid amount and outstanding balance
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    si.invoice_id,
                    si.invoice_no,
                    si.invoice_date,
                    si.total_amount,
                    si.status,
                    so.order_no,
                    c.customer_name,
                    COALESCE(SUM(cp.amount), 0) AS paid_amount,
                    si.total_amount - COALESCE(SUM(cp.amount), 0)
                        AS outstanding_amount
                FROM sales_invoices si
                JOIN sales_orders so
                    ON si.order_id = so.order_id
                JOIN customers c
                    ON so.customer_id = c.customer_id
                LEFT JOIN customer_payments cp
                    ON si.invoice_id = cp.invoice_id
                GROUP BY
                    si.invoice_id,
                    si.invoice_no,
                    si.invoice_date,
                    si.total_amount,
                    si.status,
                    so.order_no,
                    c.customer_name
                ORDER BY si.invoice_date DESC
            `);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error) {
            console.error("Fetch payments error:", error);
            res.status(500).json({
                success: false,
                message: "Failed to fetch payment records"
            });
        }
    }
);

// Record a customer payment
router.post(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    async (req, res) => {
        const client = await pool.connect();

        try {
            const {
                invoice_id,
                amount,
                payment_date,
                payment_method,
                reference_no,
                notes
            } = req.body;

            if (
                !invoice_id ||
                !amount ||
                Number(amount) <= 0 ||
                !payment_date ||
                !payment_method
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide valid payment details"
                });
            }

            await client.query("BEGIN");

            const invoiceResult = await client.query(
                `SELECT total_amount
                 FROM sales_invoices
                 WHERE invoice_id = $1
                 FOR UPDATE`,
                [invoice_id]
            );

            if (invoiceResult.rows.length === 0) {
                throw new Error("Invoice not found");
            }

            const paidResult = await client.query(
                `SELECT COALESCE(SUM(amount), 0) AS paid_amount
                 FROM customer_payments
                 WHERE invoice_id = $1`,
                [invoice_id]
            );

            const totalAmount = Number(
                invoiceResult.rows[0].total_amount
            );

            const paidAmount = Number(
                paidResult.rows[0].paid_amount
            );

            const paymentAmount = Number(amount);

            if (paymentAmount > totalAmount - paidAmount) {
                throw new Error(
                    "Payment exceeds the outstanding invoice balance"
                );
            }

            const paymentNo = `PAY-${Date.now()}`;

            const paymentResult = await client.query(
                `INSERT INTO customer_payments (
                    payment_no,
                    invoice_id,
                    payment_date,
                    amount,
                    payment_method,
                    reference_no,
                    received_by,
                    notes
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                RETURNING *`,
                [
                    paymentNo,
                    invoice_id,
                    payment_date,
                    paymentAmount,
                    payment_method,
                    reference_no || null,
                    req.user.user_id,
                    notes || null
                ]
            );

            await client.query("COMMIT");

            res.status(201).json({
                success: true,
                message: "Payment recorded successfully",
                data: paymentResult.rows[0]
            });

        } catch (error) {
            await client.query("ROLLBACK");

            console.error("Record payment error:", error);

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
