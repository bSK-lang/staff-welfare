/**
 * Check if RMUSWF198 (Kwame Eyram) exists in the database
 */

const { getDb } = require('./database/db-adapter.js');

async function checkMissingStaff() {
  console.log('🔍 Checking for Missing Staff in Ledger');
  console.log('==========================================\n');
  
  const db = getDb();
  
  try {
    // Check if RMUSWF198 exists
    console.log('Step 1: Checking if RMUSWF198 exists in users table...');
    const user = await db.get(`
      SELECT u.id, u.staff_number, u.role, u.is_active, u.email
      FROM users u
      WHERE u.staff_number = 'RMUSWF198'
    `);
    
    if (!user) {
      console.log('❌ RMUSWF198 not found in users table\n');
      return;
    }
    
    console.log('✅ Found RMUSWF198:');
    console.log(`   User ID: ${user.id}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Active: ${user.is_active}\n`);
    
    // Check profile
    console.log('Step 2: Checking profile...');
    const profile = await db.get(`
      SELECT p.surname, p.other_names
      FROM profiles p
      WHERE p.user_id = ?
    `, [user.id]);
    
    if (profile) {
      console.log(`✅ Profile found: ${profile.surname} ${profile.other_names || ''}\n`);
    } else {
      console.log('❌ No profile found\n');
    }
    
    // Check financial data
    console.log('Step 3: Checking financial records...');
    const mc = await db.get("SELECT COALESCE(SUM(amount),0) as total FROM monthly_contributions WHERE user_id=?", [user.id]);
    const loans = await db.get("SELECT COALESCE(SUM(amount_disbursed),0) as total FROM loans WHERE user_id=?", [user.id]);
    const benefits = await db.get("SELECT COALESCE(SUM(amount),0) as total FROM benefits_withdrawn WHERE user_id=?", [user.id]);
    
    console.log(`   Monthly Contributions: GH₵ ${mc.total}`);
    console.log(`   Loans Disbursed: GH₵ ${loans.total}`);
    console.log(`   Benefits Withdrawn: GH₵ ${benefits.total}\n`);
    
    // Run the actual ledger query
    console.log('Step 4: Running actual ledger query...');
    const staffList = await db.all(`
      SELECT u.id, u.staff_number, 
             p.surname, 
             p.other_names,
             COALESCE(p.surname || ' ' || p.other_names, p.surname, 'Unknown') as name
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.is_active = 1 
        AND u.staff_number IS NOT NULL 
        AND u.staff_number != 'ADMIN001'
      ORDER BY u.staff_number ASC
    `);
    
    console.log(`   Total staff in query: ${staffList.length}`);
    
    const found = staffList.find(s => s.staff_number === 'RMUSWF198');
    if (found) {
      console.log('   ✅ RMUSWF198 IS in the ledger query results');
      console.log(`   Name: ${found.name}\n`);
    } else {
      console.log('   ❌ RMUSWF198 NOT in the ledger query results\n');
    }
    
    // Check all staff counts
    console.log('Step 5: Comparing counts...');
    const totalUsers = await db.get("SELECT COUNT(*) as count FROM users WHERE role = 'staff' AND is_active = 1");
    const totalInQuery = staffList.length;
    
    console.log(`   Total active staff in database: ${totalUsers.count}`);
    console.log(`   Total in ledger query: ${totalInQuery}`);
    console.log(`   Missing: ${totalUsers.count - totalInQuery}\n`);
    
    if (totalUsers.count !== totalInQuery) {
      console.log('⚠️  Some staff members are missing from the ledger query!');
      
      // Find missing staff
      const allStaff = await db.all("SELECT u.id, u.staff_number FROM users u WHERE u.role = 'staff' AND u.is_active = 1");
      const ledgerIds = new Set(staffList.map(s => s.id));
      const missing = allStaff.filter(s => !ledgerIds.has(s.id));
      
      if (missing.length > 0) {
        console.log(`\n   Missing staff (${missing.length}):`);
        missing.slice(0, 10).forEach(s => {
          console.log(`   - ${s.staff_number} (ID: ${s.id})`);
        });
        if (missing.length > 10) {
          console.log(`   ... and ${missing.length - 10} more`);
        }
      }
    } else {
      console.log('✅ All staff members are included in the ledger query');
    }
    
    console.log('\n==========================================');
    console.log('✅ Check complete');
    console.log('==========================================\n');
    
  } catch (error) {
    console.error('❌ Error:', error);
    console.error('Details:', error.message);
  }
}

// Run check
checkMissingStaff()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Unexpected error:', err);
    process.exit(1);
  });
