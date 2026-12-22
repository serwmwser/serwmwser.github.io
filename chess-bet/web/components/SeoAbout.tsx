/** Visible overview of HiMeet: paid communities and classifieds first, games and crypto after. */
export default function SeoAbout() {
  return (
    <section className="card space-y-3 text-sm" aria-labelledby="about-h">
      <h2 id="about-h" className="text-lg font-bold">HiMeet: International Web3 Social Super App for SocialFi, Communities and Digital Commerce</h2>
      <p className="opacity-80">
        HiMeet is an international Web3 social platform that brings people, creators and digital commerce together. One profile connects a global social network, translated messenger and calls, dating, communities, classifieds, digital products, services and Polygon-based crypto features. Members can connect across language barriers while creators build communities, sell digital goods and services, and develop partner relationships.
      </p>
      <h3 className="font-bold">SocialFi: paid communities, digital products and creator monetization</h3>
      <p className="opacity-80">
        Experts, teachers, coaches and channel owners can open a community with membership plans in roubles or USDC, a free trial period and a partner link. Inside the community shop they can sell digital products (PDF files such as books, guides and courses) and services: buyers pay in roubles or USDC and download the file right after payment, and the platform keeps a 20% fee. Income is not guaranteed and depends on the author and the audience. Current prices and fees are shown in the creator dashboard.
      </p>
      <h3 className="font-bold">Free worldwide classifieds</h3>
      <p className="opacity-80">
        Post goods, rentals, jobs and services by country and city. Your first ad is free, and buyers and sellers who speak different languages can read each other through one-tap translation. Adult dating (18+) and member profiles are available too.
      </p>
      <h3 className="font-bold">Web3 features: Polygon, TCH rewards and NFT Studio</h3>
      <p className="opacity-80">
        For a break there is browser-based chess against a bot or a friend, puzzles and free tournaments, plus optional USDC chess games on Polygon for adults (a stake can be lost). The TCH page explains the in-app token: activity tokens are credited in profiles with daily limits, and withdrawal to a wallet is being enabled step by step. TCH is not an investment and is not listed on exchanges. The NFT Studio turns a move from your own game into a collectible on Polygon.
      </p>
      <h3 className="font-bold">Explore the HiMeet Web3 social ecosystem</h3>
      <ul className="list-disc ps-5 space-y-1 opacity-80">
        <li><a className="underline" href="/communities/">Paid and free communities</a> and <a className="underline" href="/communities/new/">create your own</a></li>
        <li><a className="underline" href="/ads/">International classifieds for goods, jobs, rentals and services</a></li>
        <li><a className="underline" href="/chat-with-translation/">Messenger with automatic message translation</a> and <a className="underline" href="/language-exchange/">language exchange</a></li>
        <li><a className="underline" href="/social-feed/">Social feed and posts</a>, <a className="underline" href="/profiles/">member profiles</a> and <a className="underline" href="/dating/">dating for adults 18+</a></li>
        <li><a className="underline" href="/chess/">Free online chess</a> and <a className="underline" href="/crypto/">optional crypto chess on Polygon</a></li>
        <li><a className="underline" href="/nft/">NFT Studio</a> and <a className="underline" href="/token/">TCH token information</a></li>
      </ul>
      <h3 className="font-bold">Frequently asked questions</h3>
      <dl className="space-y-2 opacity-80">
        <div><dt className="font-semibold">What is HiMeet?</dt><dd>HiMeet is an international Web3 social super app combining social networking, translated messaging and calls, dating for adults, communities, digital products, services, classifieds and Polygon-based features.</dd></div>
        <div><dt className="font-semibold">Can creators monetize on HiMeet?</dt><dd>Creators can offer paid community memberships and sell digital products and services. TCH rewards are also available for eligible activities under platform limits. Earnings are not guaranteed and depend on audience, sales and applicable conditions.</dd></div>
        <div><dt className="font-semibold">Can I chat with people who speak another language?</dt><dd>Yes. Messages and ads can be translated inside conversations, so members communicate across languages without a separate translator.</dd></div>
        <div><dt className="font-semibold">Is HiMeet free?</dt><dd>Joining, the feed, chat, your first ad and free chess are free. Creator plans, extra ads, optional features, blockchain network fees and stake-based games may involve costs. Check the terms before paying.</dd></div>
        <div><dt className="font-semibold">Is dating available to everyone?</dt><dd>The dating section is for adults aged 18 and over. Features and availability may vary by country.</dd></div>
      </dl>
    </section>
  );
}
