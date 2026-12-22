import type { Metadata } from "next";
import ProfileClient from "./ProfileClient";

type Props = { searchParams?: { name?: string | string[]; tab?: string | string[] } };

export function generateMetadata({ searchParams }: Props): Metadata {
  const nameValue = searchParams?.name;
  const name = Array.isArray(nameValue) ? nameValue[0] : nameValue;
  const tabValue = searchParams?.tab;
  const tab = Array.isArray(tabValue) ? tabValue[0] : tabValue;
  const onlyProfileName = Object.keys(searchParams ?? {}).every((key) => key === "name");
  const publicProfile = Boolean(name && /^[a-z0-9_-]{2,40}$/i.test(name) && onlyProfileName && !tab);

  return {
    title: publicProfile ? `@${name} — Public Profile | HiMeet` : "HiMeet Profile",
    description: publicProfile
      ? `View @${name}'s public profile on HiMeet: posts, photos, interests and services.`
      : "Open your HiMeet profile and account features.",
    alternates: publicProfile
      ? { canonical: `https://himeet.online/u/?name=${encodeURIComponent(name!)}` }
      : { canonical: "https://himeet.online/u/" },
    robots: publicProfile
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

export default function ProfilePage() {
  return <ProfileClient />;
}
