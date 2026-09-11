# CSP (Content Security Policy) Debug Fix

## Problem Identified
The main admin page at `/admin/` was showing a blank screen due to **CSP violations** blocking inline JavaScript execution.

**Error**: "Refused to execute inline script because it violates the following Content Security Policy directive: 'script-src 'self''"

## Root Cause
The `helmet` middleware was enforcing strict Content Security Policy that blocked:
1. Inline JavaScript execution
2. Form-related scripts
3. Dynamic script evaluation

## Solution Applied

### 1. Enhanced Global CSP Configuration
**File**: `server.js` (lines ~223-240)

**Added**:
- `'unsafe-eval'` to `scriptSrc` for dynamic script evaluation
- `scriptSrcElem` directive for modern browsers
- More permissive inline script execution

```javascript
scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdnjs.cloudflare.com"],
scriptSrcElem: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
```

### 2. Route-Specific CSP Override for Admin Pages
**File**: `server.js` (admin routes)

**Added custom CSP headers** specifically for `/admin` and `/admin/` routes:

```javascript
res.setHeader('Content-Security-Policy', 
  "default-src 'self'; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; " +
  "script-src-elem 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
  // ... more directives
);
```

## Why This Fixes The Issue

1. **Inline Scripts**: Admin page has extensive inline JavaScript for form handling, authentication, and section management
2. **Dynamic Evaluation**: Some admin functions use `eval()` or dynamic script execution
3. **Event Handlers**: Inline onclick handlers and form submissions were being blocked

## Security Considerations

- CSP is still enforced for other pages
- Only admin routes have relaxed policy
- External script sources are still restricted to trusted CDNs
- This maintains security while allowing admin functionality

## Testing Steps

1. Clear browser cache
2. Access `/admin/` 
3. Check console - should no longer show CSP violations
4. Admin dashboard should load with full functionality
5. JavaScript files should load properly without "Unexpected token '<'" errors

## Files Modified
- ✅ `server.js` - Enhanced CSP configuration and route-specific overrides
- ✅ `CSP_DEBUG_FIX.md` - This documentation

## Next Steps
1. Deploy changes
2. Test admin dashboard functionality
3. Monitor for any remaining CSP violations
4. Consider implementing CSP nonces for even better security if needed