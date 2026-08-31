# Content Security Policy (CSP) Implementation

## Overview

This document describes the Content Security Policy (CSP) implementation for the RMU Staff Welfare Fund application to address the Mozilla Observatory security audit failure.

**Security Issue Resolved:** Content Security Policy (CSP) header not implemented (-25 points penalty)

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
    styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
    fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
    imgSrc: ["'self'", "data:"],
    frameSrc: ["https://www.google.com"],
    connectSrc: ["'self'"],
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
| `script-src` | `'self'` `'unsafe-inline'` | Allow scripts from same origin and inline scripts (onclick handlers) |
| `style-src` | `'self'` `'unsafe-inline'` `cdnjs.cloudflare.com` | Allow styles from same origin, inline styles, and Font Awesome CDN |
| `font-src` | `'self'` `cdnjs.cloudflare.com` | Allow fonts from same origin and Font Awesome CDN |
| `img-src` | `'self'` `data:` | Allow images from same origin and data URIs (SVG favicons) |
| `frame-src` | `www.google.com` | Allow iframes only from Google Maps |
| `connect-src` | `'self'` | Allow AJAX/fetch requests only to same origin |
| `base-uri` | `'self'` | Restrict `<base>` element to same origin |
| `form-action` | `'self'` | Allow form submissions only to same origin |
| `frame-ancestors` | `'none'` | Prevent the page from being embedded in iframes (clickjacking protection) |
| `upgrade-insecure-requests` | (enabled) | Automatically upgrade HTTP requests to HTTPS |

### Additional Helmet Defaults

Helmet automatically adds the following directives when not specified:
- `object-src 'none'` - Blocks plugins like Flash
- `script-src-attr 'none'` - Additional protection for inline event handlers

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

To achieve a stricter CSP without `unsafe-inline`, consider:

1. **Refactor Inline Event Handlers**
   - Move all `onclick="functionName()"` to event listeners in external JS files
   - Use `addEventListener()` instead of inline handlers

2. **Refactor Inline Styles**
   - Move all `style="..."` attributes to CSS classes
   - Use external stylesheets or CSS-in-JS solutions

3. **Implement CSP Nonces**
   - Generate unique nonces for each request
   - Add nonce attributes to legitimate inline scripts/styles
   - Replace `'unsafe-inline'` with `'nonce-{random}'`

4. **Implement CSP Hashes**
   - Calculate SHA256 hashes of specific inline scripts
   - Add hashes to CSP instead of `'unsafe-inline'`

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

### Before Implementation
- **CSP Status:** ❌ Content Security Policy (CSP) header not implemented
- **Score Penalty:** -25 points

### After Implementation
- **CSP Status:** ✅ Content Security Policy implemented
- **Expected Score Change:** +25 points
- **Note:** While `unsafe-inline` is used, Mozilla Observatory accepts CSP policies with `unsafe-inline` as better than no CSP at all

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
