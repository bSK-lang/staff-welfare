const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { requirePermission } = require('../middleware/permissions.js');
const { validate } = require('../middleware/validate.js');
const { contributionCreateSchema, idParamSchema } = require('../schemas/index.js');

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files are allowed'));
    }
  }
});

// GET /api/contributions/:userId  - get all contributions for a user
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const contributions = await db.all(`
      SELECT mc.*, u.staff_school_id, 
             recorder.staff_number as recorded_by_staff
      FROM monthly_contributions mc
      LEFT JOIN profiles u ON u.user_id = mc.user_id
      LEFT JOIN users recorder ON recorder.id = mc.recorded_by
      WHERE mc.user_id = ?
      ORDER BY mc.month DESC
    `, [userId]);

    const total = contributions.reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0);

    res.json({ contributions, total });
  } catch (err) {
    console.error('Contributions fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/contributions - admin adds a contribution
router.post('/', authenticateToken, requireAdmin, requirePermission('record_contributions'), validate(contributionCreateSchema), async (req, res) => {
  const db = getDb();
  const { user_id, amount, month, notes } = req.body;

  try {
    // Check user exists
    const user = await db.get('SELECT id, role FROM users WHERE id = ?', [user_id]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Guard against duplicate contributions for the same user + month
    const duplicate = await db.get(
      'SELECT id FROM monthly_contributions WHERE user_id = ? AND month = ?',
      [user_id, month]
    );
    if (duplicate) {
      return res.status(409).json({
        error: `A contribution for ${month} already exists for this staff member. Delete it first or edit the existing record.`
      });
    }

    const result = await db.run(`
      INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by)
      VALUES (?, ?, ?, ?, ?)
    `, [user_id, parseFloat(amount), month, notes || null, req.user.id]);

    res.status(201).json({ 
      id: result.lastInsertRowid || result.lastID, 
      message: 'Contribution recorded successfully' 
    });
  } catch (err) {
    console.error('Contribution recording error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/contributions/:id - admin edits a contribution
router.put('/:id', authenticateToken, requireAdmin, requirePermission('record_contributions'), async (req, res) => {
  const db = getDb();
  const { amount, month, notes } = req.body;
  const id = parseInt(req.params.id);

  if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'A valid amount is required' });
  }
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: 'A valid month (YYYY-MM) is required' });
  }

  try {
    // Check the record exists
    const existing = await db.get('SELECT id, user_id FROM monthly_contributions WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Contribution not found' });

    // Guard against duplicate for same user + month (excluding this record)
    const duplicate = await db.get(
      'SELECT id FROM monthly_contributions WHERE user_id = ? AND month = ? AND id != ?',
      [existing.user_id, month, id]
    );
    if (duplicate) {
      return res.status(409).json({ error: `A contribution for ${month} already exists for this staff member.` });
    }

    await db.run(
      'UPDATE monthly_contributions SET amount = ?, month = ?, notes = ? WHERE id = ?',
      [parseFloat(amount), month, notes || null, id]
    );
    res.json({ message: 'Contribution updated successfully' });
  } catch (err) {
    console.error('Contribution update error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/contributions/:id - admin removes a contribution
router.delete('/:id', authenticateToken, requireAdmin, requirePermission('record_contributions'), validate(idParamSchema, 'params'), async (req, res) => {
  const db = getDb();
  try {
    // Check existence first — Neon/Postgres rowCount is unreliable for DELETE
    const existing = await db.prepare(
      'SELECT id FROM monthly_contributions WHERE id = ?'
    ).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found' });

    await db.run('DELETE FROM monthly_contributions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Contribution deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/contributions/bulk-upload - admin uploads contributions via Excel
router.post('/bulk-upload', authenticateToken, requireAdmin, requirePermission('record_contributions'), upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const db = getDb();
  const results = {
    total: 0,
    successful: 0,
    failed: 0,
    errors: []
  };

  try {
    // Parse Excel file
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty or invalid' });
    }

    results.total = data.length;

    // Process each row
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2; // Excel row (accounting for header)

      try {
        // Extract and validate fields
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const month = String(row['Month (YYYY-MM)'] || row['Month'] || row['month'] || '').trim();
        const amount = parseFloat(row['Amount'] || row['amount'] || 0);
        const notes = String(row['Notes'] || row['notes'] || '').trim();

        // Validate required fields
        if (!staff_id) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Staff ID is required'
          });
          continue;
        }

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Invalid month format (must be YYYY-MM)'
          });
          continue;
        }

        if (!amount || amount <= 0) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Invalid amount (must be greater than 0)'
          });
          continue;
        }

        // Find user by staff_school_id (Staff ID) - join with profiles table
        const user = await db.get(`
          SELECT u.id 
          FROM users u 
          JOIN profiles p ON p.user_id = u.id 
          WHERE p.staff_school_id = ? AND u.role = ?
        `, [staff_id, 'staff']);
        
        if (!user) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: `Staff ID "${staff_id}" not found`
          });
          continue;
        }

        // Check if contribution already exists for this user and month
        const existing = await db.get('SELECT id FROM monthly_contributions WHERE user_id = ? AND month = ?', [user.id, month]);
        
        if (existing) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: `Contribution already exists for ${month}`
          });
          continue;
        }

        // Insert contribution
        await db.run(`
          INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by)
          VALUES (?, ?, ?, ?, ?)
        `, [user.id, amount, month, notes || null, req.user.id]);

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({
          row: rowNumber,
          error: err.message
        });
      }
    }

    res.json({
      message: `Bulk upload completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Bulk upload error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
