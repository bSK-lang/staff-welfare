import Link from 'next/link';
import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import PageHero from '@/src/components/ui/PageHero';
import BenefitsClient from './BenefitsClient';

export const metadata = {
  title: 'Benefits',
  description: 'Explore the full range of welfare benefits offered by the RMU Staff Welfare Fund.',
};

const BENEFITS = [
  { icon:'fa-heart-pulse',          title:'Medical Assistance',        badge:'Emergency', badgeClass:'badge-warning',  desc:'Financial support for medical bills, hospitalisation, surgeries, and treatment costs for members and their immediate family.', max:'Up to ₵10,000 per claim', time:'Up to 24 hours', who:'Active members (at least 12 months)' },
  { icon:'fa-hands-holding-heart',  title:'Bereavement Support',       badge:'Welfare',   badgeClass:'badge-accent',   desc:'Compassionate grants during times of loss, covering funerary expenses for members or immediate family members.',              max:'Up to ₵20,000',           time:'Up to 24 hours', who:'All active members' },
  { icon:'fa-graduation-cap',       title:'Education Support',         badge:'Education', badgeClass:'badge-success',  desc:"Annual bursary for members' children in primary, secondary, or tertiary education, and for professional development programmes.", max:'As on the bill',          time:'Up to 24 hours', who:'Active members (at least 12 months)' },
  { icon:'fa-bolt',                 title:'Emergency Loan',            badge:'Emergency', badgeClass:'badge-warning',  desc:'Quick-access emergency loans for urgent financial needs, repayable over 3–12 months via payroll deduction.',                    max:'Up to ₵10,000',           time:'Up to 24 hours', who:'Active members (at least 12 months)', accent:true },
  { icon:'fa-calendar-days',        title:'Long Term Loan',            badge:'Financial', badgeClass:'badge-primary',  desc:'Extended repayment period loans for major financial needs and long-term projects.',                                               max:'Up to ₵20,000',           time:'Up to 24 hours', who:'Members (at least 12 months)' },
  { icon:'fa-car',                  title:'Vehicle Loan',              badge:'Financial', badgeClass:'badge-primary',  desc:"Vehicle acquisition loans to improve members' transportation and quality of life.",                                             max:'Up to ₵100,000',          time:'Up to 24 hours', who:'Members (at least 12 months)' },
  { icon:'fa-building',             title:'Construction Loan',         badge:'Financial', badgeClass:'badge-primary',  desc:'Loans to assist members with building, renovation, or home improvement projects.',                                             max:'Up to ₵200,000',          time:'Up to 24 hours', who:'Members (at least 12 months)' },
  { icon:'fa-users-between-lines',  title:'Group Loans',               badge:'Financial', badgeClass:'badge-primary',  desc:'Seasonal and special occasion loans including Christmas Loan, Easter Loan, Chairman Loan, and others.',                         max:'Varies by loan type',     time:'Up to 24 hours', who:'Active members' },
  { icon:'fa-baby',                 title:'Maternity / Paternity Grant',badge:'Welfare',  badgeClass:'badge-accent',   desc:'A congratulatory grant for members welcoming a new child, to assist with associated costs.',                                   max:'Varies',                  time:'Up to 24 hours', who:'All active members' },
  { icon:'fa-certificate',          title:'Professional Development Grant',badge:'Education',badgeClass:'badge-success',desc:'Financial support for professional certifications, trainings, and conferences relevant to the member\'s career growth.',    max:'Varies',                  time:'Up to 24 hours', who:'Active members (at least 12 months)' },
];

const TABLE_ROWS = BENEFITS.map(b => ({
  title: b.title, badge: b.badge, badgeClass: b.badgeClass,
  max: b.max, time: b.time, who: b.who,
}));

const STEPS = [
  { n:'1', title:'Login',            desc:'Log in to your Member Portal using your Employee ID and password.' },
  { n:'2', title:'Select Benefit',   desc:'Choose the benefit category you are applying for from the available list.' },
  { n:'3', title:'Submit Documents', desc:'Upload the required supporting documents for your chosen benefit.' },
  { n:'4', title:'Track Status',     desc:'Track your application status in real time from your dashboard.' },
];

export default function BenefitsPage() {
  return (
    <>
      <Navbar activePath="/benefits" />
      <PageHero
        title="Our Welfare Benefits"
        subtitle="Comprehensive financial support and welfare assistance for all registered members."
        breadcrumb="Benefits"
      />

      {/* BENEFITS GRID */}
      <section className="section">
        <div className="container">
          <div className="grid grid-3" id="benefits-grid">
            {BENEFITS.map((b, i) => (
              <article key={b.title} className={`benefit-card reveal${i % 3 !== 0 ? ' reveal-delay-' + (i % 3) : ''}`}>
                <div className="benefit-card-header">
                  <div className={`card-icon${b.accent ? ' accent' : ''}`}>
                    <i className={`fa-solid ${b.icon}`} />
                  </div>
                  <span className={`badge ${b.badgeClass}`}>{b.badge}</span>
                </div>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
                <div className="benefit-meta">
                  <div className="benefit-meta-item"><i className="fa-solid fa-coins" /><span>{b.max}</span></div>
                  <div className="benefit-meta-item"><i className="fa-regular fa-clock" /><span>{b.time}</span></div>
                  <div className="benefit-meta-item"><i className="fa-solid fa-users" /><span>{b.who}</span></div>
                </div>
                <div style={{ paddingTop: 16, marginTop: 'auto' }}>
                  <Link href="/apply" className="btn btn-primary btn-sm">
                    <i className="fa-solid fa-file-circle-plus" /> Apply for This Benefit
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* COMPARISON TABLE */}
      <section className="section bg-lighter" aria-labelledby="table-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="table-heading">Benefits at a Glance</h2>
          </div>
          <div style={{ overflowX: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Benefit</th>
                  <th>Category</th>
                  <th>Max Amount</th>
                  <th>Processing Time</th>
                  <th>Min. Membership</th>
                </tr>
              </thead>
              <tbody>
                {TABLE_ROWS.map(r => (
                  <tr key={r.title}>
                    <td>{r.title}</td>
                    <td><span className={`badge ${r.badgeClass}`}>{r.badge}</span></td>
                    <td>{r.max}</td>
                    <td>{r.time}</td>
                    <td>{r.who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* HOW TO APPLY */}
      <section className="section" aria-labelledby="apply-how-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="apply-how-heading">How to Apply for a Benefit</h2>
          </div>
          <div className="steps-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            {STEPS.map(s => (
              <div key={s.n} className="step-item">
                <div className="step-number">{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center" style={{ marginTop: 48 }}>
            <Link href="/apply" className="btn btn-primary btn-lg">
              <i className="fa-solid fa-file-circle-plus" /> Apply for a Benefit
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <div className="container">
          <h2>Ready to Access Your Benefits?</h2>
          <p>Log in to your Member Portal to apply for benefits or contact us for assistance.</p>
          <div className="cta-actions">
            <Link href="/login" className="btn btn-white btn-lg">
              <i className="fa-solid fa-right-to-bracket" /> Member Login
            </Link>
            <Link href="/apply" className="btn btn-outline-white btn-lg">
              <i className="fa-solid fa-user-plus" /> Apply for Membership
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      <BenefitsClient />
    </>
  );
}
