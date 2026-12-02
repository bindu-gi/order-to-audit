-- 1. USERS TABLE
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL
        CHECK (role IN ('admin', 'salesman', 'production', 'auditor', 'owner')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- 2. CUSTOMERS TABLE
CREATE TABLE customers (
    customer_id SERIAL PRIMARY KEY,
    customer_name VARCHAR(150) NOT NULL,
    customer_type VARCHAR(30) NOT NULL
        CHECK (customer_type IN ('retailer', 'distributor', 'wholesaler', 'other')),
    phone VARCHAR(15),
    email VARCHAR(150),
    address TEXT,
    state VARCHAR(100) NOT NULL,
    gstin VARCHAR(15) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- 3. PRODUCTS TABLE
CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    product_name VARCHAR(150) NOT NULL,
    sku VARCHAR(50) UNIQUE NOT NULL,
    hsn_code VARCHAR(20),
    pack_size NUMERIC(10,2) NOT NULL,
    pack_unit VARCHAR(10) NOT NULL DEFAULT 'g',
    selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price >= 0),
    gst_rate NUMERIC(5,2) NOT NULL DEFAULT 5,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- 4. RAW MATERIALS TABLE
CREATE TABLE raw_materials (
    material_id SERIAL PRIMARY KEY,
    material_name VARCHAR(150) NOT NULL,
    sku VARCHAR(50) UNIQUE NOT NULL,
    base_unit VARCHAR(20) NOT NULL
        CHECK (base_unit IN ('kg', 'litre', 'pcs')),
    reorder_level NUMERIC(12,3) NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);




INSERT INTO users (full_name, email, password_hash, role)
VALUES
('Admin User', 'admin@orderaudit.com', 'TEMP_HASH', 'admin'),
('Salesman A', 'salesa@orderaudit.com', 'TEMP_HASH', 'salesman'),
('Salesman B', 'salesb@orderaudit.com', 'TEMP_HASH', 'salesman'),
('Production Manager', 'production@orderaudit.com', 'TEMP_HASH', 'production'),
('Auditor', 'auditor@orderaudit.com', 'TEMP_HASH', 'auditor'),
('Business Owner', 'owner@orderaudit.com', 'TEMP_HASH', 'owner');

INSERT INTO customers
(customer_name, customer_type, phone, state)
VALUES
('Retailer A', 'retailer', '9000000001', 'Tamil Nadu'),
('Distributor B', 'distributor', '9000000002', 'Karnataka');


INSERT INTO products
(product_name, sku, hsn_code, pack_size, pack_unit, selling_price, gst_rate)
VALUES
('Murukku 200g', 'MUR-200', '190590', 200, 'g', 50.00, 5.00);


INSERT INTO raw_materials
(material_name, sku, base_unit)
VALUES
('Flour', 'RM-FLOUR', 'kg'),
('Oil', 'RM-OIL', 'litre'),
('Spice', 'RM-SPICE', 'kg'),
('Pouches', 'PKG-POUCH', 'pcs'),
('Cartons', 'PKG-CARTON', 'pcs');


SELECT * FROM users;

CREATE TABLE stock_ledger (
    ledger_id SERIAL PRIMARY KEY,

    material_id INT REFERENCES raw_materials(material_id),
    product_id INT REFERENCES products(product_id),

    movement_type VARCHAR(30) NOT NULL
        CHECK (movement_type IN (
            'opening',
            'purchase',
            'production_consumption',
            'production_output',
            'dispatch',
            'damage',
            'adjustment'
        )),

    direction VARCHAR(3) NOT NULL
        CHECK (direction IN ('IN', 'OUT')),

    quantity NUMERIC(12,3) NOT NULL
        CHECK (quantity > 0),

    unit_cost NUMERIC(12,4) NOT NULL DEFAULT 0
        CHECK (unit_cost >= 0),

    reference VARCHAR(100),

    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CHECK (
        (material_id IS NOT NULL AND product_id IS NULL)
        OR
        (material_id IS NULL AND product_id IS NOT NULL)
    )
);

CREATE INDEX idx_stock_material
ON stock_ledger(material_id);

CREATE INDEX idx_stock_product
ON stock_ledger(product_id);

CREATE INDEX idx_stock_created
ON stock_ledger(created_at);


CREATE UNIQUE INDEX unique_material_opening
ON stock_ledger(material_id)
WHERE movement_type = 'opening'
AND reference = 'INITIAL';


CREATE UNIQUE INDEX unique_product_opening
ON stock_ledger(product_id)
WHERE movement_type = 'opening'
AND reference = 'INITIAL';

SELECT * 
FROM stock_ledger;

INSERT INTO stock_ledger
(material_id, movement_type, direction, quantity, unit_cost, reference, notes)

SELECT
    rm.material_id,
    'opening',
    'IN',
    v.quantity,
    v.unit_cost,
    'INITIAL',
    'Opening stock entry'
FROM raw_materials rm
JOIN (
    VALUES
        ('RM-FLOUR', 100.000, 42.0000),
        ('RM-OIL', 30.000, 140.0000),
        ('RM-SPICE', 5.000, 200.0000),
        ('PKG-POUCH', 500.000, 2.5000),
        ('PKG-CARTON', 30.000, 15.0000)
) AS v(sku, quantity, unit_cost)
ON rm.sku = v.sku;



INSERT INTO stock_ledger
(product_id, movement_type, direction, quantity, unit_cost, reference, notes)

SELECT
    product_id,
    'opening',
    'IN',
    50,
    0,
    'INITIAL',
    'Opening finished goods stock'
FROM products
WHERE sku = 'MUR-200';

SELECT
    ledger_id,
    material_id,
    product_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference
FROM stock_ledger
ORDER BY ledger_id;

SELECT
    rm.material_name AS item_name,
    rm.base_unit AS unit,

    SUM(
        CASE
            WHEN sl.direction = 'IN' THEN sl.quantity
            WHEN sl.direction = 'OUT' THEN -sl.quantity
        END
    ) AS current_stock

FROM raw_materials rm

LEFT JOIN stock_ledger sl
    ON rm.material_id = sl.material_id

GROUP BY
    rm.material_id,
    rm.material_name,
    rm.base_unit

ORDER BY rm.material_id;

SELECT
    p.product_name AS item_name,
    p.sku,

    SUM(
        CASE
            WHEN sl.direction = 'IN' THEN sl.quantity
            WHEN sl.direction = 'OUT' THEN -sl.quantity
        END
    ) AS current_stock

FROM products p

LEFT JOIN stock_ledger sl
    ON p.product_id = sl.product_id

GROUP BY
    p.product_id,
    p.product_name,
    p.sku

ORDER BY p.product_id;


CREATE VIEW inventory_stock_summary AS

-- RAW MATERIAL STOCK
SELECT
    'raw_material' AS item_type,
    rm.material_id AS item_id,
    rm.material_name AS item_name,
    rm.sku,
    rm.base_unit AS unit,

    COALESCE(
        SUM(
            CASE
                WHEN sl.direction = 'IN' THEN sl.quantity
                WHEN sl.direction = 'OUT' THEN -sl.quantity
            END
        ),
        0
    ) AS current_stock

FROM raw_materials rm

LEFT JOIN stock_ledger sl
    ON rm.material_id = sl.material_id

GROUP BY
    rm.material_id,
    rm.material_name,
    rm.sku,
    rm.base_unit


UNION ALL


-- FINISHED GOODS STOCK
SELECT
    'finished_good' AS item_type,
    p.product_id AS item_id,
    p.product_name AS item_name,
    p.sku,
    'packet' AS unit,

    COALESCE(
        SUM(
            CASE
                WHEN sl.direction = 'IN' THEN sl.quantity
                WHEN sl.direction = 'OUT' THEN -sl.quantity
            END
        ),
        0
    ) AS current_stock

FROM products p

LEFT JOIN stock_ledger sl
    ON p.product_id = sl.product_id

GROUP BY
    p.product_id,
    p.product_name,
    p.sku;



SELECT *
FROM inventory_stock_summary
ORDER BY item_type, item_name;

CREATE TABLE suppliers (
    supplier_id SERIAL PRIMARY KEY,

    supplier_name VARCHAR(150) NOT NULL,

    phone VARCHAR(15),

    email VARCHAR(150),

    address TEXT,

    state VARCHAR(100) NOT NULL,

    gstin VARCHAR(15) UNIQUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchases (
    purchase_id SERIAL PRIMARY KEY,

    purchase_no VARCHAR(30) UNIQUE NOT NULL,

    supplier_id INT NOT NULL
        REFERENCES suppliers(supplier_id),

    supplier_invoice_no VARCHAR(50),

    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,

    status VARCHAR(20) NOT NULL DEFAULT 'received'
        CHECK (status IN ('draft', 'received', 'cancelled')),

    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase_items (
    purchase_item_id SERIAL PRIMARY KEY,

    purchase_id INT NOT NULL
        REFERENCES purchases(purchase_id),

    material_id INT NOT NULL
        REFERENCES raw_materials(material_id),

    quantity NUMERIC(12,3) NOT NULL
        CHECK (quantity > 0),

    unit_cost NUMERIC(12,4) NOT NULL
        CHECK (unit_cost >= 0),

    gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (gst_rate >= 0),

    line_total NUMERIC(14,2)
        GENERATED ALWAYS AS (quantity * unit_cost) STORED
);



INSERT INTO suppliers
(supplier_name, phone, state)
VALUES
('ABC Flour Mills', '9000000010', 'Tamil Nadu');


SELECT * FROM suppliers;

INSERT INTO purchases
(purchase_no, supplier_id, supplier_invoice_no, purchase_date, status, notes)

SELECT
    'PUR-001',
    supplier_id,
    'SUP-INV-001',
    CURRENT_DATE,
    'received',
    'Benchmark flour purchase'

FROM suppliers
WHERE supplier_name = 'ABC Flour Mills';


SELECT * FROM purchases;

INSERT INTO purchase_items
(purchase_id, material_id, quantity, unit_cost, gst_rate)

SELECT
    p.purchase_id,
    rm.material_id,
    60,
    45,
    0

FROM purchases p
JOIN raw_materials rm
    ON rm.sku = 'RM-FLOUR'

WHERE p.purchase_no = 'PUR-001';



SELECT
    p.purchase_no,
    rm.material_name,
    pi.quantity,
    pi.unit_cost,
    pi.line_total

FROM purchase_items pi

JOIN purchases p
    ON p.purchase_id = pi.purchase_id

JOIN raw_materials rm
    ON rm.material_id = pi.material_id;


INSERT INTO stock_ledger
(material_id, movement_type, direction, quantity, unit_cost, reference, notes)

SELECT
    pi.material_id,
    'purchase',
    'IN',
    pi.quantity,
    pi.unit_cost,
    p.purchase_no,
    'Stock received against purchase'

FROM purchase_items pi

JOIN purchases p
    ON p.purchase_id = pi.purchase_id

WHERE p.purchase_no = 'PUR-001'
AND p.status = 'received';


SELECT *
FROM inventory_stock_summary
ORDER BY item_type, item_name;


SELECT
    sl.ledger_id,
    sl.movement_type,
    rm.material_name,
    sl.direction,
    sl.quantity,
    sl.unit_cost,
    sl.quantity * sl.unit_cost AS movement_value,
    sl.reference,
    sl.created_at

FROM stock_ledger sl

JOIN raw_materials rm
    ON rm.material_id = sl.material_id

WHERE sl.movement_type = 'purchase'

ORDER BY sl.ledger_id;

SELECT *
FROM inventory_stock_summary
ORDER BY item_type, item_name;

CREATE TABLE bom (
    bom_id SERIAL PRIMARY KEY,

    product_id INT NOT NULL
        REFERENCES products(product_id),

    bom_name VARCHAR(100) NOT NULL,

    standard_output NUMERIC(12,3) NOT NULL
        CHECK (standard_output > 0),

    version INT NOT NULL DEFAULT 1,

    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(product_id, version)
);


CREATE TABLE bom_items (
    bom_item_id SERIAL PRIMARY KEY,

    bom_id INT NOT NULL
        REFERENCES bom(bom_id),

    material_id INT NOT NULL
        REFERENCES raw_materials(material_id),

    quantity_required NUMERIC(12,3) NOT NULL
        CHECK (quantity_required > 0),

    unit VARCHAR(20) NOT NULL,

    UNIQUE(bom_id, material_id)
);

INSERT INTO bom
(product_id, bom_name, standard_output, version)

SELECT
    product_id,
    'Murukku 200g Standard Recipe',
    200,
    1

FROM products
WHERE sku = 'MUR-200';

SELECT * FROM bom;

INSERT INTO bom_items
(bom_id, material_id, quantity_required, unit)

SELECT
    b.bom_id,
    rm.material_id,
    v.quantity,
    rm.base_unit

FROM bom b

JOIN (
    VALUES
        ('RM-FLOUR', 40.000),
        ('RM-OIL', 10.000),
        ('RM-SPICE', 1.200),
        ('PKG-POUCH', 200.000),
        ('PKG-CARTON', 10.000)
) AS v(sku, quantity)

ON TRUE

JOIN raw_materials rm
    ON rm.sku = v.sku

WHERE b.bom_name = 'Murukku 200g Standard Recipe';



SELECT
    b.bom_name,
    p.product_name,
    b.standard_output,
    rm.material_name,
    bi.quantity_required,
    bi.unit

FROM bom_items bi

JOIN bom b
    ON b.bom_id = bi.bom_id

JOIN products p
    ON p.product_id = b.product_id

JOIN raw_materials rm
    ON rm.material_id = bi.material_id

ORDER BY bi.bom_item_id;



CREATE TABLE production_runs (
    production_id SERIAL PRIMARY KEY,

    production_no VARCHAR(50) UNIQUE NOT NULL,

    bom_id INT NOT NULL REFERENCES bom(bom_id),

    production_date DATE NOT NULL DEFAULT CURRENT_DATE,

    planned_output NUMERIC(12,2) NOT NULL
        CHECK (planned_output > 0),

    actual_good_output NUMERIC(12,2),

    labor_cost NUMERIC(12,2) DEFAULT 0
        CHECK (labor_cost >= 0),

    overhead_cost NUMERIC(12,2) DEFAULT 0
        CHECK (overhead_cost >= 0),

    status VARCHAR(20) DEFAULT 'planned'
        CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),

    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


SELECT * FROM production_runs;

CREATE TABLE production_run_materials (
    run_material_id SERIAL PRIMARY KEY,

    production_id INT NOT NULL
        REFERENCES production_runs(production_id),

    material_id INT NOT NULL
        REFERENCES raw_materials(material_id),

    standard_quantity NUMERIC(12,3) NOT NULL
        CHECK (standard_quantity >= 0),

    actual_quantity NUMERIC(12,3) NOT NULL
        CHECK (actual_quantity >= 0),

    damaged_quantity NUMERIC(12,3) DEFAULT 0
        CHECK (damaged_quantity >= 0),

    unit_cost NUMERIC(12,2) NOT NULL
        CHECK (unit_cost >= 0),

    notes TEXT,

    UNIQUE (production_id, material_id)
);
SELECT * FROM production_run_materials;


INSERT INTO production_runs
(
    production_no,
    bom_id,
    planned_output,
    labor_cost,
    overhead_cost,
    status,
    notes
)
SELECT
    'PROD-001',
    bom_id,
    200,
    1200,
    600,
    'in_progress',
    'First benchmark production batch'
FROM bom
WHERE bom_name = 'Murukku 200g Standard Recipe';

SELECT * FROM production_runs;
INSERT INTO production_run_materials
(
    production_id,
    material_id,
    standard_quantity,
    actual_quantity,
    damaged_quantity,
    unit_cost,
    notes
)
SELECT
    pr.production_id,
    rm.material_id,
    bi.quantity_required,
    v.actual_quantity,
    v.damaged_quantity,
    v.unit_cost,
    v.notes
FROM production_runs pr
JOIN bom b
    ON b.bom_id = pr.bom_id
JOIN bom_items bi
    ON bi.bom_id = b.bom_id
JOIN raw_materials rm
    ON rm.material_id = bi.material_id
JOIN (
    VALUES
        ('RM-FLOUR', 40.000, 0.000, 43.125, 'Normal consumption'),
        ('RM-OIL', 10.500, 0.000, 140.00, 'Oil usage exceeded standard by 0.5 litre'),
        ('RM-SPICE', 1.200, 0.000, 200.00, 'Normal consumption'),
        ('PKG-POUCH', 194.000, 6.000, 2.50, '188 used for good packets and 6 damaged'),
        ('PKG-CARTON', 9.000, 0.000, 15.00, 'One carton saved')
) AS v(sku, actual_quantity, damaged_quantity, unit_cost, notes)
    ON v.sku = rm.sku
WHERE pr.production_no = 'PROD-001';


SELECT
    rm.material_name,
    prm.standard_quantity,
    prm.actual_quantity,
    prm.damaged_quantity,
    prm.unit_cost,
    prm.actual_quantity * prm.unit_cost AS total_material_cost
FROM production_run_materials prm
JOIN raw_materials rm
    ON rm.material_id = prm.material_id
WHERE prm.production_id = (
    SELECT production_id
    FROM production_runs
    WHERE production_no = 'PROD-001'
)
ORDER BY rm.material_id;


INSERT INTO stock_ledger
(
    material_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference,
    notes
)
SELECT
    prm.material_id,
    'production_consumption',
    'OUT',
    prm.actual_quantity - prm.damaged_quantity,
    prm.unit_cost,
    pr.production_no,
    'Material consumed for production'
FROM production_run_materials prm
JOIN production_runs pr
    ON pr.production_id = prm.production_id
WHERE pr.production_no = 'PROD-001'
  AND prm.actual_quantity - prm.damaged_quantity > 0

UNION ALL

SELECT
    prm.material_id,
    'damage',
    'OUT',
    prm.damaged_quantity,
    prm.unit_cost,
    pr.production_no,
    'Material damaged during production'
FROM production_run_materials prm
JOIN production_runs pr
    ON pr.production_id = prm.production_id
WHERE pr.production_no = 'PROD-001'
  AND prm.damaged_quantity > 0;


SELECT
    rm.material_name,
    sl.movement_type,
    sl.direction,
    sl.quantity,
    sl.unit_cost,
    sl.reference,
    sl.notes
FROM stock_ledger sl
JOIN raw_materials rm
    ON rm.material_id = sl.material_id
WHERE sl.reference = 'PROD-001'
ORDER BY sl.ledger_id;

SELECT
    item_name,
    unit,
    current_stock
FROM inventory_stock_summary
ORDER BY item_type, item_name;

UPDATE production_runs
SET
    actual_good_output = 188,
    status = 'completed',
    notes = 'Completed production: 188 good packets. Yield loss of 12 packets.'
WHERE production_no = 'PROD-001';

SELECT
    production_no,
    planned_output,
    actual_good_output,
    planned_output - actual_good_output AS yield_loss,
    labor_cost,
    overhead_cost,
    status
FROM production_runs
WHERE production_no = 'PROD-001';



CREATE TABLE production_cost_summary (
    cost_id SERIAL PRIMARY KEY,

    production_id INT UNIQUE NOT NULL
        REFERENCES production_runs(production_id),

    material_cost NUMERIC(12,2) NOT NULL,

    labor_cost NUMERIC(12,2) NOT NULL,

    overhead_cost NUMERIC(12,2) NOT NULL,

    total_production_cost NUMERIC(12,2) NOT NULL,

    good_output NUMERIC(12,2) NOT NULL,

    cost_per_unit NUMERIC(12,4) NOT NULL,

    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


INSERT INTO production_cost_summary
(
    production_id,
    material_cost,
    labor_cost,
    overhead_cost,
    total_production_cost,
    good_output,
    cost_per_unit
)
SELECT
    pr.production_id,

    SUM(prm.actual_quantity * prm.unit_cost),

    pr.labor_cost,

    pr.overhead_cost,

    SUM(prm.actual_quantity * prm.unit_cost)
        + pr.labor_cost
        + pr.overhead_cost,

    pr.actual_good_output,

    (
        SUM(prm.actual_quantity * prm.unit_cost)
        + pr.labor_cost
        + pr.overhead_cost
    ) / pr.actual_good_output

FROM production_runs pr

JOIN production_run_materials prm
    ON prm.production_id = pr.production_id

WHERE pr.production_no = 'PROD-001'
  AND pr.status = 'completed'

GROUP BY
    pr.production_id,
    pr.labor_cost,
    pr.overhead_cost,
    pr.actual_good_output

ON CONFLICT (production_id)
DO UPDATE SET
    material_cost = EXCLUDED.material_cost,
    labor_cost = EXCLUDED.labor_cost,
    overhead_cost = EXCLUDED.overhead_cost,
    total_production_cost = EXCLUDED.total_production_cost,
    good_output = EXCLUDED.good_output,
    cost_per_unit = EXCLUDED.cost_per_unit,
    calculated_at = CURRENT_TIMESTAMP;


SELECT
    production_id,
    material_cost,
    labor_cost,
    overhead_cost,
    total_production_cost,
    good_output,
    ROUND(cost_per_unit, 2) AS cost_per_packet
FROM production_cost_summary;

INSERT INTO stock_ledger
(
    product_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference,
    notes
)
SELECT
    b.product_id,                 -- FIX: product_id comes from BOM
    'production_output',
    'IN',
    pr.actual_good_output,
    pcs.cost_per_unit,
    pr.production_no,
    'Finished goods received from production'
FROM production_runs pr
JOIN bom b
    ON b.bom_id = pr.bom_id
JOIN production_cost_summary pcs
    ON pcs.production_id = pr.production_id
WHERE pr.production_no = 'PROD-001';


SELECT
    item_name,
    unit,
    current_stock
FROM inventory_stock_summary
WHERE item_type = 'product';

INSERT INTO stock_ledger
(
    product_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference,
    notes
)
SELECT
    b.product_id,
    'production_output',
    'IN',
    pr.actual_good_output,
    pcs.cost_per_unit,
    pr.production_no,
    'Finished goods received from production'
FROM production_runs pr
JOIN bom b
    ON b.bom_id = pr.bom_id
JOIN production_cost_summary pcs
    ON pcs.production_id = pr.production_id
WHERE pr.production_no = 'PROD-001'
AND NOT EXISTS (
    SELECT 1
    FROM stock_ledger sl
    WHERE sl.reference = pr.production_no
      AND sl.movement_type = 'production_output'
      AND sl.product_id = b.product_id
);

SELECT
    product_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference
FROM stock_ledger
WHERE reference = 'PROD-001'
  AND movement_type = 'production_output';

SELECT *
FROM inventory_stock_summary
WHERE item_type = 'product';

SELECT
    pr.production_no,
    pr.status,
    pr.actual_good_output,
    pcs.material_cost,
    pcs.total_production_cost,
    pcs.cost_per_unit
FROM production_runs pr
LEFT JOIN production_cost_summary pcs
    ON pcs.production_id = pr.production_id
WHERE pr.production_no = 'PROD-001';

SELECT *
FROM stock_ledger
WHERE movement_type = 'production_output'
  AND reference = 'PROD-001';

SELECT definition
FROM pg_views
WHERE viewname = 'inventory_stock_summary';

SELECT DISTINCT item_type
FROM inventory_stock_summary;

SELECT *
FROM inventory_stock_summary;

CREATE TABLE sales_orders (
    order_id SERIAL PRIMARY KEY,

    order_no VARCHAR(50) UNIQUE NOT NULL,

    customer_id INT NOT NULL
        REFERENCES customers(customer_id),

    salesman_id INT
        REFERENCES users(user_id),

    order_date DATE NOT NULL DEFAULT CURRENT_DATE,

    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval'
        CHECK (
            status IN (
                'draft',
                'pending_approval',
                'approved',
                'rejected',
                'cancelled',
                'fulfilled'
            )
        ),

    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

SELECT * FROM sales_orders;

CREATE TABLE sales_order_items (
    order_item_id SERIAL PRIMARY KEY,

    order_id INT NOT NULL
        REFERENCES sales_orders(order_id)
        ON DELETE CASCADE,

    product_id INT NOT NULL
        REFERENCES products(product_id),

    quantity NUMERIC(12,2) NOT NULL
        CHECK (quantity > 0),

    unit_price NUMERIC(12,2) NOT NULL
        CHECK (unit_price >= 0),

    gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (gst_rate >= 0),

    line_total NUMERIC(12,2)
        GENERATED ALWAYS AS (quantity * unit_price) STORED,

    UNIQUE (order_id, product_id)
);


SELECT * FROM sales_order_items;

INSERT INTO sales_orders
(
    order_no,
    customer_id,
    salesman_id,
    status,
    notes
)
SELECT
    'ORD-001',
    c.customer_id,
    u.user_id,
    'pending_approval',
    'Order for 150 packets of Murukku 200g'
FROM customers c
CROSS JOIN users u
WHERE c.customer_name = 'Retailer A'
AND u.role = 'salesman'
AND u.is_active = TRUE
LIMIT 1;

SELECT
    so.order_no,
    c.customer_name,
    u.full_name AS salesman,
    so.order_date,
    so.status,
    so.notes
FROM sales_orders so
JOIN customers c
    ON c.customer_id = so.customer_id
LEFT JOIN users u
    ON u.user_id = so.salesman_id
WHERE so.order_no = 'ORD-001';

INSERT INTO sales_order_items
(
    order_id,
    product_id,
    quantity,
    unit_price,
    gst_rate
)
SELECT
    so.order_id,
    p.product_id,
    150,
    p.selling_price,
    p.gst_rate
FROM sales_orders so
JOIN products p
    ON p.sku = 'MUR-200'
WHERE so.order_no = 'ORD-001'
ON CONFLICT (order_id, product_id)
DO UPDATE SET
    quantity = EXCLUDED.quantity,
    unit_price = EXCLUDED.unit_price,
    gst_rate = EXCLUDED.gst_rate;


SELECT
    so.order_no,
    c.customer_name,
    u.full_name AS salesman,
    so.order_date,
    so.status,
    so.notes
FROM sales_orders so
JOIN customers c
    ON c.customer_id = so.customer_id
LEFT JOIN users u
    ON u.user_id = so.salesman_id
WHERE so.order_no = 'ORD-001';

INSERT INTO sales_order_items
(
    order_id,
    product_id,
    quantity,
    unit_price,
    gst_rate
)
SELECT
    so.order_id,
    p.product_id,
    150,
    p.selling_price,
    p.gst_rate
FROM sales_orders so
JOIN products p
    ON p.sku = 'MUR-200'
WHERE so.order_no = 'ORD-001'
ON CONFLICT (order_id, product_id)
DO UPDATE SET
    quantity = EXCLUDED.quantity,
    unit_price = EXCLUDED.unit_price,
    gst_rate = EXCLUDED.gst_rate;


SELECT
    so.order_no,
    c.customer_name,
    p.product_name,
    soi.quantity,
    soi.unit_price,
    soi.gst_rate,
    soi.line_total
FROM sales_order_items soi
JOIN sales_orders so
    ON so.order_id = soi.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
JOIN products p
    ON p.product_id = soi.product_id
WHERE so.order_no = 'ORD-001';

CREATE TABLE sales_order_approvals (
    approval_id SERIAL PRIMARY KEY,

    order_id INT NOT NULL
        REFERENCES sales_orders(order_id),

    approved_by INT NOT NULL
        REFERENCES users(user_id),

    decision VARCHAR(20) NOT NULL
        CHECK (decision IN ('approved', 'rejected')),

    decision_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    remarks TEXT
);


SELECT * FROM sales_order_approvals;


SELECT
    so.order_no,
    p.product_name,
    soi.quantity AS ordered_quantity,
    iss.current_stock AS available_stock,

    iss.current_stock - soi.quantity AS stock_after_order,

    CASE
        WHEN iss.current_stock >= soi.quantity
        THEN 'STOCK AVAILABLE'
        ELSE 'INSUFFICIENT STOCK'
    END AS stock_status

FROM sales_orders so

JOIN sales_order_items soi
    ON soi.order_id = so.order_id

JOIN products p
    ON p.product_id = soi.product_id

JOIN inventory_stock_summary iss
    ON iss.item_id = p.product_id
   AND iss.item_type = 'finished_good'

WHERE so.order_no = 'ORD-001';


UPDATE sales_orders
SET status = 'approved'
WHERE order_no = 'ORD-001'
  AND status = 'pending_approval'
  AND EXISTS (
      SELECT 1
      FROM sales_order_items soi
      JOIN inventory_stock_summary iss
          ON iss.item_id = soi.product_id
         AND iss.item_type = 'finished_good'
      WHERE soi.order_id = sales_orders.order_id
      GROUP BY soi.order_id
      HAVING MIN(iss.current_stock - soi.quantity) >= 0
  );


SELECT
    order_no,
    status
FROM sales_orders
WHERE order_no = 'ORD-001';

SELECT
    user_id,
    full_name,
    role
FROM users
WHERE role = 'admin'
  AND is_active = TRUE;

INSERT INTO sales_order_approvals
(
    order_id,
    approved_by,
    decision,
    remarks
)
SELECT
    so.order_id,
    u.user_id,
    'approved',
    'Approved after stock availability verification'
FROM sales_orders so
CROSS JOIN users u
WHERE so.order_no = 'ORD-001'
  AND so.status = 'approved'
  AND u.role = 'admin'
  AND u.is_active = TRUE
LIMIT 1;


SELECT
    so.order_no,
    u.full_name AS approved_by,
    soa.decision,
    soa.decision_date,
    soa.remarks
FROM sales_order_approvals soa
JOIN sales_orders so
    ON so.order_id = soa.order_id
JOIN users u
    ON u.user_id = soa.approved_by;


CREATE TABLE sales_invoices (
    invoice_id SERIAL PRIMARY KEY,

    invoice_no VARCHAR(50) UNIQUE NOT NULL,

    order_id INT UNIQUE NOT NULL
        REFERENCES sales_orders(order_id),

    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,

    taxable_amount NUMERIC(12,2) NOT NULL
        CHECK (taxable_amount >= 0),

    cgst_amount NUMERIC(12,2) DEFAULT 0
        CHECK (cgst_amount >= 0),

    sgst_amount NUMERIC(12,2) DEFAULT 0
        CHECK (sgst_amount >= 0),

    igst_amount NUMERIC(12,2) DEFAULT 0
        CHECK (igst_amount >= 0),

    total_amount NUMERIC(12,2) NOT NULL
        CHECK (total_amount >= 0),

    status VARCHAR(20) DEFAULT 'issued'
        CHECK (status IN ('issued', 'cancelled')),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


SELECT * FROM sales_invoices;


INSERT INTO sales_invoices
(
    invoice_no,
    order_id,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount,
    total_amount
)
SELECT
    'INV-001',
    so.order_id,
    totals.taxable_amount,

    CASE
        WHEN c.state = 'Tamil Nadu'
        THEN ROUND(totals.total_gst / 2, 2)
        ELSE 0
    END,

    CASE
        WHEN c.state = 'Tamil Nadu'
        THEN ROUND(totals.total_gst / 2, 2)
        ELSE 0
    END,

    CASE
        WHEN c.state <> 'Tamil Nadu'
        THEN totals.total_gst
        ELSE 0
    END,

    totals.taxable_amount + totals.total_gst

FROM sales_orders so

JOIN customers c
    ON c.customer_id = so.customer_id

JOIN (
    SELECT
        order_id,
        SUM(line_total) AS taxable_amount,
        SUM(line_total * gst_rate / 100) AS total_gst
    FROM sales_order_items
    GROUP BY order_id
) totals
    ON totals.order_id = so.order_id

WHERE so.order_no = 'ORD-001'
  AND so.status = 'approved'
  AND NOT EXISTS (
      SELECT 1
      FROM sales_invoices si
      WHERE si.order_id = so.order_id
  );


SELECT
    si.invoice_no,
    so.order_no,
    c.customer_name,
    c.state,
    si.taxable_amount,
    si.cgst_amount,
    si.sgst_amount,
    si.igst_amount,
    si.total_amount,
    si.status
FROM sales_invoices si
JOIN sales_orders so
    ON so.order_id = si.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
WHERE si.invoice_no = 'INV-001';


CREATE TABLE dispatches (
    dispatch_id SERIAL PRIMARY KEY,
    dispatch_no VARCHAR(50) UNIQUE NOT NULL,
    order_id INT UNIQUE NOT NULL REFERENCES sales_orders(order_id),
    invoice_id INT UNIQUE NOT NULL REFERENCES sales_invoices(invoice_id),
    dispatch_date DATE DEFAULT CURRENT_DATE,
    dispatched_by INT REFERENCES users(user_id),
    status VARCHAR(20) DEFAULT 'dispatched'
        CHECK (status IN ('dispatched', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


INSERT INTO dispatches (
    dispatch_no,
    order_id,
    invoice_id,
    dispatched_by,
    notes
)
SELECT
    'DISPATCH-001',
    so.order_id,
    si.invoice_id,
    u.user_id,
    'Dispatch of 150 Murukku packets to Retailer A'
FROM sales_orders so
JOIN sales_invoices si
    ON si.order_id = so.order_id
JOIN users u
    ON u.role = 'admin'
    AND u.is_active = TRUE
WHERE so.order_no = 'ORD-001'
  AND si.invoice_no = 'INV-001'
  AND so.status = 'approved'
  AND si.status = 'issued'
  AND NOT EXISTS (
      SELECT 1
      FROM dispatches d
      WHERE d.order_id = so.order_id
  );


SELECT
    dispatch_no,
    order_no,
    invoice_no,
    customer_name,
    dispatches.status,
    dispatch_date
FROM dispatches
JOIN sales_orders USING (order_id)
JOIN sales_invoices USING (invoice_id)
JOIN customers USING (customer_id)
WHERE dispatch_no = 'DISPATCH-001';

INSERT INTO dispatch_items (
    dispatch_id,
    order_item_id,
    quantity_dispatched
)
SELECT
    d.dispatch_id,
    soi.order_item_id,
    150
FROM dispatches d
JOIN sales_orders so
    ON so.order_id = d.order_id
JOIN sales_order_items soi
    ON soi.order_id = so.order_id
JOIN products p
    ON p.product_id = soi.product_id
WHERE d.dispatch_no = 'DISPATCH-001'
  AND so.order_no = 'ORD-001'
  AND p.sku = 'MUR-200'
  AND soi.quantity = 150
  AND NOT EXISTS (
      SELECT 1
      FROM dispatch_items di
      WHERE di.dispatch_id = d.dispatch_id
        AND di.order_item_id = soi.order_item_id
  );


SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_name = 'dispatch_items';


CREATE TABLE dispatch_items (
    dispatch_item_id SERIAL PRIMARY KEY,
    dispatch_id INT NOT NULL REFERENCES dispatches(dispatch_id),
    order_item_id INT NOT NULL REFERENCES sales_order_items(order_item_id),
    quantity_dispatched INT NOT NULL CHECK (quantity_dispatched > 0),
    UNIQUE(dispatch_id, order_item_id)
);


INSERT INTO dispatch_items (
    dispatch_id,
    order_item_id,
    quantity_dispatched
)
SELECT
    d.dispatch_id,
    soi.order_item_id,
    150
FROM dispatches d
JOIN sales_orders so
    ON so.order_id = d.order_id
JOIN sales_order_items soi
    ON soi.order_id = so.order_id
JOIN products p
    ON p.product_id = soi.product_id
WHERE d.dispatch_no = 'DISPATCH-001'
  AND so.order_no = 'ORD-001'
  AND p.sku = 'MUR-200'
  AND soi.quantity = 150
  AND NOT EXISTS (
      SELECT 1
      FROM dispatch_items di
      WHERE di.dispatch_id = d.dispatch_id
        AND di.order_item_id = soi.order_item_id
  );


SELECT
    d.dispatch_no,
    so.order_no,
    p.product_name,
    soi.quantity AS ordered_quantity,
    di.quantity_dispatched
FROM dispatch_items di
JOIN dispatches d ON d.dispatch_id = di.dispatch_id
JOIN sales_orders so ON so.order_id = d.order_id
JOIN sales_order_items soi ON soi.order_item_id = di.order_item_id
JOIN products p ON p.product_id = soi.product_id
WHERE d.dispatch_no = 'DISPATCH-001';


INSERT INTO stock_ledger (
    product_id,
    movement_type,
    direction,
    quantity,
    unit_cost,
    reference,
    notes
)
SELECT
    p.product_id,
    'dispatch',
    'OUT',
    di.quantity_dispatched,
    pcs.cost_per_unit,
    d.dispatch_no,
    '150 Murukku packets dispatched to Retailer A'
FROM dispatch_items di
JOIN dispatches d
    ON d.dispatch_id = di.dispatch_id
JOIN sales_orders so
    ON so.order_id = d.order_id
JOIN sales_order_items soi
    ON soi.order_item_id = di.order_item_id
JOIN products p
    ON p.product_id = soi.product_id
JOIN production_cost_summary pcs
    ON pcs.production_id = (
        SELECT production_id
        FROM production_runs
        WHERE production_no = 'PROD-001'
    )
WHERE d.dispatch_no = 'DISPATCH-001'
  AND di.quantity_dispatched = 150
  AND NOT EXISTS (
      SELECT 1
      FROM stock_ledger sl
      WHERE sl.reference = d.dispatch_no
        AND sl.movement_type = 'dispatch'
        AND sl.product_id = p.product_id
  );


SELECT
    item_name,
    item_type,
    current_stock,
    unit
FROM inventory_stock_summary
WHERE item_type = 'finished_good';


CREATE TABLE customer_payments (
    payment_id SERIAL PRIMARY KEY,
    payment_no VARCHAR(50) UNIQUE NOT NULL,
    invoice_id INT NOT NULL REFERENCES sales_invoices(invoice_id),
    payment_date DATE DEFAULT CURRENT_DATE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(20)
        CHECK (payment_method IN ('cash', 'bank', 'upi', 'cheque', 'other')),
    reference_no VARCHAR(100),
    received_by INT REFERENCES users(user_id),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


INSERT INTO customer_payments (
    payment_no,
    invoice_id,
    amount,
    payment_method,
    reference_no,
    received_by,
    notes
)
SELECT
    'PAY-001',
    si.invoice_id,
    4000.00,
    'upi',
    'UPI-RETAILER-A-001',
    u.user_id,
    'Partial payment received from Retailer A'
FROM sales_invoices si
JOIN sales_orders so
    ON so.order_id = si.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
JOIN users u
    ON u.role = 'admin'
    AND u.is_active = TRUE
WHERE si.invoice_no = 'INV-001'
  AND c.customer_name = 'Retailer A'
  AND si.status = 'issued'
  AND NOT EXISTS (
      SELECT 1
      FROM customer_payments cp
      WHERE cp.payment_no = 'PAY-001'
  );


SELECT
    cp.payment_no,
    si.invoice_no,
    c.customer_name,
    cp.amount,
    cp.payment_method,
    cp.payment_date
FROM customer_payments cp
JOIN sales_invoices si
    ON si.invoice_id = cp.invoice_id
JOIN sales_orders so
    ON so.order_id = si.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
WHERE cp.payment_no = 'PAY-001';


CREATE VIEW invoice_payment_summary AS
SELECT
    si.invoice_id,
    si.invoice_no,
    so.order_no,
    c.customer_name,
    si.total_amount AS invoice_amount,
    COALESCE(SUM(cp.amount), 0) AS amount_paid,
    si.total_amount - COALESCE(SUM(cp.amount), 0) AS outstanding_amount,
    CASE
        WHEN COALESCE(SUM(cp.amount), 0) = 0
            THEN 'Unpaid'
        WHEN COALESCE(SUM(cp.amount), 0) < si.total_amount
            THEN 'Partially Paid'
        WHEN COALESCE(SUM(cp.amount), 0) = si.total_amount
            THEN 'Paid'
        ELSE 'Overpaid'
    END AS payment_status
FROM sales_invoices si
JOIN sales_orders so
    ON so.order_id = si.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
LEFT JOIN customer_payments cp
    ON cp.invoice_id = si.invoice_id
GROUP BY
    si.invoice_id,
    si.invoice_no,
    so.order_no,
    c.customer_name,
    si.total_amount;

SELECT *
FROM invoice_payment_summary
WHERE invoice_no = 'INV-001';

INSERT INTO sales_orders (
    order_no,
    customer_id,
    salesman_id,
    status,
    notes
)
SELECT
    'ORD-002',
    c.customer_id,
    u.user_id,
    'pending_approval',
    'Order for 120 Murukku packets from Karnataka distributor'
FROM customers c
JOIN users u
    ON u.role = 'salesman'
    AND u.is_active = TRUE
WHERE c.customer_name = 'Distributor B'
  AND NOT EXISTS (
      SELECT 1
      FROM sales_orders
      WHERE order_no = 'ORD-002'
  )
LIMIT 1;

select * from sales_orders;


SELECT
    so.order_no,
    c.customer_name,
    c.state,
    so.status,
    so.order_date
FROM sales_orders so
JOIN customers c
    ON c.customer_id = so.customer_id
WHERE so.order_no = 'ORD-002';


INSERT INTO sales_order_items (
    order_id,
    product_id,
    quantity,
    unit_price,
    gst_rate
)
SELECT
    so.order_id,
    p.product_id,
    120,
    p.selling_price,
    p.gst_rate
FROM sales_orders so
JOIN products p
    ON p.sku = 'MUR-200'
WHERE so.order_no = 'ORD-002'
  AND NOT EXISTS (
      SELECT 1
      FROM sales_order_items soi
      WHERE soi.order_id = so.order_id
        AND soi.product_id = p.product_id
  );


SELECT
    so.order_no,
    c.customer_name,
    p.product_name,
    soi.quantity,
    soi.unit_price,
    soi.gst_rate,
    soi.line_total
FROM sales_order_items soi
JOIN sales_orders so ON so.order_id = soi.order_id
JOIN customers c ON c.customer_id = so.customer_id
JOIN products p ON p.product_id = soi.product_id
WHERE so.order_no = 'ORD-002';

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'inventory_stock_summary'
ORDER BY ordinal_position;

SELECT
    so.order_no,
    p.product_name,
    soi.quantity AS ordered_quantity,
    COALESCE(iss.current_stock, 0) AS available_stock,
    GREATEST(
        soi.quantity - COALESCE(iss.current_stock, 0),
        0
    ) AS shortage_quantity,
    CASE
        WHEN COALESCE(iss.current_stock, 0) >= soi.quantity
            THEN 'STOCK AVAILABLE'
        ELSE 'INSUFFICIENT STOCK'
    END AS stock_status
FROM sales_orders so
JOIN sales_order_items soi
    ON soi.order_id = so.order_id
JOIN products p
    ON p.product_id = soi.product_id
LEFT JOIN inventory_stock_summary iss
    ON iss.item_id = p.product_id
    AND iss.sku = p.sku
WHERE so.order_no = 'ORD-002';


CREATE OR REPLACE FUNCTION check_order_stock(
    p_order_id INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_insufficient_count INT;
BEGIN
    SELECT COUNT(*)
    INTO v_insufficient_count
    FROM sales_order_items soi
    JOIN products p
        ON p.product_id = soi.product_id
    LEFT JOIN inventory_stock_summary iss
        ON iss.item_id = p.product_id
        AND iss.sku = p.sku
    WHERE soi.order_id = p_order_id
      AND COALESCE(iss.current_stock, 0) < soi.quantity;

    IF v_insufficient_count > 0 THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$;


SELECT
    order_no,
    check_order_stock(order_id) AS can_approve
FROM sales_orders
WHERE order_no IN ('ORD-001', 'ORD-002')
ORDER BY order_no;


UPDATE sales_orders
SET status = 'approved'
WHERE order_no = 'ORD-002';


CREATE OR REPLACE FUNCTION prevent_insufficient_stock_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'approved'
       AND OLD.status <> 'approved'
    THEN
        IF check_order_stock(NEW.order_id) = FALSE THEN
            RAISE EXCEPTION
                'Cannot approve order %. Insufficient stock available.',
                NEW.order_no;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


CREATE TRIGGER trg_check_stock_before_approval
BEFORE UPDATE OF status ON sales_orders
FOR EACH ROW
EXECUTE FUNCTION prevent_insufficient_stock_approval();

UPDATE sales_orders
SET status = 'approved'
WHERE order_no = 'ORD-002'
  AND status = 'pending_approval';

SELECT
    order_no,
    status
FROM sales_orders
WHERE order_no = 'ORD-002';

SELECT
    so.order_no,
    so.status,
    si.invoice_no,
    d.dispatch_no
FROM sales_orders so
LEFT JOIN sales_invoices si
    ON si.order_id = so.order_id
LEFT JOIN dispatches d
    ON d.order_id = so.order_id
WHERE so.order_no = 'ORD-002';


UPDATE sales_orders
SET status = 'pending_approval'
WHERE order_no = 'ORD-002'
  AND status = 'approved';


UPDATE sales_orders
SET status = 'approved'
WHERE order_no = 'ORD-002'
  AND status = 'pending_approval';


CREATE TABLE stock_shortage_alerts (
    alert_id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES sales_orders(order_id),
    product_id INT NOT NULL REFERENCES products(product_id),
    requested_quantity INT NOT NULL CHECK (requested_quantity > 0),
    available_quantity INT NOT NULL CHECK (available_quantity >= 0),
    shortage_quantity INT NOT NULL CHECK (shortage_quantity > 0),
    alert_status VARCHAR(20) DEFAULT 'open'
        CHECK (alert_status IN ('open', 'resolved')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    UNIQUE(order_id, product_id)
);

INSERT INTO stock_shortage_alerts (
    order_id,
    product_id,
    requested_quantity,
    available_quantity,
    shortage_quantity
)
SELECT
    so.order_id,
    p.product_id,
    soi.quantity,
    COALESCE(iss.current_stock, 0),
    GREATEST(
        soi.quantity - COALESCE(iss.current_stock, 0),
        0
    )
FROM sales_orders so
JOIN sales_order_items soi
    ON soi.order_id = so.order_id
JOIN products p
    ON p.product_id = soi.product_id
LEFT JOIN inventory_stock_summary iss
    ON iss.item_id = p.product_id
    AND iss.sku = p.sku
WHERE so.order_no = 'ORD-002'
  AND COALESCE(iss.current_stock, 0) < soi.quantity
  AND NOT EXISTS (
      SELECT 1
      FROM stock_shortage_alerts a
      WHERE a.order_id = so.order_id
        AND a.product_id = p.product_id
  );

SELECT
    a.alert_id,
    so.order_no,
    p.product_name,
    a.requested_quantity,
    a.available_quantity,
    a.shortage_quantity,
    a.alert_status,
    a.created_at
FROM stock_shortage_alerts a
JOIN sales_orders so
    ON so.order_id = a.order_id
JOIN products p
    ON p.product_id = a.product_id
WHERE so.order_no = 'ORD-002';


CREATE VIEW sales_register AS
SELECT
    si.invoice_no,
    si.invoice_date,
    so.order_no,
    c.customer_name,
    c.customer_type,
    c.state AS customer_state,
    si.taxable_amount,
    si.cgst_amount,
    si.sgst_amount,
    si.igst_amount,
    si.total_amount,
    ips.amount_paid,
    ips.outstanding_amount,
    ips.payment_status,
    si.status AS invoice_status
FROM sales_invoices si
JOIN sales_orders so
    ON so.order_id = si.order_id
JOIN customers c
    ON c.customer_id = so.customer_id
LEFT JOIN invoice_payment_summary ips
    ON ips.invoice_id = si.invoice_id;


SELECT *
FROM sales_register
ORDER BY invoice_date DESC;

CREATE VIEW gst_sales_report AS
SELECT
    invoice_no,
    invoice_date,
    customer_name,
    customer_state,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount,
    total_amount
FROM sales_register
WHERE invoice_status = 'issued';

SELECT *
FROM gst_sales_report
ORDER BY invoice_date DESC;


CREATE VIEW stock_summary_report AS
SELECT
    item_id,
    item_name,
    sku,
    unit,
    current_stock,
    CASE
        WHEN current_stock <= 0 THEN 'OUT OF STOCK'
        WHEN current_stock <= 10 THEN 'LOW STOCK'
        ELSE 'AVAILABLE'
    END AS stock_status
FROM inventory_stock_summary;


SELECT *
FROM stock_summary_report
ORDER BY item_name;

CREATE VIEW stock_ledger_report AS
SELECT
    sl.ledger_id,
    COALESCE(rm.material_name, p.product_name) AS item_name,
    COALESCE(rm.sku, p.sku) AS sku,
    sl.movement_type,
    sl.direction,
    sl.quantity,
    sl.unit_cost,
    sl.quantity * sl.unit_cost AS movement_value,
    sl.reference,
    sl.notes,
    sl.created_at
FROM stock_ledger sl
LEFT JOIN raw_materials rm
    ON rm.material_id = sl.material_id
LEFT JOIN products p
    ON p.product_id = sl.product_id;



SELECT *
FROM stock_ledger_report
ORDER BY ledger_id;

CREATE VIEW production_variance_report AS
SELECT
    pr.production_no,
    pr.production_date,
    p.product_name,
    pr.planned_output,
    pr.actual_good_output,
    prm.material_id,
    rm.material_name,
    prm.standard_quantity,
    prm.actual_quantity,
    prm.damaged_quantity,
    prm.actual_quantity - prm.standard_quantity AS quantity_variance,
    CASE
        WHEN prm.actual_quantity > prm.standard_quantity
            THEN 'EXCESS CONSUMPTION'
        WHEN prm.actual_quantity < prm.standard_quantity
            THEN 'LOWER CONSUMPTION'
        ELSE 'ON STANDARD'
    END AS variance_status
FROM production_runs pr
JOIN bom b
    ON b.bom_id = pr.bom_id
JOIN products p
    ON p.product_id = b.product_id
JOIN production_run_materials prm
    ON prm.production_id = pr.production_id
JOIN raw_materials rm
    ON rm.material_id = prm.material_id;

CREATE VIEW production_variance_report AS
SELECT
    pr.production_no,
    pr.production_date,
    p.product_name,
    pr.planned_output,
    pr.actual_good_output,
    rm.material_name,
    prm.standard_quantity,
    prm.actual_quantity,
    prm.damaged_quantity,
    prm.actual_quantity + prm.damaged_quantity
        AS total_consumed,
    (prm.actual_quantity + prm.damaged_quantity)
        - prm.standard_quantity AS quantity_variance,
    CASE
        WHEN (prm.actual_quantity + prm.damaged_quantity)
             > prm.standard_quantity
            THEN 'EXCESS CONSUMPTION'
        WHEN (prm.actual_quantity + prm.damaged_quantity)
             < prm.standard_quantity
            THEN 'LOWER CONSUMPTION'
        ELSE 'ON STANDARD'
    END AS variance_status
FROM production_runs pr
JOIN bom b
    ON b.bom_id = pr.bom_id
JOIN products p
    ON p.product_id = b.product_id
JOIN production_run_materials prm
    ON prm.production_id = pr.production_id
JOIN raw_materials rm
    ON rm.material_id = prm.material_id;

SELECT *
FROM production_variance_report
ORDER BY production_no, material_name;

CREATE VIEW outstanding_payments_report AS
SELECT
    invoice_no,
    order_no,
    customer_name,
    invoice_amount,
    amount_paid,
    outstanding_amount,
    payment_status
FROM invoice_payment_summary
WHERE outstanding_amount > 0;

SELECT *
FROM outstanding_payments_report
ORDER BY outstanding_amount DESC;

SELECT
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
      'bom',
      'bom_items',
      'production_runs',
      'production_run_materials',
      'raw_materials',
      'products'
  )
ORDER BY table_name, ordinal_position;


SELECT
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name IN (
    'stock_ledger',
    'production_runs',
    'production_run_materials'
)
ORDER BY table_name, ordinal_position;

SELECT
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name IN (
    'production_runs',
    'production_run_materials',
    'stock_ledger'
)
ORDER BY table_name, ordinal_position;

SELECT
    item_name,
    sku,
    unit,
    current_stock
FROM inventory_stock_summary
ORDER BY item_name;

SELECT
    conname,
    pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'stock_ledger'::regclass;

SELECT
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name = 'raw_materials'
ORDER BY ordinal_position;

SELECT *
FROM production_runs
ORDER BY production_id DESC
LIMIT 1;

SELECT
    pr.production_no,
    rm.material_name,
    prm.standard_quantity,
    prm.actual_quantity,
    prm.damaged_quantity,
    prm.unit_cost
FROM production_runs pr
JOIN production_run_materials prm
    ON pr.production_id = prm.production_id
JOIN raw_materials rm
    ON rm.material_id = prm.material_id
WHERE pr.production_id = (
    SELECT MAX(production_id)
    FROM production_runs
)
ORDER BY rm.material_name;

SELECT
    item_name,
    sku,
    unit,
    current_stock
FROM inventory_stock_summary
ORDER BY item_name;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

CREATE TABLE audit_logs (
    audit_id SERIAL PRIMARY KEY,
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id INTEGER,
    details TEXT,
    performed_by INTEGER REFERENCES users(user_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

SELECT *
FROM audit_logs
ORDER BY audit_id DESC;

INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'PRODUCTION_COMPLETED',
    'production_runs',
    production_id,
    'Production ' || production_no ||
    ' completed. Planned: ' || planned_output ||
    ', Good output: ' || actual_good_output ||
    ', Labor: ' || labor_cost ||
    ', Overhead: ' || overhead_cost
FROM production_runs pr
WHERE NOT EXISTS (
    SELECT 1
    FROM audit_logs al
    WHERE al.table_name = 'production_runs'
      AND al.record_id = pr.production_id
      AND al.action = 'PRODUCTION_COMPLETED'
);

SELECT *
FROM audit_logs
ORDER BY audit_id DESC;

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'purchases'
ORDER BY ordinal_position;

INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'PURCHASE_RECORDED',
    'purchases',
    purchase_id,
    'Purchase ' || purchase_no ||
    ', Supplier invoice: ' || COALESCE(supplier_invoice_no, 'N/A') ||
    ', Status: ' || COALESCE(status, 'N/A')
FROM purchases p
WHERE NOT EXISTS (
    SELECT 1
    FROM audit_logs al
    WHERE al.table_name = 'purchases'
      AND al.record_id = p.purchase_id
      AND al.action = 'PURCHASE_RECORDED'
);

SELECT action, table_name, record_id, details, created_at
FROM audit_logs
ORDER BY audit_id DESC;

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'sales_orders'
ORDER BY ordinal_position;

INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'SALES_ORDER_CREATED',
    'sales_orders',
    order_id,
    'Sales order ' || order_no ||
    ', Status: ' || COALESCE(status, 'N/A')
FROM sales_orders s
WHERE NOT EXISTS (
    SELECT 1
    FROM audit_logs al
    WHERE al.table_name = 'sales_orders'
      AND al.record_id = s.order_id
      AND al.action = 'SALES_ORDER_CREATED'
);

SELECT action, table_name, record_id, details
FROM audit_logs
ORDER BY audit_id DESC;

SELECT table_name, column_name
FROM information_schema.columns
WHERE table_name IN (
    'sales_invoices',
    'dispatches',
    'customer_payments'
)
ORDER BY table_name, ordinal_position;

1. SALES INVOICES
INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'INVOICE_CREATED',
    'sales_invoices',
    invoice_id,
    'Invoice ' || invoice_no ||
    ', Total: ' || total_amount ||
    ', Status: ' || COALESCE(status, 'N/A')
FROM sales_invoices i
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs a
    WHERE a.table_name = 'sales_invoices'
      AND a.record_id = i.invoice_id
      AND a.action = 'INVOICE_CREATED'
);

-- 2. DISPATCHES
INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'DISPATCH_RECORDED',
    'dispatches',
    dispatch_id,
    'Dispatch ' || dispatch_no ||
    ', Status: ' || COALESCE(status, 'N/A')
FROM dispatches d
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs a
    WHERE a.table_name = 'dispatches'
      AND a.record_id = d.dispatch_id
      AND a.action = 'DISPATCH_RECORDED'
);

-- 3. PAYMENTS
INSERT INTO audit_logs
(action, table_name, record_id, details)
SELECT
    'PAYMENT_RECEIVED',
    'customer_payments',
    payment_id,
    'Payment ' || payment_no ||
    ', Amount: ' || amount ||
    ', Method: ' || COALESCE(payment_method, 'N/A')
FROM customer_payments p
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs a
    WHERE a.table_name = 'customer_payments'
      AND a.record_id = p.payment_id
      AND a.action = 'PAYMENT_RECEIVED'
);

SELECT
    action,
    table_name,
    record_id,
    details,
    created_at
FROM audit_logs
ORDER BY audit_id DESC;

SELECT *
FROM inventory_stock_summary
WHERE current_stock < 0;
SELECT *
FROM outstanding_payments_report;

SELECT
    invoice_no,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount,
    total_amount
FROM sales_invoices
ORDER BY invoice_id;

SELECT invoice_no
FROM sales_invoices
WHERE ROUND(
    taxable_amount + cgst_amount + sgst_amount + igst_amount,
    2
) <> ROUND(total_amount, 2);

SELECT
    d.dispatch_no,
    so.order_no,
    c.customer_name,
    di.product_id,
    di.quantity AS dispatched_quantity,
    so.status AS order_status
FROM dispatches d
JOIN sales_orders so ON d.order_id = so.order_id
JOIN customers c ON so.customer_id = c.customer_id
JOIN dispatch_items di ON d.dispatch_id = di.dispatch_id
ORDER BY d.dispatch_id;  //wrong

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'dispatch_items'
ORDER BY ordinal_position;

SELECT
    d.dispatch_no,
    so.order_no,
    c.customer_name,
    soi.product_id,
    soi.quantity AS ordered_quantity,
    di.quantity_dispatched,
    so.status AS order_status
FROM dispatches d
JOIN sales_orders so
    ON d.order_id = so.order_id
JOIN customers c
    ON so.customer_id = c.customer_id
JOIN dispatch_items di
    ON d.dispatch_id = di.dispatch_id
JOIN sales_order_items soi
    ON di.order_item_id = soi.order_item_id
ORDER BY d.dispatch_id;

SELECT
    si.invoice_no,
    si.total_amount,
    COALESCE(SUM(cp.amount), 0) AS total_paid,
    si.total_amount - COALESCE(SUM(cp.amount), 0) AS balance
FROM sales_invoices si
LEFT JOIN customer_payments cp
    ON si.invoice_id = cp.invoice_id
GROUP BY si.invoice_id, si.invoice_no, si.total_amount
ORDER BY si.invoice_id;