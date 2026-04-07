const router = require('express').Router();
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

// Dashboard KPIs
router.get('/dashboard', authenticate, async (req, res) => {
  try {
    const [[invStats]] = await db.query(`
      SELECT 
        COUNT(DISTINCT i.product_id) as total_products,
        COALESCE(SUM(i.quantity * p.cost_price), 0) as inventory_value,
        SUM(CASE WHEN i.quantity = 0 THEN 1 ELSE 0 END) as out_of_stock_count,
        SUM(CASE WHEN i.quantity > 0 AND i.quantity <= i.reorder_point THEN 1 ELSE 0 END) as low_stock_count
      FROM inventory i JOIN products p ON i.product_id = p.id WHERE p.is_active = 1
    `);

    const [[movStats]] = await db.query(`
      SELECT 
        SUM(CASE WHEN movement_type='in' THEN quantity ELSE 0 END) as total_in,
        SUM(CASE WHEN movement_type='out' THEN quantity ELSE 0 END) as total_out
      FROM stock_movements WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    `);

    const [[alertStats]] = await db.query(`
      SELECT COUNT(*) as unread_alerts FROM alerts WHERE is_read = 0 AND is_resolved = 0
    `);

    const [[poStats]] = await db.query(`
      SELECT COUNT(*) as pending_orders FROM purchase_orders WHERE status IN ('pending','approved')
    `);

    res.json({
      ...invStats,
      ...movStats,
      ...alertStats,
      ...poStats
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Stock movements over time (last 30 days)
router.get('/movements-trend', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        DATE(created_at) as date,
        SUM(CASE WHEN movement_type='in' THEN quantity ELSE 0 END) as stock_in,
        SUM(CASE WHEN movement_type='out' THEN quantity ELSE 0 END) as stock_out
      FROM stock_movements
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at) ORDER BY date
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Top products by movement
router.get('/top-products', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.name, p.sku,
        SUM(CASE WHEN sm.movement_type='out' THEN sm.quantity ELSE 0 END) as total_out,
        SUM(CASE WHEN sm.movement_type='in' THEN sm.quantity ELSE 0 END) as total_in
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      WHERE sm.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY p.id ORDER BY total_out DESC LIMIT 10
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Stock by category
router.get('/by-category', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT c.name as category, 
        COUNT(DISTINCT p.id) as product_count,
        COALESCE(SUM(i.quantity), 0) as total_stock,
        COALESCE(SUM(i.quantity * p.cost_price), 0) as total_value
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
      LEFT JOIN inventory i ON i.product_id = p.id
      GROUP BY c.id ORDER BY total_value DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Movement history with filters
router.get('/movements', authenticate, async (req, res) => {
  try {
    const { product_id, warehouse_id, movement_type, from_date, to_date, page = 1, limit = 50 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (product_id) { where += ' AND sm.product_id = ?'; params.push(product_id); }
    if (warehouse_id) { where += ' AND sm.warehouse_id = ?'; params.push(warehouse_id); }
    if (movement_type) { where += ' AND sm.movement_type = ?'; params.push(movement_type); }
    if (from_date) { where += ' AND sm.created_at >= ?'; params.push(from_date); }
    if (to_date) { where += ' AND sm.created_at <= ?'; params.push(to_date + ' 23:59:59'); }

    const [rows] = await db.query(`
      SELECT sm.*, p.name as product_name, p.sku, w.name as warehouse_name,
        u.name as performed_by_name
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      JOIN warehouses w ON sm.warehouse_id = w.id
      LEFT JOIN users u ON sm.performed_by = u.id
      ${where} ORDER BY sm.created_at DESC LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), (parseInt(page) - 1) * parseInt(limit)]);

    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
