import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import LocalNavigatorCategoryPageClient from "@/components/LocalNavigatorCategoryPageClient";
const CATEGORIES = [
 {slug:"shops",ru:"Магазины",en:"Shops"},
 {slug:"cafes",ru:"Кафе",en:"Cafes"},
 {slug:"pharmacies",ru:"Аптеки",en:"Pharmacies"},
 {slug:"hospitals",ru:"Больницы",en:"Hospitals"},
 {slug:"transport",ru:"Транспорт",en:"Transport"},
 {slug:"fuel",ru:"Заправки",en:"Fuel"},
 {slug:"atms",ru:"Банкоматы",en:"ATMs"},
 {slug:"attractions",ru:"Достопримечательности",en:"Attractions"}
];
export const dynamicParams = false;
export function generateStaticParams(){return CATEGORIES.map(({slug})=>({category:slug}));}
export async function generateMetadata({params}:{params:{category:string}}):Promise<Metadata>{
 const item=CATEGORIES.find(category=>category.slug===params.category);
 if(!item)return {};
 const title=`${item.en} Near Me | HiMeet Local Navigator`;
 const description=`Find nearby ${item.en.toLowerCase()} with the HiMeet local navigator. Explore the map and get directions.`;
 const canonical=`/navigator/${item.slug}/`;
 return {
  title,
  description,
  alternates:{canonical},
  openGraph:{type:"website",url:`https://himeet.online${canonical}`,siteName:"HiMeet",title,description},
  twitter:{card:"summary",title,description}
 };
}
export default function NavigatorCategoryPage({params}:{params:{category:string}}){
 if(!CATEGORIES.some(item=>item.slug===params.category))notFound();
 return <><Header/><SiteNav/><LocalNavigatorCategoryPageClient category={params.category}/><div className="mx-auto max-w-5xl px-3 sm:px-5"><SiteFooter/></div></>;
}
