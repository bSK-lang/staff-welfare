#!/usr/bin/env node

/**
 * Find loan by disbursed amount
 */

const { getDb } = require('./database/db-adapter.js');

async function findLoan() {
  const db = getDb();
  
  try {
    console.log(`🔍 Searching for loan with disbursed amount ~13,625...\n`);
    
    const loans = await db.prepare(`
      SELECT 
        l.id, 
        l.amount_disbursed, 
        l.amount_received, 
        l.interest_rate,
        l.status,
        u.staff_number,
        p.first_name || ' ' || p.surname as full_name,
        lc.name as category
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      JOIN loan_categories lc ON lc.id = l.category_id
      WHERE l.amount_disbursed BETWEEN 13600 AND 13650
      ORDER BY l.created_at DESC
    `).all();
    
    if (loans.length === 0) {
      console.log(`❌ No loans found with that amount`);
      return;
    }
    
    console.log(`Found ${loans.length} loan(s):\n`);
    
    for (const loan of loans) {
      console.log('═'.repeat(80));
      console.log(`Loan ID: ${loan.id}`);
      console.log(`Staff: ${loan.full_name} (${loan.staff_number})`);
      console.log(`Category: ${loan.category}`);
      console.log(`Status: ${loan.status}`);
      console.log(`Amount Disbursed: GHC ${parseFloat(loan.amount_disbursed).toLocaleString('en-US', {minimumFractionDigits: 2})}`);
      console.log(`Amount Received: GHC ${parseFloat(loan.amount_received).toLocaleString('en-US', {minimumFractionDigits: 2})}`);
      console.log(`Interest Rate: ${loan.interest_rate}%`);
      console.log('');
      
      // Check what the amounts should be
      const with0percent = parseFloat(loan.amount_disbursed);
      const with5percent = parseFloat(loan.amount_disbursed) * 1.05;
      
      console.log(`Should be with 0%: GHC ${with0percent.toFixed(2)}`);
      console.log(`Should be with 5%: GHC ${with5percent.toFixed(2)}`);
      console.log(`Actually is: GHC ${parseFloat(loan.amount_received).toFixed(2)}`);
      
      if (Math.abs(parseFloat(loan.amount_received) - with5percent) < 1 && parseFloat(loan.interest_rate) === 0) {
        console.log(`\n⚠️  BUG FOUND: This loan has 0% interest but was calculated with ~5%!`);
        console.log(`\n🔧 To fix this loan, run:`);
        console.log(`   node fix-specific-loan.js ${loan.id} 0`);
      }
      console.log('');
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

findLoan()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
