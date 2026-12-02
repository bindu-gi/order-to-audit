const express = require("express");
const router = express.Router();
const pool = require("../db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// GET stock summary report
router.get(
    "/stock-summary",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner", "production"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM stock_summary_report ORDER BY item_name"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Stock report error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch stock summary"
        });
    }
});

// GET sales register report
router.get(
    "/sales-register",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM sales_register ORDER BY invoice_date DESC"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Sales register error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch sales register"
        });
    }
});


// GET GST sales report
router.get(
    "/gst",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM gst_sales_report ORDER BY invoice_date DESC"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("GST report error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch GST report"
        });
    }
});

// GET stock ledger report
router.get(
    "/stock-ledger",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM stock_ledger_report ORDER BY created_at DESC"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Stock ledger error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch stock ledger"
        });
    }
});

// GET production variance report
router.get(
    "/production-variance",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM production_variance_report ORDER BY production_date DESC"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Production variance error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch production variance report"
        });
    }
});

// GET outstanding payments report
router.get(
    "/outstanding",
    authenticateToken,
    authorizeRoles("admin", "auditor", "owner"),
    async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM outstanding_payments_report ORDER BY outstanding_amount DESC"
        );

        res.json({
            status: "success",
            data: result.rows
        });

    } catch (error) {
        console.error("Outstanding payments error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch outstanding payments"
        });
    }
});


module.exports = router;