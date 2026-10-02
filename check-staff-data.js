#!/usr/bin/env node

/**
 * Check what data exists for staff members with loans
 */

const { getDb } = require('./database/db-adapter.js');

async function checkStaffData() {
  const db = getDb();
  
  try {
    console.log('🔍 Checking staff data for users with loans...\n');
    
    const staffWithLoans = await db.prepare(`
      SELECT DISTINCT
        u.id,
        u.staff_number,
        u.email,
        p.staff_school_id,
        p.first_name,
        p.surname,
        p.other_names
      FROM loans l
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      ORDER BY l.created_at DESC
      LIMIT 10
    `).all();
    
    console.log(`Found ${staffWithLoans.length} staff members with loans:\n`);
    
    staffWithLoans.forEach(staff => {
      console.log('─'.repeat(60));
      console.log(`User ID: ${staff.id}`);
      console.log(`staff_number (users table): ${staff.staff_number || 'NULL'}`);
      console.log(`staff_school_id (profiles table): ${staff.staff_school_id || 'NULL'}`);
      console.log(`Email: ${staff.email}`);
      console.log(`Name: ${staff.first_name || ''} ${staff.surname || ''} ${staff.other_names || ''}`);
    });
    
    console.log('\n' + '═'.repeat(60));
    console.log('Which field should be used as Welfare ID?');
    console.log('  - staff_number (from users table)');
    console.log('  - staff_school_id (from profiles table)');
    
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

checkStaffData()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
