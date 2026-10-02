import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import PageHero from '@/src/components/ui/PageHero';
import EnquiriesForm from './EnquiriesForm';

export const metadata = {
  title: 'Enquiries',
  description: 'Get in touch with the RMU Staff Welfare Fund team. We respond to all enquiries within 2 working days.',
};

const CONTACT_INFO = [
  { icon: 'fa-phone',        title: 'Phone',          lines: ['+233 243 129 246', 'Mon - Fri, 8:00 AM - 5:00 PM'] },
  { icon: 'fa-envelope',     title: 'Email',          lines: ['gabriel.akakpo@rmu.edu.gh', 'We respond within 2 working days'] },
  { icon: 'fa-location-dot', title: 'Office Address', lines: ['Regional Maritime University', 'Nungua, Accra,', 'Ghana'] },
  { icon: 'fa-regular fa-clock', title: 'Office Hours', lines: ['Monday - Friday: 8:00 AM - 5:00 PM', 'Saturday - Sunday: Closed'] },
];

export default function EnquiriesPage() {
  return (
    <>
      <Navbar activePath="/enquiries" />
      <PageHero
        title="Get in Touch"
        subtitle="We aim to respond to all enquiries within 2 working days."
        breadcrumb="Enquiries"
      />

      <section className="section">
        <div className="container">
          <div className="grid grid-2" style={{ gap: 40, alignItems: 'flex-start' }}>

            {/* FORM COLUMN */}
            <div>
              <h2 style={{ fontSize: '1.375rem', marginBottom: 8 }}>Send Us a Message</h2>
              <p style={{ marginBottom: 24, color: 'var(--text-medium)' }}>
                Fill in the form below and a member of our team will get back to you shortly.
              </p>
              <EnquiriesForm />
            </div>

            {/* CONTACT INFO COLUMN */}
            <div>
              <h2 style={{ fontSize: '1.375rem', marginBottom: 20 }}>Contact Information</h2>

              {CONTACT_INFO.map(c => (
                <div key={c.title} className="contact-info-card">
                  <div className="contact-info-icon">
                    <i className={`fa-solid ${c.icon}`} />
                  </div>
                  <div className="contact-info-body">
                    <h4>{c.title}</h4>
                    <p>
                      {c.lines.map((line, i) => (
                        <span key={i}>
                          {i > 0 && <><br /><small>{line}</small></>}
                          {i === 0 && line}
                        </span>
                      ))}
                    </p>
                  </div>
                </div>
              ))}

              <div className="map-container">
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3970.7306350390145!2d-0.06674272525456985!3d5.606747494374117!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xfdf8688ea341e25%3A0xdae24b44d8dd6c04!2sRegional%20Maritime%20University!5e0!3m2!1sen!2sgh!4v1787944165710!5m2!1sen!2sgh"
                  width="100%"
                  height="400"
                  style={{ border: 0, borderRadius: 12 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title="Regional Maritime University Location Map"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
