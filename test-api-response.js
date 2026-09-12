#!/usr/bin/env node

/**
 * Test what the actual ledger API returns for user 213 (ABC123)
 */

const express = require('express');
const { getDb } = require('./database/db-adapter.js');

async function testAPIResponse() {
  const db = getDb();
  const uid = 213;  // ABC123
  
  try {
    console.log(`🔍 Testing ledger API for user ${uid}...\n`);
    
    // Exact copy of the ledger route logic
    const contributionsRow = await db.prepare(
      'SELECT COALESCE(SUM(amount),0) as total FROM monthly_contributions WHERE user_id=?'
    ).get(uid);
    const contributions = contributionsRow.total;

    const loanRows = await db.prepare(`
      SELECT l.id, l.amount_disbursed, l.amount_received, l.interest_rate, l.category_id
      FROM loans l
      WHERE l.user_id = ? AND l.status IN ('active','closed')
    `).all(uid);

    const repayments = await db.prepare(`
      SELECT loan_id, type, SUM(amount) as total
      FROM loan_repayments
      WHERE user_id = ?
      GROUP BY loan_id, type
    `).all(uid);

    const repaymentMap = {};
    repayments.forEach(r => {
      if (!repaymentMap[r.loan_id]) repaymentMap[r.loan_id] = { recovered: 0, refunded: 0 };
      if (r.type === 'recovery') repaymentMap[r.loan_id].recovered = r.total;
      if (r.type === 'refund') repaymentMap[r.loan_id].refunded = r.total;
    });

    let loanDisbursed = 0;
    let loanReceived = 0;
    let loanRecovered = 0;
    let loanRefunded = 0;
    let loanBalance = 0;

    loanRows.forEach(loan => {
      loanDisbursed += loan.amount_disbursed;
      loanReceived += loan.amount_received;
      const rep = repaymentMap[loan.id] || { recovered: 0, refunded: 0 };
      loanRecovered += rep.recovered;
      loanRefunded += rep.refunded;
      
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const totalOwed = loan.amount_disbursed * (1 + ratePercent / 100);
      const loanRepaid = rep.recovered || 0;
      const thisLoanBalance = Math.max(0, totalOwed - loanRepaid);
      loanBalance += thisLoanBalance;
    });

    loanBalance = Math.max(0, loanBalance);

    const benefitsRow = await db.prepare(
      'SELECT COALESCE(SUM(amount),0) as total FROM benefits_withdrawn WHERE user_id=?'
    ).get(uid);
    const benefitsWithdrawn = benefitsRow.total;

    const profit = loanReceived - loanDisbursed;
    const accruedBase = contributions;
    const denominator = Math.max(accruedBase - benefitsWithdrawn, 1);
    const dividend = profit / denominator;
    const interest = dividend * profit;
    const accruedBenefit = contributions;
    
    const revisedAccrued = accruedBenefit - loanBalance;

    console.log('✅ API Response Simulation:');
    console.log('─'.repeat(60));
    console.log('summary: {');
    console.log(`  monthly_contribution_total: ${contributions},`);
    console.log(`  loan_disbursed: ${loanDisbursed},`);
    console.log(`  loan_received: ${loanReceived},`);
    console.log(`  loan_recovered: ${loanRecovered},`);
    console.log(`  loan_refunded: ${loanRefunded},`);
    console.log(`  loan_balance: ${loanBalance},`);
    console.log(`  benefits_withdrawn: ${benefitsWithdrawn},`);
    console.log(`  profit: ${profit},`);
    console.log(`  dividend: ${dividend},`);
    console.log(`  interest: ${interest},`);
    console.log(`  accrued_benefit: ${accruedBenefit},`);
    console.log(`  revised_accrued: ${revisedAccrued}`);
    console.log('}');
    console.log('─'.repeat(60));
    
    console.log(`\n📊 Key Values:`);
    console.log(`  Contributions: GHC ${parseFloat(contributions).toFixed(2)}`);
    console.log(`  Loan Balance: GHC ${parseFloat(loanBalance).toFixed(2)}`);
    console.log(`  Accrued Benefit: GHC ${parseFloat(accruedBenefit).toFixed(2)}`);
    console.log(`  Revised Accrued: GHC ${parseFloat(revisedAccrued).toFixed(2)}`);
    
    // Check data types
    console.log(`\n🔍 Data Types:`);
    console.log(`  typeof contributions: ${typeof contributions}`);
    console.log(`  typeof loanBalance: ${typeof loanBalance}`);
    console.log(`  typeof accruedBenefit: ${typeof accruedBenefit}`);
    console.log(`  typeof revisedAccrued: ${typeof revisedAccrued}`);
    
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

testAPIResponse()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
