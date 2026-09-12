#!/usr/bin/env node

/**
 * List all loans and their interest rates to help identify loans that need fixing
 */

const { getDb } = require('./database/db-adapter.js');

async function listLoans() {
  const db = getDb();
  
  try {
    console.log('🔍 Fetching all loans...\n');
    
    const loans = await db.prepare(`
      SELECT 
        l.id, 
        l.amount_disbursed, 
        l.amount_received, 
        l.interest_rate,
        l.status,
        l.created_at,
        u.staff_number,
        p.first_name || ' ' || p.surname as full_name,
        lc.name as category
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      JOIN loan_categories lc ON lc.id = l.category_id
      ORDER BY l.created_at DESC
      LIMIT 20
    `).all();
    
    if (loans.length === 0) {
      console.log('❌ No loans found');
      return;
    }
    
    console.log(`Found ${loans.length} loans:\n`);
    console.log('═'.repeat(100));
    
    for (const loan of loans) {
      console.log(`\nLoan ID: ${loan.id}`);
      console.log(`Staff: ${loan.full_name} (${loan.staff_number})`);
      console.log(`Category: ${loan.category}`);
      console.log(`Status: ${loan.status}`);
      console.log(`Amount Disbursed: GHC ${parseFloat(loan.amount_disbursed).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`);
      console.log(`Amount Received: GHC ${parseFloat(loan.amount_received).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`);
      console.log(`Interest Rate: ${loan.interest_rate}%`);
      
      // Calculate expected amount with interest
      const expectedAmount = parseFloat(loan.amount_disbursed) * (1 + parseFloat(loan.interest_rate) / 100);
      const difference = Math.abs(parseFloat(loan.amount_received) - expectedAmount);
      
      if (difference > 0.01) {
        console.log(`⚠️  MISMATCH: Expected GHC ${expectedAmount.toFixed(2)} but got GHC ${parseFloat(loan.amount_received).toFixed(2)}`);
        console.log(`   Difference: GHC ${difference.toFixed(2)}`);
      }
      
      console.log(`Created: ${loan.created_at}`);
      console.log('─'.repeat(100));
    }
    
    console.log('\n✅ List complete!');
    console.log('\nTo fix a specific loan, run:');
    console.log('  node fix-specific-loan.js <loan_id> <correct_interest_rate>');
    
  } catch (error) {
    console.error('❌ Error listing loans:', error);
    throw error;
  }
}

// Run the script
listLoans()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
