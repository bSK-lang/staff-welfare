/**
 * Migration Script: Link Membership Applications to Existing Staff
 * 
 * This script matches approved membership applications to existing staff accounts
 * by their employee_id (Staff School ID) and updates the missing data.
 * 
 * Run with: node link-applications-to-staff.js
 */

const { getDb } = require('./database/db-adapter');

async function linkApplicationsToStaff() {
  const db = getDb();
  
  console.log('🔄 Starting application linking process...\n');
  
  try {
    // Get all approved applications
    const applications = await db.all(`
      SELECT 
        id,
        employee_id,
        email,
        full_name,
        monthly_contribution,
        deduction_start_month,
        reference_number
      FROM membership_applications
      WHERE status = 'approved'
      ORDER BY employee_id
    `);
    
    console.log(`Found ${applications.length} approved applications\n`);
    
    let linkedCount = 0;
    let skippedCount = 0;
    let notFoundCount = 0;
    
    for (const app of applications) {
      // Find matching staff by employee_id (staff_school_id in profiles)
      const staff = await db.get(`
        SELECT 
          u.id as user_id,
          u.staff_number,
          u.email as user_email,
          p.staff_school_id,
          ma.id as existing_app_link
        FROM users u
        JOIN profiles p ON p.user_id = u.id
        LEFT JOIN membership_applications ma ON LOWER(ma.email) = LOWER(u.email) AND ma.status = 'approved'
        WHERE p.staff_school_id = ?
      `, [app.employee_id]);
      
      if (!staff) {
        console.log(`⚠️  No staff found with Staff ID: ${app.employee_id} (${app.full_name})`);
        notFoundCount++;
        continue;
      }
      
      // Check if staff already has an application linked by email
      if (staff.existing_app_link) {
        console.log(`⏭️  Staff ${staff.staff_number} (${app.employee_id}) already linked via email`);
        skippedCount++;
        continue;
      }
      
      // Check if emails match (case-insensitive)
      if (staff.user_email.toLowerCase() !== app.email.toLowerCase()) {
        console.log(`🔗 Linking: ${staff.staff_number} (${app.employee_id})`);
        console.log(`   App Email: ${app.email}`);
        console.log(`   User Email: ${staff.user_email}`);
        console.log(`   Contribution: GH₵ ${app.monthly_contribution}`);
        console.log(`   Start Month: ${app.deduction_start_month}`);
        
        // Update the application email to match the user's email
        await db.run(`
          UPDATE membership_applications
          SET email = ?
          WHERE id = ?
        `, [staff.user_email, app.id]);
        
        linkedCount++;
        console.log(`   ✅ Updated application email to match user\n`);
      } else {
        console.log(`✓  ${staff.staff_number} (${app.employee_id}) - emails already match`);
        linkedCount++;
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📊 Summary:');
    console.log('='.repeat(60));
    console.log(`✅ Linked: ${linkedCount}`);
    console.log(`⏭️  Skipped (already linked): ${skippedCount}`);
    console.log(`⚠️  Not found: ${notFoundCount}`);
    console.log(`📝 Total processed: ${applications.length}`);
    console.log('='.repeat(60));
    
    console.log('\n✨ Migration complete! Refresh the staff page to see the updated data.');
    
  } catch (error) {
    console.error('❌ Error during migration:', error);
    throw error;
  }
}

// Run the migration
linkApplicationsToStaff()
  .then(() => {
    console.log('\n👍 Done!');
    process.exit(0);
  })
  .catch(err => {
    console.error('\n❌ Migration failed:', err);
    process.exit(1);
  });
