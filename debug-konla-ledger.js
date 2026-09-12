#!/usr/bin/env node

/**
 * Debug Konla Bright's ledger calculation
 */

const { getDb } = require('./database/db-adapter.js');

async function debugLedger() {
  const db = getDb();
  
  try {
    console.log(`🔍 Searching for Konla Bright...\n`);
    
    // Find the staff member
    const user = await db.prepare(`
      SELECT u.id, u.staff_number, p.first_name, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE LOWER(p.first_name || ' ' || p.surname) LIKE LOWER('%Konla%Bright%')
         OR LOWER(p.surname || ' ' || p.first_name) LIKE LOWER('%Konla%Bright%')
      LIMIT 1
    `).get();
    
    if (!user) {
      console.log('❌ User not found. Searching for similar names...');
      const similar = await db.prepare(`
        SELECT u.id, u.staff_number, p.first_name, p.surname
        FROM users u
        LEFT JOIN profiles p ON p.user_id = u.id
        WHERE LOWER(p.first_name) LIKE '%bright%' 
           OR LOWER(p.surname) LIKE '%bright%'
           OR LOWER(p.first_name) LIKE '%konla%'
           OR LOWER(p.surname) LIKE '%konla%'
      `).all();
      
      if (similar.length > 0) {
        console.log('Found similar names:');
        similar.forEach(s => {
          console.log(`  - ${s.first_name} ${s.surname} (${s.staff_number})`);
        });
      }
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
      
      const loanBalance = Math.max(0, totalOwed - (rep.recovered || 0));
      totalLoanBalance += loanBalance;
      
      console.log(`  Loan ${loan.id}:`);
      console.log(`    Disbursed: GHC ${parseFloat(loan.amount_disbursed).toFixed(2)}`);
      console.log(`    Interest Rate: ${loan.interest_rate}%`);
      console.log(`    Total Owed: GHC ${totalOwed.toFixed(2)}`);
      console.log(`    Recovered: GHC ${(rep.recovered || 0).toFixed(2)}`);
      console.log(`    Balance: GHC ${loanBalance.toFixed(2)}`);
    }
    
    console.log(`\nTotal Loan Balance: GHC ${totalLoanBalance.toFixed(2)}`);
    
    // Calculate revised accrued
    const accruedBenefit = parseFloat(contributions.total);
    const revisedAccrued = accruedBenefit - totalLoanBalance;
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`CALCULATION:`);
    console.log(`  Accrued Benefit: GHC ${accruedBenefit.toFixed(2)}`);
    console.log(`  - Loan Balance: GHC ${totalLoanBalance.toFixed(2)}`);
    console.log(`  = Revised Accrued: GHC ${revisedAccrued.toFixed(2)}`);
    console.log(`${'='.repeat(60)}`);
    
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
