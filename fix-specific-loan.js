#!/usr/bin/env node

/**
 * Fix a specific loan's interest rate
 * Usage: node fix-specific-loan.js <loan_id> <correct_interest_rate>
 * Example: node fix-specific-loan.js 5 0
 */

const { getDb } = require('./database/db-adapter.js');

async function fixLoan(loanId, newInterestRate) {
  const db = getDb();
  
  try {
    // Validate inputs
    if (!loanId || newInterestRate === undefined) {
      console.error('❌ Usage: node fix-specific-loan.js <loan_id> <interest_rate>');
      console.error('   Example: node fix-specific-loan.js 5 0');
      process.exit(1);
    }
    
    const rate = parseFloat(newInterestRate);
    if (isNaN(rate) || rate < 0) {
      console.error('❌ Interest rate must be a positive number or 0');
      process.exit(1);
    }
    
    console.log(`🔍 Finding loan ID ${loanId}...\n`);
    
    // Find the loan
    const loan = await db.prepare(`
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
      WHERE l.id = ?
    `).get(loanId);
    
    if (!loan) {
      console.error(`❌ Loan ID ${loanId} not found`);
      process.exit(1);
    }
    
    console.log('📋 Current Loan Details:');
    console.log('═'.repeat(60));
    console.log(`Loan ID: ${loan.id}`);
    console.log(`Staff: ${loan.full_name} (${loan.staff_number})`);
    console.log(`Category: ${loan.category}`);
    console.log(`Status: ${loan.status}`);
    console.log(`Amount Disbursed: GHC ${parseFloat(loan.amount_disbursed).toLocaleString('en-US', {minimumFractionDigits: 2})}`);
    console.log(`Current Amount Received: GHC ${parseFloat(loan.amount_received).toLocaleString('en-US', {minimumFractionDigits: 2})}`);
    console.log(`Current Interest Rate: ${loan.interest_rate}%`);
    console.log('');
    
    // Calculate new amount_received
    const newAmountReceived = parseFloat(loan.amount_disbursed) * (1 + rate / 100);
    
    console.log('📝 New Loan Details:');
    console.log('═'.repeat(60));
    console.log(`New Interest Rate: ${rate}%`);
    console.log(`New Amount Received: GHC ${newAmountReceived.toLocaleString('en-US', {minimumFractionDigits: 2})}`);
    console.log(`New Loan Balance: GHC ${newAmountReceived.toLocaleString('en-US', {minimumFractionDigits: 2})}`);
    console.log('');
    
    const difference = newAmountReceived - parseFloat(loan.amount_received);
    if (Math.abs(difference) > 0.01) {
      console.log(`💡 Change in amount: ${difference > 0 ? '+' : ''}GHC ${difference.toLocaleString('en-US', {minimumFractionDigits: 2})}`);
      console.log('');
    }
    
    console.log('🔄 Updating loan...');
    
    // Update the loan
    await db.prepare(`
      UPDATE loans 
      SET interest_rate = ?,
          amount_received = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(rate, newAmountReceived, loanId);
    
    console.log('✅ Loan updated successfully!');
    console.log('');
    console.log('Please refresh the admin dashboard to see the updated values.');
    
  } catch (error) {
    console.error('❌ Error fixing loan:', error);
    throw error;
  }
}

// Get command line arguments
const loanId = process.argv[2];
const interestRate = process.argv[3];

// Run the fix
fixLoan(loanId, interestRate)
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
