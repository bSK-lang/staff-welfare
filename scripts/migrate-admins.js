/**
 * Migration script to move admin accounts from users table to admins table
 * Run this ONCE after deploying the new schema
 */

require('dotenv').config();
const { getDb, initializeDatabase } = require('../database/schema-postgres');

async function migrateAdmins() {
  console.log('🔄 Starting admin migration...');

  try {
    // Initialize database (creates new tables if they don't exist)
    await initializeDatabase();
    const db = getDb();

    // Find all users with role 'admin'
    const adminUsers = await db.all(`
      SELECT u.*, p.first_name, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.role = 'admin'
    `, []);

    console.log(`Found ${adminUsers.length} admin user(s) to migrate`);

    if (adminUsers.length === 0) {
      console.log('✅ No admins to migrate');
      return;
    }

    for (const user of adminUsers) {
      const full_name = `${user.first_name || 'Admin'} ${user.surname || 'User'}`.trim();
      const username = user.staff_number.toLowerCase().replace(/[^a-z0-9]/g, '');

      // Check if admin already exists
      const existing = await db.get(
        'SELECT id FROM admins WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)',
        [username, user.email]
      );

      if (existing) {
        console.log(`⚠️  Admin already exists for ${user.email}, skipping...`);
        continue;
      }

      // Create admin account (keep the same password)
      await db.run(`
        INSERT INTO admins (username, email, full_name, password, is_active, must_change_password, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        username,
        user.email,
        full_name,
        user.password,
        user.is_active,
        user.must_change_password,
        user.created_at,
        user.updated_at
      ]);

      console.log(`✅ Migrated admin: ${username} (${user.email})`);
    }

    // Update admin_audit_log to reference admins table
    console.log('🔄 Migrating audit logs...');
    
    // This requires manual mapping since we're changing the foreign key relationship
    // For now, we'll just note that old logs reference users table
    console.log('⚠️  Note: Existing audit logs still reference the old users table');
    console.log('   New audit logs will use the admins table');

    // Optional: Remove role='admin' from users (convert them to staff)
    // Uncomment if you want to convert admin users to staff in the users table
    /*
    await db.run(`
      UPDATE users 
      SET role = 'staff'
      WHERE role = 'admin'
    `, []);
    console.log('✅ Updated admin users to staff role in users table');
    */

    console.log('✅ Admin migration completed successfully');
    console.log('\n📋 Summary:');
    console.log(`   - ${adminUsers.length} admin account(s) migrated to admins table`);
    console.log(`   - Old admin users remain in users table (optional: manually convert to staff)`);
    console.log(`   - Login: Use username instead of email for admin login`);

  } catch (error) {
    console.error('❌ Migration error:', error);
    throw error;
  } finally {
    process.exit(0);
  }
}

// Run migration
migrateAdmins();
