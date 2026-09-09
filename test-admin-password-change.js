/**
 * Test admin password change functionality
 */

const { getDb } = require('./database/db-adapter.js');
const bcrypt = require('bcryptjs');

async function testPasswordChange() {
  console.log('🔍 Testing Admin Password Change');
  console.log('=================================\n');
  
  const db = getDb();
  
  try {
    // Find admin user
    console.log('Step 1: Finding admin user...');
    const admin = await db.get(`
      SELECT id, email, staff_number, password, role
      FROM users
      WHERE role = 'admin' AND staff_number = 'ADMIN001'
    `);
    
    if (!admin) {
      console.log('❌ Admin user not found\n');
      return;
    }
    
    console.log('✅ Found admin:');
    console.log(`   ID: ${admin.id}`);
    console.log(`   Email: ${admin.email}`);
    console.log(`   Has password: ${admin.password ? 'Yes' : 'No'}\n`);
    
    // Test current password
    console.log('Step 2: Testing current password (Admin@1234)...');
    const passwordMatch = bcrypt.compareSync('Admin@1234', admin.password);
    console.log(`   Current password matches: ${passwordMatch ? '✅ Yes' : '❌ No'}\n`);
    
    // Simulate password update
    console.log('Step 3: Simulating password update...');
    const newPasswordHash = bcrypt.hashSync('NewPassword123', 12);
    console.log(`   New hash generated: ${newPasswordHash.substring(0, 20)}...\n`);
    
    // Test the UPDATE query
    console.log('Step 4: Testing UPDATE query...');
    const result = await db.run(`
      UPDATE users 
      SET password = ?, updated_at = NOW()
      WHERE id = ?
    `, [newPasswordHash, admin.id]);
    
    console.log(`   Rows affected: ${result.changes || result.rowCount || 0}\n`);
    
    // Verify the update
    console.log('Step 5: Verifying update...');
    const updatedAdmin = await db.get(`
      SELECT password
      FROM users
      WHERE id = ?
    `, [admin.id]);
    
    const updateWorked = updatedAdmin.password === newPasswordHash;
    console.log(`   Password updated: ${updateWorked ? '✅ Yes' : '❌ No'}`);
    
    if (updateWorked) {
      console.log('   New password hash matches: ✅\n');
      
      // Restore original password
      console.log('Step 6: Restoring original password...');
      await db.run(`
        UPDATE users 
        SET password = ?
        WHERE id = ?
      `, [admin.password, admin.id]);
      console.log('   ✅ Original password restored\n');
    }
    
    console.log('=================================');
    console.log('✅ Test complete');
    console.log('=================================\n');
    
  } catch (error) {
    console.error('❌ Error:', error);
    console.error('Details:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run test
testPasswordChange()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Unexpected error:', err);
    process.exit(1);
  });
