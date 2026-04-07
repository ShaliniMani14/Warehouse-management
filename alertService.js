// purchaseOrders.js
const poRouter = require('express').Router();
const db = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

poRouter.get('/', authenticate, async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (status) { where += ' AND po.status = ?'; params.push(status); }
  const [rows] = await db.query(`
    SELECT po.*, s.name as supplier_name, w.name as warehouse_name,
      u.name as ordered_by_name, COUNT(poi.id) as item_count
    FROM purchase_orders po
    LEFT JOIN suppliers s ON po.supplier_id = s.id
    LEFT JOIN warehouses w ON po.warehouse_id = w.id
    LEFT JOIN users u ON po.ordered_by = u.id
    LEFT JOIN purchase_order_items poi ON po.id = poi.po_id
    ${where} GROUP BY po.id ORDER BY po.created_at DESC LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), (parseInt(page)-1)*parseInt(limit)]);
  res.json(rows);
});

poRouter.get('/:id', authenticate, async (req, res) => {
  const [[po]] = await db.query(`
    SELECT po.*, s.name as supplier_name, w.name as warehouse_name
    FROM purchase_orders po
    LEFT JOIN suppliers s ON po.supplier_id = s.id
    LEFT JOIN warehouses w ON po.warehouse_id = w.id
    WHERE po.id = ?
  `, [req.params.id]);
  if (!po) return res.status(404).json({ error: 'Not found' });
  const [items] = await db.query(`
    SELECT poi.*, p.name as product_name, p.sku FROM purchase_order_items poi
    JOIN products p ON poi.product_id = p.id WHERE poi.po_id = ?
  `, [req.params.id]);
  res.json({ ...po, items });
});

poRouter.post('/', authenticate, authorize('admin', 'manager'), async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { supplier_id, warehouse_id, items, notes, expected_date } = req.body;
    const po_number = `PO-${Date.now()}`;
    const total = items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
    const [po] = await conn.query(
      `INSERT INTO purchase_orders (po_number, supplier_id, warehouse_id, total_amount, notes, expected_date, ordered_by, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [po_number, supplier_id, warehouse_id, total, notes, expected_date, req.user.id]
    );
    for (const item of items) {
      await conn.query(
        'INSERT INTO purchase_order_items (po_id, product_id, quantity_ordered, unit_price) VALUES (?, ?, ?, ?)',
        [po.insertId, item.product_id, item.quantity, item.unit_price]
      );
    }
    await conn.commit();
    res.status(201).json({ id: po.insertId, po_number });
  } catch (err) { await conn.rollback(); res.status(500).json({ error: err.message }); }
  finally { conn.release(); }
});

poRouter.patch('/:id/status', authenticate, authorize('admin', 'manager'), async (req, res) => {
  const { status } = req.body;
  const updates = { status };
  if (status === 'approved') updates.approved_by = req.user.id;
  if (status === 'received') updates.received_date = new Date();
  await db.query('UPDATE purchase_orders SET ? WHERE id = ?', [updates, req.params.id]);

  // If received, update inventory
  if (status === 'received') {
    const [[po]] = await db.query('SELECT warehouse_id FROM purchase_orders WHERE id = ?', [req.params.id]);
    const [items] = await db.query('SELECT * FROM purchase_order_items WHERE po_id = ?', [req.params.id]);
    for (const item of items) {
      await db.query(
        'UPDATE inventory SET quantity = quantity + ? WHERE product_id = ? AND warehouse_id = ?',
        [item.quantity_ordered, item.product_id, po.warehouse_id]
      );
      const [[inv]] = await db.query('SELECT quantity FROM inventory WHERE product_id=? AND warehouse_id=?', [item.product_id, po.warehouse_id]);
      await db.query(
        `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, quantity_before, quantity_after, reference_no, performed_by)
         VALUES (?, ?, 'in', ?, ?, ?, ?, ?)`,
        [item.product_id, po.warehouse_id, item.quantity_ordered, (inv?.quantity || 0) - item.quantity_ordered, inv?.quantity || 0, `PO-${req.params.id}`, req.user.id]
      );
    }
  }
  res.json({ message: 'Status updated' });
});

module.exports = poRouter;
