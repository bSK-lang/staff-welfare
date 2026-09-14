# Production Deployment Guide

## Pre-Deployment Checklist

### 1. Security Configuration

- [ ] Change default admin password
- [ ] Update `JWT_SECRET` in `.env` with a strong random value
- [ ] Enable HTTPS (use reverse proxy like Nginx)
- [ ] Configure firewall rules
- [ ] Set `NODE_ENV=production` in `.env`
- [ ] Review and update CORS settings if needed

### 2. Database

- [ ] Backup database before deployment
- [ ] Set up automated backup schedule
- [ ] Test database restore procedure
- [ ] Consider database replication/redundancy

### 3. Environment Variables

Update `.env` for production:
```bash
NODE_ENV=production
PORT=3000
JWT_SECRET=<generate-strong-random-secret-here>
JWT_EXPIRES_IN=8h
```

Generate strong JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Server Configuration

- [ ] Set up process manager (PM2 recommended)
- [ ] Configure automatic restart on crash
- [ ] Set up logging
- [ ] Configure resource limits
- [ ] Enable compression middleware

---

## Deployment Options

### Option 1: Windows Server with PM2

**Install PM2:**
```cmd
npm install -g pm2
```

**Start Application:**
```cmd
pm2 start server.js --name welfare-scheme
pm2 save
pm2 startup
```

**PM2 Commands:**
```cmd
pm2 status           # Check status
pm2 logs welfare-scheme  # View logs
pm2 restart welfare-scheme  # Restart
pm2 stop welfare-scheme     # Stop
pm2 delete welfare-scheme   # Remove
```

### Option 2: IIS (Internet Information Services)

1. Install IIS and URL Rewrite module
2. Install iisnode
3. Create `web.config`:

```xml
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="server.js" verb="*" modules="iisnode" />
    </handlers>
    <rewrite>
      <rules>
        <rule name="NodeInspector" patternSyntax="ECMAScript" stopProcessing="true">
          <match url="^server.js\/debug[\/]?" />
        </rule>
        <rule name="StaticContent">
          <action type="Rewrite" url="public{REQUEST_URI}"/>
        </rule>
        <rule name="DynamicContent">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="True"/>
          </conditions>
          <action type="Rewrite" url="server.js"/>
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

4. Configure application pool
5. Point IIS site to project directory

### Option 3: Docker Container

**Create Dockerfile:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

**Build and Run:**
```bash
docker build -t welfare-scheme .
docker run -d -p 3000:3000 --name welfare-app welfare-scheme
```

---

## Reverse Proxy Setup (Nginx)

**Install Nginx:**
Download from https://nginx.org/en/download.html

**Configure (`nginx.conf`):**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

**Enable HTTPS (with Let's Encrypt):**
1. Install Certbot
2. Generate certificate
3. Update Nginx configuration

---

## Monitoring & Logging

### Set up PM2 Monitoring
```cmd
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 30
```

### Application Logging

Add to `server.js`:
```javascript
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

// Create log directory
const logDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

// Create write stream
const accessLogStream = fs.createWriteStream(
  path.join(logDir, 'access.log'),
  { flags: 'a' }
);

// Use morgan middleware
app.use(morgan('combined', { stream: accessLogStream }));
```

Install morgan:
```cmd
npm install morgan
```

---

## Backup Strategy

### Automated Daily Backup Script

**Create `backup.bat`:**
```batch
@echo off
set BACKUP_DIR=C:\backups\welfare
set DATE=%date:~-4,4%%date:~-10,2%%date:~-7,2%
set TIME=%time:~0,2%%time:~3,2%
set TIME=%TIME: =0%

if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

copy "database\welfare.db" "%BACKUP_DIR%\welfare-%DATE%-%TIME%.db"

forfiles /p "%BACKUP_DIR%" /m welfare-*.db /d -30 /c "cmd /c del @path"
```

**Schedule with Task Scheduler:**
1. Open Task Scheduler
2. Create Basic Task
3. Set trigger (Daily at 2 AM)
4. Action: Start a program → `backup.bat`

---

## Performance Optimization

### 1. Enable Compression

```cmd
npm install compression
```

Add to `server.js`:
```javascript
const compression = require('compression');
app.use(compression());
```

### 2. Database Optimization

```javascript
// Add to database/schema.js initialization
db.run('PRAGMA journal_mode = WAL');
db.run('PRAGMA synchronous = NORMAL');
db.run('PRAGMA cache_size = 10000');
db.run('PRAGMA temp_store = MEMORY');
```

### 3. Static File Caching

Add to `server.js`:
```javascript
app.use(express.static('public', {
  maxAge: '1d',
  etag: true
}));
```

---

## Health Checks

### Create Health Endpoint

Add to `server.js`:
```javascript
app.get('/health', async (req, res) => {
  try {
    // Check database
    const db = getDb();
    await db.get('SELECT 1');
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (err) {
    res.status(503).json({
      status: 'unhealthy',
      error: err.message
    });
  }
});
```

### Monitor with External Service

Use services like:
- UptimeRobot
- Pingdom
- StatusCake

---

## Security Hardening

### 1. Update Dependencies Regularly
```cmd
npm audit
npm audit fix
npm update
```

### 2. Rate Limiting (Already Implemented)
Review settings in `server.js` - adjust as needed

### 3. Input Validation (Already Implemented)
All routes use express-validator

### 4. Database Security
- Regular backups
- Restricted file permissions
- No public database access

### 5. Environment Variables
- Never commit `.env` to version control
- Use different secrets for each environment

---

## Disaster Recovery

### Recovery Procedure

**If database is corrupted:**
```cmd
# Stop server
pm2 stop welfare-scheme

# Restore from backup
copy C:\backups\welfare\welfare-LATEST.db database\welfare.db

# Restart server
pm2 start welfare-scheme
```

**If application crashes:**
```cmd
# Check logs
pm2 logs welfare-scheme --lines 100

# Restart
pm2 restart welfare-scheme

# If persistent, rebuild
npm install
pm2 restart welfare-scheme
```

---

## Maintenance Windows

### During Maintenance:

1. Notify users in advance
2. Stop application
3. Backup database
4. Perform updates/maintenance
5. Test functionality
6. Restart application
7. Verify all systems operational

---

## Scaling Considerations

### Vertical Scaling (Single Server)
- Increase server resources (CPU, RAM)
- Optimize database queries
- Add caching layer (Redis)

### Horizontal Scaling (Multiple Servers)
- Use load balancer
- Switch to PostgreSQL/MySQL for better multi-server support
- Implement session store (Redis)
- Use centralized logging

---

## Post-Deployment Verification

- [ ] All pages load correctly
- [ ] Admin can login
- [ ] Staff can login
- [ ] Database operations work
- [ ] API endpoints respond
- [ ] File uploads work (if implemented)
- [ ] Email notifications work (if implemented)
- [ ] Backup script runs successfully
- [ ] Health check endpoint responds
- [ ] Logs are being written
- [ ] HTTPS is working
- [ ] Performance is acceptable

---

## Support & Maintenance

### Regular Tasks
- **Daily:** Check logs for errors
- **Weekly:** Review pending loans, verify backups
- **Monthly:** Update dependencies, review user accounts
- **Quarterly:** Security audit, performance review

### Emergency Contacts
- System Administrator: [contact info]
- Database Administrator: [contact info]
- Technical Support: [contact info]

---

## Rollback Procedure

If deployment fails:

1. **Stop new version:**
   ```cmd
   pm2 stop welfare-scheme
   ```

2. **Restore previous version:**
   ```cmd
   git checkout previous-tag
   npm install
   ```

3. **Restore database:**
   ```cmd
   copy backup\welfare-pre-deploy.db database\welfare.db
   ```

4. **Restart:**
   ```cmd
   pm2 start welfare-scheme
   ```

5. **Verify functionality**

---

## Documentation Updates

After deployment:
- Update version numbers
- Document any configuration changes
- Update user guides if features changed
- Record deployment date and issues

---

**Always test in a staging environment before production deployment!**
