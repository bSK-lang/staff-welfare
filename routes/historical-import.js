const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin } = require('../middleware/auth.js');

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel and CSV files are allowed'));
    }
  }
});

// Helper to parse date in various formats
function parseDate(dateStr) {
  if (!dateStr) return null;
  
  // Handle Excel serial dates
  if (typeof dateStr === 'number') {
    const epoch = new Date(1899, 11, 30);
    return new Date(epoch.getTime() + dateStr * 86400000).toISOString();
  }
  
  // Handle date strings
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    return date.toISOString();
  }
  
  return null;
}

// POST /api/historical/contributions - Upload historical contributions
router.post('/contributions', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    // Parse Excel/CSV file
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    // Process each row
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        // Extract fields (supporting multiple column name variations)
        const staff_id = String(row['Staff ID'] || row['staff_id'] || row['Welfare ID'] || row['welfare_id'] || '').trim();
        const month = String(row['Month'] || row['month'] || row['Month (YYYY-MM)'] || '').trim();
        const amount = parseFloat(row['Amount'] || row['amount'] || 0);
        const notes = String(row['Notes'] || row['notes'] || '').trim();
        const dateRecorded = parseDate(row['Date Recorded'] || row['date_recorded'] || row['Date'] || row['date']);

        // Validate required fields
        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid month format (must be YYYY-MM)' });
          continue;
        }

        if (!amount || amount <= 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid amount' });
          continue;
        }

        // Find user by staff_school_id
        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        // Check if contribution already exists
        const existing = await db.prepare(
          'SELECT id FROM monthly_contributions WHERE user_id = ? AND month = ?'
        ).get(user.id, month);
        
        if (existing) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Contribution for ${month} already exists` });
          continue;
        }

        // Insert with custom date if provided
        if (dateRecorded) {
          await db.prepare(`
            INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(user.id, amount, month, notes || null, req.user.id, dateRecorded);
        } else {
          await db.prepare(`
            INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by)
            VALUES (?, ?, ?, ?, ?)
          `).run(user.id, amount, month, notes || null, req.user.id);
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/historical/loans - Upload historical loans
router.post('/loans', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const category = String(row['Category'] || row['category'] || '').trim();
        const amount_disbursed = parseFloat(row['Amount Disbursed'] || row['amount_disbursed'] || row['Amount'] || 0);
        const interest_rate = parseFloat(row['Interest Rate'] || row['interest_rate'] || 10); // Keep as whole number percentage
        const loan_term_months = parseInt(row['Term (Months)'] || row['loan_term_months'] || row['Term'] || 12);
        const status = String(row['Status'] || row['status'] || 'active').toLowerCase();
        const notes = String(row['Notes'] || row['notes'] || '').trim();
        const dateRecorded = parseDate(row['Date'] || row['date'] || row['Date Disbursed']);

        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!category) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Category is required' });
          continue;
        }

        if (!amount_disbursed || amount_disbursed <= 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid amount' });
          continue;
        }

        if (!['pending', 'active', 'closed', 'rejected'].includes(status)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid status (must be: pending, active, closed, or rejected)' });
          continue;
        }

        // Find user
        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        // Find or create category
        let categoryObj = await db.prepare('SELECT id FROM loan_categories WHERE name = ?').get(category);
        if (!categoryObj) {
          const result = await db.prepare('INSERT INTO loan_categories (name) VALUES (?)').run(category);
          categoryObj = { id: result.lastInsertRowid };
        }

        // Calculate loan details (using interest rate as percentage, dividing by 100)
        const amount_received = amount_disbursed * (1 + interest_rate / 100);
        const monthly_repayment = amount_received / loan_term_months;

        // Insert loan with custom date if provided
        if (dateRecorded) {
          await db.prepare(`
            INSERT INTO loans (
              user_id, category_id, amount_disbursed, interest_rate, 
              loan_term_months, amount_received, monthly_repayment, 
              loan_balance, status, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            user.id, categoryObj.id, amount_disbursed, interest_rate,
            loan_term_months, amount_received, monthly_repayment,
            amount_received, status, notes || null, dateRecorded
          );
        } else {
          await db.prepare(`
            INSERT INTO loans (
              user_id, category_id, amount_disbursed, interest_rate, 
              loan_term_months, amount_received, monthly_repayment, 
              loan_balance, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            user.id, categoryObj.id, amount_disbursed, interest_rate,
            loan_term_months, amount_received, monthly_repayment,
            amount_received, status, notes || null
          );
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical loans import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/historical/benefits - Upload historical benefit withdrawals
router.post('/benefits', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const month = String(row['Month'] || row['month'] || '').trim();
        const amount = parseFloat(row['Amount'] || row['amount'] || 0);
        const notes = String(row['Notes'] || row['notes'] || '').trim();
        const dateRecorded = parseDate(row['Date'] || row['date']);

        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid month format (must be YYYY-MM)' });
          continue;
        }

        if (!amount || amount <= 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid amount' });
          continue;
        }

        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        if (dateRecorded) {
          await db.prepare(`
            INSERT INTO benefits_withdrawn (user_id, amount, month, notes, recorded_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(user.id, amount, month, notes || null, req.user.id, dateRecorded);
        } else {
          await db.prepare(`
            INSERT INTO benefits_withdrawn (user_id, amount, month, notes, recorded_by)
            VALUES (?, ?, ?, ?, ?)
          `).run(user.id, amount, month, notes || null, req.user.id);
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical benefits import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/historical/repayments - Upload historical loan repayments
router.post('/repayments', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const loan_category = String(row['Loan Category'] || row['loan_category'] || row['Category'] || '').trim();
        const month = String(row['Month'] || row['month'] || '').trim();
        const amount = parseFloat(row['Amount'] || row['amount'] || 0);
        const type = String(row['Type'] || row['type'] || 'recovery').toLowerCase();
        const notes = String(row['Notes'] || row['notes'] || '').trim();
        const dateRecorded = parseDate(row['Date'] || row['date']);

        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!loan_category) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Loan Category is required' });
          continue;
        }

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid month format (must be YYYY-MM)' });
          continue;
        }

        if (!amount || amount <= 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid amount' });
          continue;
        }

        if (!['recovery', 'refund'].includes(type)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid type (must be recovery or refund)' });
          continue;
        }

        // Find user
        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        // Find active loan for this user and category
        const loan = await db.prepare(`
          SELECT l.id, l.loan_balance 
          FROM loans l
          JOIN loan_categories lc ON lc.id = l.category_id
          WHERE l.user_id = ? AND lc.name = ? AND l.status = ?
          ORDER BY l.created_at DESC
          LIMIT 1
        `).get(user.id, loan_category, 'active');
        
        if (!loan) {
          results.failed++;
          results.errors.push({ 
            row: rowNumber, 
            error: `No active loan found for category "${loan_category}"` 
          });
          continue;
        }

        // Insert repayment with custom date if provided
        if (dateRecorded) {
          await db.prepare(`
            INSERT INTO loan_repayments (loan_id, user_id, amount, type, month, recorded_by, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(loan.id, user.id, amount, type, month, req.user.id, notes || null, dateRecorded);
        } else {
          await db.prepare(`
            INSERT INTO loan_repayments (loan_id, user_id, amount, type, month, recorded_by, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(loan.id, user.id, amount, type, month, req.user.id, notes || null);
        }

        // Update loan balance
        let newBalance;
        if (type === 'recovery') {
          newBalance = Math.max(0, loan.loan_balance - amount);
        } else {
          newBalance = loan.loan_balance;
        }

        await db.prepare('UPDATE loans SET loan_balance = ? WHERE id = ?').run(newBalance, loan.id);

        // Close loan if fully paid
        if (newBalance === 0) {
          await db.prepare('UPDATE loans SET status = ? WHERE id = ?').run('closed', loan.id);
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical repayments import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/historical/interest - Upload historical interest/profit allocations
router.post('/interest', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const period = String(row['Period'] || row['period'] || row['Month'] || '').trim();
        const interest_earned = parseFloat(row['Interest Earned'] || row['interest_earned'] || row['Interest'] || row['Amount'] || 0);
        const profit_share = parseFloat(row['Profit Share'] || row['profit_share'] || row['Profit'] || 0);

        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!period || !/^\d{4}-\d{2}$/.test(period)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid period format (must be YYYY-MM)' });
          continue;
        }

        if (!interest_earned || interest_earned <= 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid interest amount' });
          continue;
        }

        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        // Check if record already exists
        const existing = await db.prepare(
          'SELECT id FROM accrued_benefits WHERE user_id = ? AND period = ?'
        ).get(user.id, period);
        
        if (existing) {
          // Update existing record
          await db.prepare(`
            UPDATE accrued_benefits 
            SET interest_earned = ?, profit_share = ? 
            WHERE user_id = ? AND period = ?
          `).run(interest_earned, profit_share || 0, user.id, period);
        } else {
          // Insert new record
          await db.prepare(`
            INSERT INTO accrued_benefits (user_id, period, interest_earned, profit_share, accrued_benefit)
            VALUES (?, ?, ?, ?, ?)
          `).run(user.id, period, interest_earned, profit_share || 0, 0);
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical interest import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/historical/opening-balance - Upload opening balances/carry over from previous year
router.post('/opening-balance', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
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
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'File is empty or invalid' });
    }

    results.total = data.length;

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2;

      try {
        const staff_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const period = String(row['Period'] || row['period'] || row['Year'] || '').trim();
        const opening_balance = parseFloat(row['Opening Balance'] || row['opening_balance'] || row['Carry Over'] || row['Amount'] || 0);

        if (!staff_id) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Staff ID is required' });
          continue;
        }

        if (!period) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Period is required (YYYY-MM format)' });
          continue;
        }

        // Allow YYYY or YYYY-MM format
        if (!/^\d{4}(-\d{2})?$/.test(period)) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Invalid period format (must be YYYY or YYYY-MM)' });
          continue;
        }

        if (opening_balance < 0) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: 'Opening balance cannot be negative' });
          continue;
        }

        const user = await db.prepare(`
          SELECT u.id 
          FROM users u 
          LEFT JOIN profiles p ON p.user_id = u.id 
          WHERE (p.staff_school_id = ? OR u.staff_number = ?) AND u.role = ?
        `).get(staff_id, staff_id, 'staff');
        
        if (!user) {
          results.failed++;
          results.errors.push({ row: rowNumber, error: `Staff ID "${staff_id}" not found` });
          continue;
        }

        // Normalize period to YYYY-MM format (use January if only year is provided)
        const normalizedPeriod = period.length === 4 ? `${period}-01` : period;

        // Check if record already exists
        const existing = await db.prepare(
          'SELECT id FROM accrued_benefits WHERE user_id = ? AND period = ?'
        ).get(user.id, normalizedPeriod);
        
        if (existing) {
          // Update existing record
          await db.prepare(`
            UPDATE accrued_benefits 
            SET accrued_benefit = ? 
            WHERE user_id = ? AND period = ?
          `).run(opening_balance, user.id, normalizedPeriod);
        } else {
          // Insert new record
          await db.prepare(`
            INSERT INTO accrued_benefits (user_id, period, accrued_benefit, interest_earned, profit_share)
            VALUES (?, ?, ?, ?, ?)
          `).run(user.id, normalizedPeriod, opening_balance, 0, 0);
        }

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      }
    }

    res.json({
      message: `Import completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Historical opening balance import error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
