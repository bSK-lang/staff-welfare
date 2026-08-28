# Cookie Policy

**Regional Maritime University Staff Welfare Fund Management System**  
**Effective Date:** January 1, 2026  
**Last Updated:** August 28, 2026

---

## 1. Introduction

This Cookie Policy explains how the RMU Staff Welfare Fund Management System ("System", "Platform", "we", "us", "our") uses cookies and similar tracking technologies when you visit https://staff-welfare.vercel.app.

This policy should be read together with our [Privacy Policy](PRIVACY_POLICY.md) and [Terms and Conditions](TERMS_AND_CONDITIONS.md).

**By using our System, you consent to the use of cookies as described in this policy.**

---

## 2. What Are Cookies?

Cookies are small text files that are placed on your device (computer, smartphone, tablet) when you visit a website. They are widely used to make websites work more efficiently and provide information to website owners.

### 2.1 Types of Storage Technologies We Use

Our System uses the following technologies:

**Cookies:**
- Small files stored by your web browser
- Contain data such as preferences or session information
- Can be session cookies (deleted when browser closes) or persistent cookies (remain until expiration)

**Local Storage:**
- HTML5 web storage for larger amounts of data
- Persists even after browser is closed
- Used for user preferences and settings

**Session Storage:**
- Similar to local storage but temporary
- Data is cleared when the browser tab/window is closed
- Used for temporary authentication tokens

---

## 3. How We Use Cookies

### 3.1 Essential Cookies (Strictly Necessary)

These cookies are essential for the System to function properly. Without them, core features would not work.

| Cookie/Storage | Purpose | Duration | Type |
|----------------|---------|----------|------|
| `wf_token` | JWT authentication token for secure login | Session/8 hours | Local Storage |
| `wf_user` | Stores user information (ID, email, name, role) | Session/8 hours | Local Storage |
| Session cookies | Maintains your logged-in state across pages | Session | HTTP Cookie |

**What these do:**
- Authenticate your identity
- Maintain your logged-in state
- Verify authorization for protected pages
- Enable role-based access control (staff vs admin)

**These cookies cannot be disabled** as the System requires them to function.

---

### 3.2 Functional Cookies

These cookies enable enhanced functionality and personalization.

| Cookie/Storage | Purpose | Duration | Type |
|----------------|---------|----------|------|
| `theme` | Remembers your dark/light mode preference | Persistent | Local Storage |
| `admin_active_section` | Remembers last viewed admin section | Session | Session Storage |

**What these do:**
- Remember your theme preference (dark/light mode)
- Restore your last viewed section when returning
- Preserve your UI preferences
- Enhance user experience

**You can clear these** by:
- Clearing browser storage
- Using browser developer tools
- Logging out and back in

---

### 3.3 Security Cookies

These cookies help protect your account and prevent unauthorized access.

| Purpose | Duration | Type |
|---------|----------|------|
| Auto-logout timer data | 5 minutes (admin) | In-memory only |
| CSRF protection tokens | Session | HTTP Cookie |
| Rate limiting counters | 15 minutes | Server-side |

**What these do:**
- Track inactivity for auto-logout (administrators)
- Prevent cross-site request forgery attacks
- Limit login attempts to prevent brute-force attacks
- Monitor for suspicious activity

---

## 4. Third-Party Cookies

Our System is hosted by third-party service providers who may set their own cookies:

### 4.1 Vercel (Hosting Platform)

**Purpose:**
- Content delivery and caching
- Performance optimization
- Security protection
- Analytics (if enabled)

**Privacy Policy:** https://vercel.com/legal/privacy-policy

### 4.2 Neon (Database Hosting)

**Purpose:**
- Database connections
- Query optimization
- Service monitoring

**Privacy Policy:** https://neon.tech/privacy-policy

**Note:** We do not use third-party advertising or tracking cookies. We do not share your data with advertising networks.

---

## 5. What Information Do Cookies Collect?

The cookies we use collect the following information:

### 5.1 Authentication Cookies
- User ID (numeric identifier)
- Email address
- Staff/Welfare number
- User role (staff/admin)
- Login timestamp
- Session token

### 5.2 Preference Cookies
- Theme preference (light/dark)
- Last active section (admin portal)
- UI customization settings

### 5.3 Security Cookies
- IP address
- Login attempts
- Session activity
- Inactivity duration

### 5.4 What We DON'T Collect
- Browsing history on other websites
- Personal data from other sites
- Third-party advertising data
- Social media tracking
- Behavioral advertising data

---

## 6. How Long Do Cookies Last?

### 6.1 Session Cookies
- Deleted when you close your browser
- Used for temporary authentication
- Session storage data

**Duration:** Until browser/tab is closed

### 6.2 Persistent Cookies
- Remain after browser is closed
- JWT tokens expire after 8 hours (default)
- Theme preferences persist indefinitely

**Duration:** Varies (see table in Section 3)

### 6.3 Security Timers
- Auto-logout: 5 minutes of inactivity (admin)
- Token expiration: 8 hours from login
- Rate limiting: 15-minute windows

---

## 7. Managing Cookies

### 7.1 Browser Settings

You can control cookies through your browser settings:

**Google Chrome:**
1. Settings → Privacy and security → Cookies and other site data
2. Choose your preference
3. Manage exceptions for specific sites

**Mozilla Firefox:**
1. Settings → Privacy & Security
2. Cookies and Site Data section
3. Manage individual permissions

**Microsoft Edge:**
1. Settings → Cookies and site permissions
2. Manage and delete cookies
3. Block third-party cookies

**Safari:**
1. Preferences → Privacy
2. Manage Website Data
3. Block all cookies or specific sites

### 7.2 Clearing System Data

**To log out completely:**
1. Click "Sign Out" button
2. Clears authentication tokens
3. Redirects to login page

**To reset preferences:**
1. Open browser developer tools (F12)
2. Go to Application → Storage
3. Clear Local Storage and Session Storage
4. Refresh the page

**To clear all data:**
- Use browser's "Clear browsing data" option
- Select "Cookies and other site data"
- Choose time range and clear

### 7.3 Impact of Blocking Cookies

If you block or delete cookies:

**Essential Cookies (blocked):**
- ❌ Cannot log in to the System
- ❌ Cannot maintain authenticated session
- ❌ System will not function properly

**Functional Cookies (blocked):**
- ⚠️ Theme preference will not be saved
- ⚠️ Active section will not be remembered
- ✅ Core features will still work

**Recommendation:** Allow essential cookies for proper System functionality.

---

## 8. Cookie Consent

### 8.1 Consent Mechanism

By using this System, you provide consent to our use of cookies by:
- Accessing the login page
- Logging into your account
- Continuing to use the System after reading this policy

### 8.2 Withdrawing Consent

You may withdraw consent by:
- Logging out of the System
- Clearing your browser cookies
- Blocking cookies in browser settings
- Discontinuing use of the System

**Note:** Withdrawing consent for essential cookies will prevent you from using the System.

### 8.3 Updates to Consent

If we introduce new types of cookies:
- We will update this policy
- We will notify users of material changes
- Continued use implies renewed consent

---

## 9. Cookies and Privacy

### 9.1 Data Protection

Cookie data is protected by:
- HTTPS/TLS encryption during transmission
- Secure storage on your device
- Token expiration and rotation
- Server-side validation

### 9.2 Data Retention

Cookie data is retained:
- For the duration specified in Section 6
- Until you clear browser data
- Until you log out (session cookies)
- Until token expiration

### 9.3 Data Sharing

Cookie information:
- Is NOT sold to third parties
- Is NOT used for advertising
- Is NOT shared with data brokers
- May be shared with hosting providers (Vercel, Neon) for technical purposes

---

## 10. Security Measures

### 10.1 Cookie Security

Our cookies are secured through:
- **HttpOnly flags:** Prevents JavaScript access (where applicable)
- **Secure flags:** Requires HTTPS transmission
- **SameSite attributes:** Prevents CSRF attacks
- **Token expiration:** Automatic invalidation after 8 hours

### 10.2 Authentication Security

JWT tokens stored in cookies:
- Are cryptographically signed
- Cannot be tampered with
- Expire automatically
- Are validated on every request

### 10.3 Auto-Logout Protection

For administrators:
- 5-minute inactivity timer
- Automatic session termination
- Prevents unauthorized access
- Clears authentication cookies

---

## 11. Children's Privacy

This System is intended for adult RMU staff members only. We do not knowingly collect cookie data from individuals under 18 years of age.

---

## 12. International Users

### 12.1 Data Location

Cookies may store data that is:
- Processed on your local device
- Transmitted to servers in Ghana
- Stored on servers in the USA (Vercel, Neon)
- Subject to US and Ghanaian privacy laws

### 12.2 GDPR Compliance

For users in the European Economic Area:
- Cookie consent is obtained before non-essential cookies
- You have the right to withdraw consent
- You can request deletion of cookie-related data
- Cookie data is processed lawfully and transparently

---

## 13. Updates to This Policy

### 13.1 Policy Changes

We may update this Cookie Policy to reflect:
- Changes in our cookie practices
- New cookie technologies
- Legal or regulatory requirements
- User feedback and concerns

### 13.2 Notification of Changes

We will notify you of material changes by:
- Updating the "Last Updated" date
- Sending email notifications
- Displaying system announcements
- Posting notice on the login page

**Continued use of the System after changes constitutes acceptance of the updated policy.**

---

## 14. Technical Details

### 14.1 Cookie Names and Details

**Authentication:**
```javascript
// Local Storage
localStorage.setItem('wf_token', 'JWT_TOKEN_STRING');
localStorage.setItem('wf_user', JSON.stringify({
  id: 123,
  email: 'user@example.com',
  staff_number: 'RMUSWF198',
  type: 'staff',
  name: 'John Doe'
}));
```

**Preferences:**
```javascript
// Local Storage
localStorage.setItem('theme', 'dark'); // or 'light'

// Session Storage
sessionStorage.setItem('admin_active_section', 'sec-dashboard');
```

### 14.2 Token Structure

JWT tokens contain:
- User ID (encrypted)
- User type (staff/admin)
- Staff number
- Issue timestamp
- Expiration timestamp

**Example (decoded):**
```json
{
  "id": 123,
  "type": "staff",
  "staff_number": "RMUSWF198",
  "iat": 1703779200,
  "exp": 1703808000
}
```

### 14.3 Storage Limits

- **Local Storage:** ~5-10MB per domain
- **Session Storage:** ~5-10MB per domain
- **Cookies:** ~4KB per cookie

We use minimal storage to ensure:
- Fast performance
- Low data usage
- Privacy protection

---

## 15. Contact Information

For questions about our use of cookies:

**RMU Staff Welfare Fund Secretariat**  
Regional Maritime University  
Nungua, Accra, Ghana

**Email:** admin@welfare.org  
**System URL:** https://staff-welfare.vercel.app

**Response Time:** We will respond to cookie-related inquiries within 5 business days.

---

## 16. Additional Resources

**Learn More About Cookies:**
- All About Cookies: https://www.allaboutcookies.org
- Your Online Choices: https://www.youronlinechoices.com
- Network Advertising Initiative: https://www.networkadvertising.org

**Browser Privacy Settings:**
- Chrome: chrome://settings/privacy
- Firefox: about:preferences#privacy
- Safari: Safari → Preferences → Privacy
- Edge: edge://settings/privacy

---

## 17. Summary

**Quick Overview:**

✅ **We use cookies for:**
- Authentication and security
- User preferences (theme, settings)
- Session management

❌ **We do NOT use cookies for:**
- Advertising or tracking
- Selling your data
- Behavioral profiling
- Cross-site tracking

📋 **You can:**
- View cookies in browser settings
- Clear cookies anytime
- Block non-essential cookies
- Opt out of functional cookies

⚠️ **Important:**
- Essential cookies are required for the System to work
- Blocking them will prevent login and access
- We respect your privacy and use minimal tracking

---

**Version:** 1.0.0  
**Effective Date:** January 1, 2026  
**Last Updated:** August 28, 2026

---

*This Cookie Policy is designed to be transparent about our data practices and give you control over your information.*
