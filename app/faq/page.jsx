import Link from 'next/link';
import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import PageHero from '@/src/components/ui/PageHero';
import FaqClient from './FaqClient';

export const metadata = {
  title: 'FAQs',
  description: 'Frequently asked questions about the RMU Staff Welfare Fund — membership, benefits, contributions, and applications.',
};

const FAQS = {
  membership: [
    { q: 'How do I apply for membership?',                     a: 'You can apply online by clicking "Apply Now" and completing the four-step membership application form. You will need your Employee ID, personal details, bank information, and supporting documents including your Staff ID and passport photograph.' },
    { q: 'What are the eligibility requirements for membership?', a: 'You are eligible if you are: (1) a full-time permanent staff member, (2) a contract staff member with a minimum engagement of 12 months, (3) a staff member on confirmed appointment, or (4) a retired staff member seeking legacy membership. Probationary staff are not eligible.' },
    { q: 'How long does the application process take?',        a: 'The standard processing time is 5–10 working days from the date your completed application is received. You will be notified by email once a decision has been made.' },
    { q: 'Can I apply for membership on behalf of someone else?', a: 'No. Membership applications must be submitted personally by the applicant. The application requires your personal declaration and signature.' },
    { q: 'Can I cancel my membership?',                        a: 'Yes, you can voluntarily withdraw from the Scheme by submitting a written withdrawal request to the Welfare Office. Note that voluntary withdrawal may affect your entitlement to a refund of contributions depending on the circumstances outlined in our Constitution.' },
  ],
  benefits: [
    { q: 'What benefits am I entitled to as a member?',        a: 'Your entitlement depends on your contribution level and length of membership. Active members have access to medical assistance, bereavement support, emergency loans, and more. A full breakdown is available on our Benefits page.' },
    { q: 'How do I apply for a welfare benefit?',              a: 'Log in to the Member Portal, navigate to "Apply for Benefit," select the relevant benefit category, complete the form, and upload the required supporting documents.' },
    { q: 'How long does it take to process a benefit request?',a: 'Emergency loans are typically processed within 48–72 hours. Standard welfare benefits take 5–14 working days. Complex claims may take 14–21 working days.' },
    { q: 'Is there a limit on how many times I can apply for benefits?', a: 'Limits vary by benefit type. For example, the education bursary may be claimed once per child per academic year. Emergency loans may only have one active loan at a time.' },
    { q: 'How are benefit amounts determined?',                a: 'Benefit amounts are determined by your contribution level, years of active membership, and the nature of the claim. The Board reviews and sets benefit ceilings annually.' },
  ],
  contributions: [
    { q: 'How much are the monthly contributions?',            a: 'Monthly contributions are tiered. You choose your tier at the time of application and can change it once per year.' },
    { q: 'Can I change my contribution level?',                a: 'Yes. You may change your contribution level once per calendar year by submitting a written request to the Welfare Office before the 15th of the preceding month.' },
    { q: 'What happens if I miss a contribution?',             a: 'Missing up to 2 consecutive contributions will result in a warning notice. Missed contributions of 3 or more consecutive months may lead to suspension of benefit access until arrears are cleared.' },
    { q: 'Can I make a lump sum or advance contribution?',     a: 'Yes. You may make advance contributions covering up to 6 months at a time. Lump sum payments must be approved by the Treasurer and will be reflected in your contribution history within 5 working days.' },
    { q: 'Are contributions refundable upon resignation?',     a: 'Contributions are generally non-refundable as they are pooled for collective welfare. However, in exceptional cases such as redundancy or severe financial hardship, a partial refund may be considered by the Board.' },
  ],
  applications: [
    { q: 'What documents do I need to apply for membership?',  a: 'Required documents are: (1) valid Staff ID Card, (2) recent passport photograph. Some benefit applications may require additional supporting documents such as medical reports or letters.' },
    { q: 'How do I track the status of my application?',       a: 'Log in to the Member Portal and go to "My Applications" to view the real-time status of all your submissions. You will also receive email notifications at each stage.' },
    { q: 'What happens if my application is rejected?',        a: 'You will receive an email explaining the reason for rejection. You have the right to appeal within 14 days of the decision. Appeals must be submitted in writing to the Welfare Officer with any additional supporting evidence.' },
    { q: 'Can I appeal a benefit decision?',                   a: 'Yes. All members have the right to appeal. Submit your written appeal with supporting documentation to the Welfare Office within 14 days of the decision notification.' },
    { q: 'How do I update my personal or bank information?',   a: 'Log in to the Member Portal and navigate to "My Profile" to update your personal details. For bank account changes, you must submit a formal request to the Welfare Office with your updated bank statement.' },
  ],
};

const CATEGORY_LABELS = {
  membership:    'Membership',
  benefits:      'Benefits',
  contributions: 'Contributions',
  applications:  'Applications & Account',
};

export default function FaqPage() {
  return (
    <>
      <Navbar activePath="/faq" />
      <PageHero
        title="Frequently Asked Questions"
        subtitle="Find answers to the most common questions about the RMU Staff Welfare Fund."
        breadcrumb="FAQs"
      />

      {/* FAQ CONTENT */}
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container" style={{ maxWidth: 760 }}>
          {Object.entries(FAQS).map(([cat, items]) => (
            <div key={cat}>
              <h3 style={{ fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--primary)', margin: '32px 0 12px', fontWeight: 700 }}>
                {CATEGORY_LABELS[cat]}
              </h3>
              <div data-accordion-group="">
                {items.map((item, i) => (
                  <div key={i} className="accordion-item" data-category={cat}>
                    <div className="accordion-header" role="button" tabIndex={0}>
                      <span className="accordion-question">{item.q}</span>
                      <span className="accordion-icon"><i className="fa-solid fa-plus" /></span>
                    </div>
                    <div className="accordion-body">
                      <p>{item.a}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* STILL HAVE QUESTIONS */}
          <div style={{ marginTop: 48, background: 'var(--bg-lighter)', borderRadius: 'var(--radius)', padding: 32, textAlign: 'center', border: '1px solid rgba(0,87,184,0.15)' }}>
            <i className="fa-solid fa-headset" style={{ fontSize: '2.5rem', color: 'var(--primary)', marginBottom: 16, display: 'block' }} />
            <h3 style={{ marginBottom: 8 }}>Still Have Questions?</h3>
            <p style={{ maxWidth: 400, margin: '0 auto 24px' }}>Our welfare team is happy to help. Reach out to us and we&apos;ll respond within 2 working days.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/enquiries" className="btn btn-primary"><i className="fa-solid fa-envelope" /> Contact Us</Link>
              <Link href="/apply" className="btn btn-outline"><i className="fa-solid fa-user-plus" /> Apply Now</Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <FaqClient />
    </>
  );
}
