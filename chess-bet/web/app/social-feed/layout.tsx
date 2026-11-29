import type { Metadata } from "next";
import { EN } from "./content";
const SITE="https://himeet.online";
export const metadata:Metadata={
 title:EN.seoTitle,description:EN.seoDesc,
 keywords:["social media feed","social network posts","share photos online","community feed","HiMeet social feed","лента социальной сети","посты и фотографии","социальная лента"],
 alternates:{canonical:"/social-feed/"},
 openGraph:{type:"website",url:SITE+"/social-feed/",title:EN.seoTitle,description:EN.seoDesc,images:["/og.png"]},
 twitter:{card:"summary_large_image",title:EN.seoTitle,description:EN.seoDesc,images:["/og.png"]},
};
const JSON_LD=JSON.stringify({"@context":"https://schema.org","@graph":[
 {"@type":"WebPage","@id":SITE+"/social-feed/#page",url:SITE+"/social-feed/",name:EN.seoTitle,description:EN.seoDesc,isPartOf:{"@id":SITE+"/#site"},inLanguage:["en","ru"]},
 {"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"HiMeet",item:SITE+"/"},{"@type":"ListItem",position:2,name:"Social feed",item:SITE+"/social-feed/"}]},
 {"@type":"FAQPage",mainEntity:EN.faq.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}}))}
]}).replace(/</g,"\\u003c");
export default function SocialFeedLayout({children}:{children:React.ReactNode}){return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON_LD}}/>{children}</>;}
