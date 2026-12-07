import type { Metadata } from "next";
export const metadata: Metadata = {
 title: "Биржа онлайн-услуг HiMeet — фрилансеры и заказчики",
 description: "Публикуйте онлайн-услуги и задания, находите исполнителей, отправляйте предложения и управляйте заказами. Комиссия HiMeet — 10%.",
 alternates: { canonical: "/services/" },
 openGraph: { title: "Биржа онлайн-услуг HiMeet", description: "Международная биржа услуг и фриланса с комиссией платформы 10%", url: "https://himeet.online/services/", type: "website" },
};
export default function ServicesLayout({children}:{children:React.ReactNode}) { return children; }