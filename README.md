# Staff Welfare Scheme Management System

[![GitHub](https://img.shields.io/badge/GitHub-bSK--lang%2Fstaff--welfare-blue?logo=github)](https://github.com/bSK-lang/staff-welfare)
[![Node.js](https://img.shields.io/badge/Node.js-v14%2B-green?logo=node.js)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-Proprietary-red)]()
[![Status](https://img.shields.io/badge/Status-Production%20Ready-success)]()

A comprehensive web application for managing staff welfare contributions, loans, benefits, and financial tracking with separate portals for Staff and Administrators.

## 🎯 Features

### Staff Dashboard
- **Profile Management**: Personal info, contact details, account number, next of kin
- **Beneficiaries**: Up to 4 beneficiaries with percentage allocation (must total 100%)
- **Monthly Contributions**: View contribution history
- **Loan Tracking**: 9 loan categories (Emergency, Long Term, Vehicle, Construction, Group, Xmas, Easter, Chairman, Other)
  - Apply for loans
  - View loan status and balances
  - Track repayments
- **Benefits Tracking**: View withdrawn benefits
- **Overheads**: Individual and group overheads (purchases, donations, losses)
- **Financial Ledger**: Complete personal financial summary with calculated metrics

### Admin Dashboard
- **Dashboard Overview**: System-wide financial statistics
- **Pending Loans**: Approve or reject loan applications
- **Staff Management**: Create, activate/deactivate staff accounts, reset passwords
- **Contributions Management**: Record monthly contributions for staff
- **Loans Management**: 
  - Direct loan disbursement
  - Record loan repayments/refunds
- **Benefits Management**: Record benefit withdrawals
- **Overheads Management**: Record individual and group overheads
- **Staff Financial Ledger**: Per-staff financial summaries
- **System Settings**: Configure default interest rates and loan terms

## 🔐 Security Features
- Role-Based Access Control (RBAC)
- JWT authentication
- Separate login portals for Staff and Admin
- Password hashing with bcrypt
- Rate limiting on authentication routes
- Staff can only access their own records

## 📊 Financial Calculations
The system automatically calculates:
- **Loan Received** = Loan_Disbursed × (1 + Interest_Rate)
- **Loan Balance** = Loan_Received - Loan_Recovered
- **Dividend** = (Loan_Received_Summary - Loan_Disbursed_Summary) / (Accrued_Benefit_Summary - Benefits_Withdrawn_Summary)
- **Interest** = Dividend × Profit
- **Accrued Benefit** = Accrued_Benefit + Monthly_Contribution + Interest
- **Revised Accrued Benefit** = Accrued_Benefit - Loan_Balance

## 🚀 Installation & Setup

### Local Development

#### Prerequisites
- Node.js (v14 or higher)
- npm

#### Steps

1. **Install dependencies**
```cmd
npm install
```

2. **Configure environment** (optional)
Edit `.env` file to customize:
- JWT_SECRET
- PORT (default: 3000)
- DATABASE_URL (leave empty for local SQLite)

3. **Start the server**
```cmd
npm start
```

For development with auto-restart:
```cmd
npm run dev
```

4. **Access the application**
- Main page: http://localhost:3000 (information only)
- **Staff Portal:** http://localhost:3000/staff-login.html
- **Admin Portal:** http://localhost:3000/admin-login.html

**Security Note:** Portal URLs are intentionally separated for security. Keep admin portal URL confidential.

### Cloud Deployment

This application supports deployment to cloud platforms with PostgreSQL:

- **Vercel** (Frontend/Backend hosting)
- **Neon** or **Supabase** (PostgreSQL database)
- **Render** (Alternative hosting)

📖 **See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for detailed deployment instructions**

#### Quick Deploy to Vercel + Neon:
1. Push code to GitHub
2. Create Neon PostgreSQL database → Get connection string
3. Import repository to Vercel
4. Add environment variables:
   - `DATABASE_URL` = Your Neon connection string
   - `JWT_SECRET` = Random 32+ character string
   - `NODE_ENV` = production
5. Deploy! 🚀

The application automatically detects PostgreSQL and switches from SQLite.

## 🔑 Default Credentials

**Admin Account:**
- URL: http://localhost:3000/admin-login.html
- Email: `admin@welfare.org`
- Password: `Admin@1234`

⚠️ **IMPORTANT:** Change the default admin password immediately after first login!

**Security Note:** Portal URLs are intentionally separated. Staff members should only be given the staff portal URL, and admin portal URL should be kept confidential.

## 📁 Project Structure

```
staff-welfare/
├── database/
│   ├── schema.js              # SQLite schema (local dev)
│   ├── schema-postgres.js     # PostgreSQL schema (cloud)
│   ├── db-adapter.js          # Database abstraction layer
│   └── welfare.db             # SQLite database (auto-created locally)
├── middleware/
│   └── auth.js                # Authentication & authorization middleware
├── routes/
│   ├── auth.js                # Authentication endpoints
│   ├── profile.js             # Profile management
│   ├── contributions.js       # Monthly contributions
│   ├── loans.js               # Loan management
│   ├── benefits.js            # Benefits tracking
│   ├── overheads.js           # Overheads management
│   ├── ledger.js              # Financial ledger
│   └── admin.js               # Admin-specific endpoints
├── public/
│   ├── css/
│   │   └── main.css           # Application styles
│   ├── js/
│   │   ├── api.js             # API helper functions
│   │   └── ui.js              # UI utilities
│   ├── index.html             # Landing page
│   ├── staff-login.html       # Staff login page
│   ├── admin-login.html       # Admin login page
│   ├── staff.html             # Staff dashboard
│   ├── admin.html             # Admin dashboard
│   └── change-password-required.html  # Password change page
├── .env                       # Environment configuration
├── .env.example               # Environment template
├── vercel.json                # Vercel deployment config
├── render.yaml                # Render deployment config
├── server.js                  # Express server setup
├── package.json               # Dependencies
├── README.md                  # This file
├── DEPLOYMENT_GUIDE.md        # Cloud deployment guide
└── PASSWORD_POLICY.md         # Password security documentation
```

## 🗄️ Database Schema

The application supports both **SQLite** (local development) and **PostgreSQL** (cloud deployment):

- **Local:** Uses SQLite with `database/schema.js`
- **Cloud:** Uses PostgreSQL with `database/schema-postgres.js`
- **Auto-detection:** Set `DATABASE_URL` environment variable to use PostgreSQL

### Main Tables:
- **users**: Staff and admin accounts with password change tracking
- **profiles**: Personal information
- **beneficiaries**: Up to 4 beneficiaries per staff
- **monthly_contributions**: Contribution records
- **loan_categories**: 9 loan types
- **loans**: Loan records with calculated fields
- **loan_repayments**: Repayment tracking
- **benefits_withdrawn**: Benefit withdrawal records
- **overheads**: Individual and group overhead tracking
- **accrued_benefits**: Financial ledger per period
- **system_settings**: Configurable system parameters (interest rates, loan terms)

### Key Features:
- **Auto-generated passwords** for new staff accounts
- **Mandatory password change** on first login for staff
- **Admin-controlled interest rates** on loans
- Foreign key constraints for data integrity
- Automatic timestamps on all records

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/change-password` - Change password

### Staff Endpoints (Protected)
- `GET /api/profile/:userId` - Get profile
- `PUT /api/profile/:userId` - Update profile
- `GET /api/contributions/:userId` - Get contributions
- `GET /api/loans/:userId` - Get loans
- `POST /api/loans` - Apply for loan
- `GET /api/benefits/:userId` - Get benefits
- `GET /api/overheads/:userId` - Get overheads
- `GET /api/ledger/:userId` - Get financial ledger

### Admin Endpoints (Admin Only)
- `GET /admin/staff` - List all staff
- `POST /admin/staff` - Create staff account
- `PUT /admin/staff/:id` - Update staff
- `PUT /admin/staff/:id/toggle` - Activate/deactivate
- `PUT /admin/staff/:id/reset-password` - Reset password
- `GET /admin/ledger` - System-wide financial summary
- `GET /admin/ledger/staff` - Per-staff financial summary
- `POST /contributions` - Record contribution
- `POST /loans` - Disburse loan
- `PUT /loans/:id/approve` - Approve loan
- `PUT /loans/:id/reject` - Reject loan
- `POST /loans/:id/repayment` - Record repayment
- `POST /benefits` - Record benefit withdrawal
- `POST /overheads` - Record overhead
- `GET /admin/settings` - Get settings
- `PUT /admin/settings/:key` - Update setting

## 🎨 UI/UX Features
- Clean, modern dashboard design
- Responsive layout (mobile-friendly)
- Real-time form validation
- Toast notifications for user feedback
- Modal dialogs for actions
- Tabbed interface for loan categories
- Progress indicators for beneficiary allocation
- Color-coded status badges
- Currency formatting (₦)
- Date/month formatting

## 🛡️ Security Best Practices
1. Change default admin password immediately
2. Use strong passwords (minimum 6 characters)
3. Keep JWT_SECRET secure in production
4. Enable HTTPS in production
5. Regularly backup the database
6. Review and audit user access

## 📝 Usage Tips

### For Staff Members:
1. Complete your profile information first
2. Add beneficiaries and ensure percentages total 100%
3. Apply for loans through the Loans section
4. Wait for admin approval before loan disbursement
5. Monitor your financial ledger regularly

### For Administrators:
1. Create staff accounts with unique staff numbers
2. Review pending loan applications promptly
3. Record monthly contributions regularly
4. Track loan repayments and update records
5. Generate reports from the Staff Ledger section
6. Configure system settings as needed

## 🐛 Troubleshooting

**Cannot login:**
- Verify correct portal (Staff vs Admin)
- Check email and password
- Ensure account is active

**Database errors:**
- Check file permissions on `database/welfare.db`
- Ensure SQLite is properly installed

**Port already in use:**
- Change PORT in `.env` file
- Kill process using port 3000

## 📄 License
This project is proprietary software for internal use.

## 👥 Support
For support and inquiries, contact the system administrator.

---

**Built with:** Node.js, Express, SQLite, vanilla JavaScript
**Version:** 1.0.0
