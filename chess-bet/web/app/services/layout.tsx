import type { Metadata } from "next";
export const metadata: Metadata = {
 title: "Международная биржа услуг и фриланса с оплатой USDC | HiMeet",
 description: "Продавайте услуги и находите исполнителей по всему миру на Web3-платформе HiMeet. Заказы, предложения, USDC escrow и защита оплаты смарт-контрактом. Комиссия 10% взимается с покупателя.",
 keywords: ["USDC services marketplace", "freelance marketplace with crypto payments", "Web3 services marketplace", "hire freelancers worldwide", "sell services online", "USDC escrow", "биржа фриланса", "международная биржа услуг", "оплата услуг USDC", "маркетплейс услуг Web3", "заработок на услугах онлайн"],
 alternates: { canonical: "/services/" },
 openGraph: { title: "Биржа онлайн-услуг HiMeet", description: "Web3 marketplace for freelance services with USDC escrow; 10% fee charged to the buyer", url: "https://himeet.online/services/", type: "website" },
};
export default function ServicesLayout({children}:{children:React.ReactNode}) { return children; }