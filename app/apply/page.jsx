import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import PageHero from '@/src/components/ui/PageHero';
import ApplyForm from './ApplyForm';

export const metadata = {
  title: 'Apply for Membership',
  description: 'Apply for membership to the RMU Staff Welfare Fund. Complete our simple online application form.',
};

export default function ApplyPage() {
  return (
    <>
      <Navbar activePath="/apply" />
      <PageHero
        title="Membership Application"
        subtitle="Complete the form below to apply for RMU Staff Welfare Fund membership."
        breadcrumb="Apply"
      />
      <section className="section bg-lighter" style={{ paddingBottom: 80 }}>
        <div className="container" style={{ maxWidth: 780 }}>
          <ApplyForm />
        </div>
      </section>
      <Footer />
    </>
  );
}
