import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import type { ReactNode } from 'react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { AboutAndContactSection } from '../components/landing/AboutAndContactSection';
import { AiFeaturesSection } from '../components/landing/AiFeaturesSection';
import { ExaminationCentreSection } from '../components/landing/ExaminationCentreSection';
import { LearnerCategoriesSection } from '../components/landing/LearnerCategoriesSection';
import { ProfessionalLearningSection } from '../components/landing/ProfessionalLearningSection';
import { usePageMeta } from '../hooks/usePageMeta';

function PublicPageLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  usePageMeta(title, description);

  return (
    <div className="min-h-screen flex flex-col bg-[#071B45]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export function FeaturesPage() {
  return (
    <PublicPageLayout
      title="AI Learning Features"
      description="Explore UNIVERSAL AI LEARNING roadmap features including AI Tutor, PDF learning, notes, mind maps, flashcards, and analytics."
    >
      <AiFeaturesSection />
    </PublicPageLayout>
  );
}

export function LearningPage() {
  return (
    <PublicPageLayout
      title="Learning Categories"
      description="Dedicated learning tracks for School, College, Competitive Examinations, and Professional Upskilling."
    >
      <LearnerCategoriesSection />
    </PublicPageLayout>
  );
}

export function ExaminationsPage() {
  return (
    <PublicPageLayout
      title="Examination Centre"
      description="Browse configurable examinations across Medical, Engineering, Government Recruitment, Defence, Management, Law, University, and School."
    >
      <ExaminationCentreSection />
    </PublicPageLayout>
  );
}

export function ProfessionalLearningPage() {
  return (
    <PublicPageLayout
      title="Professional Learning"
      description="Programming, Web & App Development, AI/ML, Data Science, Cybersecurity, Cloud, DevOps, Interviews & Certifications."
    >
      <ProfessionalLearningSection />
    </PublicPageLayout>
  );
}

export function AboutPage() {
  return (
    <PublicPageLayout
      title="About VIDYA × VIGYAN"
      description="Learn about UNIVERSAL AI LEARNING and the VIDYA × VIGYAN vision."
    >
      <AboutAndContactSection />
    </PublicPageLayout>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PublicPageLayout
      title="Privacy Policy"
      description="Privacy principles, session security, and user data isolation at UNIVERSAL AI LEARNING."
    >
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 text-white space-y-6">
        <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
        <p className="text-sm text-[#C5D7FF] leading-relaxed">
          {BRAND_IDENTITY.productName} ({BRAND_IDENTITY.attribution}) enforces strict
          user-level data isolation. Passwords are hashed using bcrypt, refresh tokens are
          hashed and rotated in the database, and personal study documents are never shared
          across learners.
        </p>
        <p className="text-sm text-[#C5D7FF] leading-relaxed">
          Complete legal privacy policy disclosures will be finalized prior to public
          production launch.
        </p>
      </section>
    </PublicPageLayout>
  );
}

export function TermsPage() {
  return (
    <PublicPageLayout
      title="Terms & Conditions"
      description="Terms of service and academic integrity guidelines for UNIVERSAL AI LEARNING."
    >
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 text-white space-y-6">
        <h1 className="text-3xl font-extrabold">Terms &amp; Conditions</h1>
        <p className="text-sm text-[#C5D7FF] leading-relaxed">
          Learners agree to upload only materials they are authorised to study and never to
          circumvent DRM, paywalls, or copyright protections.
        </p>
        <p className="text-sm text-[#C5D7FF] leading-relaxed">
          Full legal terms and institutional agreements will be published before general
          availability.
        </p>
      </section>
    </PublicPageLayout>
  );
}
