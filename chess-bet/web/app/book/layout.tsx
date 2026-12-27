import { bookMetadata, bookJsonLd } from "./seo";

export const metadata = bookMetadata("en");

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: bookJsonLd() }} />
      {children}
    </>
  );
}
