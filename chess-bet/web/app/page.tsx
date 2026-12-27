import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";
import LocalNavigatorPageClient from "@/components/LocalNavigatorPageClient";

// The public home page always stays available, including for Google OAuth reviewers and search crawlers.
// App entry remains explicit through /play/ and the navigation links; do not redirect "/" to a gated app route.
export default function Home() {
  return (
    <>
      <Header />
      <SiteNav />
      <WorldPortalHome />
      <LocalNavigatorPageClient showBackLink={false} />
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-5">
        <SiteFooter />
      </div>
    </>
  );
}
