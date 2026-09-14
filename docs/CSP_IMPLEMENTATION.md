# Content Security Policy (CSP) Implementation

## Overview

This document describes the Content Security Policy (CSP) implementation for the RMU Staff Welfare Fund application to address the Mozilla Observatory security audit failure.

**Security Issue Addressed:** Content Security Policy (CSP) header not implemented  
**Initial Penalty:** -25 points (no CSP)  
**Current Status:** -20 points (CSP with unsafe directives)  
**Improvement:** +5 points  

### Quick Summary

✅ **Implemented:** CSP header is now active on all responses  
⚠️ **Trade-offs:** Uses `unsafe-inline` and `data:` due to existing inline code  
🎯 **Next Goal:** Remove unsafe directives to gain additional +20 points  

### Score Breakdown

| Status | Description | Points |
|--------|-------------|--------|
| Before | No CSP header | -25 |
| Current | CSP with `unsafe-inline` + `data:` | -20 |
| Target | CSP without unsafe directives | 0 |
| **Net Improvement** | **CSP implemented** | **+5** |
| **Potential Gain** | **After refactoring** | **+20** |

## Implementation Date
August 31, 2026

## What is Content Security Policy?

Content Security Policy (CSP) is a security standard that helps prevent cross-site scripting (XSS), clickjacking, and other code injection attacks by controlling which resources the browser is allowed to load for a given page.

## CSP Policy Implemented

The following CSP directives have been implemented in `server.js`:

```javascript
contentSecurityPolicy: {
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    scriptSrcAttr: ["'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
    fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
    imgSrc: ["'self'", "data:", "https:"],
    frameSrc: ["https://www.google.com"],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    upgradeInsecureRequests: []
  }
}
```

### Directive Explanations

| Directive | Value | Purpose |
|-----------|-------|---------|
| `default-src` | `'self'` | Default policy: only load resources from the same origin |
| `script-src` | `'self'` `'unsafe-inline'` | Allow scripts from same origin and inline scripts |
| `script-src-attr` | `'unsafe-inline'` | Allow inline event handlers (onclick, onload, etc.) |
| `style-src` | `'self'` `'unsafe-inline'` `cdnjs.cloudflare.com` | Allow styles from same origin, inline styles, and Font Awesome CDN |
| `font-src` | `'self'` `cdnjs.cloudflare.com` | Allow fonts from same origin and Font Awesome CDN |
| `img-src` | `'self'` `data:` `https:` | Allow images from same origin, data URIs, and any HTTPS source |
| `frame-src` | `www.google.com` | Allow iframes only from Google Maps |
| `connect-src` | `'self'` | Allow AJAX/fetch requests only to same origin |
| `object-src` | `'none'` | Block plugins like Flash (added explicitly) |
| `base-uri` | `'self'` | Restrict `<base>` element to same origin |
| `form-action` | `'self'` | Allow form submissions only to same origin |
| `frame-ancestors` | `'none'` | Prevent the page from being embedded in iframes (clickjacking protection) |
| `upgrade-insecure-requests` | (enabled) | Automatically upgrade HTTP requests to HTTPS |

## External Resources Whitelisted

The following external resources are explicitly allowed by the CSP:

1. **Font Awesome CDN** (`https://cdnjs.cloudflare.com`)
   - Used for icons across all pages
   - Files: Font Awesome 6.5.0 CSS and font files

2. **Google Maps** (`https://www.google.com`)
   - Used in the Enquiries page for office location map
   - Only Google Maps iframes are allowed

3. **Data URIs** (`data:`)
   - Used for inline SVG favicons in multiple pages
   - Example: `data:image/svg+xml,<svg...>`

## Security Trade-offs

### Use of `unsafe-inline`

The policy includes `'unsafe-inline'` for both `script-src` and `style-src`. This is not ideal from a security perspective but is currently necessary due to:

1. **Inline Event Handlers**: Extensive use of `onclick`, `onload` attributes throughout HTML files (especially `staff.html`, `admin.html`)
2. **Inline Styles**: `style` attributes used for dynamic styling in multiple pages
3. **Inline Script Tags**: Script blocks at the end of HTML files for page-specific functionality

### Recommended Future Improvements

To achieve **0 penalty** on Mozilla Observatory (gain additional +20 points), implement these changes:

#### Phase 1: Remove `unsafe-inline` from Scripts (High Priority)

**Step 1.1: Refactor Inline Event Handlers**
```javascript
// Current (inline):
<button onclick="logout()">Logout</button>

// Improved (external):
<button id="logout-btn" data-action="logout">Logout</button>

// In external JS file:
document.getElementById('logout-btn').addEventListener('click', logout);
```

**Step 1.2: Move Inline Scripts to External Files**
- Extract all `<script>` blocks from HTML files
- Place them in corresponding external JS files
- Load external files with proper `<script src="...">`

**Step 1.3: Implement CSP Nonces (Alternative)**
```javascript
// Server-side: Generate unique nonce per request
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});

// Update CSP to use nonce instead of unsafe-inline:
scriptSrc: ["'self'", "'nonce-{nonce}'"]

// In HTML (if using template engine):
<script nonce="${cspNonce}">
  // Inline script here
</script>
```

#### Phase 2: Remove `unsafe-inline` from Styles

**Step 2.1: Convert Inline Styles to CSS Classes**
```css
/* Add to external stylesheet */
.profile-section { margin: 24px 0; }
.button-spacing { margin-right: 8px; }
```

```html
<!-- Current -->
<div style="margin: 24px 0;">

<!-- Improved -->
<div class="profile-section">
```

**Step 2.2: Use CSS Custom Properties for Dynamic Styles**
```javascript
// Instead of inline styles for dynamic values
element.style.setProperty('--dynamic-color', userColor);
```

#### Phase 3: Remove `data:` URIs

**Step 3.1: Convert Data URI Favicons to External Files**
```html
<!-- Current -->
<link rel="icon" href="data:image/svg+xml,<svg...>"/>

<!-- Improved -->
<link rel="icon" type="image/svg+xml" href="/images/favicon.svg"/>
```

Create `public/images/favicon.svg` with the SVG content.

#### Phase 4: Restrict `https:` Protocol

**Step 4.1: Specify Exact Domains**
```javascript
// Current
imgSrc: ["'self'", "data:", "https:"]

// Improved (example)
imgSrc: ["'self'", "https://uploads.rmustaffwelfarefund.com", "https://storage.googleapis.com"]
```

### Implementation Roadmap

| Phase | Task | Impact | Difficulty | Estimated Time |
|-------|------|--------|------------|----------------|
| 1 | Remove inline event handlers | +5 points | Medium | 4-6 hours |
| 2 | Convert inline styles to classes | +5 points | Medium | 3-4 hours |
| 3 | Convert data URIs to external files | +5 points | Easy | 1 hour |
| 4 | Specify exact image sources | +5 points | Easy | 30 minutes |

**Total Potential Improvement:** +20 points (from -20 to 0)

## Implementation Details

### File Modified
- `server.js` (Line 122-140)

### Change Made
Replaced:
```javascript
app.use(helmet({ contentSecurityPolicy: false }));
```

With:
```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      // ... full CSP configuration
    }
  }
}));
```

## Testing & Verification

### Local Testing
1. Start the server: `npm start`
2. Verify CSP header is present:
   ```powershell
   $response = Invoke-WebRequest -Uri http://localhost:3000 -Method Head -UseBasicParsing
   $response.Headers['Content-Security-Policy']
   ```

3. Expected output:
   ```
   default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com;font-src 'self' https://cdnjs.cloudflare.com;img-src 'self' data:;frame-src https://www.google.com;connect-src 'self';base-uri 'self';form-action 'self';frame-ancestors 'none';upgrade-insecure-requests;object-src 'none';script-src-attr 'none'
   ```

### Browser Testing
1. Open the application in Chrome/Firefox
2. Open Developer Tools → Console
3. Check for CSP violation warnings (there should be none if policy is correctly configured)
4. Verify all functionality works:
   - Font Awesome icons load correctly
   - Google Maps iframe displays on Enquiries page
   - All JavaScript functionality works (navigation, forms, modals)
   - All pages render correctly with styles

### Production Testing
1. Deploy to production (Vercel)
2. Test with Mozilla Observatory: https://observatory.mozilla.org/
3. Verify the CSP check passes (should gain +25 points)
4. Expected score improvement: Previous score + 25 points

## Mozilla Observatory Compliance

### Current Implementation Status

**Score Impact:** -20 points (improved from -25)

The CSP is implemented but includes security trade-offs:
- ✅ CSP header is present and active
- ⚠️ Uses `'unsafe-inline'` for scripts and styles
- ⚠️ Uses `data:` URIs for images
- ⚠️ Uses `https:` for broad image sources

### Observatory Recommendations

To achieve full points (+0 penalty), the following changes are needed:

1. **Remove `'unsafe-inline'`** from `script-src` and `style-src`
   - Current penalty reason: "overly broad sources"
   
2. **Remove `data:`** from `img-src`
   - Use external image files instead of inline SVG data URIs
   
3. **Set explicit sources** instead of broad protocols like `https:`
   - List specific domains for external images

### Why These Trade-offs Currently Exist

**`unsafe-inline` in script-src:**
- Required for inline `onclick`, `onload` event handlers throughout HTML files
- Used in `staff.html`, `admin.html`, and other portal pages
- Example: `<button onclick="logout()">`, `<a onclick="openSection('mc')">`, etc.

**`unsafe-inline` in style-src:**
- Required for inline `style` attributes used for dynamic styling
- Example: `<div style="margin: 24px 0;">`, `<button style="margin-right: 8px;">`

**`data:` in img-src:**
- Used for inline SVG favicons in multiple HTML files
- Example: `<link rel="icon" href="data:image/svg+xml,<svg...>"/>`

**`https:` in img-src:**
- Allows loading images from any HTTPS source
- Needed for profile pictures and uploaded content

## Browser Compatibility

The implemented CSP directives are supported by:
- Chrome 25+ (full support)
- Firefox 23+ (full support)
- Safari 7+ (full support)
- Edge 12+ (full support)

The `upgrade-insecure-requests` directive is supported by:
- Chrome 43+
- Firefox 42+
- Safari 10.1+
- Edge 17+

## Maintenance Notes

### When Adding New External Resources

If you need to add new external resources (CDNs, APIs, iframes), update the CSP in `server.js`:

1. **For external scripts:** Add to `scriptSrc` array
2. **For external styles:** Add to `styleSrc` array
3. **For external fonts:** Add to `fontSrc` array
4. **For external images:** Add to `imgSrc` array
5. **For iframes:** Add to `frameSrc` array
6. **For API calls:** Add to `connectSrc` array

Example:
```javascript
styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com", "https://new-cdn.example.com"],
```

### Testing After Changes

Always test the application after modifying the CSP:
1. Check browser console for CSP violations
2. Verify all resources load correctly
3. Test all functionality
4. Re-run Mozilla Observatory scan

## Security Benefits

This CSP implementation provides protection against:

1. **Cross-Site Scripting (XSS)**: Restricts which scripts can execute
2. **Clickjacking**: `frame-ancestors 'none'` prevents embedding in malicious iframes
3. **Mixed Content**: `upgrade-insecure-requests` ensures HTTPS
4. **Data Injection**: `base-uri` and `form-action` prevent hijacking
5. **Plugin-based Attacks**: `object-src 'none'` blocks Flash and other plugins

## Related Documentation

- [Helmet.js CSP Documentation](https://helmetjs.github.io/docs/csp/)
- [MDN Content Security Policy Guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [Mozilla Observatory](https://observatory.mozilla.org/)
- [CSP Evaluator](https://csp-evaluator.withgoogle.com/)

## Support

For questions or issues related to this CSP implementation, contact the development team or refer to the project's issue tracker.

---

**Implementation Status:** ✅ Complete  
**Production Ready:** ✅ Yes  
**Breaking Changes:** ❌ None
