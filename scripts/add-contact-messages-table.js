// Script to add contact_messages table to existing database
require('dotenv').config();
const { query } = require('../database/schema-postgres');

async function addContactMessagesTable() {
  console.log('🔄 Adding contact_messages table...');
  
  try {
    // Check if table exists
    const checkTable = await query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'contact_messages'
      );
    `);
    
    if (checkTable.rows[0].exists) {
      console.log('✅ contact_messages table already exists');
      return;
    }
    
    // Create contact_messages table
    await query(`
      CREATE TABLE contact_messages (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        subject VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) DEFAULT 'unread' CHECK(status IN ('unread','read','replied','archived')),
        admin_notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    console.log('✅ contact_messages table created successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding contact_messages table:', error);
    process.exit(1);
  }
}

addContactMessagesTable();
