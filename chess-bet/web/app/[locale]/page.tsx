import type { Metadata } from "next";
import Link from "next/link";

const SITE = "https://himeet.online";
const locales = ["en", "ru", "de", "fr", "es", "pt"] as const;
type Locale = (typeof locales)[number];

const copy: Record<Locale, {
  title: string; description: string; intro: string; guideTitle: string; guide: string[]; featuresTitle: string;
  features: [string, string, string][];
  communityTitle: string; communityText: string; faqTitle: string;
  faq: [string, string][];
  cta: string; join: string;
}> = {
  en: {
    title: "HiMeet: Find Friends Online, Chat with Translation & Calls",
    description: "Meet people worldwide on HiMeet: find friends online by interests and language, chat with automatic translation, make free voice calls and join communities.",
    intro: "Meet people around the world, share posts, chat across languages, build communities, discover classifieds and play games. HiMeet brings social networking, communication and Web3 experiences together.",
    guideTitle: "How to find friends online",
    guide: [
      "Create a profile with a photo, a short bio, your interests and the languages you speak. Clear profiles get more replies and make it easier to find friends online.",
      "Open the People section, filter by language or type the start of a nickname, then send a short message about what you have in common. To make friends online free, no crypto wallet or paid subscription is needed: sign-up, chat and calls are free.",
      "Use translated chat to talk to people in other countries, join communities around your hobbies, and move to a voice call when you feel comfortable.",
    ],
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
      ["Does HiMeet support different languages?", "The platform interface supports multiple languages, and the messenger includes message translation features."],
      ["How do I find friends online?", "Complete your profile with interests and languages, open the People section, choose a language and message someone with similar hobbies."],
      ["Can I find friends abroad?", "Yes. Filter people by the language you want to practise and use translated chat to write in your own language."],
      ["Is it free to make friends online on HiMeet?", "Yes. Registration, private messages and voice calls are free; you do not need crypto to use the social features."],
    ],
    cta: "Join HiMeet", join: "Create an account or open the platform"
  },
  ru: {
    title: "HiMeet: найти друзей онлайн, чат с переводом и звонки",
    description: "Ищите друзей по интересам и языку, общайтесь в чате с переводом, звоните бесплатно, создавайте сообщества и играйте в шахматы онлайн на HiMeet.",
    intro: "Находите друзей по всему миру, публикуйте посты, общайтесь на разных языках, создавайте сообщества, размещайте объявления и играйте. HiMeet объединяет социальную сеть, общение и Web3-возможности.",
    guideTitle: "Как найти друзей в интернете",
    guide: [
      "Заполните профиль: фото, короткий рассказ о себе, интересы и языки. Понятный профиль помогает быстрее найти друзей онлайн и получить ответ на первое сообщение.",
      "Откройте раздел «Люди», выберите язык или введите начало ника и напишите человеку о том, что вас объединяет. Чтобы найти друзей онлайн бесплатно, не нужны криптокошелёк или платная подписка: регистрация, чат и звонки бесплатны.",
      "Если вы хотите найти друзей за границей, выберите язык страны или используйте перевод в чате — писать можно на своём языке. Загляните в сообщества по интересам и предложите языковой обмен.",
    ],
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
      ["Поддерживает ли HiMeet разные языки?", "Интерфейс платформы поддерживает несколько языков, а в мессенджере предусмотрен перевод сообщений."],
      ["Как найти друзей в интернете?", "Заполните профиль, укажите интересы и языки, откройте раздел «Люди», выберите язык и напишите человеку с похожими увлечениями."],
      ["Как найти друзей за границей?", "Выберите нужный язык в разделе «Люди» и пользуйтесь чатом с переводом: писать можно на своём языке."],
      ["Можно ли найти друзей онлайн бесплатно?", "Да. Регистрация, личные сообщения и голосовые звонки бесплатны; криптовалюта для социальных функций не нужна."],
    ],
    cta: "Присоединиться к HiMeet", join: "Создайте аккаунт или откройте платформу"
  },
  de: {
    title: "HiMeet: Freunde online finden, Chat mit Übersetzung & Anrufe",
    description: "Finde Freunde online nach Interessen und Sprache, chatte mit automatischer Übersetzung, telefoniere kostenlos und entdecke Communities und Schach auf HiMeet.",
    intro: "Finde Menschen weltweit, teile Beiträge, chatte über Sprachgrenzen hinweg, baue Communities auf, entdecke Kleinanzeigen und spiele. HiMeet verbindet soziales Netzwerken, Kommunikation und Web3.",
    guideTitle: "Freunde online finden",
    guide: [
      "Erstelle ein Profil mit Foto, kurzer Beschreibung, Interessen und Sprachen. Ein klares Profil hilft, schneller Freunde online zu finden.",
      "Öffne den Bereich „Leute“, filtere nach Sprache oder gib den Anfang eines Nicknames ein und schreibe eine kurze Nachricht. Für soziale Funktionen brauchst du keine Krypto-Wallet und kein Abo.",
      "Wenn du Freunde im Ausland suchst oder eine Sprache lernst, wähle die Sprache im Filter und nutze den Chat mit Übersetzung – du kannst in deiner eigenen Sprache schreiben.",
    ],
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
      ["Unterstützt HiMeet mehrere Sprachen?", "Die Plattformoberfläche unterstützt mehrere Sprachen; der Messenger bietet Nachrichtenübersetzung."],
      ["Wie finde ich Freunde online?", "Fülle dein Profil mit Interessen und Sprachen aus, öffne den Bereich „Leute“, wähle eine Sprache und schreibe jemandem mit ähnlichen Hobbys."],
      ["Ich suche Freunde im Ausland – wie geht das?", "Filtere im Bereich „Leute“ nach Sprache und nutze den übersetzten Chat, um in deiner Sprache zu schreiben."],
      ["Ist HiMeet zum Freunde finden kostenlos?", "Ja. Registrierung, private Nachrichten und Sprachanrufe sind kostenlos; für soziale Funktionen ist keine Kryptowährung nötig."],
    ],
    cta: "HiMeet beitreten", join: "Erstelle ein Konto oder öffne die Plattform"
  },
  fr: {
    title: "HiMeet : trouver des amis en ligne, chat traduit et appels",
    description: "Trouvez des amis en ligne selon vos intérêts et vos langues, discutez avec traduction automatique, passez des appels gratuits et rejoignez des communautés sur HiMeet.",
    intro: "Rencontrez des personnes dans le monde entier, partagez des publications, discutez entre langues, créez des communautés, découvrez des annonces et jouez. HiMeet réunit réseau social, communication et Web3.",
    guideTitle: "Trouver des amis en ligne",
    guide: [
      "Créez un profil avec une photo, une courte présentation, vos centres d'intérêt et vos langues. Un profil clair aide à trouver des amis en ligne plus vite.",
      "Ouvrez la section « Personnes », filtrez par langue ou saisissez le début d'un pseudo, puis envoyez un message court. Pour se faire des amis en ligne gratuitement, aucun portefeuille crypto ni abonnement n'est requis : l'inscription, le chat et les appels sont gratuits.",
      "Pour rencontrer des amis à l'étranger ou pratiquer une langue, choisissez la langue dans le filtre et utilisez le chat traduit : vous pouvez écrire dans votre langue.",
    ],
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
      ["HiMeet prend-il en charge plusieurs langues ?", "L'interface prend en charge plusieurs langues et la messagerie propose la traduction des messages."],
      ["Comment trouver des amis en ligne ?", "Complétez votre profil avec vos centres d'intérêt et vos langues, ouvrez la section « Personnes », choisissez une langue et écrivez à quelqu'un qui partage vos passions."],
      ["Peut-on se faire des amis à l'étranger ?", "Oui. Filtrez par langue dans « Personnes » et utilisez le chat traduit pour écrire dans votre langue."],
      ["Est-ce gratuit de se faire des amis en ligne sur HiMeet ?", "Oui. L'inscription, les messages privés et les appels vocaux sont gratuits, sans cryptomonnaie pour les fonctions sociales."],
    ],
    cta: "Rejoindre HiMeet", join: "Créez un compte ou ouvrez la plateforme"
  },
  es: {
    title: "HiMeet: hacer amigos por internet, chat traducido y llamadas",
    description: "Haz amigos por internet según tus intereses e idiomas, chatea con traducción automática, haz llamadas gratis y únete a comunidades y partidas de ajedrez en HiMeet.",
    intro: "Conoce personas de todo el mundo, comparte publicaciones, chatea entre idiomas, crea comunidades, descubre anuncios y juega. HiMeet reúne redes sociales, comunicación y experiencias Web3.",
    guideTitle: "Cómo hacer amigos por internet",
    guide: [
      "Crea un perfil con foto, una breve descripción, tus intereses y tus idiomas. Un perfil claro ayuda a conseguir amigos y recibir respuesta al primer mensaje.",
      "Abre la sección «Personas», filtra por idioma o escribe el inicio de un apodo y envía un mensaje corto. Para hacer amigos por internet gratis no necesitas cartera cripto ni suscripción: el registro, el chat y las llamadas son gratis.",
      "Si quieres hacer amigos en todo el mundo o practicar un idioma, elige el idioma en el filtro y usa el chat con traducción: puedes escribir en tu propio idioma.",
    ],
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
      ["¿HiMeet admite varios idiomas?", "La interfaz admite varios idiomas y el mensajero incluye traducción de mensajes."],
      ["¿Cómo encontrar amigos por internet?", "Completa tu perfil con intereses e idiomas, abre la sección «Personas», elige un idioma y escribe a alguien con aficiones parecidas."],
      ["¿Se pueden hacer amigos en todo el mundo?", "Sí. Filtra por idioma en «Personas» y usa el chat traducido para escribir en tu idioma."],
      ["¿Es gratis hacer amigos online en HiMeet?", "Sí. El registro, los mensajes privados y las llamadas de voz son gratis; no necesitas criptomonedas para las funciones sociales."],
    ],
    cta: "Unirme a HiMeet", join: "Crea una cuenta o abre la plataforma"
  },
  pt: {
    title: "HiMeet: fazer amizades online, chat traduzido e chamadas",
    description: "Faça amizades online por interesses e idiomas, converse com tradução automática, faça chamadas grátis e participe de comunidades e jogos de xadrez no HiMeet.",
    intro: "Conheça pessoas no mundo todo, compartilhe publicações, converse entre idiomas, crie comunidades, descubra anúncios e jogue. O HiMeet reúne rede social, comunicação e experiências Web3.",
    guideTitle: "Como fazer amizades online",
    guide: [
      "Crie um perfil com foto, uma descrição curta, seus interesses e idiomas. Um perfil claro ajuda a fazer amizades online mais rápido.",
      "Abra a seção «Pessoas», filtre por idioma ou digite o início de um apelido e envie uma mensagem curta. Para fazer amigos online grátis, não precisa de carteira cripto nem assinatura: o cadastro, o chat e as chamadas são grátis.",
      "Se quiser fazer amigos no exterior ou praticar um idioma, escolha o idioma no filtro e use o chat com tradução: você pode escrever no seu idioma.",
    ],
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
      ["O HiMeet oferece vários idiomas?", "A interface oferece vários idiomas e o mensageiro inclui tradução de mensagens."],
      ["Como fazer amizades online?", "Complete o perfil com interesses e idiomas, abra a seção «Pessoas», escolha um idioma e escreva para alguém com gostos parecidos."],
      ["Como encontrar amigos no exterior?", "Filtre por idioma em «Pessoas» e use o chat com tradução para escrever no seu idioma."],
      ["É grátis fazer amigos online no HiMeet?", "Sim. O cadastro, as mensagens privadas e as chamadas de voz são grátis; não é preciso criptomoeda para os recursos sociais."],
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
    keywords: ["HiMeet", "find friends online", "make friends online", "friend finder", "meet people worldwide", "translated messenger", "chat with translation", "free voice calls", "online communities", "play chess online", "найти друзей", "друзья онлайн", "hacer amigos por internet", "fazer amizades online", "freunde online finden", "trouver des amis en ligne"],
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
      <section className="card space-y-2">
        <h2 className="text-xl font-bold">{c.guideTitle}</h2>
        {c.guide.map((para) => <p key={para} className="text-sm sm:text-base opacity-85">{para}</p>)}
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
