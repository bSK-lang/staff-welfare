#!/usr/bin/env node

/**
 * Fix existing loan that should have 0% interest but was saved with default rate
 * This script updates the loan record to have 0% interest and recalculates amount_received
 */

const { getDb } = require('./database/db-adapter.js');

async function fixZeroInterestLoan() {
  const db = getDb();
  
  try {
    console.log('🔍 Searching for loans with potential 0% interest issue...\n');
    
    // Find loans where amount_disbursed is 5,008.68
    const loans = await db.prepare(`
      SELECT 
        l.id, 
        l.amount_disbursed, 
        l.amount_received, 
        l.interest_rate,
        l.user_id,
        u.staff_number,
        p.first_name || ' ' || p.surname as full_name
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      WHERE l.amount_disbursed = 5008.68
    `).all();
    
    if (loans.length === 0) {
      console.log('❌ No loan found with amount GHC 5,008.68');
      return;
    }
    
    console.log(`Found ${loans.length} loan(s) with amount GHC 5,008.68:\n`);
    
    for (const loan of loans) {
      console.log(`Loan ID: ${loan.id}`);
      console.log(`Staff: ${loan.full_name} (${loan.staff_number})`);
      console.log(`Amount Disbursed: GHC ${loan.amount_disbursed.toLocaleString()}`);
      console.log(`Amount Received: GHC ${loan.amount_received.toLocaleString()}`);
      console.log(`Current Interest Rate: ${loan.interest_rate}%`);
      console.log('');
      
      // Check if this loan should have 0% interest
      // If amount_received is significantly higher than amount_disbursed, it has interest applied
      const expectedWithZeroInterest = loan.amount_disbursed;
      const difference = loan.amount_received - expectedWithZeroInterest;
      
      if (difference > 0.01) {
        console.log(`⚠️  This loan has interest applied (difference: GHC ${difference.toFixed(2)})`);
        console.log('📝 Updating to 0% interest rate...\n');
        
        // Update the loan to 0% interest
        const newAmountReceived = loan.amount_disbursed; // No interest
        
        await db.prepare(`
          UPDATE loans 
          SET interest_rate = 0,
              amount_received = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `).run(newAmountReceived, loan.id);
        
        console.log('✅ Loan updated successfully!');
        console.log(`   New Interest Rate: 0%`);
        console.log(`   New Amount Received: GHC ${newAmountReceived.toLocaleString()}`);
        console.log('   New Loan Balance: GHC ' + newAmountReceived.toLocaleString());
        console.log('');
      } else {
        console.log('✅ This loan already has 0% interest rate applied correctly.');
        console.log('');
      }
    }
    
    console.log('✅ Fix complete! Please refresh the admin dashboard to see updated values.');
    
  } catch (error) {
    console.error('❌ Error fixing loan:', error);
    throw error;
  }
}

// Run the fix
fixZeroInterestLoan()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
