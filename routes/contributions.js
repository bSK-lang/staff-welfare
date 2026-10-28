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

// GET /api/contributions/reports/:batchId/download - download xlsx report for a batch
router.get('/reports/:batchId/download', authenticateToken, requireAdmin, requirePermission('record_contributions'), async (req, res) => {
  const batchId = parseInt(req.params.batchId);
  if (isNaN(batchId)) {
    return res.status(400).json({ error: 'Invalid batchId' });
  }

  const db = getDb();

  try {
    // Fetch batch record
    const batch = await db.get(
      'SELECT * FROM contribution_upload_batches WHERE id = ?',
      [batchId]
    );
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }

    // Fetch uploader — try admins first, fall back to users
    let uploaderName = 'Unknown';
    let uploaderEmail = '';
    const adminUser = await db.get(
      'SELECT full_name, email FROM admins WHERE id = ?',
      [batch.uploaded_by]
    );
    if (adminUser) {
      uploaderName = adminUser.full_name || adminUser.email || 'Unknown';
      uploaderEmail = adminUser.email || '';
    } else {
      const regularUser = await db.get(
        'SELECT email FROM users WHERE id = ?',
        [batch.uploaded_by]
      );
      if (regularUser) {
        uploaderEmail = regularUser.email || '';
        uploaderName = regularUser.email || 'Unknown';
      }
    }

    // Fetch failed rows
    const failedRows = await db.all(
      'SELECT * FROM contribution_upload_batch_errors WHERE batch_id = ? ORDER BY row_number',
      [batchId]
    );

    // Fetch successful rows
    const successfulRows = await db.all(`
      SELECT mc.id, mc.month, mc.amount, mc.notes, mc.upload_batch_id,
             u.email, p.staff_school_id
      FROM monthly_contributions mc
      LEFT JOIN users u ON u.id = mc.user_id
      LEFT JOIN profiles p ON p.user_id = mc.user_id
      WHERE mc.upload_batch_id = ?
      ORDER BY mc.id
    `, [batchId]);

    // Build workbook
    const wb = xlsx.utils.book_new();

    // Sheet 1: Summary
    const summaryData = [
      ['Field', 'Value'],
      ['Batch ID', batch.id],
      ['Filename', batch.filename || ''],
      ['Upload Date/Time', batch.created_at || batch.uploaded_at || ''],
      ['Uploaded By', uploaderName],
      ['Uploader Email', uploaderEmail],
      ['Total Rows', batch.total_rows || 0],
      ['Successful Rows', batch.successful_rows || 0],
      ['Failed Rows', batch.failed_rows || 0],
      ['Total Amount Allocated', batch.total_amount_allocated || 0]
    ];
    const summarySheet = xlsx.utils.aoa_to_sheet(summaryData);
    xlsx.utils.book_append_sheet(wb, summarySheet, 'Summary');

    // Sheet 2: Failed Records
    let failedData;
    if (failedRows.length === 0) {
      failedData = [['No failed records']];
    } else {
      failedData = [
        ['Row Number', 'Welfare ID', 'Amount Input', 'Error Reason']
      ];
      for (const r of failedRows) {
        failedData.push([
          r.row_number,
          r.welfare_id || '',
          r.amount_input || '',
          r.error_reason || ''
        ]);
      }
    }
    const failedSheet = xlsx.utils.aoa_to_sheet(failedData);
    xlsx.utils.book_append_sheet(wb, failedSheet, 'Failed Records');

    // Write to buffer and send
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=upload-report-${batchId}.xlsx`);
    res.send(buffer);
  } catch (err) {
    console.error('Report download error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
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

    // Create batch record before processing
    const batchResult = await db.run(
      'INSERT INTO contribution_upload_batches (uploaded_by, filename) VALUES (?, ?)',
      [req.user.id, req.file.originalname]
    );
    const batchId = batchResult.lastInsertRowid;

    results.total = data.length;
    let totalAmountAllocated = 0;

    // Process each row
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2; // Excel row (accounting for header)

      // Capture raw values as strings BEFORE any validation
      const rawStaffId = String(row['Staff ID'] || row['staff_id'] || '').trim();
      const rawAmount = String(row['Amount'] || row['amount'] || '').trim();

      try {
        // Extract and validate fields
        const staff_id = rawStaffId;
        const month = String(row['Month (YYYY-MM)'] || row['Month'] || row['month'] || '').trim();
        const amount = parseFloat(rawAmount || 0);
        const notes = String(row['Notes'] || row['notes'] || '').trim();

        // Validate required fields
        if (!staff_id) {
          results.failed++;
          const reason = 'Staff ID is required';
          results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
          await db.run(
            'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
            [batchId, rowNumber, rawStaffId, rawAmount, reason]
          );
          continue;
        }

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
          results.failed++;
          const reason = 'Invalid month format (must be YYYY-MM)';
          results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
          await db.run(
            'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
            [batchId, rowNumber, rawStaffId, rawAmount, reason]
          );
          continue;
        }

        if (!amount || amount <= 0) {
          results.failed++;
          const reason = 'Invalid amount (must be greater than 0)';
          results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
          await db.run(
            'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
            [batchId, rowNumber, rawStaffId, rawAmount, reason]
          );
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
          const reason = `Staff ID "${staff_id}" not found`;
          results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
          await db.run(
            'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
            [batchId, rowNumber, rawStaffId, rawAmount, reason]
          );
          continue;
        }

        // Check if contribution already exists for this user and month
        const existing = await db.get(
          'SELECT id FROM monthly_contributions WHERE user_id = ? AND month = ?',
          [user.id, month]
        );

        if (existing) {
          results.failed++;
          const reason = `Contribution already exists for ${month}`;
          results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
          await db.run(
            'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
            [batchId, rowNumber, rawStaffId, rawAmount, reason]
          );
          continue;
        }

        // Insert contribution with upload_batch_id
        await db.run(`
          INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by, upload_batch_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [user.id, amount, month, notes || null, req.user.id, batchId]);

        totalAmountAllocated += amount;
        results.successful++;
      } catch (err) {
        results.failed++;
        const reason = err.message;
        results.errors.push({ row: rowNumber, error_reason: reason, welfare_id: rawStaffId, amount_input: rawAmount });
        await db.run(
          'INSERT INTO contribution_upload_batch_errors (batch_id, row_number, welfare_id, amount_input, error_reason) VALUES (?, ?, ?, ?, ?)',
          [batchId, rowNumber, rawStaffId, rawAmount, reason]
        );
      }
    }

    // Update batch record with final counts
    await db.run(
      'UPDATE contribution_upload_batches SET total_rows = ?, successful_rows = ?, failed_rows = ?, total_amount_allocated = ? WHERE id = ?',
      [results.total, results.successful, results.failed, totalAmountAllocated, batchId]
    );

    // Include total_amount_allocated in results so the frontend modal can display it
    results.total_amount_allocated = totalAmountAllocated;

    res.json({
      message: `Bulk upload completed: ${results.successful} successful, ${results.failed} failed`,
      results,
      batch_id: batchId
    });
  } catch (err) {
    console.error('Bulk upload error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
