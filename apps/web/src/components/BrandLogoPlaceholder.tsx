import { BRAND_IDENTITY } from '@universal-ai-learning/shared';

interface BrandLogoPlaceholderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Displays the official uploaded VIDYA × VIGYAN logo preserving its exact
 * original 1:1 proportions, colours, borders, and typography without cropping,
 * stretching, or recolouring.
 */
export function BrandLogoPlaceholder({
  size = 'md',
  className = '',
}: BrandLogoPlaceholderProps) {
  const dimension =
    size === 'sm'
      ? 'h-10 w-10 sm:h-11 sm:w-11 rounded-xl p-0.5'
      : size === 'lg'
        ? 'h-28 w-28 sm:h-36 sm:w-36 rounded-2xl p-1'
        : 'h-14 w-14 sm:h-16 sm:w-16 rounded-xl p-0.5';

  return (
    <div
      className={`${dimension} aspect-square bg-[#FDFDFD] border border-[#F98F08]/45 shadow-sm flex items-center justify-center shrink-0 ${className}`}
      title={`${BRAND_IDENTITY.brandMarkTitle} — ${BRAND_IDENTITY.poweredByProduct}`}
    >
      <img
        src={BRAND_IDENTITY.officialLogoPath}
        alt="VIDYA × VIGYAN official logo"
        className="h-full w-full object-contain select-none"
      />
    </div>
  );
}
