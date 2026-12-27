"use client";
import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";
import { SELLER_INN, SELLER_NAME } from "@/components/SellerInfo";

type Sec = [string, string[]];

const RU: Sec[] = [
  ["1. Кто мы и что регулируют эти условия", [
    `HiMeet — международная социальная платформа (SuperApp) для общения, сообществ, ежедневника, знакомств 18+, игр, объявлений, цифровых возможностей и инструментов для авторов, включая публикацию видео в подключённые каналы. Оператор сервиса: самозанятый ${SELLER_NAME}, ИНН ${SELLER_INN}.`,
    "Эти Условия использования регулируют доступ к сайту https://himeet.online и его разделам, регистрацию аккаунта и использование функций HiMeet. Создавая аккаунт, подключая Google-аккаунт или используя сервис, вы соглашаетесь с этими Условиями и Политикой конфиденциальности: https://himeet.online/privacy/.",
    "Действующая редакция опубликована на https://himeet.online/terms/ и действует с 27 декабря 2026 года. Контакт для обращений: serwmwser@gmail.com.",
  ]],
  ["2. Возраст и учётная запись", [
    "Сервис предназначен для пользователей 13 лет и старше. Функции знакомств, платные функции и операции с цифровыми активами доступны только совершеннолетним пользователям 18 лет и старше (или старше, если этого требует закон вашей страны).",
    "Вы обязуетесь указывать достоверные сведения, не создавать аккаунты для других лиц без их согласия, самостоятельно обеспечивать сохранность доступа к аккаунту и отвечать за действия, совершённые с его использованием. Об обнаружении несанкционированного доступа сообщите на serwmwser@gmail.com.",
    "Мы вправе ограничить, приостановить или удалить аккаунт при нарушении этих Условий, законодательства или прав других пользователей.",
  ]],
  ["3. Назначение HiMeet и допустимое использование", [
    "HiMeet позволяет вести профиль, обмениваться сообщениями и совершать звонки с переводом, создавать сообщества и публикации, вести ежедневник и планы, пользоваться играми, объявлениями, биржей услуг, знакомствами 18+ и инструментами автора, а также подключать сторонние сервисы, включая Google и YouTube, по вашему явному выбору.",
    "Вы обязуетесь использовать HiMeet только законно и добросовестно: не нарушать права других лиц, не распространять вредоносный код, спам, мошеннические схемы, незаконный контент, не вмешиваться в работу сервиса, не обходить ограничения и не создавать нагрузку, не предусмотренную обычным использованием.",
    "Запрещены оскорбления, угрозы, разжигание ненависти, преследование, мошенничество, просьбы о деньгах и данных кошелька, публикация откровенного контента в открытых разделах, выдача себя за других лиц и нарушение правил отдельных разделов.",
  ]],
  ["4. Google API Services и YouTube API Services", [
    "HiMeet использует Google OAuth и YouTube API Services только для функций, которые вы явно запросили: подключение Google-аккаунта, чтение сведений о вашем канале и видео (разрешение youtube.readonly) и загрузка выбранных вами видео на ваш канал (разрешение youtube.upload). Мы не читаем Gmail, не получаем доступ к Google Диску, контактам и паролю.",
    "Используя подключение Google и YouTube, вы соглашаетесь соблюдать Google APIs Terms of Service (https://developers.google.com/terms), YouTube Terms of Service (https://www.youtube.com/t/terms) и Google Privacy Policy (https://policies.google.com/privacy), а также Google API Services User Data Policy, включая требования Limited Use (https://developers.google.com/terms/api-services-user-data-policy).",
    "HiMeet не использует Google API и YouTube API Services для создания, хранения или распространения AI NCII и запрещает такой контент на платформе.",
    "Вы подтверждаете, что обладаете правами на контент, который публикуете через HiMeet, и что загрузка видео не нарушает авторские права, правила YouTube и применимое законодательство. HiMeet не гарантирует работу YouTube API, доступность вашего канала и не несёт ответственности за блокировку или удаление видео сервисом YouTube.",
    "Вы можете в любой момент отозвать доступ в разделе «Безопасность» Google-аккаунта (https://myaccount.google.com/permissions) или отключить канал в HiMeet. Обработка данных Google и YouTube описана в разделе 4 Политики конфиденциальности: https://himeet.online/privacy/.",
  ]],
  ["5. Контент пользователей", [
    "Вы сохраняете права на контент, который загружаете в HiMeet (тексты, фото, видео, публикации, сообщения). Вы предоставляете HiMeet неисключительную лицензию на хранение, обработку, отображение и передачу такого контента в объёме, необходимом для работы функций, которые вы используете.",
    "Вы отвечаете за законность и достоверность своего контента и подтверждаете, что не нарушаете права третьих лиц. Модераторы могут скрыть или удалить контент, нарушающий Условия, и ограничить доступ к аккаунту; пользователи могут подавать жалобы на контент и профили.",
  ]],
  ["6. Звонки, сообщения и переводы", [
    "Голосовые звонки доступны вошедшим пользователям. Звук передаётся между участниками напрямую (WebRTC); сайт не записывает и не хранит содержимое разговоров. Для соединения может использоваться ретрансляционный сервер, не сохраняющий содержимое звонка. Сервер хранит служебные данные звонка: участников, время начала и длительность.",
    "Вы сами решаете, отвечать ли на звонок и с кем общаться. Не сообщайте незнакомым людям личные данные и не переводите деньги малознакомым людям. Сообщения и звонки могут быть переведены автоматически; перевод может содержать неточности.",
    "Вы можете отклонить или завершить звонок в любой момент и пожаловаться на пользователя через профиль. Мы вправе ограничивать звонки и переписку при злоупотреблениях.",
  ]],
  ["7. Ежедневник, сообщества и объявления", [
    "Ежедневник и сообщества предназначены для личных записей и общения. Публикуя материалы в сообществе, вы даёте другим участникам возможность видеть их в пределах настроек сообщества; автор сообщества может модерировать содержимое по своим правилам, не противоречащим этим Условиям.",
    "Раздел объявлений позволяет пользователям публиковать объявления о продаже, покупке, аренде, работе и услугах. HiMeet предоставляет площадку и не является стороной сделок между пользователями, не проверяет товары, услуги и вакансии и не отвечает за их качество, цену, законность и исполнение обязательств.",
    "Автор отвечает за содержание объявления и права на фото. Запрещены поддельные, украденные и запрещённые законом товары и услуги, обман, спам и реклама сторонних сервисов. Одно объявление на пользователя бесплатно, ещё по одному бесплатному даётся за каждого приглашённого пользователя, который начал пользоваться сайтом; объявление действует 30 дней, не более 10 активных объявлений на пользователя. Платные опции: объявление сверх бесплатных — 1 USDC за 30 дней, продление — 1 USDC, закрепление — 3 USDC за 7 дней; оплата выполняется переводом USDC в сети Polygon с вашего кошелька, комиссию сети вы платите отдельно в POL. Блокчейн-переводы необратимы: оплаченное размещение, продление и закрепление не возвращаются. Вопросы по платежам: chessgrokearn@gmail.com.",
    "Не переводите предоплату незнакомым людям и не сообщайте данные кошелька. Проверяйте товар и человека до оплаты.",
  ]],
  ["8. Знакомства (18+)", [
    "Раздел знакомств доступен только пользователям 18 лет и старше. Публикуя анкету, вы подтверждаете свой возраст и что фото принадлежат вам.",
    "В анкетах запрещены ссылки, контакты и реклама, мошенничество, просьбы о деньгах и данных кошелька, оскорбления и откровенный контент. Мы не проверяем личность участников и не отвечаем за их поведение при общении вне сайта. Анкету можно скрыть или удалить в любой момент; на анкеты и сообщения можно подавать жалобы.",
  ]],
  ["9. Игры, цифровые активы и NFT", [
    "В HiMeet доступны игры, включая шахматы. В партиях со ставкой игроки по желанию ставят USDC в сети Polygon; ставки хранит смарт-контракт, а не HiMeet. Результат партии с победой определяется игровым сервером по правилам игры. При ничьей, отмене или невозможности записать результат ставки возвращаются.",
    "Результат зависит от вашего мастерства, но выигрыш не гарантирован: вы можете проиграть всю ставку. Ставьте только то, что готовы потерять. Из банка партии удерживается комиссия 10%, победитель получает остальное; выигрыш вы забираете сами кнопкой «Забрать выигрыш» (нужна транзакция и небольшой запас POL на комиссию сети). Максимальная ставка ограничена контрактом. Транзакции в блокчейне необратимы — проверяйте суммы и адреса до подтверждения.",
    "После партии со ставкой игроки могут за 1 USDC создать NFT выбранного хода; картинка и данные NFT хранятся в блокчейне Polygon, приложение получает 5% роялти с перепродаж, если площадка их выплачивает. NFT не обещает прибыли, его цена не гарантирована, и никто не обязан его покупать; NFT не является ценной бумагой или инвестиционным предложением. Площадки перепродажи принадлежат третьим лицам, их правила и риски вы принимаете сами.",
    "Запрещены помощь движка и других людей во время партии, несколько аккаунтов, сговор с соперником и любые попытки обмануть сервис или контракт. При нарушениях возможны блокировка и отказ в доступе; средства в контракте остаются по его правилам. Если игра перестала приносить удовольствие, остановитесь и обратитесь за помощью; не играйте в состоянии опьянения и на заёмные деньги.",
  ]],
  ["10. Реферальная программа и токены TCH", [
    "Пригласивший может получать долю комиссии с платных партий приглашённых друзей по уровням, указанным в разделе «Заработок». Друг засчитывается после первой платной партии. Шахматы: уровень зависит от числа друзей (до 20, от 21, от 101) и даёт 10%, 20% или 30% от половины комиссии; выплата идёт через смарт-контракт.",
    "За другие действия приглашённых (профиль и активность, первое объявление, анкета знакомств 18+) могут начисляться токены TCH. Начисленные токены хранятся на балансе в приложении, их можно вывести на кошелёк от 1 TCH (комиссию сети в POL платите вы). Токены TCH не являются деньгами, ценной бумагой или обещанием дохода: доход не гарантирован, цена токена не гарантируется. Начисление идёт не раньше чем через 24 часа после регистрации приглашённого, действуют суточные лимиты, размеры и правила могут меняться. Накрутка, фиктивные аккаунты и самоприглашение запрещены: такие начисления отменяются, аккаунт может быть заблокирован.",
    "Дорожная карта описывает намерения, а не обещания сроков или дохода. Собственный токен может быть выпущен только при выполнении условий дорожной карты, включая юридическую проверку; описание планов не является предложением ценных бумаг или призывом что-либо покупать. Налоги со своего дохода вы платите сами.",
  ]],
  ["11. Заказы, платежи и сторонние сервисы", [
    "Отдельные функции и товары могут предоставляться за плату. Цена, состав и порядок оплаты показываются до подтверждения. Оплата банковской картой обрабатывается платёжным провайдером; HiMeet не хранит полные данные карт. Цифровые платежи в сети Polygon необратимы.",
    "Сервис может содержать ссылки на сторонние сайты и использовать сторонние сервисы (кошельки, платёжные системы, хостинг, перевод, уведомления). Мы не контролируем их работу и не отвечаем за их содержание и правила, однако их использование может регулироваться отдельными соглашениями.",
  ]],
  ["12. Интеллектуальная собственность HiMeet", [
    "Название, логотип, дизайн, программный код и иные материалы HiMeet защищены законом. Мы предоставляем вам ограниченную, отзывную, неисключительную лицензию на использование сервиса по его назначению. Запрещено копировать, изменять, декомпилировать, перепродавать или иным образом использовать материалы сервиса без нашего письменного разрешения, кроме случаев, прямо разрешённых законом.",
  ]],
  ["13. Доступность, изменение и прекращение работы", [
    "Сервис предоставляется «как есть» и «по мере доступности». Мы можем изменять, приостанавливать или прекращать отдельные функции, проводить технические работы и вводить ограничения для защиты сервиса и пользователей.",
    "Мы можем изменять эти Условия; новая редакция публикуется на этой странице с датой вступления в силу, а о существенных изменениях мы можем дополнительно сообщить в интерфейсе или по электронной почте. Продолжая пользоваться HiMeet после публикации, вы принимаете обновлённые Условия в пределах, разрешённых законом. Вы можете прекратить использование сервиса и удалить аккаунт в любой момент.",
  ]],
  ["14. Ограничение ответственности", [
    "В пределах, разрешённых законом, HiMeet не отвечает за косвенный, случайный или последующий ущерб, упущенную выгоду, сбои сети Polygon, кошельков, Google API, YouTube API и сторонних площадок, потерю ключей, решения пользователей и убытки от ставок или цифровых активов. Смарт-контракт может содержать ошибки, несмотря на проверки.",
    "Ничто в этих Условиях не ограничивает права потребителя, которые не могут быть ограничены по закону. Если положения о снижении/ограничении ответственности признаны недействительными, остальные положения остаются в силе.",
  ]],
  ["15. Применимое право и споры", [
    "Стороны стремятся урегулировать споры путём переговоров; для этого напишите на serwmwser@gmail.com. Если спор не удалось урегулировать, он рассматривается в порядке, предусмотренном применимым законодательством. Если какое-либо положение этих Условий будет признано недействительным, это не влияет на действительность остальных положений.",
  ]],
  ["16. Связь с нами", [
    "По вопросам этих Условий, работы сервиса, Google-аккаунта и YouTube: serwmwser@gmail.com. По вопросам заказов и платежей: chessgrokearn@gmail.com. Политика конфиденциальности: https://himeet.online/privacy/.",
  ]],
];

const EN: Sec[] = [
  ["1. Who we are and what these terms cover", [
    `HiMeet is an international social platform (SuperApp) for communication, communities, a daily planner, 18+ dating, games, classifieds, digital opportunities and creator tools, including publishing videos to connected channels. Operator of the service: self-employed ${SELLER_NAME}, tax ID ${SELLER_INN}.`,
    "These Terms of Use govern access to https://himeet.online and its sections, registration of an account and use of HiMeet features. By creating an account, connecting your Google account or using the service, you agree to these Terms and to the Privacy Policy: https://himeet.online/privacy/.",
    "The current version is published at https://himeet.online/terms/ and is effective from 27 December 2026. Contact: serwmwser@gmail.com.",
  ]],
  ["2. Age and account", [
    "The service is intended for users aged 13 and over. Dating features, paid features and operations with digital assets are available only to adult users aged 18 or over (or older if the law of your country requires it).",
    "You agree to provide accurate information, not to create accounts for other people without their consent, to keep your account access secure and to be responsible for actions taken through your account. If you discover unauthorised access, contact serwmwser@gmail.com.",
    "We may restrict, suspend or delete an account for violating these Terms, the law or the rights of other users.",
  ]],
  ["3. Purpose of HiMeet and acceptable use", [
    "HiMeet lets you keep a profile, exchange messages and make translated voice calls, create communities and posts, keep a daily planner, use games, classifieds, the services marketplace, 18+ dating and creator tools, and connect third-party services, including Google and YouTube, at your explicit choice.",
    "You agree to use HiMeet only lawfully and in good faith: not to violate the rights of others, not to distribute malware, spam, fraudulent schemes or illegal content, not to interfere with the service, bypass restrictions or create load beyond ordinary use.",
    "Abuse, threats, hate speech, harassment, fraud, requests for money or wallet details, explicit content in public sections, impersonation and violation of the rules of individual sections are prohibited.",
  ]],
  ["4. Google API Services and YouTube API Services", [
    "HiMeet uses Google OAuth and YouTube API Services only for features you explicitly request: connecting a Google account, reading information about your channel and videos (youtube.readonly scope) and uploading videos you select to your channel (youtube.upload scope). We do not read Gmail, access Google Drive or contacts, or receive your password.",
    "By connecting Google or YouTube, you agree to comply with the Google APIs Terms of Service (https://developers.google.com/terms), the YouTube Terms of Service (https://www.youtube.com/t/terms) and the Google Privacy Policy (https://policies.google.com/privacy), as well as the Google API Services User Data Policy, including Limited Use requirements (https://developers.google.com/terms/api-services-user-data-policy).",
    "HiMeet does not use Google APIs or YouTube API Services to create, store or distribute AI NCII and prohibits such content on the platform.",
    "You confirm that you hold the rights to content you publish through HiMeet and that uploading videos does not infringe copyright, YouTube rules or applicable law. HiMeet does not guarantee the operation of the YouTube API or the availability of your channel and is not responsible for YouTube blocking or removing videos.",
    "You can revoke access at any time in your Google account Security section (https://myaccount.google.com/permissions) or disconnect the channel in HiMeet. Processing of Google and YouTube data is described in section 4 of the Privacy Policy: https://himeet.online/privacy/.",
  ]],
  ["5. User content", [
    "You retain the rights to content you upload to HiMeet (texts, photos, videos, posts, messages). You grant HiMeet a non-exclusive licence to store, process, display and transmit such content to the extent needed to operate the features you use.",
    "You are responsible for the legality and accuracy of your content and confirm that it does not violate third-party rights. Moderators may hide or remove content that violates these Terms and restrict account access; users may report content and profiles.",
  ]],
  ["6. Calls, messages and translation", [
    "Voice calls are available to signed-in users. Audio is sent directly between participants (WebRTC); the site does not record or store conversations. A relay server may be used to connect the call and does not keep its content. The server stores call metadata: participants, start time and duration.",
    "You decide whether to answer a call and whom to talk to. Do not share personal details with strangers and never send money to people you barely know. Messages and calls may be translated automatically; translations may contain inaccuracies.",
    "You can decline or end a call at any time and report a user from their profile. We may restrict calls and messaging in case of abuse.",
  ]],
  ["7. Daily planner, communities and classifieds", [
    "The daily planner and communities are intended for personal notes and communication. By posting in a community you allow other members to see your materials within the community settings; the community owner may moderate content under their own rules that do not contradict these Terms.",
    "The classifieds section lets users post ads for sale, wanted, rent, jobs and services. HiMeet provides the platform and is not a party to deals between users, does not verify goods, services or vacancies and is not responsible for their quality, price, legality or performance of obligations.",
    "The author is responsible for the content of the ad and the rights to its photos. Counterfeit, stolen and illegal goods and services, fraud, spam and advertising of third-party services are prohibited. One ad per user is free, plus one more free ad for each invited user who starts using the site; an ad is valid for 30 days, with at most 10 active ads per user. Paid options: an ad beyond the free ones — 1 USDC for 30 days, renewal — 1 USDC, top placement — 3 USDC for 7 days; payment is made by sending USDC on the Polygon network from your wallet, and you pay the network fee separately in POL. Blockchain transfers are irreversible: paid placement, renewal and top placement are not refunded. Payment questions: chessgrokearn@gmail.com.",
    "Never prepay strangers or share wallet details. Check the item and the person before you pay.",
  ]],
  ["8. Dating (18+)", [
    "The dating section is available only to users aged 18 or over. By publishing a profile you confirm your age and that the photos are yours.",
    "Links, contacts and advertising, fraud, requests for money or wallet details, abuse and explicit content are prohibited in profiles. We do not verify members' identities and are not responsible for their behaviour when communicating outside the site. You can hide or delete your profile at any time and report profiles and messages.",
  ]],
  ["9. Games, digital assets and NFTs", [
    "HiMeet offers games, including chess. In games with a stake, players may stake USDC on the Polygon network; stakes are held by a smart contract, not by HiMeet. The outcome of a decisive game is determined by the game server according to the rules of the game. On a draw, cancellation or if the result cannot be recorded, stakes are refunded.",
    "The result depends on your skill, but winning is not guaranteed: you can lose your whole stake. Only stake what you can afford to lose. A 10% fee is taken from the pot of a decisive game and the winner receives the rest; you claim winnings yourself with the Claim button (it needs a transaction and a small reserve of POL for the network fee). The maximum stake is limited by the contract. Blockchain transactions are irreversible — check amounts and addresses before confirming.",
    "After a game with a stake, players may create an NFT of a chosen move for 1 USDC; the picture and data of the NFT are stored on the Polygon blockchain, and the app receives a 5% royalty on resales if the marketplace pays it. An NFT does not promise profit, its price is not guaranteed and nobody is obliged to buy it; an NFT is not a security or an investment offer. Resale marketplaces belong to third parties, and you accept their rules and risks yourself.",
    "Using an engine or other people during a game, multiple accounts, collusion with an opponent and any attempt to deceive the service or the contract are prohibited. Violations may lead to a ban and loss of access; funds in the contract stay under its rules. If playing stops being fun, stop and seek help; do not play while intoxicated or with borrowed money.",
  ]],
  ["10. Referral program and TCH tokens", [
    "An inviter may receive a share of the fee from paid games of invited friends according to the levels shown in the Earn section. A friend counts after their first paid game. Chess: the level depends on the number of friends (up to 20, from 21, from 101) and gives 10%, 20% or 30% of half of the fee; payouts go through the smart contract.",
    "For other actions of invited users (profile and activity, a first listing, an 18+ dating profile) TCH tokens may be credited. Credited tokens are kept on your balance in the app and can be withdrawn to your wallet from 1 TCH (you pay the network fee in POL). TCH tokens are not money, a security or a promise of income: income is not guaranteed and the price of the token is not guaranteed. Crediting starts no earlier than 24 hours after the invited user signs up, daily limits apply, and amounts and rules may change. Fake activity, fake accounts and self-invitation are prohibited: such credits are cancelled and the account may be blocked.",
    "The roadmap describes intentions, not promises of dates or income. An own token may be issued only when the conditions stated in the roadmap are met, including a legal review; a description of plans is not an offer of securities or a call to buy anything. You pay taxes on your own income.",
  ]],
  ["11. Orders, payments and third-party services", [
    "Some features and goods may be provided for a fee. The price, scope and payment procedure are shown before you confirm. Card payments are processed by a payment provider; HiMeet does not store full card details. Digital payments on the Polygon network are irreversible.",
    "The service may contain links to third-party sites and use third-party services (wallets, payment systems, hosting, translation, notifications). We do not control their operation and are not responsible for their content and rules, but their use may be governed by separate agreements.",
  ]],
  ["12. HiMeet intellectual property", [
    "The HiMeet name, logo, design, software code and other materials are protected by law. We grant you a limited, revocable, non-exclusive licence to use the service for its intended purpose. Copying, modifying, decompiling, reselling or otherwise using the service's materials without our written permission is prohibited, except where expressly permitted by law.",
  ]],
  ["13. Availability, changes and termination", [
    "The service is provided as is and as available. We may change, suspend or discontinue individual features, carry out maintenance and impose restrictions to protect the service and users.",
    "We may change these Terms; a new version is published on this page with an effective date, and we may additionally notify you of material changes in the interface or by email. By continuing to use HiMeet after publication you accept the updated Terms to the extent permitted by law. You may stop using the service and delete your account at any time.",
  ]],
  ["14. Limitation of liability", [
    "To the extent permitted by law, HiMeet is not liable for indirect, incidental or consequential damages, lost profits, failures of the Polygon network, wallets, Google APIs, YouTube APIs and third-party platforms, lost keys, users' decisions and losses from stakes or digital assets. A smart contract may contain errors despite checks.",
    "Nothing in these Terms limits consumer rights that cannot be limited by law. If any provision on limitation of liability is held invalid, the remaining provisions remain in effect.",
  ]],
  ["15. Applicable law and disputes", [
    "The parties will seek to resolve disputes through negotiation; for this purpose email serwmwser@gmail.com. If a dispute cannot be resolved, it is considered in the manner provided by applicable law. If any provision of these Terms is held invalid, the validity of the remaining provisions is not affected.",
  ]],
  ["16. Contact us", [
    "For questions about these Terms, the service, your Google account and YouTube: serwmwser@gmail.com. For orders and payments: chessgrokearn@gmail.com. Privacy Policy: https://himeet.online/privacy/.",
  ]],
];

export default function Terms() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const secs = ru ? RU : EN;
  return (
    <PageShell title={ru ? "Условия использования" : "Terms of Use"} intro={ru ? "Правила использования HiMeet — международной социальной платформы, в том числе функций, работающих с Google API и YouTube." : "Rules for using HiMeet, an international social platform, including features powered by Google APIs and YouTube."}>
      {secs.map(([h, ps]) => (
        <section key={h} className="space-y-1.5">
          <h2 className="text-lg font-semibold">{h}</h2>
          {ps.map((p) => <p key={p} className="text-sm opacity-85">{p}</p>)}
        </section>
      ))}
    </PageShell>
  );
}
