/**
 * Script to sync contribution details from approved applications to staff profiles
 * This fixes staff who were approved before the contribution transfer was implemented
 */

require('dotenv').config();
const { getDb } = require('./database/db-adapter.js');

async function syncApplicationContributions() {
  console.log('🔄 Starting contribution data sync from applications to profiles...\n');
  
  const db = getDb();
  
  try {
    // Find all approved applications with contribution data
    console.log('1️⃣  Finding approved applications with contribution data...');
    
    const approvedApps = await db.all(`
      SELECT 
        id,
        reference_number,
        email,
        full_name,
        monthly_contribution,
        deduction_start_month
      FROM membership_applications
      WHERE status = 'approved'
        AND monthly_contribution IS NOT NULL
        AND monthly_contribution > 0
      ORDER BY created_at ASC
    `);
    
    console.log(`   Found ${approvedApps.length} approved applications with contribution data\n`);
    
    if (approvedApps.length === 0) {
      console.log('✅ No applications to process. All done!');
      return;
    }
    
    // For each application, find the corresponding staff profile and update it
    console.log('2️⃣  Matching applications to staff profiles and updating...\n');
    
    let updatedCount = 0;
    let skippedCount = 0;
    let notFoundCount = 0;
    
    for (const app of approvedApps) {
      // Find user by email
      const user = await db.get(
        'SELECT id, staff_number FROM users WHERE email = ?',
        [app.email]
      );
      
      if (!user) {
        console.log(`   ⚠️  ${app.reference_number} (${app.email}) - User not found`);
        notFoundCount++;
        continue;
      }
      
      // Check current profile data
      const profile = await db.get(
        'SELECT monthly_contribution, deduction_start_month FROM profiles WHERE user_id = ?',
        [user.id]
      );
      
      if (!profile) {
        console.log(`   ⚠️  ${user.staff_number} - Profile not found`);
        notFoundCount++;
        continue;
      }
      
      // Check if already has contribution data
      if (profile.monthly_contribution && profile.monthly_contribution > 0) {
        console.log(`   ⏭️  ${user.staff_number} - Already has contribution data (GHC ${profile.monthly_contribution}), skipping`);
        skippedCount++;
        continue;
      }
      
      // Update profile with application contribution data
      await db.run(`
        UPDATE profiles
        SET monthly_contribution = ?,
            deduction_start_month = ?
        WHERE user_id = ?
      `, [
        app.monthly_contribution,
        app.deduction_start_month,
        user.id
      ]);
      
      console.log(`   ✅ ${user.staff_number} - Updated with GHC ${app.monthly_contribution}, start: ${app.deduction_start_month}`);
      updatedCount++;
    }
    
    console.log('\n📊 Summary:');
    console.log(`   ✅ Updated: ${updatedCount} profiles`);
    console.log(`   ⏭️  Skipped: ${skippedCount} (already had data)`);
    console.log(`   ⚠️  Not found: ${notFoundCount} (user/profile missing)`);
    console.log(`   📝 Total processed: ${approvedApps.length} applications\n`);
    
    console.log('✨ Sync completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Sync failed:', error.message);
    console.error('Stack trace:', error.stack);
    throw error;
  }
}

// Run sync if called directly
if (require.main === module) {
  syncApplicationContributions()
    .then(() => {
      console.log('\n✅ Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error:', error.message);
      process.exit(1);
    });
}

module.exports = { syncApplicationContributions };
