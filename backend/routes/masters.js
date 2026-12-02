
const express = require("express");
const router = express.Router();
const pool = require("../db");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// All master-data routes require admin login
router.use(authenticateToken);
router.use(authorizeRoles("admin"));

// GET products
router.get("/products", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM products ORDER BY product_id"
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET customers
router.get("/customers", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM customers ORDER BY customer_id"
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET raw materials
router.get("/raw-materials", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM raw_materials ORDER BY material_id"
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// GET BOM details with material items
router.get("/bom/:id", async (req, res) => {
    try {
        const bomResult = await pool.query(
            "SELECT * FROM bom WHERE bom_id = $1",
            [req.params.id]
        );

        if (bomResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "BOM not found"
            });
        }

        const itemsResult = await pool.query(`
            SELECT material_id, quantity_required, unit
            FROM bom_items
            WHERE bom_id = $1
        `, [req.params.id]);

        res.json({
            success: true,
            data: {
                ...bomResult.rows[0],
                items: itemsResult.rows
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});
// GET BOMs with product names
router.get("/bom", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                b.bom_id,
                b.product_id,
                p.product_name,
                b.bom_name,
                b.standard_output,
                b.version,
                b.is_active,
                b.created_at
            FROM bom b
            JOIN products p ON b.product_id = p.product_id
            ORDER BY b.bom_id
        `);

        res.json({ success: true, data: result.rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// CREATE product
router.post("/products", async (req, res) => {
    try {
        const {
            product_name, sku, hsn_code, pack_size,
            pack_unit, selling_price, gst_rate
        } = req.body;

        const result = await pool.query(`
            INSERT INTO products
            (product_name, sku, hsn_code, pack_size,
             pack_unit, selling_price, gst_rate)
            VALUES ($1,$2,$3,$4,$5,$6,$7)
            RETURNING *
        `, [
            product_name, sku, hsn_code || null,
            pack_size, pack_unit || "g",
            selling_price, gst_rate ?? 5
        ]);

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// CREATE customer
router.post("/customers", async (req, res) => {
    try {
        const {
            customer_name, customer_type, phone,
            email, address, state, gstin
        } = req.body;

        const result = await pool.query(`
            INSERT INTO customers
            (customer_name, customer_type, phone,
             email, address, state, gstin)
            VALUES ($1,$2,$3,$4,$5,$6,$7)
            RETURNING *
        `, [
            customer_name, customer_type, phone || null,
            email || null, address || null, state, gstin || null
        ]);

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// CREATE raw material
router.post("/raw-materials", async (req, res) => {
    try {
        const {
            material_name, sku, base_unit, reorder_level
        } = req.body;

        const result = await pool.query(`
            INSERT INTO raw_materials
            (material_name, sku, base_unit, reorder_level)
            VALUES ($1,$2,$3,$4)
            RETURNING *
        `, [
            material_name, sku, base_unit, reorder_level ?? 0
        ]);

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// CREATE BOM with its material items
router.post("/bom", async (req, res) => {
    const client = await pool.connect();

    try {
        const {
            product_id, bom_name, standard_output, version, items
        } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one BOM material is required"
            });
        }

        await client.query("BEGIN");

        const bomResult = await client.query(`
            INSERT INTO bom
            (product_id, bom_name, standard_output, version)
            VALUES ($1,$2,$3,$4)
            RETURNING *
        `, [
            product_id, bom_name, standard_output, version ?? 1
        ]);

        const bom = bomResult.rows[0];

        for (const item of items) {
            await client.query(`
                INSERT INTO bom_items
                (bom_id, material_id, quantity_required, unit)
                VALUES ($1,$2,$3,$4)
            `, [
                bom.bom_id,
                item.material_id,
                item.quantity_required,
                item.unit
            ]);
        }

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            data: bom,
            message: "BOM created successfully"
        });
    } catch (error) {
        await client.query("ROLLBACK");
        res.status(400).json({ success: false, message: error.message });
    } finally {
        client.release();
    }
});
// UPDATE product
router.put("/products/:id", async (req, res) => {
    try {
        const {
            product_name, sku, hsn_code, pack_size,
            pack_unit, selling_price, gst_rate, is_active
        } = req.body;

        const result = await pool.query(`
            UPDATE products
            SET product_name=$1, sku=$2, hsn_code=$3,
                pack_size=$4, pack_unit=$5, selling_price=$6,
                gst_rate=$7, is_active=$8
            WHERE product_id=$9
            RETURNING *
        `, [
            product_name, sku, hsn_code || null,
            pack_size, pack_unit, selling_price,
            gst_rate, is_active, req.params.id
        ]);

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// UPDATE customer
router.put("/customers/:id", async (req, res) => {
    try {
        const {
            customer_name, customer_type, phone,
            email, address, state, gstin
        } = req.body;

        const result = await pool.query(`
            UPDATE customers
            SET customer_name=$1, customer_type=$2, phone=$3,
                email=$4, address=$5, state=$6, gstin=$7
            WHERE customer_id=$8
            RETURNING *
        `, [
            customer_name, customer_type, phone || null,
            email || null, address || null, state,
            gstin || null, req.params.id
        ]);

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// UPDATE raw material
router.put("/raw-materials/:id", async (req, res) => {
    try {
        const {
            material_name, sku, base_unit,
            reorder_level, is_active
        } = req.body;

        const result = await pool.query(`
            UPDATE raw_materials
            SET material_name=$1, sku=$2, base_unit=$3,
                reorder_level=$4, is_active=$5
            WHERE material_id=$6
            RETURNING *
        `, [
            material_name, sku, base_unit,
            reorder_level, is_active, req.params.id
        ]);

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// UPDATE BOM and its material items
router.put("/bom/:id", async (req, res) => {
    const client = await pool.connect();

    try {
        const {
            product_id,
            bom_name,
            standard_output,
            version,
            is_active,
            items
        } = req.body;

        await client.query("BEGIN");

        const result = await client.query(`
            UPDATE bom
            SET product_id = $1,
                bom_name = $2,
                standard_output = $3,
                version = $4,
                is_active = $5
            WHERE bom_id = $6
            RETURNING *
        `, [
            product_id,
            bom_name,
            standard_output,
            version,
            is_active,
            req.params.id
        ]);

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "BOM not found"
            });
        }

        if (items !== undefined) {
            if (!Array.isArray(items) || items.length === 0) {
                throw new Error("At least one BOM material is required");
            }

            await client.query(
                "DELETE FROM bom_items WHERE bom_id = $1",
                [req.params.id]
            );

            for (const item of items) {
                await client.query(`
                    INSERT INTO bom_items
                    (bom_id, material_id, quantity_required, unit)
                    VALUES ($1, $2, $3, $4)
                `, [
                    req.params.id,
                    item.material_id,
                    item.quantity_required,
                    item.unit
                ]);
            }
        }

        await client.query("COMMIT");

        res.json({
            success: true,
            data: result.rows[0],
            message: "BOM updated successfully"
        });
    } catch (error) {
        await client.query("ROLLBACK");
        res.status(400).json({
            success: false,
            message: error.message
        });
    } finally {
        client.release();
    }
});
module.exports = router;
