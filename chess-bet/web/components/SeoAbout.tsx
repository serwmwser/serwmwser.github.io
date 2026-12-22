/** Visible overview of HiMeet with accurate feature descriptions and links to key product pages. */
export default function SeoAbout() {
  return (
    <section className="card space-y-3 text-sm" aria-labelledby="about-h">
      <h2 id="about-h" className="text-lg font-bold">HiMeet: International Web3 Social Network for Communication and Creator Monetization</h2>
      <p className="opacity-80">
        HiMeet is an international Web3 social network that brings people, creators and digital commerce together. One profile connects a global social feed, messenger with automatic translation, voice calls, 18+ dating, communities, classifieds, a services marketplace, digital products, games, Crypto Community and NFT Studio on Polygon.
      </p>

      <h3 className="font-bold">Connect across languages</h3>
      <p className="opacity-80">
        Chat with people from other countries using message translation, make calls, discover friends and join communities around shared interests. Explore the <a className="underline" href="/messenger/">international messenger</a>, <a className="underline" href="/dating/">18+ dating</a> and <a className="underline" href="/communities/">global communities</a>.
      </p>

      <h3 className="font-bold">Ways for creators and sellers to monetize</h3>
      <p className="opacity-80">
        Creators can offer paid community memberships with subscriptions in RUB or USDC. Sellers can list digital downloads such as ebooks and guides, while service providers can offer freelance services through a marketplace with USDC escrow. Partners can earn USDC commissions from eligible community referrals. Earnings depend on audience, sales and applicable conditions and are not guaranteed.
      </p>
      <ul className="list-disc ps-5 space-y-1 opacity-80">
        <li><a className="underline" href="/paid-communities/">Create and monetize a paid community</a></li>
        <li><a className="underline" href="/sell-digital-goods/">Sell ebooks and digital products</a></li>
        <li><a className="underline" href="/services/">Offer services through the USDC marketplace</a></li>
        <li><a className="underline" href="/affiliates/">Explore the partner programme</a></li>
      </ul>

      <h3 className="font-bold">TCH token rewards and Polygon features</h3>
      <p className="opacity-80">
        HiMeet has an in-app TCH token on Polygon. Eligible calls between profiles, free games against real opponents and feed posts can receive TCH rewards, subject to platform limits and anti-abuse rules. Likes and dating matches do not earn TCH. TCH is not an investment and is not listed on exchanges. Token withdrawals and additional in-app uses are being introduced step by step; check the current <a className="underline" href="/token/">TCH token details</a> and <a className="underline" href="/earn-crypto-without-trading/">guide to eligible TCH rewards</a>.
      </p>
      <p className="opacity-80">
        Explore the <a className="underline" href="/crypto/">Crypto Community</a>, create digital collectibles in the <a className="underline" href="/nft/">NFT Studio</a>, browse <a className="underline" href="/ads/">international classifieds</a> or play <a className="underline" href="/chess/">online chess</a>.
      </p>

      <h3 className="font-bold">Frequently asked questions</h3>
      <dl className="space-y-2 opacity-80">
        <div><dt className="font-semibold">What is HiMeet?</dt><dd>HiMeet is an international Web3 social network combining translated messaging, calls, profiles, social feed, adult dating, communities, digital goods, services, classifieds and Polygon features.</dd></div>
        <div><dt className="font-semibold">How can creators earn on HiMeet?</dt><dd>Creators can sell paid community memberships, digital products and services. Partners may receive USDC commissions for eligible referrals. Results depend on actual sales and are not guaranteed.</dd></div>
        <div><dt className="font-semibold">How do TCH rewards work?</dt><dd>TCH rewards may be credited for eligible calls between profiles, free games against real opponents and feed posts, subject to platform limits. Likes and matches are not reward activities.</dd></div>
        <div><dt className="font-semibold">Can I communicate with people who speak another language?</dt><dd>HiMeet provides message translation to help members communicate across language barriers.</dd></div>
        <div><dt className="font-semibold">Is dating available to everyone?</dt><dd>The dating section is for adults aged 18 and over. Features and availability may vary by country.</dd></div>
      </dl>
    </section>
  );
}
