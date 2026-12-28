import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";
import LocalNavigatorPageClient from "@/components/LocalNavigatorPageClient";
import FounderBanner from "@/components/FounderBanner";
import HomeHub from "@/components/HomeHub";

// The public home page always stays available, including for Google OAuth reviewers and search crawlers.
// App entry remains explicit through /play/ and the navigation links; do not redirect "/" to a gated app route.
export default function Home() {
  return (
    <>
      <SiteNav />
      <WorldPortalHome />
      <LocalNavigatorPageClient showBackLink={false} />
      <section className="mx-auto max-w-5xl space-y-4 px-3 pb-8 sm:px-5">
        <FounderBanner />
        <HomeHub />
      </section>
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-5">
        <SiteFooter />
      </div>
    </>
  );
}
