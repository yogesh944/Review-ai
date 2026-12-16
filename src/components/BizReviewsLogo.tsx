import Image from 'next/image';

export function BizReviewsLogo({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const heightClass =
    size === 'sm'
      ? 'h-6 sm:h-7'
      : size === 'lg'
        ? 'h-9 sm:h-10'
        : 'h-7 sm:h-8';

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <Image
        src="/bizreviews-pill.png"
        alt="BizReviews"
        width={1000}
        height={190}
        priority
        className={`${heightClass} w-auto object-contain`}
      />
    </span>
  );
}

export function BizReviewsIcon({
  size = 36,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src="/bizreviews-icon.png"
      alt="BizReviews logo mark"
      width={size}
      height={size}
      priority
      className={`rounded-xl shrink-0 shadow-xs ${className}`}
    />
  );
}
