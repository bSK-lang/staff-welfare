/**
 * Migration: Add monthly_contribution and deduction_start_month to profiles table
 * 
 * This migration adds two new fields to the profiles table:
 * 1. monthly_contribution - The amount staff contributes monthly (DECIMAL)
 * 2. deduction_start_month - The month when deductions begin (VARCHAR, format: YYYY-MM)
 * 
 * These fields were previously only in membership_applications table,
 * but need to be in profiles for all staff (including manually created accounts).
 */

const { getDb } = require('../database/db-adapter.js');

async function addContributionFieldsToProfiles() {
  console.log('🔄 Migration: Adding contribution fields to profiles table');
  console.log('==========================================================\n');
  
  const db = getDb();
  
  try {
    // Check if columns already exist
    console.log('📊 Step 1: Checking current profiles table structure...');
    const columns = await db.all(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'profiles'
    `);
    
    const columnNames = columns.map(c => c.column_name);
    const hasMonthlyContribution = columnNames.includes('monthly_contribution');
    const hasDeductionStartMonth = columnNames.includes('deduction_start_month');
    
    console.log(`   - monthly_contribution exists: ${hasMonthlyContribution ? '✅' : '❌'}`);
    console.log(`   - deduction_start_month exists: ${hasDeductionStartMonth ? '✅' : '❌'}\n`);
    
    // Add monthly_contribution column if missing
    if (!hasMonthlyContribution) {
      console.log('📊 Step 2: Adding monthly_contribution column...');
      await db.run(`
        ALTER TABLE profiles 
        ADD COLUMN monthly_contribution DECIMAL(15,2)
      `);
      console.log('   ✅ Added monthly_contribution column\n');
    } else {
      console.log('📊 Step 2: Skipping monthly_contribution (already exists)\n');
    }
    
    // Add deduction_start_month column if missing
    if (!hasDeductionStartMonth) {
      console.log('📊 Step 3: Adding deduction_start_month column...');
      await db.run(`
        ALTER TABLE profiles 
        ADD COLUMN deduction_start_month VARCHAR(7)
      `);
      console.log('   ✅ Added deduction_start_month column\n');
    } else {
      console.log('📊 Step 3: Skipping deduction_start_month (already exists)\n');
    }
    
    // Migrate data from membership_applications to profiles (for approved applications)
    console.log('📊 Step 4: Migrating data from membership_applications...');
    const migrateResult = await db.run(`
      UPDATE profiles p
      SET 
        monthly_contribution = ma.monthly_contribution,
        deduction_start_month = ma.deduction_start_month
      FROM users u
      JOIN membership_applications ma ON ma.email = u.email
      WHERE p.user_id = u.id
        AND ma.status = 'approved'
        AND p.monthly_contribution IS NULL
    `);
    
    console.log(`   ✅ Migrated data for ${migrateResult.changes || 0} staff members\n`);
    
    // Show sample of updated data
    console.log('📊 Step 5: Verifying migration...');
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
      LIMIT 5
    `);
    
    console.log('   Sample of profiles with contribution data:');
    console.log('   ' + '-'.repeat(85));
    console.log('   Welfare ID   | Name                          | Monthly Contrib. | Start Month');
    console.log('   ' + '-'.repeat(85));
    
    samples.forEach(s => {
      const welfareId = (s.staff_number || '').padEnd(13);
      const name = `${s.surname} ${s.other_names || ''}`.padEnd(30).substring(0, 30);
      const contrib = s.monthly_contribution ? `GH₵ ${s.monthly_contribution}`.padEnd(17) : 'Not set'.padEnd(17);
      const startMonth = (s.deduction_start_month || 'Not set').padEnd(11);
      console.log(`   ${welfareId}| ${name}| ${contrib}| ${startMonth}`);
    });
    console.log('   ' + '-'.repeat(85) + '\n');
    
    // Final statistics
    console.log('📊 Step 6: Final statistics...');
    const stats = await db.get(`
      SELECT 
        COUNT(*) as total_staff,
        COUNT(p.monthly_contribution) as with_contribution,
        COUNT(p.deduction_start_month) as with_start_month
      FROM users u
      JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
    `);
    
    console.log(`   Total staff accounts: ${stats.total_staff}`);
    console.log(`   With monthly contribution: ${stats.with_contribution}`);
    console.log(`   With deduction start month: ${stats.with_start_month}\n`);
    
    console.log('==========================================================');
    console.log('✅ Migration completed successfully!');
    console.log('==========================================================\n');
    
    console.log('Next steps:');
    console.log('1. Update admin.html - Add fields to Create Staff Account modal');
    console.log('2. Update createStaff() function - Include new fields in payload');
    console.log('3. Update routes/admin.js - Save new fields to profiles table');
    console.log('4. Test creating a new staff account with contribution data\n');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    console.error('Error details:', error.message);
    console.error('\n⚠️  Please review the error and try again.\n');
    process.exit(1);
  }
  
  process.exit(0);
}

// Run migration
addContributionFieldsToProfiles();
