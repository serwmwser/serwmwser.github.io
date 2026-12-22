// Whitepapers for HiMeet World and the TCH token. Platform text is maintained in English for browser translation.
// Describe current capabilities accurately; distinguish planned features and avoid promises of income.
export type Section = { h: string; p?: string[]; ul?: string[]; rows?: [string, string, string][]; head?: [string, string, string] };
export type Doc = { id: "app" | "token"; tab: string; title: string; version: string; note: string; sections: Section[] };

export const CONTACT = "chessgrokearn@gmail.com";

export const APP: Doc = {
  id: "app",
  tab: "HiMeet World",
  title: "HiMeet World: International Web3 Ecosystem — Whitepaper",
  version: "Version 1.0 · 23 December 2026 · https://himeet.online",
  note: "This whitepaper describes the platform's structure, current capabilities and development direction. Planned features and dates are not guarantees. Digital assets and financial services involve risk.",
  sections: [
    { h: "1. Executive summary", p: [
      "HiMeet is an international digital Web3 ecosystem with the interactive global portal HiMeet World. It brings together social networking, communications, communities, commerce, digital assets and local information services in one multilingual environment.",
      "The ecosystem is designed around one idea: people should be able to discover what is happening in the world and around them, communicate across language barriers, build communities, exchange goods and services, create digital assets and participate in shared online activities without moving between unrelated platforms.",
      "HiMeet is not only a messenger or a chess project. Chess, tournaments and NFTs are individual parts of a wider platform."
    ] },
    { h: "2. Vision and principles", ul: [
      "International by design: a multilingual interface and communication tools intended to connect people across countries.",
      "One connected ecosystem: the World portal, social network, messenger, communities, marketplace and Web3 services are connected through a common account experience.",
      "Global and local relevance: worldwide information is combined with location-aware news, weather, maps and nearby places where location access is available.",
      "Creator and community participation: members can publish, create communities, offer services and build audiences.",
      "Transparent Web3 interactions: blockchain-based operations are identified separately from ordinary platform features, with fees and risks disclosed.",
      "Progressive delivery: the roadmap is conditional; a stage is complete only when implemented and verified."
    ] },
    { h: "3. HiMeet World — the global portal", p: [
      "HiMeet World is the entry point to the ecosystem. Its visual concept connects the globe and international network with the platform's main areas: social networking, communities and services, commerce and earnings, local navigation, Crypto Community and digital assets."
    ], ul: [
      "World and local news: a curated feed that can use the visitor's selected or detected location. The portal limits the displayed news list to ten items.",
      "Weather: local conditions based on the saved location, using public weather data.",
      "Location: the visitor can allow browser geolocation or use an approximate location. GPS is more precise; IP-based location may be inaccurate, especially when using a VPN.",
      "Local Navigator: a dedicated page with a map, nearby-place searches and route links. Accuracy and available places depend on the mapping provider and location permissions.",
      "Advertising placements: designated areas on the home page are prepared for future advertising campaigns. Campaign management, targeting and reporting are separate development tasks."
    ] },
    { h: "4. Social network and communications", ul: [
      "Member profiles, personal pages, posts and a social feed.",
      "Search and discovery of people and content.",
      "Messenger with text and media communication, plus translation features intended to reduce language barriers.",
      "Voice and video calls between profiles.",
      "Friendship and dating discovery for adults, with profile controls and user safety tools.",
      "Blocking, reporting and moderation functions help members control unwanted interactions."
    ] },
    { h: "5. Communities and creator economy", ul: [
      "A directory of communities with discovery filters and dedicated community pages.",
      "Members can create and manage communities, publish information and build an audience.",
      "Community owners can offer paid membership plans. Supported payment methods include local-currency payment flows where available and USDC on Polygon, subject to the relevant integration and region.",
      "Community platform fees depend on the selected plan. Current published terms should be checked in the product before a transaction.",
      "The platform's direction is to support creators, community owners and partners through subscriptions, referrals and paid offerings; income is not guaranteed."
    ] },
    { h: "6. Commerce, classifieds and services", ul: [
      "Classifieds and listings allow members to present goods, offers and opportunities to an international audience.",
      "The services marketplace connects clients and providers through listings, offers, orders and order communication.",
      "The services marketplace uses Polygon USDC escrow for supported orders: funds are locked by a smart contract and released according to the order workflow. Users should review the displayed terms, deadlines and dispute rules before funding.",
      "Translation and multilingual presentation help buyers and sellers communicate across borders.",
      "Advertising and promoted placements are intended to give businesses and creators additional ways to reach relevant audiences; availability depends on the launched campaign tools."
    ] },
    { h: "7. Games, chess and tournaments", ul: [
      "Online chess is one of the ecosystem's activity areas, with play against bots and other members.",
      "Supported chess modes include free play and USDC-staked games on Polygon. In staked games, the escrow contract holds the stakes; the published fee and payout rules apply.",
      "Game records, analysis, challenges, puzzles and tournaments form part of the chess experience as each feature becomes available.",
      "Members should check local laws and age restrictions before using any feature involving stakes or prizes."
    ] },
    { h: "8. Web3, Crypto Community, NFT Studio and TCH", ul: [
      "Crypto Community is the ecosystem area for members interested in blockchain and digital assets.",
      "NFT Studio is designed to let members create digital collectibles from their own eligible images or GIFs. Users are responsible for having the rights to the content they submit.",
      "Chess-related NFTs and other supported digital collectibles can use Polygon smart contracts. Marketplace availability and royalties depend on the relevant marketplace.",
      "TCH is the platform token with its own separate whitepaper. Its issuance, distribution, reward rules, vesting, token utility and risks are described there; this document does not replace that disclosure.",
      "A wallet may be needed for blockchain transactions. Members should verify the network, token and destination address before signing."
    ] },
    { h: "9. Accounts, payments and fees", ul: [
      "HiMeet supports account access methods provided by the current application. Linking a financial wallet is a separate action from choosing a social sign-in method.",
      "Payment methods vary by product: supported community flows can include RUB payment methods and USDC; supported blockchain marketplace and chess flows use USDC on Polygon.",
      "Network transactions may require POL for gas. Blockchain transfers are generally irreversible.",
      "Fees, commissions, limits, supported countries and payment providers are shown in the relevant product flow and may change. The user should rely on the current checkout disclosure rather than an old example in this whitepaper."
    ] },
    { h: "10. Trust, safety and privacy", ul: [
      "Members should share only the personal information needed to use a feature and review the platform's privacy information and permissions.",
      "Location access is optional. The portal can use a manually selected or approximate location where available; precise GPS requires browser permission.",
      "Moderation, reporting and blocking are important parts of the social environment. No online service can guarantee that every user or listing is trustworthy.",
      "Smart contracts can contain bugs and transactions may be irreversible. A contract's published source code or automated tests are not the same as an independent professional security audit.",
      "Users must comply with the laws and age requirements applicable in their country. Some features may be unavailable in certain jurisdictions."
    ] },
    { h: "11. Development roadmap", p: [
      "The roadmap is organized around the ecosystem shown in the HiMeet World illustration: first establish the connected portal and core services, then strengthen commerce, creator tools, Web3 utilities, safety and international reach.",
      "The separate roadmap on the site lists the current delivery stages. Dates are indicative and depend on engineering, testing, providers, legal review and available resources. A planned item must not be interpreted as a currently available feature."
    ] },
    { h: "12. Risks and limitations", ul: [
      "The platform is under active development; availability and feature coverage can differ by country, device and account.",
      "Third-party services for maps, news, weather, payments, messaging and marketplaces may change their terms or availability.",
      "Digital assets can lose some or all of their value. No token price, income, business result or investment return is promised.",
      "Escrow and smart-contract systems reduce some counterparty risks but do not remove technical, operational, legal or user risks.",
      "The roadmap may be revised, delayed or cancelled. The live application and its current terms take precedence over estimates in this document."
    ] },
    { h: "13. Contact", p: [CONTACT, "Website: https://himeet.online"] }
  ],
};

export const TOKEN: Doc = {
  id: "token",
  tab: "TCH token",
  title: "TCH (ChessTalk Token): Whitepaper",
  version: "Version 0.4 · 1 December 2026 · https://himeet.online/token/",
  note: "Status: the token was issued on Polygon on 8 November 2026. TCH tokens for activity are credited in profiles and withdrawal to a wallet is being enabled step by step. TCH is not listed on any exchange or DEX. This is not an investment offer, advice or a promise of price growth.",
  sections: [
    { h: "1. Purpose", p: [
      "TCH (ChessTalk Token) is an in-app unit of HiMeet. Members earn it for communication and activity, such as calls between profiles, and spend it on paid options. It is not money and not a share in a company.",
    ] },
    { h: "2. Parameters", ul: [
      "Name and ticker: ChessTalk Token, TCH.",
      "Network and standard: Polygon, ERC-20, 18 decimals.",
      "Total supply: 888,888,888 TCH, created once when the contract is deployed. There is no mint function and no owner of the token, so supply can never increase.",
      "Burning: any holder can destroy their own tokens; part of every payment in TCH is burned.",
      "Contracts on Polygon (issued 8 November 2026): token 0x14818b99E86fD4654Cb55BE57367d1BfaA2b0F82; RewardPool 0xE0A3309E1e36fEfEadF87c25767Ff5380afe35f5; owner lock 0xd4C725c183E25d27D8Aa38e0e7423Ab2b0B08e1C; team lock 0xF37D4f0E3674F206cf0C716c9a871ee95732F1Fa; exchange reserve lock 0x6F3987a2fe5045cF8BE561Dd02De5210bcA78b48. The source code of all contracts is verified on Polygonscan.",
    ] },
    { h: "3. Distribution", head: ["Allocation", "Share", "Tokens (TCH)"], rows: [
      ["Rewards reserve", "58%", "515,555,559"],
      ["DEX liquidity", "1%", "8,888,888"],
      ["Exchange reserve", "4%", "35,555,555"],
      ["App owner", "5%", "44,444,444"],
      ["Team and development", "10%", "88,888,888"],
      ["Treasury", "12%", "106,666,666"],
      ["Early users", "5%", "44,444,444"],
      ["Partners", "5%", "44,444,444"],
      ["Total", "100%", "888,888,888"],
    ], p: [
      "The rounding remainder is added to the rewards reserve.",
      "Locks: the app owner's share has a 6-month lock and then releases linearly over 24 months. The team share locks for 12 months and then releases linearly over 24 months. The exchange reserve is locked for 12 months. These locks are enforced by vesting contracts and cannot be changed after creation.",
      "DEX liquidity: a TCH/USDC pool with 1,000 USDC opens no earlier than 3 months after issue; the liquidity position is locked for 12 months.",
    ] },
    { h: "4. How tokens enter circulation", p: [
      "The rewards reserve is held by the RewardPool smart contract. Tokens leave it only as rewards, claimed by members with a signature from the game server. The contract checks the signature, a one-time number (nonce) and an expiry time, so a signature cannot be used twice.",
      "Release schedule: the reserve opens linearly over 10 years, up to about 51.5 million TCH per year. The contract refuses any payment above the schedule. The owner of the contract can only pause payouts and replace the signing key; there is no function to withdraw the reserve.",
    ], ul: [
      "Calls between profiles: a reward for call time, split 50/50 between the two people. Starting rate: 1 TCH per call hour per pair (0.5 TCH each); it may be raised later.",
      "Free games against real opponents: 0.02 TCH to each player, up to 5 games a day, at least 10 moves each, at most 2 games a day with the same opponent. Posts in the feed: 0.01 TCH, at least 30 characters, up to 3 a day. Puzzles are planned. Invitations are rewarded through the referral programme (section 10).",
      "Withdrawal: tokens are kept in your profile. From 1 TCH you can withdraw them to the wallet you are signed in with: the server signs a one-time claim and you send it to the RewardPool contract, paying the network fee (a little POL).",
      "Anti-abuse: a minimum call length (60 seconds), daily limits per member and for the whole app, a limit on calls of the same pair, wallet confirmation, account age and blocking of suspicious pairs.",
    ] },
    { h: "5. How the token is used", ul: [
      "Paid options at a discount compared with USDC: boosting an ad, VIP profile, dating extras, more photos.",
      "Tournament entry fees; part of the fee is burned.",
      "Staking: locking TCH for a profile badge, lower fees and higher limits.",
    ] },
    { h: "6. Where value comes from", ul: [
      "Demand: TCH is needed to pay for services inside the app.",
      "Burning: 50% of every payment in TCH is destroyed and the rest returns to the rewards reserve.",
      "Buyback: a fixed share of platform fees is used to buy TCH on the market and half of it is burned.",
      "Limited supply and slow release from the reserve.",
      "The price is set by the market. Growth is not guaranteed or promised.",
    ] },
    { h: "7. What can trade", p: [
      "Only unlocked tokens can trade: the DEX pool, rewards that members have earned and withdrawn, shares unlocked by their schedules, and the exchange reserve after its lock ends. As an estimate, about 112 million TCH (about 12.6% of supply) could be in circulation after one year. This is an estimate, not a guarantee.",
    ] },
    { h: "8. Roadmap", ul: [
      "Stage 1: done. Calls between profiles without tokens (voice and video).",
      "Stage 2: done. TCH tokens on the site: balance, history, limits, anti-abuse, referral bonus.",
      "Stage 3: TCH and RewardPool contracts on Polygon (done on 8 November 2026) and withdrawals of rewards (being enabled step by step).",
      "Stage 4: payments in TCH with burning, staking, tournament fees.",
      "Stage 5: a TCH/USDC pool on a DEX (not earlier than 3 months after issue). A centralized exchange is considered about a year later, with a community of 50,000 people.",
      "Dates depend on development and may change.",
    ] },
    { h: "9. Risks", ul: [
      "Crypto assets can lose all their value. Use only money you can afford to lose.",
      "The token contracts have not been audited by a security firm and cannot be changed after issue, so an error may be permanent. An AI-assisted review is described in section 11; it is not a substitute for a professional audit.",
      "Rules for tokens differ by country. Check the rules of your country before buying or trading.",
      "Liquidity may be low and the price may move sharply.",
      "The project may miss its goals for community size and listings.",
      "The app owner holds 5% of supply, locked by the schedule above.",
    ] },
    { h: "10. Referral program (Eternal Gambit for TCH)", p: [
      "TCH uses the same personal link and the same lifetime tie between friends as the Eternal Gambit programme of the app.",
    ], ul: [
      "A friend who joins through your link is tied to your wallet for life.",
      "A friend counts after their first TCH reward.",
      "Your bonus: 10% of every TCH reward your friends earn; 20% once you have 21 counted friends; 30% from 101 counted friends.",
      "The bonus is paid from the rewards reserve on top of the friend's reward; nothing is deducted from the friend.",
      "Bonuses obey the same release schedule and daily limits as other rewards, so they never increase the total release.",
      "Anti-abuse: no bonus for self-referral; the bonus follows the same account age and daily limits as other rewards.",
      "Bonuses are claimed like other rewards. Income is not guaranteed and the terms can change.",
    ] },
    { h: "11. Security review (AI-assisted, not a third-party audit)", p: [
      "The TCH contracts (TCHToken, TCHRewardPool, TCHVesting) were written with Claude Sonnet 5.5 (Anthropic) and independently reviewed by a separate AI reviewer on 8 November 2026. The review found no critical or high-severity issues. Medium and low findings were fixed: a daily payout limit, disabled renounce of ownership, two-step ownership transfer and stricter deploy-script checks. 12 automated tests pass.",
      "This is not a professional audit by a security firm and does not guarantee the absence of errors. The contracts cannot be changed after deployment.",
    ] },
    { h: "12. Contact", p: [CONTACT] },
  ],
};

export const DOCS: Doc[] = [APP, TOKEN];
