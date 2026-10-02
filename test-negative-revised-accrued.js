// Test to verify negative revised accrued benefit calculation
// Example: Staff with 100 GHC contribution, 200 GHC loan at 10% interest, no repayments

const contributions = 100;
const loanDisbursed = 200;
const interestRate = 10; // 10%
const repayments = 0;

// Calculate loan balance
const totalOwed = loanDisbursed * (1 + interestRate / 100);
const loanBalance = Math.max(0, totalOwed - repayments);

console.log('═══════════════════════════════════════════════════════');
console.log('NEGATIVE REVISED ACCRUED BENEFIT TEST');
console.log('═══════════════════════════════════════════════════════');
console.log(`Contributions:        ${contributions.toFixed(2)} GHC`);
console.log(`Loan Disbursed:       ${loanDisbursed.toFixed(2)} GHC`);
console.log(`Interest Rate:        ${interestRate}%`);
console.log(`Total Loan Owed:      ${totalOwed.toFixed(2)} GHC (${loanDisbursed} × 1.${interestRate})`);
console.log(`Repayments Made:      ${repayments.toFixed(2)} GHC`);
console.log(`Loan Balance:         ${loanBalance.toFixed(2)} GHC`);
console.log('───────────────────────────────────────────────────────');

// Calculate accrued benefit (fixed formula)
const accruedBenefit = contributions;

// Calculate revised accrued benefit (ALLOWS NEGATIVES)
const revisedAccrued = accruedBenefit - loanBalance;

console.log(`Accrued Benefit:      ${accruedBenefit.toFixed(2)} GHC`);
console.log(`Revised Accrued:      ${revisedAccrued.toFixed(2)} GHC`);
console.log('───────────────────────────────────────────────────────');

if (revisedAccrued < 0) {
  console.log(`✅ NEGATIVE VALUE: ${revisedAccrued.toFixed(2)} GHC`);
  console.log('   Status: DEFICIT (Loans exceed contributions)');
  console.log('   UI should display in RED with danger styling');
} else {
  console.log(`✅ POSITIVE VALUE: ${revisedAccrued.toFixed(2)} GHC`);
  console.log('   Status: AVAILABLE FOR WITHDRAWAL');
  console.log('   UI should display in GREEN/BLUE with success styling');
}
console.log('═══════════════════════════════════════════════════════');

// Test formatting function
function fmtCurrency(val) {
  return 'GHC ' + parseFloat(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

console.log('\nFORMATTING TEST:');
console.log(`Formatted Revised Accrued: ${fmtCurrency(revisedAccrued)}`);
console.log('═══════════════════════════════════════════════════════\n');
