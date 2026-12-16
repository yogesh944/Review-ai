import { Plus_Jakarta_Sans } from 'next/font/google';
import { HomeNavbar } from '@/components/HomeNavbar';
import { SiteFooter } from '@/components/SiteFooter';
import { getAuthenticatedSessionContext } from '@/lib/auth';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap' });
const pageContainer = 'w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20';

/**
 * Shared full-width editorial layout with sticky header and SiteFooter for policy pages.
 */
export async function LegalPageShell({
  badge,
  title,
  description,
  children,
}: {
  badge: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const session = await getAuthenticatedSessionContext().catch(() => null);
  const primaryHref = session ? '/admin' : '/signup';
  const primaryLabel = session ? 'Open Brand Dashboard' : 'Get started · from ₹699';

  return (
    <div id="top" className={`${font.className} min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col`}>
      <HomeNavbar
        isSignedIn={Boolean(session)}
        isSuperAdmin={Boolean(session?.isSuperAdmin)}
      />

      <main className={`${pageContainer} flex-1 py-12 sm:py-16`}>
        <div className="max-w-3xl space-y-8">
          <div>
            <span className="inline-flex items-center rounded-full border border-[#EDD600] bg-[#FBF4C4] px-3 py-1 text-xs font-semibold text-[#1C1B18]">
              {badge}
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1C1B18]">
              {title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#6B675E]">{description}</p>
          </div>
          {children}
        </div>
      </main>

      <SiteFooter
        isSignedIn={Boolean(session)}
        isSuperAdmin={Boolean(session?.isSuperAdmin)}
        primaryHref={primaryHref}
        primaryLabel={primaryLabel}
      />
    </div>
  );
}
