import LegalPage from '@/src/components/ui/LegalPage';

export const metadata = {
  title: 'Cookie Policy',
  description: 'Cookie Policy for the RMU Staff Welfare Fund — how and why we use cookies.',
};

const Section = ({ title, children }) => (
  <section style={{ marginBottom: '2rem' }}>
    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#10b981', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e2e8f0' }}>{title}</h2>
    {children}
  </section>
);
const P = ({ children }) => <p style={{ marginBottom: '0.75rem', color: '#4a5568' }}>{children}</p>;

export default function CookiePolicyPage() {
  return (
    <LegalPage
      title="Cookie Policy"
      subtitle="Last updated: January 2026"
      accentColor="#10b981"
    >
      <P>This Cookie Policy explains how the RMU Staff Welfare Fund (&ldquo;RSWF&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) uses cookies and similar technologies on our website and member portal.</P>

      <Section title="1. What Are Cookies?">
        <P>Cookies are small text files stored on your device when you visit a website. They allow the website to recognise your device and remember certain information about your visit, such as your login status and preferences.</P>
      </Section>

      <Section title="2. Cookies We Use">
        <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ background: '#f0fdf4' }}>
                {['Cookie Name','Type','Purpose','Duration'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#10b981', borderBottom: '2px solid #d1fae5' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['wf_token',       'Essential',    'Stores your authentication JWT token to keep you logged in',        'Session (8 hours)'],
                ['wf_user',        'Essential',    'Stores basic user information (name, role) for the UI',             'Session (8 hours)'],
                ['theme',          'Preference',   'Remembers your dark/light mode preference',                         'Persistent (1 year)'],
              ].map(([name, type, purpose, duration]) => (
                <tr key={name} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: '0.875rem' }}>{name}</td>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{ background: type === 'Essential' ? '#dcfce7' : '#dbeafe', color: type === 'Essential' ? '#15803d' : '#1e40af', padding: '2px 8px', borderRadius: 4, fontSize: '0.8rem', fontWeight: 600 }}>{type}</span>
                  </td>
                  <td style={{ padding: '10px 12px', color: '#4a5568' }}>{purpose}</td>
                  <td style={{ padding: '10px 12px', color: '#4a5568' }}>{duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="3. Essential vs Non-Essential Cookies">
        <P><strong>Essential cookies</strong> are strictly necessary for the website to function. They enable core functionality such as logging in to the Member Portal and maintaining your session. You cannot opt out of essential cookies as the site would not work without them.</P>
        <P><strong>Preference cookies</strong> remember your settings (such as dark mode) to improve your experience. These are stored locally in your browser&rsquo;s localStorage, not as traditional cookies.</P>
        <P>We do <strong>not</strong> use advertising, tracking, or analytics cookies. We do not share any cookie data with third parties for marketing purposes.</P>
      </Section>

      <Section title="4. Third-Party Services">
        <P>Our website loads Font Awesome icons from <strong>cdnjs.cloudflare.com</strong>. Cloudflare may set its own cookies for CDN performance and security purposes. These are governed by <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer" style={{ color: '#10b981', fontWeight: 600 }}>Cloudflare&rsquo;s Privacy Policy</a>.</P>
        <P>Our enquiries page embeds a Google Maps iframe. Google may set cookies when you interact with the map. These are governed by <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#10b981', fontWeight: 600 }}>Google&rsquo;s Privacy Policy</a>.</P>
      </Section>

      <Section title="5. Managing Cookies">
        <P>You can control cookies through your browser settings. Most browsers allow you to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['View and delete stored cookies','Block cookies from specific websites','Set preferences for first-party and third-party cookies'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
        <P>Please note that disabling essential cookies will prevent you from logging in to the Member Portal. Browser-specific cookie management instructions are available from your browser provider.</P>
      </Section>

      <Section title="6. Changes to This Policy">
        <P>We may update this Cookie Policy from time to time. Any changes will be posted on this page with an updated &ldquo;Last updated&rdquo; date. We encourage you to review this policy periodically.</P>
      </Section>

      <Section title="7. Contact Us">
        <P>If you have questions about our use of cookies, please contact us at <strong>gabriel.akakpo@rmu.edu.gh</strong> or call <strong>+233 243 129 246</strong>.</P>
      </Section>
    </LegalPage>
  );
}
