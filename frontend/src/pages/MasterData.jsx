
import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";
import "./MasterData.css";
const API = "https://order-to-audit-api.onrender.com/api/masters";


const configs = {
    Products: {
        endpoint: "products",
        id: "product_id",
        fields: [
            ["product_name", "Product Name"],
            ["sku", "SKU"],
            ["hsn_code", "HSN Code"],
            ["pack_size", "Pack Size"],
            ["pack_unit", "Pack Unit"],
            ["selling_price", "Selling Price"],
            ["gst_rate", "GST Rate"]
        ]
    },
    Customers: {
        endpoint: "customers",
        id: "customer_id",
        fields: [
            ["customer_name", "Customer Name"],
            ["customer_type", "Customer Type"],
            ["phone", "Phone"],
            ["email", "Email"],
            ["address", "Address"],
            ["state", "State"],
            ["gstin", "GSTIN"]
        ]
    },
    "Raw Materials": {
        endpoint: "raw-materials",
        id: "material_id",
        fields: [
            ["material_name", "Material Name"],
            ["sku", "SKU"],
            ["base_unit", "Base Unit"],
            ["reorder_level", "Reorder Level"]
        ]
    }
};

export default function MasterData({ activePage }) {
    const [records, setRecords] = useState([]);
    const [form, setForm] = useState({});
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const config = configs[activePage];

    const loadRecords = async () => {
        setLoading(true);
        setError("");

        try {
            const response = await apiFetch(`${API}/${config.endpoint}`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to load records");
            }

            setRecords(result.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (config) {
            setForm({});
            setEditingId(null);
            setMessage("");
            loadRecords();
        }
    }, [activePage]);

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setMessage("");

        try {
            const url = editingId
                ? `${API}/${config.endpoint}/${editingId}`
                : `${API}/${config.endpoint}`;

            const response = await apiFetch(url, {
                method: editingId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(form)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Operation failed");
            }

            setMessage(editingId ? "Record updated successfully" : "Record added successfully");
            setForm({});
            setEditingId(null);
            loadRecords();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleEdit = (record) => {
        setEditingId(record[config.id]);

        const values = {};
        config.fields.forEach(([field]) => {
            values[field] = record[field] ?? "";
        });

        if (record.is_active !== undefined) {
            values.is_active = record.is_active;
        }

        setForm(values);
        setMessage("");
        setError("");
    };

    if (activePage === "BOM") {
        return <BOMMaster />;
    }

    return (
        <div className="master-data">
            <h2>{activePage} Master</h2>

            <form onSubmit={handleSubmit} className="master-form">
                <h3>{editingId ? "Edit Record" : "Add New Record"}</h3>

                {config.fields.map(([field, label]) => (
                    <div key={field} className="form-group">
                        <label>{label}</label>

                        {field === "customer_type" ? (
                            <select
                                name={field}
                                value={form[field] || ""}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Type</option>
                                {["retailer", "distributor", "wholesaler", "other"].map(v => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        ) : field === "base_unit" ? (
                            <select
                                name={field}
                                value={form[field] || ""}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Unit</option>
                                {["kg", "litre", "pcs"].map(v => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        ) : (
                            <input
                                name={field}
                                type={
                                    ["pack_size", "selling_price", "gst_rate", "reorder_level"].includes(field)
                                        ? "number"
                                        : "text"
                                }
                                step="any"
                                value={form[field] || ""}
                                onChange={handleChange}
                                required={!["hsn_code", "phone", "email", "address", "gstin"].includes(field)}
                            />
                        )}
                    </div>
                ))}

                {editingId !== null && (
                    <label>
                        <input
                            type="checkbox"
                            checked={form.is_active !== false}
                            onChange={(e) =>
                                setForm({ ...form, is_active: e.target.checked })
                            }
                        />
                        Active
                    </label>
                )}

                <button type="submit">
                    {editingId ? "Update" : "Add"}
                </button>

                {editingId !== null && (
                    <button
                        type="button"
                        onClick={() => {
                            setEditingId(null);
                            setForm({});
                        }}
                    >
                        Cancel
                    </button>
                )}
            </form>

            {error && <p className="error">{error}</p>}
            {message && <p className="success">{message}</p>}

            <h3>Existing {activePage}</h3>

            {loading ? (
                <p>Loading...</p>
            ) : (
                <table>
                    <thead>
                        <tr>
                            {config.fields.map(([field, label]) => (
                                <th key={field}>{label}</th>
                            ))}
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>
                        {records.map(record => (
                            <tr key={record[config.id]}>
                                {config.fields.map(([field]) => (
                                    <td key={field}>{record[field]}</td>
                                ))}
                                <td>
                                    <button onClick={() => handleEdit(record)}>
                                        Edit
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {records.length === 0 && (
                            <tr>
                                <td colSpan={config.fields.length + 1}>
                                    No records found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}
        </div>
    );
}

// BOM master component
function BOMMaster() {
    const [boms, setBoms] = useState([]);
    const [products, setProducts] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [form, setForm] = useState({
        product_id: "",
        bom_name: "",
        standard_output: "",
        version: 1,
        items: [{ material_id: "", quantity_required: "", unit: "" }]
    });
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [editingId, setEditingId] = useState(null);

    const loadData = async () => {
        try {
            const [b, p, m] = await Promise.all([
                apiFetch(`${API}/bom`),
                apiFetch(`${API}/products`),
                apiFetch(`${API}/raw-materials`)
            ]);

            const [bomData, productData, materialData] = await Promise.all([
                b.json(), p.json(), m.json()
            ]);

            if (!b.ok || !p.ok || !m.ok) {
                throw new Error("Failed to load BOM master data");
            }

            setBoms(bomData.data || []);
            setProducts(productData.data || []);
            setMaterials(materialData.data || []);
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const changeItem = (index, field, value) => {
        const items = [...form.items];
        items[index][field] = value;

        if (field === "material_id") {
            const material = materials.find(
                m => String(m.material_id) === value
            );
            items[index].unit = material?.base_unit || "";
        }

        setForm({ ...form, items });
    };

    const addItem = () => {
        setForm({
            ...form,
            items: [
                ...form.items,
                { material_id: "", quantity_required: "", unit: "" }
            ]
        });
    };
    const handleEditBOM = async (id) => {
    try {
        const response = await apiFetch(`${API}/bom/${id}`);
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to load BOM");
        }

        const bom = result.data;

        setForm({
            product_id: bom.product_id,
            bom_name: bom.bom_name,
            standard_output: bom.standard_output,
            version: bom.version,
            is_active: bom.is_active,
            items: bom.items.map(item => ({
                material_id: String(item.material_id),
                quantity_required: item.quantity_required,
                unit: item.unit
            }))
        });

        setEditingId(id);
        setMessage("");
        setError("");
    } catch (err) {
        setError(err.message);
    }
};
    const submitBOM = async (e) => {
        e.preventDefault();
        setError("");
        setMessage("");

        try {
            const response = await apiFetch(
    editingId ? `${API}/bom/${editingId}` : `${API}/bom`,
    {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
    }
);

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "BOM creation failed");
            }
setMessage(
    editingId
        ? "BOM updated successfully"
        : "BOM created successfully"
);

setEditingId(null);
            
            setForm({
                product_id: "",
                bom_name: "",
                standard_output: "",
                version: 1,
                items: [{ material_id: "", quantity_required: "", unit: "" }]
            });

            loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="master-data">
            <h2>BOM Master</h2>

            <form onSubmit={submitBOM} className="master-form">
                <h3>Create Bill of Materials</h3>

                <label>Product</label>
                <select
                    value={form.product_id}
                    onChange={e => setForm({ ...form, product_id: e.target.value })}
                    required
                >
                    <option value="">Select Product</option>
                    {products.map(p => (
                        <option key={p.product_id} value={p.product_id}>
                            {p.product_name}
                        </option>
                    ))}
                </select>

                <label>BOM Name</label>
                <input
                    value={form.bom_name}
                    onChange={e => setForm({ ...form, bom_name: e.target.value })}
                    required
                />

                <label>Standard Output</label>
                <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={form.standard_output}
                    onChange={e => setForm({ ...form, standard_output: e.target.value })}
                    required
                />

                <label>Version</label>
                <input
                    type="number"
                    min="1"
                    value={form.version}
                    onChange={e => setForm({ ...form, version: e.target.value })}
                    required
                />

                <h3>Required Materials</h3>

                {form.items.map((item, index) => (
                    <div key={index} className="bom-item">
                        <select
                            value={item.material_id}
                            onChange={e => changeItem(index, "material_id", e.target.value)}
                            required
                        >
                            <option value="">Select Material</option>
                            {materials.map(m => (
                                <option key={m.material_id} value={m.material_id}>
                                    {m.material_name}
                                </option>
                            ))}
                        </select>

                        <input
                            type="number"
                            step="any"
                            min="0.0001"
                            placeholder="Quantity required"
                            value={item.quantity_required}
                            onChange={e => changeItem(index, "quantity_required", e.target.value)}
                            required
                        />

                        <span>{item.unit}</span>
                    </div>
                ))}

                <button type="button" onClick={addItem}>
                    Add Material
                </button>

                <button type="submit">Save BOM</button>
            </form>

            {error && <p className="error">{error}</p>}
            {message && <p className="success">{message}</p>}

            <h3>Existing BOMs</h3>

            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>BOM Name</th>
                        <th>Standard Output</th>
                        <th>Version</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {boms.map(b => (
                        <tr key={b.bom_id}>
                            <td>{b.product_name}</td>
                            <td>{b.bom_name}</td>
                            <td>{b.standard_output}</td>
                            <td>{b.version}</td>
                            <td>{b.is_active ? "Active" : "Inactive"}</td>
                            <td>
    <button onClick={() => handleEditBOM(b.bom_id)}>
        Edit
    </button>
</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
