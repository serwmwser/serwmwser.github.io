import { bookMetadata } from "../seo";

export const metadata = bookMetadata("ru");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
