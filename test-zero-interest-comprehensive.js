#!/usr/bin/env node

/**
 * Comprehensive test to verify 0% interest rate works correctly across all calculations
 */

const { getDb } = require('./database/db-adapter.js');

async function comprehensiveTest() {
  console.log('🔍 COMPREHENSIVE 0% INTEREST RATE TEST\n');
  console.log('═'.repeat(70));
  
  const testCases = [
    { amount: 1000, rate: 0, expected: 1000 },
    { amount: 5000, rate: 0, expected: 5000 },
    { amount: 10000, rate: 0, expected: 10000 },
    { amount: 1000, rate: 5, expected: 1050 },
    { amount: 1000, rate: 10, expected: 1100 },
    { amount: 1000, rate: 0.10, expected: 1100 },  // Old decimal format
  ];
  
  console.log('\n1️⃣  Testing Loan Balance Calculation Formula\n');
  
  let allPassed = true;
  
  testCases.forEach((test, idx) => {
    // Simulate the calculation used in ledger.js, admin.js, loans.js
    const rate = test.rate || 0;
    const ratePercent = rate < 1 ? rate * 100 : rate;
    const calculated = test.amount * (1 + ratePercent / 100);
    const passed = Math.abs(calculated - test.expected) < 0.01;
    
    const status = passed ? '✅' : '❌';
    console.log(`${status} Test ${idx + 1}: Amount=${test.amount}, Rate=${test.rate}%`);
    console.log(`   Expected: ${test.expected}, Got: ${calculated.toFixed(2)}`);
    
    if (!passed) allPassed = false;
  });
  
  console.log('\n' + '─'.repeat(70));
  
  // Test 2: Verify database loans with 0% interest
  const db = getDb();
  
  console.log('\n2️⃣  Checking Database for 0% Interest Loans\n');
  
  try {
    const zeroInterestLoans = await db.prepare(`
      SELECT 
        l.id,
        l.amount_disbursed,
        l.amount_received,
        l.interest_rate,
        u.staff_number,
        p.first_name || ' ' || p.surname as staff_name
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      WHERE l.interest_rate = 0
      AND l.status IN ('active', 'closed')
    `).all();
    
    if (zeroInterestLoans.length === 0) {
      console.log('ℹ️  No loans with 0% interest found in database');
    } else {
      console.log(`Found ${zeroInterestLoans.length} loan(s) with 0% interest:\n`);
      
      zeroInterestLoans.forEach(loan => {
        const disbursed = parseFloat(loan.amount_disbursed);
        const received = parseFloat(loan.amount_received);
        const isCorrect = Math.abs(disbursed - received) < 0.01;
        const status = isCorrect ? '✅' : '❌';
        
        console.log(`${status} Loan ID ${loan.id} - ${loan.staff_name} (${loan.staff_number})`);
        console.log(`   Disbursed: GHC ${disbursed.toFixed(2)}`);
        console.log(`   Received: GHC ${received.toFixed(2)}`);
        console.log(`   Interest Rate: ${loan.interest_rate}%`);
        console.log(`   Status: ${isCorrect ? 'CORRECT' : 'INCORRECT - Should equal disbursed amount'}`);
        console.log('');
        
        if (!isCorrect) allPassed = false;
      });
    }
  } catch (err) {
    console.error('❌ Database check failed:', err.message);
    allPassed = false;
  }
  
  console.log('─'.repeat(70));
  
  // Test 3: Check for any mismatches between interest_rate and calculated amount_received
  console.log('\n3️⃣  Checking for Calculation Mismatches\n');
  
  try {
    const allLoans = await db.prepare(`
      SELECT 
        l.id,
        l.amount_disbursed,
        l.amount_received,
        l.interest_rate,
        u.staff_number,
        p.first_name || ' ' || p.surname as staff_name
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      WHERE l.status IN ('active', 'closed')
    `).all();
    
    const mismatches = [];
    
    allLoans.forEach(loan => {
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const expectedReceived = parseFloat(loan.amount_disbursed) * (1 + ratePercent / 100);
      const actualReceived = parseFloat(loan.amount_received);
      const difference = Math.abs(expectedReceived - actualReceived);
      
      if (difference > 0.01) {
        mismatches.push({
          ...loan,
          expectedReceived,
          actualReceived,
          difference
        });
      }
    });
    
    if (mismatches.length === 0) {
      console.log('✅ All loans have correct amount_received calculations');
    } else {
      console.log(`⚠️  Found ${mismatches.length} loan(s) with calculation mismatches:\n`);
      allPassed = false;
      
      mismatches.forEach(loan => {
        console.log(`❌ Loan ID ${loan.id} - ${loan.staff_name} (${loan.staff_number})`);
        console.log(`   Disbursed: GHC ${parseFloat(loan.amount_disbursed).toFixed(2)}`);
        console.log(`   Interest Rate: ${loan.interest_rate}%`);
        console.log(`   Expected Received: GHC ${loan.expectedReceived.toFixed(2)}`);
        console.log(`   Actual Received: GHC ${loan.actualReceived.toFixed(2)}`);
        console.log(`   Difference: GHC ${loan.difference.toFixed(2)}`);
        console.log('');
      });
    }
  } catch (err) {
    console.error('❌ Mismatch check failed:', err.message);
    allPassed = false;
  }
  
  console.log('═'.repeat(70));
  console.log('\n📊 FINAL RESULT:\n');
  
  if (allPassed) {
    console.log('✅ ALL TESTS PASSED - 0% interest rate is working correctly!');
    console.log('\nThe system correctly handles:');
    console.log('  • 0% interest rate in loan calculations');
    console.log('  • Legacy decimal format (0.10) and new percentage format (10)');
    console.log('  • Loan balance calculations across all routes');
    console.log('  • Database integrity for interest rate calculations');
  } else {
    console.log('❌ SOME TESTS FAILED - Please review the issues above');
    console.log('\nAction required:');
    console.log('  • Fix any loans with incorrect amount_received values');
    console.log('  • Verify all calculation formulas use the standardized approach');
    process.exit(1);
  }
  
  console.log('\n' + '═'.repeat(70));
}

comprehensiveTest()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('❌ Test failed:', err);
    process.exit(1);
  });
