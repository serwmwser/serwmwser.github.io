import { bookMetadata } from "../seo";

export const metadata = bookMetadata("es");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
