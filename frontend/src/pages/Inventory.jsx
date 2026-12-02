function Inventory({ stock, loading, error }) {
  return (
    <div className="page-section">
      <div className="section-heading">
        <div>
          <h2>Inventory Overview</h2>
          <p>Monitor raw materials and finished goods stock.</p>
        </div>
      </div>

      {loading && <p>Loading inventory...</p>}

      {error && <p className="error-message">{error}</p>}

      {!loading && !error && (
        <div className="placeholder-card">
          <div className="inventory-table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>SKU</th>
                  <th>Current Stock</th>
                  <th>Unit</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {stock.map((item) => (
                  <tr key={item.item_id}>
                    <td>{item.item_name}</td>
                    <td>{item.sku}</td>
                    <td>
                      {Number(item.current_stock).toLocaleString()}
                    </td>
                    <td>{item.unit}</td>
                    <td>
                      <span
                        className={`stock-badge ${
                          item.stock_status === "LOW STOCK"
                            ? "low-stock"
                            : "available"
                        }`}
                      >
                        {item.stock_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Inventory;