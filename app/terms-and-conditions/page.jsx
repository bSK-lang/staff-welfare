import LegalPage from '@/src/components/ui/LegalPage';

export const metadata = {
  title: 'Terms and Conditions',
  description: 'Terms and Conditions for membership in the RMU Staff Welfare Fund.',
};

const Section = ({ title, children }) => (
  <section style={{ marginBottom: '2rem' }}>
    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#7c3aed', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e2e8f0' }}>{title}</h2>
    {children}
  </section>
);
const P = ({ children }) => <p style={{ marginBottom: '0.75rem', color: '#4a5568' }}>{children}</p>;
const Li = ({ children }) => <li style={{ marginBottom: 6 }}>{children}</li>;

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      subtitle="Last updated: January 2026"
      accentColor="#7c3aed"
    >
      <P>By applying for membership or using the services of the RMU Staff Welfare Fund (&ldquo;RSWF&rdquo;, &ldquo;the Fund&rdquo;, &ldquo;we&rdquo;), you agree to be bound by these Terms and Conditions. Please read them carefully.</P>

      <Section title="1. Membership Eligibility">
        <P>Membership is open to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          <Li>Full-time permanent employees of the Regional Maritime University</Li>
          <Li>Contract employees with a minimum engagement period of 12 months</Li>
          <Li>Employees on confirmed appointment</Li>
        </ul>
        <P>Probationary staff and casual workers are not eligible for membership.</P>
      </Section>

      <Section title="2. Membership Application">
        <P>Applications must be submitted personally by the applicant through the official online portal or by submitting a paper form to the Welfare Office. All information provided must be accurate, complete, and truthful. Providing false information is grounds for immediate termination of membership.</P>
      </Section>

      <Section title="3. Monthly Contributions">
        <P>Members are required to make monthly contributions as agreed upon during the application process. Contributions are collected via payroll deduction. Members must notify the Welfare Office at least 30 days in advance of any changes to their contribution amount. Missed contributions of 3 or more consecutive months may result in suspension of benefit entitlements.</P>
      </Section>

      <Section title="4. Benefits and Entitlements">
        <P>Benefits are subject to availability of funds and compliance with the Fund&rsquo;s Constitution. The Fund reserves the right to adjust benefit amounts and categories at the discretion of the Board of Trustees. All benefit applications must be supported by relevant documentation. Fraudulent benefit claims will result in immediate termination of membership and potential legal action.</P>
      </Section>

      <Section title="5. Loans">
        <P>Loans provided by the Fund are subject to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          <Li>Current interest rates as set by the Board of Trustees</Li>
          <Li>Repayment via monthly payroll deductions</Li>
          <Li>A maximum of one active loan per category at any time</Li>
          <Li>Full repayment before a new loan of the same category is approved</Li>
        </ul>
      </Section>

      <Section title="6. Member Obligations">
        <P>Members are obligated to:</P>
        <ul style={{ paddingLeft: 20, marginBottom: '0.75rem', color: '#4a5568' }}>
          <Li>Keep their personal information up to date</Li>
          <Li>Notify the Welfare Office of any changes to employment status</Li>
          <Li>Repay any outstanding loans upon resignation or termination of employment</Li>
          <Li>Abide by the Fund&rsquo;s Constitution and any amendments approved at the AGM</Li>
        </ul>
      </Section>

      <Section title="7. Termination of Membership">
        <P>Membership may be terminated voluntarily by written request, or involuntarily for breach of these terms, non-payment of contributions, or fraudulent activity. Upon termination, all outstanding loans become immediately payable. Contribution refunds are subject to the Fund&rsquo;s Constitution and are not guaranteed.</P>
      </Section>

      <Section title="8. Dispute Resolution">
        <P>Any disputes regarding membership, benefits, or contributions should first be raised with the Welfare Officer. Unresolved disputes may be escalated to the Board of Trustees, whose decision is final. Members have the right to appeal to the Annual General Meeting as a last resort.</P>
      </Section>

      <Section title="9. Amendments">
        <P>The Fund reserves the right to amend these Terms and Conditions at any time. Members will be notified of material changes via email. Continued membership after notification constitutes acceptance of the revised terms.</P>
      </Section>

      <Section title="10. Governing Law">
        <P>These Terms and Conditions are governed by the laws of the Republic of Ghana. Any legal proceedings shall be conducted in the courts of Ghana.</P>
      </Section>
    </LegalPage>
  );
}
