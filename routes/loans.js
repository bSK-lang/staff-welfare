const express = require('express');
const router = express.Router();
const { getDb, runRefundTransaction } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { sendLoanApprovalNotification } = require('../services/emailService.js');
const { validate } = require('../middleware/validate.js');
const {
  loanCreateSchema,
  loanApproveSchema,
  loanRepaymentSchema,
  loanEditSchema,
  idParamSchema,
} = require('../schemas/index.js');



// GET /api/loans/categories/all - get all loan categories
router.get('/categories/all', authenticateToken, async (req, res) => {
  try {
    const categories = await getDb().prepare('SELECT * FROM loan_categories').all();
    res.json(categories);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});



// GET /api/loans/repayments/all - admin gets all recent repayments
router.get('/repayments/all', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const repayments = await db.prepare(`
      SELECT
        lr.id, lr.loan_id, lr.user_id, lr.amount, lr.type, lr.month, lr.notes, lr.created_at,
        l.amount_disbursed, l.interest_rate, l.loan_term_months,
        lc.name as category_name,
        u.staff_number as welfare_id,
        p.other_names, p.surname
      FROM loan_repayments lr
      JOIN loans l ON l.id = lr.loan_id
      JOIN loan_categories lc ON lc.id = l.category_id
      JOIN users u ON u.id = lr.user_id
      LEFT JOIN profiles p ON p.user_id = lr.user_id
      ORDER BY lr.created_at DESC
      LIMIT 100
    `).all();

    const enriched = repayments.map(r => ({
      ...r,
      welfareId: r.welfare_id,
      staffName: `${r.other_names || ''} ${r.surname || ''}`.trim() || r.welfare_id
    }));

    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});



// GET /api/loans/recent/all - admin gets all recent loans with staff details
router.get('/recent/all', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  
  try {
    const loans = await db.prepare(`
      SELECT 
        l.id,
        l.amount_disbursed,
        l.amount_received,
        l.interest_rate,
        l.loan_term_months,
        l.monthly_instalment,
        l.disbursement_date,
        l.status,
        l.created_at,
        l.user_id,
        u.staff_number,
        p.surname,
        p.first_name,
        p.other_names,
        lc.name as category_name
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      JOIN loan_categories lc ON lc.id = l.category_id
      ORDER BY l.created_at DESC
    `).all();
    
    // Get repayments for all these loans in one query
    const loanIds = loans.map(l => l.id);
    let repayments = [];
    
    if (loanIds.length > 0) {
      // For PostgreSQL we need to handle the IN clause differently
      const placeholders = loanIds.map((_, i) => `?`).join(',');
      repayments = await db.prepare(`
        SELECT loan_id, type, SUM(amount) as total
        FROM loan_repayments
        WHERE loan_id IN (${placeholders})
        GROUP BY loan_id, type
      `).all(...loanIds);
    }
    
    // Build repayment map
    const repaymentMap = {};
    repayments.forEach(r => {
      if (!repaymentMap[r.loan_id]) repaymentMap[r.loan_id] = { recovered: 0, refunded: 0 };
      if (r.type === 'recovery') repaymentMap[r.loan_id].recovered = parseFloat(r.total);
      if (r.type === 'refund') repaymentMap[r.loan_id].refunded = parseFloat(r.total);
    });
    
    // Calculate loan balance for each loan
    const enrichedLoans = loans.map(loan => {
      const rep = repaymentMap[loan.id] || { recovered: 0, refunded: 0 };

      // Rejected/pending loans carry no balance
      const loanBalance = (loan.status === 'rejected' || loan.status === 'pending')
        ? 0
        : (() => {
            const rate = loan.interest_rate || 0;
            const ratePercent = rate < 1 ? rate * 100 : rate;
            const totalOwed = parseFloat(loan.amount_disbursed) * (1 + ratePercent / 100);
            return Math.max(0, totalOwed - (rep.recovered - rep.refunded));
          })();
      
      // Build staff name from available fields
      let staffName = 'N/A';
      if (loan.first_name || loan.surname) {
        const firstName = loan.first_name || '';
        const surname = loan.surname || '';
        const otherNames = loan.other_names || '';
        staffName = `${surname} ${firstName} ${otherNames}`.trim();
      }
      
      return {
        id: loan.id,
        user_id: loan.user_id,
        welfareId: loan.staff_number || `USER${loan.user_id}`,
        staffName: staffName,
        amount_disbursed: parseFloat(loan.amount_disbursed),
        loan_balance: loanBalance,
        category_name: loan.category_name,
        interest_rate: loan.interest_rate,
        loan_term_months: loan.loan_term_months,
        monthly_instalment: loan.monthly_instalment != null ? parseFloat(loan.monthly_instalment) : null,
        status: loan.status,
        created_at: loan.created_at,
        disbursement_date: loan.disbursement_date || null
      };
    });
    
    res.json(enrichedLoans);
  } catch (err) {
    console.error('Error fetching recent loans:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/loans/:userId - get all loans for a user
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const loans = await db.prepare(`
      SELECT l.*, lc.name as category_name
      FROM loans l
      JOIN loan_categories lc ON lc.id = l.category_id
      WHERE l.user_id = ?
      ORDER BY l.created_at DESC
    `).all(userId);

    // Get repayments for all loans - query by loan_id (not user_id) to avoid
    // any mismatch where a repayment was recorded against a different user_id
    const loanIds = loans.map(l => l.id);
    let repayments = [];
    if (loanIds.length > 0) {
      const placeholders = loanIds.map(() => '?').join(',');
      repayments = await db.prepare(`
        SELECT loan_id, type, SUM(amount) as total
        FROM loan_repayments
        WHERE loan_id IN (${placeholders})
        GROUP BY loan_id, type
      `).all(...loanIds);
    }

    // Build repayment map - always parseFloat to handle PostgreSQL numeric strings
    const repaymentMap = {};
    repayments.forEach(r => {
      if (!repaymentMap[r.loan_id]) repaymentMap[r.loan_id] = { recovered: 0, refunded: 0 };
      if (r.type === 'recovery') repaymentMap[r.loan_id].recovered = parseFloat(r.total) || 0;
      if (r.type === 'refund')   repaymentMap[r.loan_id].refunded  = parseFloat(r.total) || 0;
    });

    // Compute live balance for each loan using new formula
    const enriched = loans.map(loan => {
      const rep = repaymentMap[loan.id] || { recovered: 0, refunded: 0 };
      const totalRecovered = parseFloat(rep.recovered) || 0;
      const totalRefunded  = parseFloat(rep.refunded)  || 0;

      // Rejected/pending loans have no balance
      if (loan.status === 'rejected' || loan.status === 'pending') {
        return {
          ...loan,
          total_recovered: totalRecovered,
          total_refunded:  totalRefunded,
          loan_balance: 0,
          old_loan_balance: 0,
        };
      }

      // New formula: loan_balance = loan_disbursed * (1 + (interest_rate)/100)
      // Handle both old decimal format (0.10) and new whole number format (10)
      // If rate is less than 1, assume it's old decimal format, otherwise it's percentage
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const newLoanBalance = loan.amount_disbursed * (1 + ratePercent / 100);

      return {
        ...loan,
        total_recovered: totalRecovered,
        total_refunded:  totalRefunded,
        loan_balance: Math.max(0, newLoanBalance - (totalRecovered - totalRefunded)),
        old_loan_balance: Math.max(0, parseFloat(loan.amount_received) - (totalRecovered - totalRefunded)),
      };
    });

    // Summary by category
    const categories = await db.prepare('SELECT * FROM loan_categories').all();
    const summary = categories.map(cat => {
      const catLoans = enriched.filter(l => l.category_id === cat.id);
      return {
        category_id: cat.id,
        category_name: cat.name,
        total_disbursed: catLoans.reduce((s, l) => s + (parseFloat(l.amount_disbursed) || 0), 0),
        total_received:  catLoans.reduce((s, l) => s + (parseFloat(l.amount_received)  || 0), 0),
        total_recovered: catLoans.reduce((s, l) => s + (parseFloat(l.total_recovered)  || 0), 0),
        total_refunded:  catLoans.reduce((s, l) => s + (parseFloat(l.total_refunded)   || 0), 0),
        total_balance:   catLoans.reduce((s, l) => s + (parseFloat(l.loan_balance)     || 0), 0),
        loans: catLoans
      };
    });

    res.json({ summary, loans: enriched });
  } catch (err) {
    console.error('Loans fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/loans/:userId/:loanId/repayments
router.get('/:userId/:loanId/repayments', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  try {
    const repayments = await db.prepare(`
      SELECT lr.*, u.staff_school_id,
             recorder.staff_number as recorded_by_staff
      FROM loan_repayments lr
      LEFT JOIN profiles u ON u.user_id = lr.user_id
      LEFT JOIN users recorder ON recorder.id = lr.recorded_by
      WHERE lr.loan_id = ? AND lr.user_id = ?
      ORDER BY lr.created_at DESC
    `).all(req.params.loanId, req.params.userId);
    res.json(repayments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/loans - staff applies / admin creates a loan
router.post('/', authenticateToken, validate(loanCreateSchema), async (req, res) => {
  const db = getDb();
  let { user_id, category_id, amount_disbursed, interest_rate, loan_term_months, notes, disbursement_date } = req.body;

  // Staff can only apply for their own loans - use parseInt on both sides to prevent type-coercion bypass
  if (req.user.type === 'staff' && parseInt(req.user.id, 10) !== parseInt(user_id, 10)) {
    return res.status(403).json({ error: 'You can only apply for your own loans' });
  }

  try {
    const user = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });

    // Staff cannot set interest rate - always use system default
    if (req.user.type === 'staff') {
      const defaultRate = await db.prepare("SELECT value FROM system_settings WHERE key = 'default_interest_rate'").get();
      interest_rate = defaultRate ? parseFloat(defaultRate.value) : 0;
    } else if (interest_rate === undefined || interest_rate === null) {
      // Admin must provide rate; default to 0 if somehow missing
      interest_rate = 0;
    }

    // Calculate amount received (using interest rate as percentage, dividing by 100)
    const amount_received = parseFloat(amount_disbursed) * (1 + parseFloat(interest_rate) / 100);

    const status = req.user.type === 'admin' ? 'active' : 'pending';
    const monthly_instalment = (status === 'active' && parseInt(loan_term_months) > 0)
      ? Math.ceil(amount_received / parseInt(loan_term_months))
      : null;

    const result = await db.prepare(`
      INSERT INTO loans (user_id, category_id, amount_disbursed, interest_rate, loan_term_months, amount_received, monthly_instalment, status, notes, approved_by, disbursement_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      user_id,
      category_id,
      parseFloat(amount_disbursed),
      parseFloat(interest_rate),
      parseInt(loan_term_months),
      amount_received,
      monthly_instalment,
      status,
      notes || null,
      req.user.type === 'admin' ? req.user.id : null,
      req.user.type === 'admin'
        ? (disbursement_date || new Date().toISOString().split('T')[0])
        : null
    );

    res.status(201).json({ id: result.lastInsertRowid, status, interest_rate, message: 'Loan created' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/loans/:id/approve - admin approves a loan and sets interest rate
router.put('/:id/approve', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), validate(loanApproveSchema), async (req, res) => {
  const db = getDb();
  const { interest_rate } = req.body;

  try {
    const loan = await db.prepare("SELECT * FROM loans WHERE id = ?").get(req.params.id);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.status !== 'pending') return res.status(400).json({ error: 'Loan is not pending approval' });

    // Calculate amount received with the admin-provided interest rate
    const amount_received = parseFloat(loan.amount_disbursed) * (1 + parseFloat(interest_rate) / 100);

    // Get loan category name and staff member details
    const loanDetails = await db.prepare(`
      SELECT 
        l.*,
        lc.name as category_name,
        u.email,
        p.other_names,
        p.surname
      FROM loans l
      JOIN loan_categories lc ON lc.id = l.category_id
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      WHERE l.id = ?
    `).get(req.params.id);

    // Build full name in JS (|| is bitwise OR in PostgreSQL, not string concat)
    const staffFullName = loanDetails
      ? `${loanDetails.other_names || ''} ${loanDetails.surname || ''}`.trim() || 'Staff Member'
      : 'Staff Member';

    // Compute monthly instalment before the UPDATE so we can persist it
    const principal     = parseFloat(loanDetails.amount_disbursed);
    const ratePercent   = parseFloat(interest_rate) < 1
                            ? parseFloat(interest_rate) * 100
                            : parseFloat(interest_rate);
    const interestAmt   = principal * (ratePercent / 100);
    const totalRepay    = principal + interestAmt;
    const monthlyDeduct = Math.ceil(totalRepay / loanDetails.loan_term_months);

    // Update loan with interest rate, amount received, and monthly instalment
    await db.prepare(`
      UPDATE loans 
      SET status = 'active', 
          interest_rate = ?,
          amount_received = ?,
          monthly_instalment = ?,
          approved_by = ?, 
          disbursement_date = CURRENT_DATE,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parseFloat(interest_rate), amount_received, monthlyDeduct, req.user.id, req.params.id);

    // Send email notification with the approved interest rate
    try {
      // Compute email values here in the route where all values are known and verified
      // (values already computed above before the UPDATE)

      console.log(`[LOAN EMAIL] principal=${principal} rate=${ratePercent}% interest=${interestAmt} total=${totalRepay} months=${loanDetails.loan_term_months} monthly=${monthlyDeduct}`);

      await sendLoanApprovalNotification(
        loanDetails.email,
        staffFullName,
        principal,
        loanDetails.category_name,
        ratePercent,
        loanDetails.loan_term_months,
        interestAmt,
        monthlyDeduct
      );
      console.log('[OK] Loan approval email sent to:', loanDetails.email);
    } catch (emailError) {
      console.error('[ERROR] Failed to send loan approval email:', emailError);
      // Don't fail the approval if email fails
    }

    res.json({ 
      message: 'Loan approved and disbursed',
      interest_rate: parseFloat(interest_rate),
      amount_received 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/loans/:id/reject - admin rejects a loan
router.put('/:id/reject', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const loan = await db.prepare('SELECT id, status FROM loans WHERE id = ?').get(req.params.id);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.status !== 'pending') return res.status(400).json({ error: `Loan cannot be rejected - current status is '${loan.status}'` });

    await db.prepare("UPDATE loans SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(req.params.id);
    res.json({ message: 'Loan rejected' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/loans/:id/repayment - admin records repayment
router.post('/:id/repayment', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), validate(loanRepaymentSchema), async (req, res) => {
  const db = getDb();
  
  try {
    const loan = await db.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.status !== 'active') return res.status(400).json({ error: 'Loan is not active' });

    const { amount, type, month, notes } = req.body;

    if (type === 'refund') {
      // Compute the new cumulative refunded total here (before any writes),
      // so the UPDATE value is deterministic even if a retry occurs.
      const existingRefunds = await db.prepare(`
        SELECT COALESCE(SUM(amount), 0) AS total
        FROM loan_repayments
        WHERE loan_id = ? AND type = 'refund'
      `).get(req.params.id);

      const newRefundedTotal = parseFloat(existingRefunds.total) + parseFloat(amount);

      // Atomically: INSERT loan_repayments + INSERT monthly_contributions +
      // UPDATE loans.amount_refunded.  On PostgreSQL these run inside a real
      // non-interactive transaction via the Neon HTTP batch API; on SQLite
      // (dev) they are sequential awaits (acceptable dev trade-off per plan).
      await runRefundTransaction({
        loanId:               req.params.id,
        userId:               loan.user_id,
        amount:               parseFloat(amount),
        month,
        notes,
        recordedBy:           req.user.id,
        currentRefundedTotal: newRefundedTotal
      });
    } else {
      await db.prepare(`
        INSERT INTO loan_repayments (loan_id, user_id, amount, type, month, recorded_by, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(req.params.id, loan.user_id, parseFloat(amount), type, month, req.user.id, notes || null);
    }

    // Check if loan is fully recovered using the same formula as the balance display
    const totals = await db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type='recovery' THEN amount ELSE 0 END),0) as recovered
      FROM loan_repayments WHERE loan_id = ?
    `).get(req.params.id);

    // Recalculate total owed using live interest rate (same as balance display)
    const rate = loan.interest_rate || 0;
    const ratePercent = rate < 1 ? rate * 100 : rate;
    const totalOwed = parseFloat(loan.amount_disbursed) * (1 + ratePercent / 100);
    const remaining = totalOwed - parseFloat(totals.recovered);

    if (remaining <= 0) {
      await db.prepare("UPDATE loans SET status = 'closed', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(req.params.id);
    }

    res.status(201).json({ message: 'Repayment recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});
// PUT /api/loans/:id/edit - admin edits loan amount, interest rate and term
router.put('/:id/edit', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), validate(loanEditSchema), async (req, res) => {
  const db = getDb();
  const loanId = parseInt(req.params.id);
  const { amount_disbursed, interest_rate, loan_term_months, disbursement_date, category_id } = req.body;

  try {
    const loan = await db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });

    const ratePercent = parseFloat(interest_rate) < 1 ? parseFloat(interest_rate) * 100 : parseFloat(interest_rate);
    const amount_received = parseFloat(amount_disbursed) * (1 + ratePercent / 100);
    const monthly_instalment = Math.ceil(amount_received / parseInt(loan_term_months));
    const finalDisbDate = disbursement_date || loan.disbursement_date || new Date().toISOString().split('T')[0];
    const finalCategoryId = category_id || loan.category_id;

    await db.prepare(
      `UPDATE loans
       SET amount_disbursed     = ?,
           interest_rate        = ?,
           loan_term_months     = ?,
           amount_received      = ?,
           monthly_instalment   = ?,
           disbursement_date    = ?,
           category_id          = ?,
           updated_at           = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(parseFloat(amount_disbursed), parseFloat(interest_rate), parseInt(loan_term_months), amount_received, monthly_instalment, finalDisbDate, finalCategoryId, loanId);

    res.json({ message: 'Loan updated successfully', amount_received });
  } catch (err) {
    console.error('Loan edit error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/loans/repayments/:id  - admin edits a repayment record
router.put('/repayments/:id', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  const repaymentId = parseInt(req.params.id);
  const { amount, type, month } = req.body;

  if (!repaymentId || isNaN(repaymentId)) {
    return res.status(400).json({ error: 'Invalid repayment ID' });
  }
  if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be a positive number' });
  }
  if (!type || !['recovery', 'refund'].includes(type)) {
    return res.status(400).json({ error: 'Type must be recovery or refund' });
  }
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: 'Month must be in YYYY-MM format' });
  }

  try {
    const existing = await db.prepare('SELECT id FROM loan_repayments WHERE id = ?').get(repaymentId);
    if (!existing) {
      return res.status(404).json({ error: 'Repayment not found' });
    }

    await db.prepare(
      'UPDATE loan_repayments SET amount = ?, type = ?, month = ? WHERE id = ?'
    ).run(parseFloat(amount), type, month, repaymentId);

    console.log(`[OK] Repayment ${repaymentId} updated by admin ${req.user.id}`);
    res.json({ message: 'Repayment updated successfully', id: repaymentId });
  } catch (err) {
    console.error('Error updating repayment:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/loans/repayments/:id  - admin deletes a repayment record
router.delete('/repayments/:id', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  const repaymentId = parseInt(req.params.id);

  if (!repaymentId || isNaN(repaymentId)) {
    return res.status(400).json({ error: 'Invalid repayment ID' });
  }

  try {
    const existing = await db.prepare('SELECT id FROM loan_repayments WHERE id = ?').get(repaymentId);
    if (!existing) {
      return res.status(404).json({ error: 'Repayment not found' });
    }

    await db.prepare('DELETE FROM loan_repayments WHERE id = ?').run(repaymentId);

    console.log(`[OK] Repayment ${repaymentId} deleted by admin ${req.user.id}`);
    res.json({ message: 'Repayment deleted successfully', id: repaymentId });
  } catch (err) {
    console.error('Error deleting repayment:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/loans/:id - admin deletes a loan (and associated repayments)
router.delete('/:id', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), async (req, res) => {
  const db = getDb();
  const loanId = parseInt(req.params.id);
  
  try {
    // Check if loan exists
    const loan = await db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }
    
    // Delete associated repayments first (due to foreign key constraints)
    await db.prepare('DELETE FROM loan_repayments WHERE loan_id = ?').run(loanId);
    
    // Delete the loan
    await db.prepare('DELETE FROM loans WHERE id = ?').run(loanId);
    
    console.log(`[OK] Loan ${loanId} and its repayments deleted by admin ${req.user.id}`);
    
    res.json({ 
      message: 'Loan and associated repayments deleted successfully',
      loanId: loanId
    });
  } catch (err) {
    console.error('Error deleting loan:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
