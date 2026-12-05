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
      ? 'h-8'
      : size === 'lg'
        ? 'h-11 sm:h-12'
        : 'h-9 sm:h-10';

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <Image
        src="/bizreviews-pill.png"
        alt="BizReviews"
        width={1020}
        height={250}
        priority
        className={`${heightClass} w-auto rounded-full shadow-sm shadow-[#0F172A]/15`}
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
