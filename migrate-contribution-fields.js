/**
 * Migration script to add contribution fields to membership_applications table
 * and set default values for existing records
 */

require('dotenv').config();
const { getDb } = require('./database/db-adapter.js');

async function migrateContributionFields() {
  console.log('🔄 Starting contribution fields migration...\n');
  
  const db = getDb();
  
  try {
    // Check if we're using PostgreSQL or SQLite
    const usePostgres = !!process.env.DATABASE_URL;
    console.log(`📊 Database: ${usePostgres ? 'PostgreSQL' : 'SQLite'}\n`);
    
    if (usePostgres) {
      console.log('1️⃣  Checking if columns exist...');
      
      // Check if columns exist in PostgreSQL
      const columnCheck = await db.all(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = 'membership_applications'
          AND column_name IN ('monthly_contribution', 'deduction_start_month')
      `);
      
      const existingColumns = columnCheck.map(c => c.column_name);
      console.log('   Existing columns:', existingColumns.length > 0 ? existingColumns.join(', ') : 'none');
      
      // Add missing columns
      if (!existingColumns.includes('monthly_contribution')) {
        console.log('   Adding monthly_contribution column...');
        await db.run(`
          ALTER TABLE membership_applications
          ADD COLUMN monthly_contribution DECIMAL(15,2) DEFAULT 0
        `);
        console.log('   ✅ monthly_contribution column added');
      } else {
        console.log('   ✅ monthly_contribution column already exists');
      }
      
      if (!existingColumns.includes('deduction_start_month')) {
        console.log('   Adding deduction_start_month column...');
        await db.run(`
          ALTER TABLE membership_applications
          ADD COLUMN deduction_start_month VARCHAR(7) DEFAULT ''
        `);
        console.log('   ✅ deduction_start_month column added');
      } else {
        console.log('   ✅ deduction_start_month column already exists');
      }
      
    } else {
      // For SQLite, check using PRAGMA
      console.log('1️⃣  Checking if columns exist...');
      
      const tableInfo = await db.all('PRAGMA table_info(membership_applications)');
      const existingColumns = tableInfo.map(col => col.name);
      
      console.log('   Existing columns:', existingColumns.join(', '));
      
      if (!existingColumns.includes('monthly_contribution') || !existingColumns.includes('deduction_start_month')) {
        console.log('   ⚠️  Columns missing. SQLite requires table recreation.');
        console.log('   This migration is designed for tables that already have the columns.');
        console.log('   Please run the full database initialization instead.');
        return;
      } else {
        console.log('   ✅ All required columns exist');
      }
    }
    
    console.log('\n2️⃣  Checking existing records...');
    
    // Find records with missing or zero contribution values
    const recordsNeedingUpdate = await db.all(`
      SELECT id, reference_number, email, monthly_contribution, deduction_start_month, created_at
      FROM membership_applications
      WHERE monthly_contribution IS NULL 
         OR monthly_contribution = 0 
         OR deduction_start_month IS NULL 
         OR deduction_start_month = ''
      ORDER BY created_at ASC
    `);
    
    if (recordsNeedingUpdate.length === 0) {
      console.log('   ✅ All records have contribution data. No updates needed.\n');
      console.log('✨ Migration completed successfully!');
      return;
    }
    
    console.log(`   Found ${recordsNeedingUpdate.length} records needing updates:\n`);
    
    recordsNeedingUpdate.forEach((record, index) => {
      console.log(`   ${index + 1}. ${record.reference_number || 'No ref'} (${record.email})`);
      console.log(`      Current: ₵${record.monthly_contribution || 0}, Month: ${record.deduction_start_month || 'empty'}`);
    });
    
    console.log('\n3️⃣  Updating records with default values...');
    console.log('   Default contribution: ₵100.00');
    console.log('   Default start month: Next month from submission date\n');
    
    let updatedCount = 0;
    
    for (const record of recordsNeedingUpdate) {
      // Calculate next month from created_at
      const createdDate = new Date(record.created_at);
      createdDate.setMonth(createdDate.getMonth() + 1);
      const defaultStartMonth = `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(2, '0')}`;
      
      const updateResult = await db.run(`
        UPDATE membership_applications
        SET 
          monthly_contribution = COALESCE(NULLIF(monthly_contribution, 0), 100.00),
          deduction_start_month = COALESCE(NULLIF(deduction_start_month, ''), ?)
        WHERE id = ?
      `, [defaultStartMonth, record.id]);
      
      if (updateResult.changes > 0) {
        updatedCount++;
        console.log(`   ✅ Updated ${record.reference_number || record.email}: ₵100.00, ${defaultStartMonth}`);
      }
    }
    
    console.log(`\n✨ Migration completed successfully!`);
    console.log(`   ${updatedCount} records updated with default contribution values.`);
    console.log(`\n📝 Note: These are default values. Admins should verify and update as needed.`);
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error('Stack trace:', error.stack);
    throw error;
  }
}

// Run migration if called directly
if (require.main === module) {
  migrateContributionFields()
    .then(() => {
      console.log('\n✅ Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error:', error.message);
      process.exit(1);
    });
}

module.exports = { migrateContributionFields };
