import Link from 'next/link';
import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import PageHero from '@/src/components/ui/PageHero';
import AboutClient from './AboutClient';

export const metadata = {
  title: 'About Us',
  description: 'Learn about the RMU Staff Welfare Fund — our history, mission, values, and leadership team.',
};

const VALUES = [
  { icon: 'fa-shield-halved', title: 'Integrity',     desc: 'We operate with complete honesty and transparency in all member-facing and administrative activities.' },
  { icon: 'fa-eye',           title: 'Transparency',  desc: 'All financial records, contribution accounts, and disbursement decisions are open to scrutiny by members.' },
  { icon: 'fa-heart',         title: 'Compassion',    desc: 'We approach every welfare request with empathy, understanding that members reach out during their most vulnerable moments.' },
  { icon: 'fa-scale-balanced',title: 'Fairness',      desc: 'Benefits are allocated using clear, transparent criteria that apply equally to every member regardless of seniority.' },
  { icon: 'fa-users',         title: 'Community',     desc: 'We foster a sense of belonging and mutual support among all members of the Scheme.' },
  { icon: 'fa-star',          title: 'Excellence',    desc: 'We continuously improve our processes, benefits, and member experience to deliver world-class welfare services.' },
];

const TIMELINE = [
  { year: '2001', title: 'Founded',                desc: 'RSWF was established by 42 founding members with three core benefit categories: medical, bereavement, and emergency loans.' },
  { year: '2015', title: 'Expansion',              desc: 'Membership grew to 500+. Education bursary and emergency loan benefits were introduced.' },
  { year: '2018', title: 'Constitution Ratified',  desc: 'A formal Constitution was ratified at the Annual General Meeting, establishing governance structures and member rights.' },
  { year: '2021', title: 'Digital Transformation', desc: 'Online application portal launched. Processing time reduced from 21 days to under 10 days for most applications.' },
  { year: '2026', title: 'Today',                  desc: '215 active members, GHC 6M+ in total assets, 15+ benefit categories. Stronger than ever.' },
];

const LEADERS = [
  { initials: 'GA', name: 'Dr. Gabriel S. Akakpo',  title: 'Chairman',           bio: 'Oversees the strategic direction and governance of the Fund.' },
  { initials: 'MD', name: 'Mr. Michael Dzikunu',    title: 'Secretary',           bio: 'Manages administrative operations and member communications.' },
  { initials: 'SO', name: 'Mr. Samuel Otu-Doku',    title: 'Financial Secretary', bio: 'Oversees financial management and member contributions.' },
  { initials: 'JD', name: 'Mrs. Juliana J.A. Denyo',title: 'Executive Member',    bio: 'Supports welfare operations and member services.' },
  { initials: 'JA', name: 'Mr. Julius Y. Adadey',   title: 'Executive Member',    bio: 'Contributes to strategic planning and member support.' },
];

const GOV_CARDS = [
  { icon: 'fa-scale-balanced', color: 'var(--primary)',       title: 'Board of Trustees', sub: '7-member Board' },
  { icon: 'fa-magnifying-glass',color: 'var(--accent)',       title: 'Annual Audit',      sub: 'Independent auditors' },
  { icon: 'fa-users',           color: 'var(--success)',      title: 'AGM',               sub: 'Annual General Meeting' },
  { icon: 'fa-file-contract',   color: 'var(--primary-light)',title: 'Constitution',      sub: 'Version 3.0 (2024)' },
];

export default function AboutPage() {
  return (
    <>
      <Navbar activePath="/about" />
      <PageHero
        title="About the RMU Staff Welfare Fund"
        subtitle="Our history, mission, and commitment to every member."
        breadcrumb="About Us"
      />

      {/* MISSION & VISION */}
      <section className="section">
        <div className="container">
          <div className="grid grid-2" style={{ gap: 32 }}>
            <div className="card reveal" style={{ borderTop: '4px solid var(--primary)' }}>
              <div className="card-icon lg"><i className="fa-solid fa-bullseye" /></div>
              <h3 style={{ fontSize: '1.375rem', marginBottom: 12 }}>Our Mission</h3>
              <p>To provide accessible, equitable, and transparent welfare support to all registered staff members, ensuring financial security and peace of mind for members and their families during times of need.</p>
            </div>
            <div className="card reveal reveal-delay-1" style={{ borderTop: '4px solid var(--accent)' }}>
              <div className="card-icon lg accent"><i className="fa-solid fa-eye" /></div>
              <h3 style={{ fontSize: '1.375rem', marginBottom: 12 }}>Our Vision</h3>
              <p>To be the most trusted, member-focused welfare cooperative in Ghana — a scheme where every member feels genuinely supported, valued, and heard in every aspect of their welfare journey.</p>
            </div>
          </div>
        </div>
      </section>

      {/* OUR STORY */}
      <section className="section bg-lighter" aria-labelledby="story-heading">
        <div className="container">
          <div className="grid grid-2" style={{ gap: 48, alignItems: 'flex-start' }}>
            <div>
              <h2 className="section-title" id="story-heading">How We Started</h2>
              <p style={{ marginBottom: 16 }}>The RMU Staff Welfare Fund was founded in 2001 by a small group of dedicated employees who recognised the need for a structured, member-driven welfare fund. What began as a grassroots initiative has grown into one of the most reputable staff welfare cooperatives in Ghana.</p>
              <p>Over the years, we have grown our total assets to GHC 6 million, onboarded 215 active members, and expanded our benefit categories. Every decision we make is guided by our Constitution and our unwavering commitment to our members.</p>
            </div>
            <div className="timeline reveal">
              {TIMELINE.map(t => (
                <div key={t.year} className="timeline-item">
                  <div className="timeline-dot" />
                  <div className="timeline-year">{t.year}</div>
                  <div className="timeline-title">{t.title}</div>
                  <p className="timeline-text">{t.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CORE VALUES */}
      <section className="section" aria-labelledby="values-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="values-heading">Our Core Values</h2>
          </div>
          <div className="grid grid-3 reveal">
            {VALUES.map((v, i) => (
              <div key={v.title} className={`value-card${i > 0 ? ' reveal-delay-' + Math.min(i, 4) : ''}`}>
                <div className="value-icon"><i className={`fa-solid ${v.icon}`} /></div>
                <h3>{v.title}</h3>
                <p>{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LEADERSHIP */}
      <section className="section bg-lighter" aria-labelledby="leadership-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="leadership-heading">Meet Our Executives</h2>
            <p className="section-subtitle">Dedicated leaders committed to serving our members with integrity and excellence.</p>
          </div>
          <div className="grid reveal" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            {LEADERS.map(l => (
              <div key={l.initials} className="leader-card">
                <div className="leader-avatar">{l.initials}</div>
                <div className="leader-name">{l.name}</div>
                <div className="leader-title">{l.title}</div>
                <p className="leader-bio">{l.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GOVERNANCE */}
      <section className="section" aria-labelledby="gov-heading">
        <div className="container">
          <div className="grid grid-2" style={{ gap: 48, alignItems: 'center' }}>
            <div>
              <h2 className="section-title" id="gov-heading">Constitution &amp; Governance</h2>
              <p style={{ marginBottom: 16 }}>The Scheme is governed by a ratified Constitution that outlines the rights and obligations of all members, the procedures for benefit applications, and the structure of the Board of Trustees.</p>
              <p style={{ marginBottom: 24 }}>All financial decisions are subject to Board approval and periodic review by an independent auditor. Members have the right to access audited accounts at any time.</p>
              <a href="/resources" className="btn btn-primary">
                <i className="fa-solid fa-file-pdf" /> Download Constitution
              </a>
            </div>
            <div className="reveal">
              <div className="grid grid-2" style={{ gap: 16 }}>
                {GOV_CARDS.map(g => (
                  <div key={g.title} className="card" style={{ padding: 20, textAlign: 'center' }}>
                    <i className={`fa-solid ${g.icon}`} style={{ fontSize: '2rem', color: g.color, marginBottom: 12 }} />
                    <h4>{g.title}</h4>
                    <p style={{ fontSize: '0.875rem' }}>{g.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <div className="container">
          <h2>Ready to Join Our Community?</h2>
          <p>Apply for membership today and gain access to all the welfare benefits the Scheme has to offer.</p>
          <div className="cta-actions">
            <Link href="/apply" className="btn btn-white btn-lg">
              <i className="fa-solid fa-user-plus" /> Apply Now
            </Link>
            <Link href="/enquiries" className="btn btn-outline-white btn-lg">
              <i className="fa-solid fa-envelope" /> Contact Us
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      <AboutClient />
    </>
  );
}
