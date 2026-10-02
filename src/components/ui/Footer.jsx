import Link from 'next/link';
import Image from 'next/image';

export default function Footer() {
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-logo">
              <div className="footer-logo-icon">
                <Image src="/images/logo.png" alt="RSWF Logo" width={44} height={44} />
              </div>
              <div>
                <span className="footer-logo-title">RMU Staff Welfare Fund</span>
                <span className="footer-logo-sub">Member Services Portal</span>
              </div>
            </div>
            <p className="footer-tagline">
              Dedicated to the financial well-being and welfare of all registered staff members since 2001.
            </p>
            <div className="footer-social">
              <a href="#" aria-label="Facebook"><i className="fa-brands fa-facebook-f" /></a>
              <a href="#" aria-label="Twitter"><i className="fa-brands fa-x-twitter" /></a>
              <a href="#" aria-label="LinkedIn"><i className="fa-brands fa-linkedin-in" /></a>
              <a href="#" aria-label="Instagram"><i className="fa-brands fa-instagram" /></a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Quick Links</h4>
            <div className="footer-links">
              <Link href="/">Home</Link>
              <Link href="/about">About Us</Link>
              <Link href="/benefits">Benefits</Link>
              <Link href="/apply">Apply</Link>
              <Link href="/faq">FAQs</Link>
              <Link href="/enquiries">Enquiries</Link>
              <Link href="/login">Member Login</Link>
            </div>
          </div>

          <div className="footer-col">
            <h4>Contact Us</h4>
            <div className="footer-contact">
              <div className="footer-contact-item">
                <i className="fa-solid fa-phone" />
                <span>+233 243 129 246</span>
              </div>
              <div className="footer-contact-item">
                <i className="fa-solid fa-envelope" />
                <span>gabriel.akakpo@rmu.edu.gh</span>
              </div>
              <div className="footer-contact-item">
                <i className="fa-solid fa-location-dot" />
                <span>Regional Maritime University, Nungua, Accra, Ghana</span>
              </div>
              <div className="footer-contact-item">
                <i className="fa-regular fa-clock" />
                <span>Mon &ndash; Fri: 8:00 AM &ndash; 5:00 PM</span>
              </div>
            </div>
          </div>

          <div className="footer-col">
            <h4>Important</h4>
            <div className="footer-links">
              <Link href="/privacy-policy">Privacy Policy</Link>
              <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>
              <Link href="/cookie-policy">Cookie Policy</Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} RMU Staff Welfare Fund. All Rights Reserved.</span>
          <span>Designed with care for our members</span>
        </div>
      </div>
    </footer>
  );
}
