"use client";
import SeoPage from "@/components/SeoPage";
import { useApp } from "@/lib/ctx";
import { EN, RU } from "./content";
export default function SocialFeedPage(){const {lang}=useApp();return <SeoPage c={lang==="ru"?RU:EN}/>;}
