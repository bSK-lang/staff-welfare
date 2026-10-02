import Link from 'next/link';
import Image from 'next/image';

/**
 * Shared layout for legal pages (Privacy Policy, T&C, Cookie Policy).
 * Keeps the existing standalone style of these pages — no Navbar/Footer
 * so they remain self-contained as before.
 */
export default function LegalPage({ title, subtitle, accentColor = '#1e3a8a', children }) {
  return (
    <div style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", lineHeight: 1.6, color: '#333', background: '#f8f9fa', minHeight: '100vh' }}>

      {/* Header */}
      <div style={{ background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}cc 100%)`, color: 'white', padding: '2rem 0', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: '1rem' }}>
            <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'white', opacity: 0.9 }}>
              <Image src="/images/logo.png" alt="RSWF" width={36} height={36} style={{ borderRadius: 8, background: 'white', padding: 4 }} />
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>RMU Staff Welfare Fund</span>
            </Link>
          </div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{title}</h1>
          {subtitle && <p style={{ opacity: 0.9, fontSize: '0.95rem' }}>{subtitle}</p>}
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 900, margin: '2rem auto', padding: '0 20px 4rem' }}>
        <div style={{ background: 'white', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', padding: '3rem' }}>
          {children}
        </div>

        {/* Back link */}
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: accentColor, fontWeight: 600, textDecoration: 'none' }}>
            <i className="fa-solid fa-arrow-left" /> Back to Home
          </Link>
          <span style={{ margin: '0 16px', color: '#ccc' }}>|</span>
          <Link href="/enquiries" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: accentColor, fontWeight: 600, textDecoration: 'none' }}>
            Contact Us <i className="fa-solid fa-envelope" />
          </Link>
        </div>
      </div>
    </div>
  );
}
