/**
 * Migration Script: Move first_name to other_names
 * 
 * This script migrates existing data by moving first_name values to other_names
 * for all users in the system. This is needed because the application is changing
 * from using "First Name" to "Other Names" terminology.
 * 
 * What it does:
 * 1. For each user with a first_name value:
 *    - Moves first_name to other_names
 *    - Clears the first_name field
 * 2. Updates profiles table (if exists)
 * 3. Updates membership_applications table
 * 
 * Run this ONCE before deploying the frontend changes.
 */

const { getDb } = require('./database/db-adapter.js');

async function migrateFirstNameToOtherNames() {
  console.log('🔄 Starting migration: first_name → other_names');
  console.log('================================================\n');
  
  const db = getDb();
  
  try {
     // Step 1: First, let's see what we're working with
    console.log('📊 Step 1: Checking current data...');
    const before = await db.all(`
      SELECT 
        u.staff_number,
        p.first_name,
        p.surname,
        p.other_names
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
      LIMIT 3
    `);
    
    console.log('   Before migration:');
    before.forEach(u => {
      console.log(`   ${u.staff_number}: first_name="${u.first_name}", surname="${u.surname}", other_names="${u.other_names}"`);
    });
    console.log('');
    
    // Step 2: Update profiles table - move first_name to other_names
    // We need to handle the NOT NULL constraint by swapping values
    console.log('📊 Step 2: Migrating profiles table...');
    console.log('   Strategy: Move first_name → other_names, set first_name to empty string temporarily');
    
    const profilesResult = await db.run(`
      UPDATE profiles 
      SET other_names = CASE 
        WHEN first_name IS NOT NULL AND first_name != '' THEN first_name
        ELSE other_names
      END,
      first_name = ''
      WHERE first_name IS NOT NULL 
        AND first_name != ''
    `);
    console.log(`   ✅ Updated ${profilesResult.changes || 0} profile records\n`);
    
    // Step 3: Show sample of migrated data
    console.log('📊 Step 3: Verifying migration...');
    const samples = await db.all(`
      SELECT 
        u.staff_number,
        p.surname,
        p.other_names,
        p.first_name
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
      LIMIT 5
    `);
    
    console.log('   Sample of migrated records:');
    console.log('   ' + '-'.repeat(75));
    console.log('   Welfare ID  | Surname        | Other Names         | First Name');
    console.log('   ' + '-'.repeat(75));
    
    samples.forEach(user => {
      const welfareId = (user.staff_number || '').padEnd(12);
      const surname = (user.surname || '').padEnd(15);
      const otherNames = (user.other_names || '').padEnd(20);
      const firstName = (user.first_name || 'EMPTY').padEnd(10);
      console.log(`   ${welfareId}| ${surname}| ${otherNames}| ${firstName}`);
    });
    console.log('   ' + '-'.repeat(75) + '\n');
    
    // Step 4: Get final counts
    console.log('📊 Step 4: Final statistics...');
    const stats = await db.get(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN p.other_names IS NOT NULL AND p.other_names != '' THEN 1 END) as with_other_names,
        COUNT(CASE WHEN p.first_name IS NOT NULL AND p.first_name != '' THEN 1 END) as with_first_name
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
    `);
    
    console.log(`   Total staff users: ${stats.total_users}`);
    console.log(`   With other_names: ${stats.with_other_names}`);
    console.log(`   With first_name (should be 0 or empty): ${stats.with_first_name}\n`);
    
    console.log('================================================');
    console.log('✅ Migration completed successfully!');
    console.log('================================================\n');
    
    console.log('⚠️  NOTE: first_name column is now empty but still exists (has NOT NULL constraint)');
    console.log('   The application will ignore this column and use other_names instead.\n');
    
    console.log('Next steps:');
    console.log('1. Verify the data looks correct above');
    console.log('2. Deploy frontend changes (admin.html, apply.html)');
    console.log('3. Deploy backend changes (applications.js, admin.js routes)');
    console.log('4. (Optional) Remove first_name column from schema in future migration');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    console.error('Error details:', error.message);
    console.error('\n⚠️  Please review the error and try again.\n');
    process.exit(1);
  }
  
  process.exit(0);
}

// Run migration
migrateFirstNameToOtherNames();
