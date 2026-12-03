/** Visible overview of HiMeet: paid communities and classifieds first, games and crypto after. */
export default function SeoAbout() {
  return (
    <section className="card space-y-3 text-sm" aria-labelledby="about-h">
      <h2 id="about-h" className="text-lg font-bold">About HiMeet: paid communities, classifieds and chat with automatic translation</h2>
      <p className="opacity-80">
        HiMeet is an international platform where authors open paid communities, sell courses, books and services, and members from different countries talk to each other: chat messages and classified ads are translated into the reader&apos;s language. Everyone gets one profile, a social feed, private and voice messages and calls.
      </p>
      <h3 className="font-bold">Paid communities and digital products for creators</h3>
      <p className="opacity-80">
        Experts, teachers, coaches and channel owners can open a community with membership plans in roubles or USDC, a free trial period and a partner link. Inside the community shop they can sell digital products (PDF files such as books, guides and courses) and services: buyers pay in roubles or USDC and download the file right after payment, and the platform keeps a 20% fee. Income is not guaranteed and depends on the author and the audience. Current prices and fees are shown in the creator dashboard.
      </p>
      <h3 className="font-bold">Free worldwide classifieds</h3>
      <p className="opacity-80">
        Post goods, rentals, jobs and services by country and city. Your first ad is free, and buyers and sellers who speak different languages can read each other through one-tap translation. Adult dating (18+) and member profiles are available too.
      </p>
      <h3 className="font-bold">Games for downtime, crypto and NFT Studio</h3>
      <p className="opacity-80">
        For a break there is browser-based chess against a bot or a friend, puzzles and free tournaments, plus optional USDC chess games on Polygon for adults (a stake can be lost). The TCH page explains the in-app token: activity tokens are credited in profiles with daily limits, and withdrawal to a wallet is being enabled step by step. TCH is not an investment and is not listed on exchanges. The NFT Studio turns a move from your own game into a collectible on Polygon.
      </p>
      <h3 className="font-bold">Explore HiMeet</h3>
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
        <div><dt className="font-semibold">What is HiMeet?</dt><dd>HiMeet is an international platform for paid communities, creator shops and classifieds, with a messenger that translates messages automatically, a social feed, calls, dating (18+) and games for downtime.</dd></div>
        <div><dt className="font-semibold">Can I earn on HiMeet?</dt><dd>Authors can charge for community membership and sell digital products (PDF files) and services. The platform takes a fee, and income is not guaranteed: it depends on your audience and offer.</dd></div>
        <div><dt className="font-semibold">Can I chat with people who speak another language?</dt><dd>Yes. Messages and ads can be translated inside conversations, so members communicate across languages without a separate translator.</dd></div>
        <div><dt className="font-semibold">Is HiMeet free?</dt><dd>Joining, the feed, chat, your first ad and free chess are free. Creator plans, extra ads, optional features, blockchain network fees and stake-based games may involve costs. Check the terms before paying.</dd></div>
        <div><dt className="font-semibold">Is dating available to everyone?</dt><dd>The dating section is for adults aged 18 and over. Features and availability may vary by country.</dd></div>
      </dl>
    </section>
  );
}
