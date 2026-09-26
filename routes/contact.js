const express = require('express');
const router = express.Router();
const { getDb, adaptQuery, usePostgres } = require('../database/db-adapter');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate.js');
const {
  contactSubmitSchema,
  contactUpdateStatusSchema,
  idParamSchema,
} = require('../schemas/index.js');

// Submit contact form (public endpoint)
router.post('/submit', validate(contactSubmitSchema), async (req, res) => {
  const { fullName, email, phone, subject, message } = req.body;
  const db = getDb();
  try {
    if (usePostgres) {
      // PostgreSQL: use RETURNING to get the ID
      const query = adaptQuery(
        `INSERT INTO contact_messages (full_name, email, phone, subject, message, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'unread', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         RETURNING id`,
        [fullName, email, phone || null, subject, message]
      );
      
      const result = await db.get(query.sql, query.params);
      
      res.json({
        success: true,
        message: 'Your message has been received. We will respond within 2 working days.',
        id: result.id
      });
    } else {
      // SQLite: use lastID
      const query = adaptQuery(
        `INSERT INTO contact_messages (full_name, email, phone, subject, message, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'unread', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [fullName, email, phone || null, subject, message]
      );
      
      const result = await db.run(query.sql, query.params);
      
      res.json({
        success: true,
        message: 'Your message has been received. We will respond within 2 working days.',
        id: result.lastInsertRowid
      });
    }
  } catch (error) {
    console.error('❌ Contact form submission error:', error);
    res.status(500).json({ error: 'Failed to submit message' });
  }
});

// Get all contact messages (admin only)
router.get('/messages', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = getDb();
    const messages = await db.all(
      `SELECT id, full_name, email, phone, subject, message, status, admin_notes, 
              created_at, updated_at
       FROM contact_messages
       ORDER BY 
         CASE status 
           WHEN 'unread' THEN 1
           WHEN 'read' THEN 2
           WHEN 'replied' THEN 3
           WHEN 'archived' THEN 4
         END,
         created_at DESC`
    );

    res.json({ messages });
  } catch (error) {
    console.error('❌ Error fetching contact messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Get message counts by status (admin only)
router.get('/messages/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = getDb();
    const stats = await db.all(
      `SELECT status, COUNT(*) as count
       FROM contact_messages
       GROUP BY status`
    );

    const statsObj = {
      unread: 0,
      read: 0,
      replied: 0,
      archived: 0,
      total: 0
    };

    stats.forEach(s => {
      statsObj[s.status] = s.count;
      statsObj.total += s.count;
    });

    res.json(statsObj);
  } catch (error) {
    console.error('❌ Error fetching message stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Update message status (admin only)
router.patch('/messages/:id/status', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), validate(contactUpdateStatusSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const db = getDb();
    
    if (adminNotes !== undefined) {
      const query = adaptQuery(
        `UPDATE contact_messages 
         SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [status, adminNotes, id]
      );
      await db.run(query.sql, query.params);
    } else {
      const query = adaptQuery(
        `UPDATE contact_messages 
         SET status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [status, id]
      );
      await db.run(query.sql, query.params);
    }

    res.json({ success: true, message: 'Message updated successfully' });
  } catch (error) {
    console.error('❌ Error updating message:', error);
    res.status(500).json({ error: 'Failed to update message' });
  }
});

// Delete message (admin only)
router.delete('/messages/:id', authenticateToken, requireAdmin, validate(idParamSchema, 'params'), async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    
    const query = adaptQuery('DELETE FROM contact_messages WHERE id = ?', [id]);
    await db.run(query.sql, query.params);

    res.json({ success: true, message: 'Message deleted successfully' });
  } catch (error) {
    console.error('❌ Error deleting message:', error);
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

module.exports = router;
