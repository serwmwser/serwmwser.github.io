/** Visible overview of HiMeet's full product ecosystem. */
export default function SeoAbout() {
  return (
    <section className="card space-y-3 text-sm" aria-labelledby="about-h">
      <h2 id="about-h" className="text-lg font-bold">About HiMeet: an international social network and messenger</h2>
      <p className="opacity-80">
        HiMeet is an international social platform that brings people, conversations and online activities together. Members can create profiles, publish posts, share media, follow a social feed, join interest-based communities and chat with people in different countries. The messenger supports private conversations, voice messages, calls and message translation to make cross-language communication easier.
      </p>
      <h3 className="font-bold">One platform for meeting people and sharing interests</h3>
      <p className="opacity-80">
        HiMeet includes adult dating (18+), member discovery, online communities and an international classifieds marketplace for goods, rentals, jobs and services. Users can explore public listings, connect with other members and use translated chat when communicating across languages. Availability and features may depend on account status and location.
      </p>
      <h3 className="font-bold">Games, crypto community and NFT Studio</h3>
      <p className="opacity-80">
        The platform also offers browser-based chess against a bot or a friend, plus optional USDC chess games on Polygon. The crypto area covers blockchain and digital-asset topics, while the TCH page explains the in-app token, its current status and risks. NFT Studio lets users create digital collectibles from their own chess games or their own image and GIF files on Polygon.
      </p>
      <h3 className="font-bold">Explore HiMeet</h3>
      <ul className="list-disc ps-5 space-y-1 opacity-80">
        <li><a className="underline" href="/chat-with-translation/">Messenger with automatic message translation</a></li>
        <li><a className="underline" href="/dating/">Online dating for adults 18+</a> and <a className="underline" href="/profiles/">member profiles</a></li>
        <li><a className="underline" href="/communities/">Online communities by interest</a> and <a className="underline" href="/social-feed/">social feed and posts</a></li>
        <li><a className="underline" href="/ads/">International classifieds for goods, jobs, rentals and services</a></li>
        <li><a className="underline" href="/chess/">Free online chess</a> and <a className="underline" href="/crypto/">optional crypto chess on Polygon</a></li>
        <li><a className="underline" href="/nft/">NFT Studio</a> and <a className="underline" href="/token/">TCH token information</a></li>
      </ul>
      <h3 className="font-bold">Frequently asked questions</h3>
      <dl className="space-y-2 opacity-80">
        <div><dt className="font-semibold">What is HiMeet?</dt><dd>HiMeet is an international social network and messenger with profiles, posts, communities, translated private chat, classifieds, adult dating, online games, a crypto community and NFT creation.</dd></div>
        <div><dt className="font-semibold">Can I chat with people who speak another language?</dt><dd>Yes. HiMeet provides message translation inside conversations, so members can communicate across languages without switching to a separate translator.</dd></div>
        <div><dt className="font-semibold">Is HiMeet free?</dt><dd>Many social and free chess features can be used without payment. Some optional features, blockchain network fees and stake-based games may involve costs. Check the terms before using paid features.</dd></div>
        <div><dt className="font-semibold">Does HiMeet have crypto and NFT features?</dt><dd>Yes. HiMeet has a crypto community, information about its TCH utility token and an NFT Studio for creating collectibles on Polygon. Token rewards are not live yet; see the TCH page for current status and risks.</dd></div>
        <div><dt className="font-semibold">Is dating available to everyone?</dt><dd>The dating section is for adults aged 18 and over. Features and availability may vary by country.</dd></div>
      </dl>
    </section>
  );
}
