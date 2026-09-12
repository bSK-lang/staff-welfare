#!/usr/bin/env node

/**
 * Debug ABC123's ledger calculation
 */

const { getDb } = require('./database/db-adapter.js');

async function debugLedger() {
  const db = getDb();
  
  try {
    console.log(`🔍 Searching for welfare ID ABC123...\n`);
    
    // Find the staff member by staff_number
    const user = await db.prepare(`
      SELECT u.id, u.staff_number, p.first_name, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE UPPER(u.staff_number) = 'ABC123'
      LIMIT 1
    `).get();
    
    if (!user) {
      console.log('❌ User ABC123 not found');
      return;
    }
    
    const uid = user.id;
    console.log(`Found: ${user.first_name} ${user.surname} (${user.staff_number})`);
    console.log(`User ID: ${uid}\n`);
    
    // Get contributions
    const contributions = await db.prepare(`
      SELECT COALESCE(SUM(amount),0) as total 
      FROM monthly_contributions 
      WHERE user_id=?
    `).get(uid);
    
    console.log(`Contributions: GHC ${parseFloat(contributions.total).toFixed(2)}`);
    
    // Get loans
    const loans = await db.prepare(`
      SELECT l.id, l.amount_disbursed, l.amount_received, l.interest_rate, l.status
      FROM loans l
      WHERE l.user_id = ? AND l.status IN ('active','closed')
    `).all(uid);
    
    console.log(`\nLoans (${loans.length}):`);
    let totalLoanBalance = 0;
    
    for (const loan of loans) {
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const totalOwed = loan.amount_disbursed * (1 + ratePercent / 100);
      
      // Get repayments
      const rep = await db.prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN type='recovery' THEN amount ELSE 0 END),0) as recovered
        FROM loan_repayments 
        WHERE loan_id=?
      `).get(loan.id);
      
      const recovered = parseFloat(rep.recovered || 0);
      const loanBalance = Math.max(0, totalOwed - recovered);
      totalLoanBalance += loanBalance;
      
      console.log(`  Loan ${loan.id}:`);
      console.log(`    Disbursed: GHC ${parseFloat(loan.amount_disbursed).toFixed(2)}`);
      console.log(`    Interest Rate: ${loan.interest_rate}%`);
      console.log(`    Total Owed: GHC ${totalOwed.toFixed(2)}`);
      console.log(`    Recovered: GHC ${recovered.toFixed(2)}`);
      console.log(`    Balance: GHC ${loanBalance.toFixed(2)}`);
    }
    
    console.log(`\nTotal Loan Balance: GHC ${totalLoanBalance.toFixed(2)}`);
    
    // Get benefits withdrawn
    const benefits = await db.prepare(`
      SELECT COALESCE(SUM(amount),0) as total 
      FROM benefits_withdrawn 
      WHERE user_id=?
    `).get(uid);
    
    console.log(`Benefits Withdrawn: GHC ${parseFloat(benefits.total).toFixed(2)}`);
    
    // Calculate revised accrued
    const accruedBenefit = parseFloat(contributions.total);
    const revisedAccrued = accruedBenefit - totalLoanBalance;
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`CALCULATION:`);
    console.log(`  Accrued Benefit: GHC ${accruedBenefit.toFixed(2)}`);
    console.log(`  - Loan Balance: GHC ${totalLoanBalance.toFixed(2)}`);
    console.log(`  = Revised Accrued: GHC ${revisedAccrued.toFixed(2)}`);
    console.log(`${'='.repeat(60)}`);
    
    // Now call the actual API endpoint to see what it returns
    console.log(`\n🔍 Checking what the API returns for this user...\n`);
    
    const ledgerData = await db.prepare(`
      SELECT 
        COALESCE(SUM(mc.amount),0) as contributions,
        COALESCE(SUM(l.amount_disbursed),0) as loan_disbursed
      FROM users u
      LEFT JOIN monthly_contributions mc ON mc.user_id = u.id
      LEFT JOIN loans l ON l.user_id = u.id AND l.status IN ('active','closed')
      WHERE u.id = ?
      GROUP BY u.id
    `).get(uid);
    
    console.log('Raw query result:', ledgerData);
    
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

debugLedger()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
