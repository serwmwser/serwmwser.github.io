import type { Metadata } from "next";
const SITE = "https://himeet.online";
const PATH = "/messenger/";
const TITLE = "HiMeet Messenger — Meet New People & Chat with Translation";
const DESC = "Meet people worldwide in HiMeet Messenger: private chats with automatic message translation, photos, PDFs, voice notes and free voice calls.";
export const metadata: Metadata = {
 title: { absolute: TITLE }, description: DESC,
 keywords: ["international messenger","messenger with message translation","chat app with automatic translation","private chat with translation","voice calls and messaging","international chat app","мессенджер с переводом","международный мессенджер","чат с автоматическим переводом","личные сообщения","голосовые звонки"],
 alternates: { canonical: PATH },
 robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
 openGraph: { type: "website", url: SITE + PATH, siteName: "HiMeet", title: TITLE, description: DESC, images: ["/og.png"] },
 twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] }
};
const JSON_LD = JSON.stringify({ "@context":"https://schema.org", "@graph":[
 { "@type":"WebPage", "@id":SITE+PATH+"#page", url:SITE+PATH, name:TITLE, description:DESC, isPartOf:{"@id":SITE+"/#site"}, inLanguage:["en","ru"] },
 { "@type":"SoftwareApplication", "@id":SITE+PATH+"#app", name:"HiMeet Messenger", applicationCategory:"CommunicationApplication", operatingSystem:"Web browser, Android", url:SITE+PATH, description:DESC, featureList:["Private messaging","Automatic message translation in supported languages","Photo and PDF sharing","Voice messages","Voice calls"] },
 { "@type":"BreadcrumbList", itemListElement:[{"@type":"ListItem",position:1,name:"HiMeet",item:SITE+"/"},{"@type":"ListItem",position:2,name:"Messenger",item:SITE+PATH}] }
]}).replace(/</g,"\\u003c");
export default function MessengerLayout({children}:{children:React.ReactNode}) { return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON_LD}} />{children}</>; }
