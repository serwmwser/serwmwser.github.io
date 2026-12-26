/*
 * Единая точка настройки лендинга.
 * После изменения цены, процента или промокода проверьте также JSON-LD в index.html.
 */
window.HIMEET_CONFIG = {
  site: {
    name: 'HiMeet',
    url: 'https://himeet.online/',
    // Приглашение @bankir: страница /i/ сохраняет его адрес как cb_ref и засчитывает регистрацию.
    signupUrl: 'https://himeet.online/i/?u=bankir',
    // Адрес @bankir для ?ref= на остальных ссылках (формат 0x + 40 hex, как у самой платформы).
    refCode: '0x6404abdeb8a95817282b5f171d046211db549bd6',
    affiliatesUrl: 'https://himeet.online/affiliates/',
    chessUrl: 'https://himeet.online/chess/',
    adsUrl: 'https://himeet.online/ads/',
    bookUrl: 'https://himeet.online/book/?ref=c00c31af53',
    digitalGoodsUrl: 'https://himeet.online/sell-digital-goods/',
    messengerUrl: 'https://himeet.online/messenger/',
    tokenUrl: 'https://himeet.online/token/',
    communitiesUrl: 'https://himeet.online/communities/',
    servicesUrl: 'https://himeet.online/services/',
    datingUrl: 'https://himeet.online/dating/',
    diaryUrl: 'https://himeet.online/diary/',
    worldUrl: 'https://himeet.online/',
    newsUrl: 'https://himeet.online/news/',
    navigatorUrl: 'https://himeet.online/navigator/',
    nftUrl: 'https://himeet.online/nft/',
    telegramAppUrl: 'https://t.me/chess_betlolbot/game',
    androidUrl: 'https://himeet.online/android/',
    supportTelegram: 'https://t.me/chess_betlolbot',
    supportEmail: 'chessgrokearn@gmail.com'
  },
  social: {
    telegram: 'https://t.me/himeet_online',
    vk: 'https://vk.ru/coffe74',
    youtube: ''
  },
  marketing: {
    proPriceFrom: '990',
    bookPrice: '550',
    proPriceCurrency: '₽',
    referralPercent: 40,
    communitySeatsLeft: 46,
    communitySeatsTotal: 50,
    creatorsCount: 1000,
    promoCode: 'CREATOR20',
    exitDiscountPercent: 20,
    promoEndsAt: ''
  },
  tracking: {
    metaPixelId: '',
    vkPixelId: ''
  },
  leadForm: {
    endpoint: ''
  }
};
