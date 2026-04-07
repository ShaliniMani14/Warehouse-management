const router = require('express').Router();
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET all products
router.get('/', authenticate, async (req, res) => {
  try {
    const { search, category_id, supplier_id, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let where = 'WHERE p.is_active = 1';
    const params = [];
    if (search) { where += ' AND (p.name LIKE ? OR p.sku LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (category_id) { where += ' AND p.category_id = ?'; params.push(category_id); }
    if (supplier_id) { where += ' AND p.supplier_id = ?'; params.push(supplier_id); }

    const [rows] = await db.query(`
      SELECT p.*, c.name as category_name, s.name as supplier_name,
        COALESCE(SUM(i.quantity), 0) as total_stock,
        COALESCE(MIN(i.reorder_point), 10) as reorder_point
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN inventory i ON p.id = i.product_id
      ${where} GROUP BY p.id ORDER BY p.name LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), offset]);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM products p ${where}`, params
    );
    res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single product
router.get('/:id', authenticate, async (req, res) => {
  const [rows] = await db.query(`
    SELECT p.*, c.name as category_name, s.name as supplier_name,
      s.lead_time_days, s.contact_email as supplier_email
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN suppliers s ON p.supplier_id = s.id
    WHERE p.id = ?`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  res.json(rows[0]);
});

// CREATE product
router.post('/', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { sku, name, description, category_id, supplier_id, unit, cost_price, selling_price, weight_kg, barcode } = req.body;
    const [result] = await db.query(
      `INSERT INTO products (sku, name, description, category_id, supplier_id, unit, cost_price, selling_price, weight_kg, barcode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [sku, name, description, category_id, supplier_id, unit, cost_price, selling_price, weight_kg, barcode]
    );
    res.status(201).json({ id: result.insertId, message: 'Product created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// UPDATE product
router.put('/:id', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { name, description, category_id, supplier_id, unit, cost_price, selling_price, weight_kg } = req.body;
    await db.query(
      `UPDATE products SET name=?, description=?, category_id=?, supplier_id=?, unit=?, cost_price=?, selling_price=?, weight_kg=? WHERE id=?`,
      [name, description, category_id, supplier_id, unit, cost_price, selling_price, weight_kg, req.params.id]
    );
    res.json({ message: 'Product updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE product (soft delete)
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
  res.json({ message: 'Product deactivated' });
});

// GET categories
router.get('/meta/categories', authenticate, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM categories ORDER BY name');
  res.json(rows);
});

module.exports = router;
