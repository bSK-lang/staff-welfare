# Security Best Practices

## 🔒 Portal Access Control

### Separate Portal URLs
The system uses **intentionally separated portals** for enhanced security:

- **Staff Portal:** `/staff-login.html`
- **Admin Portal:** `/admin-login.html`

### Security Implementation

1. **No Cross-Links**
   - Staff login page does NOT link to admin portal
   - Admin login page does NOT link to staff portal
   - Landing page (`/`) shows information only, no clickable portal links

2. **URL Confidentiality**
   - Admin portal URL should be kept confidential
   - Only share admin URL with authorized administrators
   - Staff members should only receive the staff portal URL

3. **Role-Based Access**
   - Backend enforces role checking on all protected routes
   - Staff cannot access admin endpoints even if they know the URL
   - Admins can access staff endpoints for management purposes

## 🛡️ Authentication Security

### Password Requirements
- Minimum 6 characters (enforced)
- Recommend: 12+ characters with mixed case, numbers, symbols
- Change default admin password immediately after installation

### JWT Token Management
- Tokens expire after 8 hours (configurable in `.env`)
- Stored in browser localStorage
- Cleared on logout
- Validated on every API request

### Session Security
- Automatic logout on token expiration
- Automatic logout on account deactivation
- No session sharing between roles

## 🔐 Default Credentials Security

### Immediate Actions Required

1. **Change Admin Password**
   ```
   Login → Go to Settings/Profile → Change Password
   ```

2. **Update JWT Secret**
   ```bash
   # Generate strong secret
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   
   # Update .env
   JWT_SECRET=<generated-secret-here>
   ```

3. **Secure .env File**
   - Never commit to version control (.gitignore already configured)
   - Restrict file permissions
   - Use different secrets per environment

## 🚨 Security Threats & Mitigations

### 1. Brute Force Attacks
**Mitigation:**
- Rate limiting enabled (20 attempts per 15 minutes)
- Consider implementing account lockout after failed attempts
- Monitor failed login attempts in logs

### 2. SQL Injection
**Mitigation:**
- All queries use parameterized statements ✅
- Input validation with express-validator ✅
- No string concatenation in queries ✅

### 3. XSS (Cross-Site Scripting)
**Mitigation:**
- Content Security Policy headers (Helmet.js) ✅
- Input sanitization on frontend
- Output encoding in templates

### 4. CSRF (Cross-Site Request Forgery)
**Mitigation:**
- JWT tokens (not cookies) ✅
- CORS configuration ✅
- Consider adding CSRF tokens for sensitive operations

### 5. Session Hijacking
**Mitigation:**
- Use HTTPS in production (REQUIRED)
- Secure token storage
- Short token expiration
- Automatic logout on suspicious activity

## 📋 Security Checklist

### Before Production Deployment

- [ ] Change default admin password
- [ ] Generate new JWT secret
- [ ] Enable HTTPS
- [ ] Configure firewall rules
- [ ] Set `NODE_ENV=production`
- [ ] Review CORS settings
- [ ] Enable security headers
- [ ] Set up logging and monitoring
- [ ] Configure backup encryption
- [ ] Document admin portal URL securely
- [ ] Train staff on security practices
- [ ] Implement password policy
- [ ] Set up intrusion detection

### Regular Security Maintenance

- [ ] Weekly: Review access logs
- [ ] Monthly: Update dependencies (`npm audit`)
- [ ] Monthly: Review user accounts
- [ ] Quarterly: Security audit
- [ ] Quarterly: Password rotation reminder
- [ ] Annually: Full penetration testing

## 🔍 Monitoring & Logging

### What to Monitor

1. **Failed Login Attempts**
   - Multiple failures from same IP
   - Attempts on admin portal
   - Invalid email patterns

2. **Unusual Activity**
   - Login from new locations
   - Multiple simultaneous sessions
   - Large data exports
   - Mass deletions

3. **System Health**
   - API response times
   - Database performance
   - Error rates

### Log Management

```javascript
// Example: Enhanced logging (add to server.js)
const logger = require('winston');

logger.add(new logger.transports.File({
  filename: 'logs/security.log',
  level: 'warn'
}));

// Log suspicious activity
app.use((req, res, next) => {
  if (req.path.includes('admin') && req.user?.role !== 'admin') {
    logger.warn({
      message: 'Unauthorized admin access attempt',
      ip: req.ip,
      user: req.user?.id,
      path: req.path
    });
  }
  next();
});
```

## 🚫 Access Control Guidelines

### Admin Responsibilities

1. **User Management**
   - Create staff accounts with strong temporary passwords
   - Force password change on first login
   - Regularly review active accounts
   - Deactivate accounts for terminated staff immediately

2. **Data Access**
   - Only access staff data when necessary
   - Document reasons for data access
   - Respect staff privacy

3. **Portal URL Management**
   - Keep admin portal URL confidential
   - Don't email or share publicly
   - Use secure channels for sharing (encrypted email, password managers)

### Staff Guidelines

1. **Account Security**
   - Use strong, unique passwords
   - Don't share credentials
   - Log out when done
   - Report suspicious activity

2. **Data Protection**
   - Only access your own data
   - Don't attempt to access admin functions
   - Report security concerns

## 🔧 Advanced Security Features

### Optional Enhancements

1. **Two-Factor Authentication (2FA)**
   - Implement using libraries like `speakeasy` or `otplib`
   - Require for admin accounts
   - Optional for staff accounts

2. **IP Whitelisting**
   ```javascript
   // Example: Restrict admin portal to specific IPs
   app.use('/admin-login.html', (req, res, next) => {
     const allowedIPs = ['192.168.1.100', '10.0.0.50'];
     if (!allowedIPs.includes(req.ip)) {
       return res.status(403).send('Access denied');
     }
     next();
   });
   ```

3. **Account Lockout**
   ```javascript
   // Example: Lock account after failed attempts
   const failedAttempts = {};
   
   // Track failures
   if (loginFailed) {
     failedAttempts[email] = (failedAttempts[email] || 0) + 1;
     if (failedAttempts[email] >= 5) {
       // Lock account
       await db.run('UPDATE users SET is_active = 0 WHERE email = ?', email);
     }
   }
   ```

4. **Audit Trail**
   - Log all data modifications
   - Track who changed what and when
   - Implement immutable audit logs

5. **Database Encryption**
   - Encrypt sensitive fields (not implemented by default)
   - Use libraries like `crypto` for field-level encryption
   - Encrypt database backups

## 🆘 Incident Response

### If Security Breach Suspected

1. **Immediate Actions**
   - Stop the application
   - Disconnect from network if necessary
   - Preserve logs
   - Document what happened

2. **Investigation**
   - Review access logs
   - Check for unauthorized changes
   - Identify affected data
   - Determine breach scope

3. **Recovery**
   - Reset all passwords
   - Revoke all JWT tokens
   - Restore from clean backup if needed
   - Patch vulnerability

4. **Post-Incident**
   - Document incident
   - Update security procedures
   - Train users
   - Implement additional controls

### Emergency Contacts

- **Security Officer:** [Contact Info]
- **System Administrator:** [Contact Info]
- **IT Manager:** [Contact Info]
- **Legal/Compliance:** [Contact Info]

## 📞 Reporting Security Issues

If you discover a security vulnerability:

1. **Do NOT** disclose publicly
2. Document the issue with:
   - Description of vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if known)
3. Report to security team immediately
4. Wait for response before taking action

## 🔗 Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [Express Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [SQLite Security](https://www.sqlite.org/security.html)

---

**Remember: Security is an ongoing process, not a one-time setup!**

Regular reviews, updates, and training are essential for maintaining a secure system.
