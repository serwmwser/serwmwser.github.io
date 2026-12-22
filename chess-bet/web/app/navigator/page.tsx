import type { Metadata } from "next";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import LocalNavigatorPageClient from "@/components/LocalNavigatorPageClient";
export const metadata:Metadata={
 title:"Local Navigator & Nearby Places | HiMeet",
 description:"Explore a map of your area, find nearby shops, cafes, pharmacies, transport and attractions, and connect with people on HiMeet.",
 alternates:{canonical:"/navigator/"},
 openGraph:{type:"website",url:"https://himeet.online/navigator/",siteName:"HiMeet",title:"Local Navigator | HiMeet",description:"Explore your local area and discover nearby places with HiMeet."},
 twitter:{card:"summary",title:"Local Navigator | HiMeet",description:"Explore your local area and discover nearby places with HiMeet."}
};
export default function NavigatorPage(){return <><Header/><SiteNav/><LocalNavigatorPageClient/><div className="mx-auto max-w-5xl px-3 sm:px-5"><SiteFooter/></div></>}
