async function logAudit(
    client,
    action,
    tableName,
    recordId,
    details,
    performedBy = null
) {
    await client.query(
        `INSERT INTO audit_logs
        (action, table_name, record_id, details, performed_by)
        VALUES ($1, $2, $3, $4, $5)`,
        [action, tableName, recordId, details, performedBy]
    );
}

module.exports = { logAudit };