import LegalPage from '@/src/components/ui/LegalPage';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for the RMU Staff Welfare Fund — how we collect, use, and protect your personal data.',
};

const Section = ({ title, children }) => (
  <section style={{ marginBottom: '2rem' }}>
    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e3a8a', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e2e8f0' }}>{title}</h2>
    {children}
  </section>
);

const P = ({ children, style }) => <p style={{ marginBottom: '0.75rem', color: '#4a5568', ...style }}>{children}</p>;

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      subtitle="Last updated: January 2026"
      accentColor="#1e3a8a"
    >
      <P>The RMU Staff Welfare Fund (&ldquo;RSWF&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) is committed to protecting the privacy and security of your personal information. This Privacy Policy explains how we collect, use, store, and protect your data when you interact with our services.</P>

      <Section title="1. Information We Collect">
        <P>We collect personal information that you provide directly to us, including:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['Full name, date of birth, and gender','Contact details (email, phone, address)','Employment information (staff ID, department, job title)','Financial information (bank account details, contribution amounts)','Next of kin details','Identification documents (staff ID, passport photographs)'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
        <P>We also collect information automatically when you use our online portal, including login timestamps, IP addresses, and browser information for security and audit purposes.</P>
      </Section>

      <Section title="2. How We Use Your Information">
        <P>We use your personal information to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['Process and manage your welfare scheme membership','Administer benefit applications and disbursements','Send notifications about your account, contributions, and benefit requests','Comply with legal and regulatory obligations','Maintain accurate financial records for auditing purposes','Improve our services and member experience'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
      </Section>

      <Section title="3. Data Sharing">
        <P>We do not sell or rent your personal information to third parties. We may share your information with:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['Authorised fund administrators and trustees who require access to perform their duties','Regulatory authorities when required by law','Independent auditors during annual financial audits','Email service providers solely for sending account notifications'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
      </Section>

      <Section title="4. Data Security">
        <P>We implement appropriate technical and organisational measures to protect your personal information, including:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['Encrypted data transmission (HTTPS/TLS)','Secure, password-protected databases','Role-based access controls limiting data access to authorised personnel only','Regular security reviews and updates'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
      </Section>

      <Section title="5. Data Retention">
        <P>We retain your personal information for as long as your membership is active and for a period of 7 years after your membership ends, in accordance with financial record-keeping requirements. Audit logs are retained for a minimum of 5 years.</P>
      </Section>

      <Section title="6. Your Rights">
        <P>You have the right to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          {['Access the personal information we hold about you','Request correction of inaccurate information','Request deletion of your data (subject to legal retention requirements)','Object to certain processing of your data','Receive a copy of your data in a portable format'].map(i => <li key={i} style={{ marginBottom: 6 }}>{i}</li>)}
        </ul>
        <P>To exercise any of these rights, please contact us at <strong>gabriel.akakpo@rmu.edu.gh</strong>.</P>
      </Section>

      <Section title="7. Cookies">
        <P>Our website uses essential cookies for authentication and security. We do not use tracking or advertising cookies. Please see our <a href="/cookie-policy" style={{ color: '#1e3a8a', fontWeight: 600 }}>Cookie Policy</a> for full details.</P>
      </Section>

      <Section title="8. Contact Us">
        <P>If you have questions about this Privacy Policy or how we handle your personal data, please contact:</P>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginTop: 8 }}>
          <P style={{ margin: 0 }}><strong>RMU Staff Welfare Fund</strong><br />Regional Maritime University, Nungua, Accra, Ghana<br />Email: gabriel.akakpo@rmu.edu.gh<br />Phone: +233 243 129 246</P>
        </div>
      </Section>
    </LegalPage>
  );
}
