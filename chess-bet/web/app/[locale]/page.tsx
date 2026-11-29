import type { Metadata } from "next";
import Link from "next/link";

const SITE = "https://himeet.online";
const locales = ["en", "ru", "de", "fr", "es", "pt"] as const;
type Locale = (typeof locales)[number];

const copy: Record<Locale, {
  title: string; description: string; intro: string; featuresTitle: string;
  features: [string, string, string][];
  communityTitle: string; communityText: string; faqTitle: string;
  faq: [string, string][];
  cta: string; join: string;
}> = {
  en: {
    title: "HiMeet — International Social Network, Messenger, Communities, Games & NFTs",
    description: "Discover HiMeet, an international social platform with profiles, posts, translated chat and calls, communities, worldwide classifieds, games, crypto community and NFT Studio on Polygon.",
    intro: "Meet people around the world, share posts, chat across languages, build communities, discover classifieds and play games. HiMeet brings social networking, communication and Web3 experiences together.",
    featuresTitle: "Explore the HiMeet platform",
    features: [
      ["/find-friends/", "Find friends worldwide", "Discover people and make international connections."],
      ["/chat-with-translation/", "Messenger with translation", "Chat across languages with message translation and calls."],
      ["/communities/", "Communities", "Find interest groups or create an open or private community."],
      ["/ads/", "Worldwide classifieds", "Explore listings for goods, services, jobs and rentals."],
      ["/chess/", "Online games", "Play chess with friends or practise against a bot."],
      ["/crypto/", "Crypto community", "Explore blockchain topics and optional USDC chess on Polygon."],
      ["/nft/", "NFT Studio", "Create chess NFTs or mint your own image and GIF on Polygon."],
      ["/token/", "TCH token", "Read about the HiMeet in-app token, utility, tokenomics and risks."]
    ],
    communityTitle: "One platform for social connection and digital communities",
    communityText: "HiMeet combines social profiles, a post feed, private messaging, voice and video communication, interest communities, classifieds, games and Web3 tools. Use the features that suit you; you do not need cryptocurrency to use the social network or free games.",
    faqTitle: "About HiMeet",
    faq: [
      ["What is HiMeet?", "HiMeet is an international social platform that brings together profiles, posts, chat, calls, communities, classifieds, games, crypto topics and NFT creation."],
      ["Can I use HiMeet without cryptocurrency?", "Yes. Social features and free chess practice do not require a crypto wallet or a stake. Blockchain features are optional."],
      ["Does HiMeet support different languages?", "The platform interface supports multiple languages, and the messenger includes message translation features."]
    ],
    cta: "Join HiMeet", join: "Create an account or open the platform"
  },
  ru: {
    title: "HiMeet — международная социальная сеть, мессенджер, сообщества, игры и NFT",
    description: "HiMeet — международная социальная платформа: профили, посты, лента, чат и звонки с переводом, сообщества, объявления, игры, криптосообщество и NFT Studio в Polygon.",
    intro: "Находите друзей по всему миру, публикуйте посты, общайтесь на разных языках, создавайте сообщества, размещайте объявления и играйте. HiMeet объединяет социальную сеть, общение и Web3-возможности.",
    featuresTitle: "Разделы платформы HiMeet",
    features: [
      ["/find-friends/", "Поиск друзей", "Знакомьтесь и находите собеседников из разных стран."],
      ["/chat-with-translation/", "Мессенджер с переводом", "Общайтесь на разных языках, переводите сообщения и звоните."],
      ["/communities/", "Сообщества", "Находите группы по интересам или создавайте открытые и закрытые сообщества."],
      ["/ads/", "Международные объявления", "Публикуйте и находите товары, услуги, работу и аренду."],
      ["/chess/", "Онлайн-игры", "Играйте в шахматы с друзьями или тренируйтесь с ботом."],
      ["/crypto/", "Криптосообщество", "Обсуждайте блокчейн и знакомьтесь с криптовозможностями Polygon."],
      ["/nft/", "NFT Studio", "Создавайте шахматные NFT или выпускайте собственные изображения и GIF в Polygon."],
      ["/token/", "Токен TCH", "Изучите внутренний токен HiMeet, его применение, токеномику и риски."]
    ],
    communityTitle: "Одна платформа для общения и цифровых сообществ",
    communityText: "HiMeet объединяет профили, ленту публикаций, личные сообщения, голосовую и видеосвязь, сообщества по интересам, объявления, игры и Web3-инструменты. Социальными функциями и бесплатными играми можно пользоваться без криптовалюты.",
    faqTitle: "О платформе HiMeet",
    faq: [
      ["Что такое HiMeet?", "HiMeet — международная социальная платформа с профилями, постами, чатом, звонками, сообществами, объявлениями, играми, крипторазделом и созданием NFT."],
      ["Можно ли пользоваться HiMeet без криптовалюты?", "Да. Для социальных функций и бесплатной игры в шахматы криптокошелёк и ставка не нужны. Блокчейн-функции необязательны."],
      ["Поддерживает ли HiMeet разные языки?", "Интерфейс платформы поддерживает несколько языков, а в мессенджере предусмотрен перевод сообщений."]
    ],
    cta: "Присоединиться к HiMeet", join: "Создайте аккаунт или откройте платформу"
  },
  de: {
    title: "HiMeet — internationales soziales Netzwerk, Messenger, Communities, Spiele und NFTs",
    description: "Entdecke HiMeet: eine internationale soziale Plattform mit Profilen, Beiträgen, Chat-Übersetzung, Anrufen, Communities, Kleinanzeigen, Spielen, Krypto-Community und NFT Studio auf Polygon.",
    intro: "Finde Menschen weltweit, teile Beiträge, chatte über Sprachgrenzen hinweg, baue Communities auf, entdecke Kleinanzeigen und spiele. HiMeet verbindet soziales Netzwerken, Kommunikation und Web3.",
    featuresTitle: "Entdecke die HiMeet-Plattform",
    features: [
      ["/find-friends/", "Freunde weltweit finden", "Lerne Menschen aus verschiedenen Ländern kennen."],
      ["/chat-with-translation/", "Messenger mit Übersetzung", "Chatte über Sprachgrenzen hinweg und telefoniere."],
      ["/communities/", "Communities", "Finde Interessengruppen oder gründe eine offene oder private Community."],
      ["/ads/", "Internationale Kleinanzeigen", "Finde Angebote für Waren, Dienstleistungen, Jobs und Wohnungen."],
      ["/chess/", "Online-Spiele", "Spiele Schach mit Freunden oder trainiere gegen einen Bot."],
      ["/crypto/", "Krypto-Community", "Entdecke Blockchain-Themen und optionale USDC-Schachspiele auf Polygon."],
      ["/nft/", "NFT Studio", "Erstelle Schach-NFTs oder präge eigene Bilder und GIFs auf Polygon."],
      ["/token/", "TCH-Token", "Erfahre mehr über den HiMeet-App-Token, Nutzen, Tokenomics und Risiken."]
    ],
    communityTitle: "Eine Plattform für soziale Kontakte und digitale Communities",
    communityText: "HiMeet vereint Profile, Beiträge, private Nachrichten, Sprach- und Videoanrufe, Interessengruppen, Kleinanzeigen, Spiele und Web3-Werkzeuge. Soziale Funktionen und kostenlose Spiele sind auch ohne Kryptowährung nutzbar.",
    faqTitle: "Über HiMeet",
    faq: [
      ["Was ist HiMeet?", "HiMeet ist eine internationale soziale Plattform mit Profilen, Beiträgen, Chat, Anrufen, Communities, Kleinanzeigen, Spielen, Krypto-Themen und NFT-Erstellung."],
      ["Kann ich HiMeet ohne Kryptowährung nutzen?", "Ja. Für soziale Funktionen und kostenloses Schachtraining brauchst du weder eine Krypto-Wallet noch einen Einsatz."],
      ["Unterstützt HiMeet mehrere Sprachen?", "Die Plattformoberfläche unterstützt mehrere Sprachen; der Messenger bietet Nachrichtenübersetzung."]
    ],
    cta: "HiMeet beitreten", join: "Erstelle ein Konto oder öffne die Plattform"
  },
  fr: {
    title: "HiMeet — réseau social international, messagerie, communautés, jeux et NFT",
    description: "Découvrez HiMeet, une plateforme sociale internationale avec profils, publications, traduction des messages, appels, communautés, petites annonces, jeux, communauté crypto et studio NFT sur Polygon.",
    intro: "Rencontrez des personnes dans le monde entier, partagez des publications, discutez entre langues, créez des communautés, découvrez des annonces et jouez. HiMeet réunit réseau social, communication et Web3.",
    featuresTitle: "Découvrez la plateforme HiMeet",
    features: [
      ["/find-friends/", "Trouver des amis partout", "Rencontrez des personnes de différents pays."],
      ["/chat-with-translation/", "Messagerie avec traduction", "Discutez entre langues et passez des appels."],
      ["/communities/", "Communautés", "Trouvez des groupes d'intérêt ou créez une communauté publique ou privée."],
      ["/ads/", "Petites annonces internationales", "Découvrez des offres de produits, services, emplois et locations."],
      ["/chess/", "Jeux en ligne", "Jouez aux échecs avec des amis ou entraînez-vous contre un bot."],
      ["/crypto/", "Communauté crypto", "Explorez la blockchain et les échecs USDC facultatifs sur Polygon."],
      ["/nft/", "Studio NFT", "Créez des NFT d'échecs ou émettez vos propres images et GIF sur Polygon."],
      ["/token/", "Jeton TCH", "Découvrez le jeton de l'application HiMeet, son utilité, sa tokenomie et ses risques."]
    ],
    communityTitle: "Une plateforme pour les relations sociales et les communautés numériques",
    communityText: "HiMeet rassemble profils, publications, messages privés, appels vocaux et vidéo, communautés, petites annonces, jeux et outils Web3. Les fonctions sociales et les jeux gratuits sont accessibles sans cryptomonnaie.",
    faqTitle: "À propos de HiMeet",
    faq: [
      ["Qu'est-ce que HiMeet ?", "HiMeet est une plateforme sociale internationale réunissant profils, publications, chat, appels, communautés, annonces, jeux, sujets crypto et création de NFT."],
      ["Puis-je utiliser HiMeet sans cryptomonnaie ?", "Oui. Les fonctions sociales et les échecs gratuits ne nécessitent ni portefeuille crypto ni mise."],
      ["HiMeet prend-il en charge plusieurs langues ?", "L'interface prend en charge plusieurs langues et la messagerie propose la traduction des messages."]
    ],
    cta: "Rejoindre HiMeet", join: "Créez un compte ou ouvrez la plateforme"
  },
  es: {
    title: "HiMeet — red social internacional, mensajería, comunidades, juegos y NFT",
    description: "Descubre HiMeet, una plataforma social internacional con perfiles, publicaciones, traducción de chat, llamadas, comunidades, anuncios, juegos, comunidad cripto y estudio NFT en Polygon.",
    intro: "Conoce personas de todo el mundo, comparte publicaciones, chatea entre idiomas, crea comunidades, descubre anuncios y juega. HiMeet reúne redes sociales, comunicación y experiencias Web3.",
    featuresTitle: "Explora la plataforma HiMeet",
    features: [
      ["/find-friends/", "Encontrar amigos en todo el mundo", "Conoce personas de distintos países."],
      ["/chat-with-translation/", "Mensajería con traducción", "Chatea entre idiomas y realiza llamadas."],
      ["/communities/", "Comunidades", "Encuentra grupos por intereses o crea una comunidad pública o privada."],
      ["/ads/", "Anuncios internacionales", "Descubre ofertas de productos, servicios, empleos y alquileres."],
      ["/chess/", "Juegos en línea", "Juega al ajedrez con amigos o practica contra un bot."],
      ["/crypto/", "Comunidad cripto", "Explora blockchain y partidas opcionales de ajedrez con USDC en Polygon."],
      ["/nft/", "Estudio NFT", "Crea NFT de ajedrez o acuña tus propias imágenes y GIF en Polygon."],
      ["/token/", "Token TCH", "Conoce el token de HiMeet, sus usos, tokenómica y riesgos."]
    ],
    communityTitle: "Una plataforma para conectar personas y comunidades digitales",
    communityText: "HiMeet reúne perfiles, publicaciones, mensajes privados, llamadas de voz y vídeo, comunidades, anuncios, juegos y herramientas Web3. Las funciones sociales y el ajedrez gratuito se pueden usar sin criptomonedas.",
    faqTitle: "Acerca de HiMeet",
    faq: [
      ["¿Qué es HiMeet?", "HiMeet es una plataforma social internacional con perfiles, publicaciones, chat, llamadas, comunidades, anuncios, juegos, temas cripto y creación de NFT."],
      ["¿Puedo usar HiMeet sin criptomonedas?", "Sí. Las funciones sociales y el ajedrez gratuito no requieren una cartera cripto ni una apuesta."],
      ["¿HiMeet admite varios idiomas?", "La interfaz admite varios idiomas y el mensajero incluye traducción de mensajes."]
    ],
    cta: "Unirme a HiMeet", join: "Crea una cuenta o abre la plataforma"
  },
  pt: {
    title: "HiMeet — rede social internacional, mensagens, comunidades, jogos e NFTs",
    description: "Conheça o HiMeet, uma plataforma social internacional com perfis, publicações, tradução de mensagens, chamadas, comunidades, classificados, jogos, comunidade cripto e estúdio NFT na Polygon.",
    intro: "Conheça pessoas no mundo todo, compartilhe publicações, converse entre idiomas, crie comunidades, descubra anúncios e jogue. O HiMeet reúne rede social, comunicação e experiências Web3.",
    featuresTitle: "Explore a plataforma HiMeet",
    features: [
      ["/find-friends/", "Encontre amigos no mundo todo", "Conheça pessoas de diferentes países."],
      ["/chat-with-translation/", "Mensageiro com tradução", "Converse entre idiomas e faça chamadas."],
      ["/communities/", "Comunidades", "Encontre grupos por interesse ou crie uma comunidade pública ou privada."],
      ["/ads/", "Classificados internacionais", "Encontre ofertas de produtos, serviços, empregos e aluguéis."],
      ["/chess/", "Jogos online", "Jogue xadrez com amigos ou pratique contra um bot."],
      ["/crypto/", "Comunidade cripto", "Explore blockchain e partidas opcionais de xadrez com USDC na Polygon."],
      ["/nft/", "Estúdio NFT", "Crie NFTs de xadrez ou gere seus próprios NFTs de imagem e GIF na Polygon."],
      ["/token/", "Token TCH", "Saiba mais sobre o token do HiMeet, utilidade, tokenomics e riscos."]
    ],
    communityTitle: "Uma plataforma para conexões sociais e comunidades digitais",
    communityText: "O HiMeet reúne perfis, publicações, mensagens privadas, chamadas de voz e vídeo, comunidades, classificados, jogos e ferramentas Web3. Os recursos sociais e o xadrez gratuito não exigem criptomoedas.",
    faqTitle: "Sobre o HiMeet",
    faq: [
      ["O que é o HiMeet?", "HiMeet é uma plataforma social internacional com perfis, publicações, chat, chamadas, comunidades, classificados, jogos, temas cripto e criação de NFTs."],
      ["Posso usar o HiMeet sem criptomoedas?", "Sim. Os recursos sociais e o xadrez gratuito não exigem carteira cripto nem aposta."],
      ["O HiMeet oferece vários idiomas?", "A interface oferece vários idiomas e o mensageiro inclui tradução de mensagens."]
    ],
    cta: "Entrar no HiMeet", join: "Crie uma conta ou abra a plataforma"
  }
};

const languageNames: Record<Locale, string> = { en: "English", ru: "Русский", de: "Deutsch", fr: "Français", es: "Español", pt: "Português" };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const locale = locales.includes(params.locale as Locale) ? params.locale as Locale : "en";
  const c = copy[locale];
  const languages = Object.fromEntries(locales.map((l) => [l, `/${l}/`]));
  return {
    title: c.title,
    description: c.description,
    keywords: ["HiMeet", "international social network", "messenger", "online communities", "classifieds", "online games", "crypto community", "NFT Studio"],
    alternates: { canonical: `/${locale}/`, languages: { ...languages, "x-default": "/en/" } },
    openGraph: { type: "website", url: SITE + `/${locale}/`, siteName: "HiMeet", locale: locale === "en" ? "en_US" : locale, title: c.title, description: c.description, images: ["/og.png"] },
    robots: { index: true, follow: true },
  };
}

export default function LocalizedLanding({ params }: { params: { locale: string } }) {
  const locale = locales.includes(params.locale as Locale) ? params.locale as Locale : "en";
  const c = copy[locale];
  return (
    <main lang={locale} className="mx-auto max-w-5xl px-4 py-10 sm:py-16 space-y-8">
      <nav aria-label="Language" className="flex flex-wrap gap-3 text-sm">
        {locales.map((l) => <Link key={l} href={`/${l}/`} hrefLang={l} aria-current={l === locale ? "page" : undefined} className={l === locale ? "font-bold underline" : "underline opacity-75"}>{languageNames[l]}</Link>)}
      </nav>
      <header className="space-y-4">
        <p className="text-sm font-semibold tracking-wide opacity-70">HiMeet · {languageNames[locale]}</p>
        <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">{c.title}</h1>
        <p className="max-w-3xl text-base sm:text-lg opacity-85">{c.intro}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/join/" className="btn btn-primary">{c.cta}</Link>
          <Link href="/" className="btn btn-ghost">{c.join}</Link>
        </div>
      </header>
      <section className="space-y-4">
        <h2 className="text-2xl font-bold">{c.featuresTitle}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {c.features.map(([href, title, description]) => (
            <article key={href} className="card space-y-2">
              <h3 className="text-lg font-bold"><Link href={href} className="underline underline-offset-2">{title}</Link></h3>
              <p className="text-sm opacity-85">{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold">{c.communityTitle}</h2>
        <p className="text-sm sm:text-base opacity-85">{c.communityText}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">{c.faqTitle}</h2>
        {c.faq.map(([q, a]) => (
          <details key={q} className="card">
            <summary className="font-semibold cursor-pointer">{q}</summary>
            <p className="mt-2 text-sm opacity-85">{a}</p>
          </details>
        ))}
      </section>
      <footer className="flex flex-wrap gap-4 text-sm">
        <Link href="/about/" className="underline">HiMeet</Link>
        <Link href="/privacy/" className="underline">Privacy</Link>
        <Link href="/terms/" className="underline">Terms</Link>
      </footer>
    </main>
  );
}
