import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';

interface FooterProps {
  onReplaySplash?: () => void;
}

export function Footer({ onReplaySplash }: FooterProps) {
  return (
    <footer className="border-t border-[#C5D7FF]/15 bg-[#051333] text-[#C5D7FF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogoPlaceholder size="sm" />
              <div>
                <div className="text-base font-bold text-white">
                  {BRAND_IDENTITY.brandMarkTitle}
                </div>
                <div className="text-xs font-medium text-[#C5D7FF]">
                  {BRAND_IDENTITY.poweredByProduct}
                </div>
              </div>
            </div>
            <p className="text-sm text-[#C5D7FF]/90 max-w-md leading-relaxed">
              One Platform. Every Learner. Unlimited Possibilities. Built for school learners,
              college students, competitive exam aspirants, and working professionals.
            </p>
            {onReplaySplash && (
              <button
                type="button"
                onClick={onReplaySplash}
                className="text-xs font-medium text-[#3B82F6] hover:underline cursor-pointer"
              >
                Replay Intro Animation
              </button>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">
              Platform
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/features" className="hover:text-white transition">
                  AI Learning Features
                </Link>
              </li>
              <li>
                <Link to="/learning" className="hover:text-white transition">
                  Learner Categories
                </Link>
              </li>
              <li>
                <Link to="/examinations" className="hover:text-white transition">
                  Examination Centre
                </Link>
              </li>
              <li>
                <Link to="/professional-learning" className="hover:text-white transition">
                  Professional Learning
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition">
                  About VIDYA × VIGYAN
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">
              Access & Legal
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/dashboard" className="hover:text-white transition">
                  Main Dashboard
                </Link>
              </li>
              <li>
                <Link to="/study-tracker" className="hover:text-white transition">
                  Local Study Tracker
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-white transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#C5D7FF]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#C5D7FF]/80">
          <p>
            © {new Date().getFullYear()} {BRAND_IDENTITY.productName} •{' '}
            {BRAND_IDENTITY.attribution}
          </p>
          <p>Official communication channels will be published prior to public launch.</p>
        </div>
      </div>
    </footer>
  );
}
