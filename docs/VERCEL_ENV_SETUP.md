# Vercel Environment Variable Setup

## Add RESEND_API_KEY to Vercel

Your Resend API key has been added to your local `.env` file. Now you need to add it to Vercel for production.

### Option 1: Via Vercel Dashboard (Recommended)

1. Go to your Vercel project: https://vercel.com/bsk-langs-team/staff-welfare
2. Click **Settings** tab
3. Click **Environment Variables** in the sidebar
4. Click **Add New**
5. Fill in:
   ```
   Key: RESEND_API_KEY
   Value: re_Dd5JNNYv_KitP9EajjBYhP2w2szmDapf1
   Environment: Production (check this)
   ```
6. Click **Save**
7. **Important:** Redeploy your application for the changes to take effect
   - Go to **Deployments** tab
   - Click the three dots menu on the latest deployment
   - Click **Redeploy**

### Option 2: Via Vercel CLI

If you have Vercel CLI installed:

```bash
# Navigate to project directory
cd "c:\staff welfare"

# Add environment variable
vercel env add RESEND_API_KEY

# When prompted:
# - Enter value: re_Dd5JNNYv_KitP9EajjBYhP2w2szmDapf1
# - Select environments: Production
# - Confirm

# Redeploy
vercel --prod
```

---

## Verify Setup

After adding the environment variable and redeploying:

1. Go to your production site
2. Navigate to `/login`
3. Click **"Forgot Password?"**
4. Test the complete flow:
   - Enter your email, Staff ID, and Welfare ID
   - Click **"Send OTP"**
   - Check your email for the OTP code
   - Enter OTP and new password
   - Click **"Reset Password"**
   - Success! Try logging in with your new password

---

## Current Status

✅ **Local Development:** 
- RESEND_API_KEY added to `.env`
- Ready to test locally

⏳ **Production (Vercel):** 
- RESEND_API_KEY needs to be added manually
- Follow steps above

---

## Troubleshooting

If emails aren't sending:

1. **Check Vercel Logs:**
   - Go to your Vercel project → Deployments
   - Click on the latest deployment
   - Click **Functions** tab
   - Look for errors related to Resend

2. **Verify API Key:**
   - Make sure you added the exact key: `re_Dd5JNNYv_KitP9EajjBYhP2w2szmDapf1`
   - No extra spaces or quotes

3. **Check Resend Dashboard:**
   - Go to https://resend.com/emails
   - Check if emails are being sent
   - Look at delivery status

4. **Redeploy:**
   - Environment variables require a redeploy to take effect
   - Make sure you redeployed after adding the variable

---

## Your Resend Account Info

- **API Key:** `re_Dd5JNNYv_KitP9EajjBYhP2w2szmDapf1`
- **Dashboard:** https://resend.com/overview
- **Free Tier:** 100 emails/day (perfect for testing)
- **Sender Email:** `onboarding@resend.dev` (test email)

**Note:** After domain verification, update sender email in `services/emailService.js`

---

## Next Steps

1. ✅ API key added to local `.env` - DONE
2. ⏳ Add API key to Vercel Production environment
3. ⏳ Redeploy on Vercel
4. ⏳ Test password reset flow on production
5. 🔄 (Optional) Verify custom domain and update sender email

---

**Status:** Ready for testing locally, needs Vercel setup for production
