/**
 * Verify that contribution fields exist in profiles table
 */

const { getDb } = require('./database/db-adapter.js');

async function verifyFields() {
  console.log('🔍 Verifying Monthly Contribution Fields in Profiles Table');
  console.log('==========================================================\n');
  
  const db = getDb();
  
  try {
    // Check table structure
    console.log('Step 1: Checking profiles table structure...');
    const columns = await db.all(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'profiles'
      AND column_name IN ('monthly_contribution', 'deduction_start_month')
      ORDER BY column_name
    `);
    
    console.log(`Found ${columns.length} contribution-related columns:\n`);
    columns.forEach(col => {
      console.log(`  ✅ ${col.column_name}`);
      console.log(`     Type: ${col.data_type}`);
      console.log(`     Nullable: ${col.is_nullable}\n`);
    });
    
    if (columns.length !== 2) {
      console.log('❌ Missing columns! Expected 2, found', columns.length);
      return false;
    }
    
    // Check data
    console.log('Step 2: Checking sample data...');
    const samples = await db.all(`
      SELECT 
        u.staff_number,
        p.surname,
        p.other_names,
        p.monthly_contribution,
        p.deduction_start_month
      FROM users u
      JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
        AND p.monthly_contribution IS NOT NULL
      LIMIT 10
    `);
    
    console.log(`Found ${samples.length} staff with contribution data:\n`);
    console.log('  ' + '-'.repeat(85));
    console.log('  Welfare ID   | Name                          | Monthly Contrib. | Start Month');
    console.log('  ' + '-'.repeat(85));
    
    samples.forEach(s => {
      const welfareId = (s.staff_number || '').padEnd(13);
      const name = `${s.surname} ${s.other_names || ''}`.padEnd(30).substring(0, 30);
      const contrib = `GH₵ ${s.monthly_contribution}`.padEnd(17);
      const startMonth = (s.deduction_start_month || 'Not set').padEnd(11);
      console.log(`  ${welfareId}| ${name}| ${contrib}| ${startMonth}`);
    });
    console.log('  ' + '-'.repeat(85) + '\n');
    
    // Statistics
    console.log('Step 3: Final statistics...');
    const stats = await db.get(`
      SELECT 
        COUNT(*) as total_staff,
        COUNT(p.monthly_contribution) as with_contribution,
        COUNT(p.deduction_start_month) as with_start_month,
        SUM(CASE WHEN p.monthly_contribution IS NOT NULL AND p.deduction_start_month IS NOT NULL THEN 1 ELSE 0 END) as with_both
      FROM users u
      JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
    `);
    
    console.log(`  Total staff accounts: ${stats.total_staff}`);
    console.log(`  With monthly contribution: ${stats.with_contribution}`);
    console.log(`  With deduction start month: ${stats.with_start_month}`);
    console.log(`  With both fields: ${stats.with_both}\n`);
    
    console.log('==========================================================');
    console.log('✅ Verification completed successfully!');
    console.log('==========================================================\n');
    
    console.log('Ready for testing:');
    console.log('1. Open http://localhost:3000/login');
    console.log('2. Login as admin (admin@welfare.org / Admin@1234)');
    console.log('3. Go to Staff Management section');
    console.log('4. Click "+ Create Staff" button');
    console.log('5. Fill in the form including:');
    console.log('   - Monthly Contribution Amount (e.g., 500.00)');
    console.log('   - Deduction Start Month (e.g., September 2026)');
    console.log('6. Submit and verify the new staff appears with contribution data');
    console.log('7. Click on the staff to view details and confirm fields are saved\n');
    
    return true;
    
  } catch (error) {
    console.error('❌ Verification failed:', error);
    console.error('Error details:', error.message);
    return false;
  }
}

// Run verification
verifyFields()
  .then(success => process.exit(success ? 0 : 1))
  .catch(err => {
    console.error('Unexpected error:', err);
    process.exit(1);
  });
