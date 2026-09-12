#!/usr/bin/env node

/**
 * Search for loans by staff name
 * Usage: node search-loan-by-name.js <name>
 * Example: node search-loan-by-name.js Robert
 */

const { getDb } = require('./database/db-adapter.js');

async function searchLoans(searchTerm) {
  const db = getDb();
  
  try {
    if (!searchTerm) {
      console.error('❌ Usage: node search-loan-by-name.js <name>');
      console.error('   Example: node search-loan-by-name.js Robert');
      process.exit(1);
    }
    
    console.log(`🔍 Searching for loans with "${searchTerm}"...\n`);
    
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
      WHERE LOWER(p.first_name || ' ' || p.surname) LIKE LOWER(?)
         OR LOWER(p.surname || ' ' || p.first_name) LIKE LOWER(?)
         OR LOWER(u.staff_number) LIKE LOWER(?)
      ORDER BY l.created_at DESC
    `).all(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
    
    if (loans.length === 0) {
      console.log(`❌ No loans found matching "${searchTerm}"`);
      return;
    }
    
    console.log(`Found ${loans.length} loan(s):\n`);
    console.log('═'.repeat(100));
    
    for (const loan of loans) {
      console.log(`\nLoan ID: ${loan.id}`);
      console.log(`Staff: ${loan.full_name} (${loan.staff_number})`);
      console.log(`Category: ${loan.category}`);
      console.log(`Status: ${loan.status}`);
      console.log(`Amount Disbursed: GHC ${parseFloat(loan.amount_disbursed).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`);
      console.log(`Amount Received: GHC ${parseFloat(loan.amount_received).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`);
      console.log(`Interest Rate: ${loan.interest_rate}%`);
      
      // Calculate loan balance
      const expectedAmount = parseFloat(loan.amount_disbursed) * (1 + parseFloat(loan.interest_rate) / 100);
      console.log(`Expected with ${loan.interest_rate}%: GHC ${expectedAmount.toFixed(2)}`);
      
      const difference = Math.abs(parseFloat(loan.amount_received) - expectedAmount);
      if (difference > 0.01) {
        console.log(`⚠️  MISMATCH: Difference of GHC ${difference.toFixed(2)}`);
      }
      
      console.log(`Created: ${loan.created_at}`);
      console.log('─'.repeat(100));
    }
    
    console.log('\n✅ Search complete!');
    console.log('\nTo fix a loan with wrong interest rate:');
    console.log('  node fix-specific-loan.js <loan_id> <correct_interest_rate>');
    console.log('  Example: node fix-specific-loan.js 5 0');
    
  } catch (error) {
    console.error('❌ Error searching loans:', error);
    throw error;
  }
}

// Get command line argument
const searchTerm = process.argv[2];

// Run the search
searchLoans(searchTerm)
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
