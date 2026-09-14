# 🚀 Deployment Guide

This guide walks you through deploying the Staff Welfare Scheme application to the cloud using **Vercel** (frontend/backend) + **Neon** (PostgreSQL database).

---

## 📋 Prerequisites

- GitHub account with your repository pushed
- [Vercel account](https://vercel.com/signup) (free tier available)
- [Neon account](https://neon.tech) (free tier available)

---

## 🗄️ Step 1: Set Up Neon Database

### 1.1 Create Neon Project

1. Go to [Neon Console](https://console.neon.tech)
2. Click **Create a project**
3. Configure:
   - **Project name**: `staff-welfare-db`
   - **Region**: Choose closest to your users
   - **PostgreSQL version**: 16 (latest)
4. Click **Create project**

### 1.2 Get Database Connection String

1. In your Neon project dashboard, click **Connection Details**
2. Copy the **Connection string** - it looks like:
   ```
   postgresql://username:password@host.neon.tech:5432/main?sslmode=require
   ```
3. **Save this** - you'll need it for Vercel configuration

### 1.3 Initialize Database Schema (Optional - Auto-runs on first start)

The application automatically creates all tables and seeds data when it starts. No manual setup needed!

---

## ☁️ Step 2: Deploy to Vercel

### 2.1 Import Your Repository

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click **Add New** → **Project**
3. Import your GitHub repository: `staff-welfare`
4. Click **Import**

### 2.2 Configure Environment Variables

In the **Configure Project** screen:

1. Expand **Environment Variables** section
2. Add these variables:

   | Name | Value | Notes |
   |------|-------|-------|
   | `DATABASE_URL` | `postgresql://...` | Paste your Neon connection string |
   | `JWT_SECRET` | `your-super-secret-key-here` | Generate a random 32+ character string |
   | `JWT_EXPIRES_IN` | `8h` | Token expiration time |
   | `NODE_ENV` | `production` | Production mode |

   **Generate JWT_SECRET**: Use this command or an online generator:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Click **Deploy**

### 2.3 Wait for Deployment

- Vercel will build and deploy your app (takes 2-5 minutes)
- You'll get a URL like: `https://staff-welfare-abc123.vercel.app`

---

## ✅ Step 3: Verify Deployment

### 3.1 Check Application

1. Visit your Vercel URL
2. You should see the Staff Welfare landing page
3. Test login pages:
   - Staff login: `https://your-url.vercel.app/staff-login.html`
   - Admin login: `https://your-url.vercel.app/admin-login.html`

### 3.2 Default Admin Credentials

```
Email: admin@welfare.org
Password: Admin@1234
```

**⚠️ IMPORTANT**: Change the admin password immediately after first login!

### 3.3 Database Verification

The database schema and default admin are automatically created on first deployment. Check Vercel logs:
- Go to Vercel project → **Deployments** → Click your deployment
- Click **View Function Logs**
- Look for: `✅ PostgreSQL database initialized successfully`

---

## 🔧 Step 4: Post-Deployment Configuration

### 4.1 Update Admin Password

1. Login as admin
2. Go to admin dashboard settings
3. Change the default password

### 4.2 Configure System Settings

In the admin dashboard, update:
- Default interest rate for loans
- Default loan term
- Current financial period

### 4.3 Add Staff Members

Use the admin dashboard to:
- Create staff accounts
- System generates secure temporary passwords
- Share passwords securely with staff
- Staff must change password on first login

---

## 🔄 Updating Your Deployment

### Push Changes to GitHub

```bash
git add .
git commit -m "Your update message"
git push origin main
```

Vercel automatically redeploys when you push to GitHub!

---

## 🛠️ Alternative: Deploy to Render

If you prefer Render over Vercel:

### 1. Create Render Account
- Go to [Render](https://render.com)
- Sign up / Log in

### 2. Create Web Service
- Click **New** → **Web Service**
- Connect your GitHub repository
- Configure:
  - **Name**: `staff-welfare`
  - **Environment**: `Node`
  - **Build Command**: `npm install`
  - **Start Command**: `npm start`
  - **Instance Type**: Free

### 3. Add Environment Variables
Same as Vercel (Step 2.2 above)

### 4. Deploy
Render will build and deploy automatically.

---

## 📊 Database Management

### Neon Dashboard Features

- **Query Editor**: Run SQL queries directly
- **Branches**: Create separate databases for testing
- **Metrics**: Monitor database performance
- **Backups**: Automatic backups (paid plans)

### Common Database Operations

**View all staff members:**
```sql
SELECT u.staff_number, u.email, p.first_name, p.surname 
FROM users u 
LEFT JOIN profiles p ON p.user_id = u.id 
WHERE u.role = 'staff';
```

**Check system settings:**
```sql
SELECT * FROM system_settings;
```

**View pending loans:**
```sql
SELECT l.*, u.staff_number, lc.name as category 
FROM loans l 
JOIN users u ON u.id = l.user_id 
JOIN loan_categories lc ON lc.id = l.category_id 
WHERE l.status = 'pending';
```

---

## 🔐 Security Best Practices

1. **Change default credentials** immediately
2. **Use strong JWT_SECRET** (32+ random characters)
3. **Enable 2FA** on Vercel/Neon accounts
4. **Regularly update** dependencies: `npm update`
5. **Monitor logs** for suspicious activity
6. **Backup database** regularly (Neon paid plans)
7. **Use HTTPS** only (Vercel provides this by default)

---

## 🐛 Troubleshooting

### Database Connection Failed

**Error**: `Connection to database failed`

**Solutions**:
1. Verify `DATABASE_URL` is correct in Vercel environment variables
2. Check Neon database is active (not paused)
3. Ensure `?sslmode=require` is in connection string
4. Check Vercel function logs for details

### Application Won't Start

**Error**: `Application error` or 500 errors

**Solutions**:
1. Check Vercel function logs
2. Verify all environment variables are set
3. Check database migrations completed: Look for "Database initialized" in logs
4. Redeploy: Vercel Dashboard → Deployments → Three dots → Redeploy

### Can't Login as Admin

**Solutions**:
1. Check database was initialized: View logs for "Default admin created"
2. Try logging in with exact credentials (case-sensitive)
3. If needed, reset password via Neon SQL query:
   ```sql
   UPDATE users SET password = '$2a$12$...' WHERE email = 'admin@welfare.org';
   ```

### Database Tables Missing

**Solution**: Database tables are auto-created on first start. If missing:
1. Check Vercel logs for initialization errors
2. Redeploy to trigger re-initialization
3. Or run schema manually in Neon Query Editor (copy from `database/schema-postgres.js`)

---

## 📞 Support

- **GitHub Issues**: [Report bugs](https://github.com/bSK-lang/staff-welfare/issues)
- **Vercel Docs**: [vercel.com/docs](https://vercel.com/docs)
- **Neon Docs**: [neon.tech/docs](https://neon.tech/docs)
- **Render Docs**: [render.com/docs](https://render.com/docs)

---

## 🎉 Success!

Your Staff Welfare Scheme application is now live! Share the URL with your team and start managing your welfare scheme efficiently.

**Next Steps**:
1. ✅ Change admin password
2. ✅ Configure system settings
3. ✅ Add staff members
4. ✅ Test all features
5. ✅ Monitor application health

Happy deploying! 🚀
