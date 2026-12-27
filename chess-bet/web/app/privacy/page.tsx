"use client";
import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";
import { SELLER_INN, SELLER_NAME } from "@/components/SellerInfo";

type Sec = [string, string[]];

const RU: Sec[] = [
  ["1. Кто мы и как связаться", [
    `HiMeet — международная социальная платформа и инструменты для авторов. Оператор сервиса и продавец в магазине: самозанятый ${SELLER_NAME}, ИНН ${SELLER_INN}.`,
    "Контакт по вопросам конфиденциальности, Google-аккаунта, YouTube-доступа и удаления данных: serwmwser@gmail.com. Контакт по заказам и платежам: chessgrokearn@gmail.com.",
    "Действующая редакция опубликована на https://himeet.online/privacy/ и действует с 27 декабря 2026 года.",
  ]],
  ["2. Какие данные мы собираем", [
    "Данные аккаунта и профиля: имя или ник, адрес электронной почты или Telegram ID, фото профиля, описание, город и другие сведения, которые вы добровольно указываете. При входе через сторонний сервис мы получаем идентификатор аккаунта и сведения, которые этот сервис разрешил передать.",
    "Google OAuth и YouTube. Если вы добровольно подключаете Google-аккаунт и YouTube-канал, HiMeet получает адрес электронной почты и базовые данные профиля Google, идентификатор аккаунта, а также OAuth access token и refresh token. С разрешениями youtube.upload и youtube.readonly мы получаем идентификатор и название канала, сведения о канале и видео, доступные через YouTube Data API, и загружаем видео, которые вы явно выбрали для публикации. Пароль Google мы не видим и не храним.",
    "Контент и действия в HiMeet: сообщения, публикации, комментарии, записи сообществ, объявления, данные ежедневника и календаря, загруженные файлы и видео, история звонков и метаданные соединений. Содержимое переписки и звонков не используется для рекламы.",
    "Платежи и заказы: адрес электронной почты, состав и код заказа, способ и время оплаты, сумма, для USDC — хэш транзакции и публичный адрес кошелька. Мы не запрашиваем и не храним сид-фразы, приватные ключи, пароли банков и полные данные банковских карт; оплату картой обрабатывает платёжный провайдер.",
    "Технические данные: IP-адрес, тип браузера и устройства, язык, журналы ошибок, даты и время запросов, cookie и локальное хранилище браузера. С вашего разрешения — координаты устройства; при отказе регион может определяться по публичному IP.",
  ]],
  ["3. Как мы используем данные", [
    "Чтобы предоставлять и поддерживать HiMeet: создавать аккаунт, показывать профиль, доставлять сообщения и звонки, переводить общение, работать с сообществами, ежедневником, играми, объявлениями, биржей услуг и цифровыми возможностями.",
    "Чтобы выполнить ваше действие с Google и YouTube: подключить канал, опубликовать выбранное вами видео и показать сведения о канале. Мы не публикуем видео без вашей команды и не читаем ваш почтовый ящик.",
    "Чтобы обрабатывать заказы и платежи, отправлять чеки и уведомления, отвечать на обращения, обеспечивать безопасность, предотвращать мошенничество, злоупотребления и атаки, исправлять ошибки и улучшать стабильность сервиса.",
    "Чтобы показывать аналитику и рекламу на публичных страницах — только после вашего согласия, где оно требуется. Мы не продаём персональные данные и не используем данные Google или YouTube для рекламы, профилирования или передачи рекламным сетям.",
  ]],
  ["4. Данные Google и YouTube API Services", [
    "HiMeet использует YouTube API Services и Google OAuth только для функций, которые вы запросили. Запрашиваемые разрешения: https://www.googleapis.com/auth/youtube.upload (загрузка и публикация выбранных вами видео на вашем канале) и https://www.googleapis.com/auth/youtube.readonly (чтение сведений о вашем канале и видео). Мы не запрашиваем доступ к Gmail, Google Диску, контактам или паролю.",
    "Использование и передача HiMeet информации, полученной через Google API, осуществляется в соответствии с Google API Services User Data Policy, включая требования Limited Use: https://developers.google.com/terms/api-services-user-data-policy. Мы не используем данные Google для показа рекламы, не продаём их, не передаём брокерам данных и не используем для определения кредитоспособности или иных целей, не связанных с работой запрошенной вами функции.",
    "HiMeet не использует Google API, YouTube API Services или полученные через них данные для создания, редактирования, хранения или распространения AI NCII (сгенерированных ИИ интимных изображений без согласия человека).",
    "OAuth-токены Google/YouTube хранятся на нашем сервере с ограниченным доступом только для сервиса HiMeet, не показываются другим пользователям и не публикуются. Передача третьим лицам возможна только если это необходимо для работы выбранной вами функции (например, инфраструктуре хостинга), по законному требованию или с вашего согласия.",
    "Вы можете в любой момент отозвать доступ в разделе «Безопасность» Google-аккаунта: https://myaccount.google.com/permissions, а также отдельно отключить YouTube в HiMeet или написать нам. После отзыва мы прекращаем использовать токен; при следующей попытке доступа он становится недействительным. Политика Google: https://policies.google.com/privacy. Условия YouTube: https://www.youtube.com/t/terms. Условия Google API: https://developers.google.com/terms.",
  ]],
  ["5. Кому передаются данные", [
    "Мы не продаём персональные данные. Данные могут обрабатываться поставщиками инфраструктуры (хостинг и серверы), платёжными сервисами, Telegram и другими сервисами входа по вашему выбору, сервисами перевода, отправки уведомлений, аналитики и рекламы (только после согласия), а также автором сообщества или продавцом в объёме, необходимом для выполнения услуги.",
    "Мы можем раскрыть данные, если это требует закон, судебный или государственный запрос, для защиты прав и безопасности HiMeet, пользователей и третьих лиц, расследования мошенничества или нарушения правил. При реорганизации или продаже сервиса данные могут быть переданы правопреемнику при условии соблюдения этой политики и применимого закона.",
    "Публичная информация профиля, публикации, объявления, комментарии и названия сообществ видны другим пользователям и посетителям. Не публикуйте там сведения, которые вы хотите сохранить в тайне.",
  ]],
  ["6. Хранение, сроки и защита", [
    "Данные аккаунта и контент хранятся, пока аккаунт активен и это нужно для работы сервиса. После удаления аккаунта или вашего запроса мы удаляем либо обезличиваем данные в разумный срок, за исключением сведений, которые обязаны хранить по закону, для бухгалтерского учёта, урегулирования споров и предотвращения повторных злоупотреблений. Резервные копии удаляются или перезаписываются в обычном цикле резервного копирования.",
    "OAuth-токены Google/YouTube хранятся, пока вы не отключите доступ или не отзовёте разрешение. После отзыва или отключения мы удаляем токен либо делаем его недействительным. Журналы безопасности и ошибок хранятся ограниченное время, необходимое для работы и защиты сервиса.",
    "Мы применяем организационные и технические меры защиты: ограничение доступа к серверу и данным, шифрование соединений HTTPS, резервное копирование и журналирование. Ни один способ передачи или хранения не даёт абсолютной гарантии, поэтому храните пароли и коды подтверждения в тайне.",
  ]],
  ["7. Ваши права и удаление данных", [
    "В зависимости от вашего региона вы можете запросить доступ к персональным данным, их исправление, удаление, ограничение обработки, перенос данных, отзыв согласия и возразить против обработки. Напишите на serwmwser@gmail.com с адреса или аккаунта, к которому относится запрос; мы можем попросить подтвердить личность и рассмотрим запрос в разумный срок.",
    "Вы можете удалить аккаунт или отдельные данные в настройках HiMeet, а также запросить удаление по электронной почте. Для YouTube отдельно отзовите разрешение на странице https://myaccount.google.com/permissions и отключите канал в HiMeet. Удаление данных Google/YouTube описано в разделе 4.",
    "Вы вправе подать жалобу в орган по защите данных вашей страны или региона. Мы не дискриминируем пользователей за реализацию прав на конфиденциальность.",
  ]],
  ["8. Cookie, аналитика и реклама", [
    "На сайте используются cookie и похожие технологии для входа, запоминания настроек, анонимной статистики посещений и показа рекламы на публичных страницах. При первом посещении мы спрашиваем согласие: вы можете принять или отклонить. Выбор хранится в вашем браузере (localStorage, ключ chessbet.consent).",
    "Статистику посещений ведут Google Analytics (после вашего согласия) и Яндекс.Метрика (счётчик визитов и кликов, без записи экрана и действий на странице). Рекламу на публичных страницах показывает рекламная сеть Яндекса (РСЯ) только после вашего согласия; она может использовать cookie, чтобы подбирать объявления. Рекламу не показываем на страницах входа, профиля, переписки и оплаты.",
    "Отозвать согласие можно, очистив данные сайта в браузере: при следующем визите вопрос появится снова. Подробнее об обработке данных этими сервисами смотрите в их политиках конфиденциальности. Настройки браузера могут блокировать часть cookie, но это может нарушить вход и другие функции HiMeet.",
  ]],
  ["9. Местоположение и региональные сервисы", [
    "С разрешения браузера HiMeet получает координаты устройства для местных новостей, радиостанций, погоды и навигации. Если браузер не разрешает доступ или геолокация недоступна, сайт может определить примерный регион по публичному IP через сервис ipwho.is. В этом случае публичный IP передаётся этому сервису для определения региона. Определение по IP может быть неточным, например при использовании VPN или мобильной сети. Последнее известное местоположение сохраняется в localStorage браузера.",
  ]],
  ["10. Дети и возрастные ограничения", [
    "HiMeet не предназначен для детей младше 13 лет, и мы сознательно не собираем их персональные данные. Функции знакомств и связанные с ними сервисы предназначены только для совершеннолетних пользователей 18 лет и старше. Если вам стало известно, что ребёнок создал аккаунт, напишите на serwmwser@gmail.com, и мы примем меры для удаления данных.",
  ]],
  ["11. Международная передача и изменения политики", [
    "Серверы и поставщики услуг могут находиться в разных странах. Если данные передаются за пределы вашей страны, мы принимаем предусмотренные законом меры защиты (например, договорные гарантии). Используя HiMeet, вы понимаете, что обработка может осуществляться в стране местонахождения сервиса и его поставщиков.",
    "Мы можем обновлять эту политику при изменении функций, законов или сервисов. Новая редакция публикуется на этой странице с датой вступления в силу; существенные изменения мы по возможности дополнительно сообщаем в интерфейсе или по электронной почте. Продолжение использования HiMeet после публикации означает согласие с обновлённой редакцией в пределах, допускаемых законом.",
  ]],
];

const EN: Sec[] = [
  ["1. Who we are and how to contact us", [
    `HiMeet is an international social platform and creator-tools service. The operator and the shop seller is self-employed ${SELLER_NAME}, TIN ${SELLER_INN}.`,
    "Privacy, Google account, YouTube access and data-deletion contact: serwmwser@gmail.com. Orders and payments contact: chessgrokearn@gmail.com.",
    "This policy is published at https://himeet.online/privacy/ and is effective as of December 27, 2026.",
  ]],
  ["2. Data we collect", [
    "Account and profile data: your name or nickname, email address or Telegram ID, profile photo, bio, city and other information you choose to provide. When you sign in through a third-party service, we receive an account identifier and the information that service allows to be shared.",
    "Google OAuth and YouTube. If you voluntarily connect a Google account and YouTube channel, HiMeet receives your Google email address and basic profile information, account identifier, and OAuth access and refresh tokens. With the youtube.upload and youtube.readonly scopes, we receive your channel ID and title, channel and video information available through the YouTube Data API, and upload videos you explicitly select for publishing. We never see or store your Google password.",
    "Content and activity in HiMeet: messages, posts, comments, community records, listings, diary and calendar entries, uploaded files and videos, call history and connection metadata. We do not use the content of your private messages or calls for advertising.",
    "Payments and orders: email address, order code and contents, payment method and time, amount, and for USDC the transaction hash and public wallet address. We never request or store seed phrases, private keys, bank passwords or full card numbers; card payments are processed by a payment provider.",
    "Technical data: IP address, browser and device type, language, error logs, request timestamps, cookies and browser local storage. With your permission, device coordinates; if you decline, an approximate region may be derived from your public IP.",
  ]],
  ["3. How we use data", [
    "To provide and maintain HiMeet: create your account, display your profile, deliver messages and calls, translate communication, operate communities, the diary, games, listings, the services marketplace and digital features.",
    "To carry out your Google and YouTube actions: connect your channel, publish videos you select and show channel information. We do not publish a video without your command and do not read your Gmail.",
    "To process orders and payments, send receipts and notifications, answer support requests, protect security, prevent fraud, abuse and attacks, fix errors and improve service reliability.",
    "To provide analytics and advertising on public pages only after your consent where required. We do not sell personal data and do not use Google or YouTube data for advertising, profiling or transfer to ad networks.",
  ]],
  ["4. Google and YouTube API Services data", [
    "HiMeet uses YouTube API Services and Google OAuth only for the features you requested. Requested scopes: https://www.googleapis.com/auth/youtube.upload (upload and publish videos you select to your own channel) and https://www.googleapis.com/auth/youtube.readonly (read information about your channel and videos). We do not request access to Gmail, Google Drive, contacts or your password.",
    "HiMeet's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements: https://developers.google.com/terms/api-services-user-data-policy. We do not use Google data for advertising, do not sell it, do not transfer it to data brokers, and do not use it for creditworthiness or any purpose unrelated to the feature you requested.",
    "HiMeet does not use Google APIs, YouTube API Services or data obtained through them to create, edit, store or distribute AI NCII (AI-generated non-consensual intimate imagery).",
    "Google/YouTube OAuth tokens are stored on our server with access restricted to the HiMeet service, are not shown to other users and are not published. Disclosure to third parties is limited to what is necessary to operate the feature you selected (for example hosting infrastructure), what is required by law, or what you authorize.",
    "You can revoke access at any time at https://myaccount.google.com/permissions, disconnect YouTube inside HiMeet, or email us. After revocation we stop using the token; on the next access attempt it becomes invalid. Google Privacy Policy: https://policies.google.com/privacy. YouTube Terms of Service: https://www.youtube.com/t/terms. Google APIs Terms of Service: https://developers.google.com/terms.",
  ]],
  ["5. How data is shared", [
    "We do not sell personal data. Data may be processed by infrastructure providers (hosting and servers), payment services, Telegram and other sign-in providers you choose, translation services, notification providers, analytics and advertising providers (only after consent), and by a community author or seller to the extent needed to perform a service.",
    "We may disclose data when required by law, a court or government request, to protect the rights and safety of HiMeet, users and third parties, or to investigate fraud or rule violations. In a reorganization or sale of the service, data may be transferred to a successor subject to this policy and applicable law.",
    "Public profile information, posts, listings, comments and community names are visible to other users and visitors. Do not publish information you want to keep private.",
  ]],
  ["6. Storage, retention and security", [
    "Account data and content are kept while your account is active and as needed to operate the service. After account deletion or your request, we delete or anonymize data within a reasonable period, except records we must keep by law, for accounting, dispute resolution or prevention of repeated abuse. Backups are deleted or overwritten in the ordinary backup cycle.",
    "Google/YouTube OAuth tokens are kept until you disconnect access or revoke permission. After revocation or disconnection we delete the token or make it unusable. Security and error logs are retained for a limited period needed to operate and protect the service.",
    "We use organizational and technical safeguards: restricting access to the server and data, HTTPS encryption in transit, backups and logging. No method of transmission or storage is completely secure, so keep your passwords and verification codes private.",
  ]],
  ["7. Your rights and data deletion", [
    "Depending on where you live, you may request access to your personal data, correction, deletion, restriction of processing, portability, withdrawal of consent and object to processing. Email serwmwser@gmail.com from the address or account the request concerns; we may ask you to verify your identity and will respond within a reasonable period.",
    "You can delete your account or individual data in HiMeet settings, or request deletion by email. For YouTube, also revoke access at https://myaccount.google.com/permissions and disconnect the channel in HiMeet. Deletion of Google/YouTube data is described in section 4.",
    "You may lodge a complaint with your local data-protection authority. We do not discriminate against users for exercising privacy rights.",
  ]],
  ["8. Cookies, analytics and advertising", [
    "The site uses cookies and similar technologies for sign-in, remembering settings, anonymous visit statistics and showing ads on public pages. On your first visit we ask for consent: you can accept or decline. Your choice is stored in your browser (localStorage, key chessbet.consent).",
    "Visit statistics are collected by Google Analytics (after your consent) and Yandex Metrica (a counter of visits and clicks, without recording the screen or your actions on the page). Ads on public pages are served by the Yandex Advertising Network only after your consent and may use cookies to select ads. We do not show ads on sign-in, profile, messaging and payment pages.",
    "You can withdraw consent by clearing the site data in your browser: the question will appear again on your next visit. See the privacy policies of these services for details on how they process data. Browser settings may block some cookies, but that may break sign-in and other HiMeet features.",
  ]],
  ["9. Location and local services", [
    "With browser permission, HiMeet uses device coordinates to provide local news, radio stations, weather and navigation. If browser geolocation is denied or unavailable, the site may estimate your region from your public IP using ipwho.is. In that case your public IP is sent to that provider for regional lookup. IP-based location may be inaccurate, for example when using a VPN or mobile network. The last known location is stored in your browser's localStorage.",
  ]],
  ["10. Children and age limits", [
    "HiMeet is not intended for children under 13, and we do not knowingly collect their personal data. Dating features and related services are only for adults aged 18 and over. If you learn that a child has created an account, email serwmwser@gmail.com and we will take steps to delete the data.",
  ]],
  ["11. International transfers and policy changes", [
    "Servers and service providers may be located in different countries. If data is transferred outside your country, we use safeguards required by law (for example contractual guarantees). By using HiMeet, you understand that processing may take place where the service and its providers are located.",
    "We may update this policy when features, laws or services change. The new version is posted on this page with an effective date; where appropriate, we will additionally notify you in the interface or by email about material changes. Continued use of HiMeet after publication means acceptance of the updated policy to the extent permitted by law.",
  ]],
];

export default function Privacy() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const secs = ru ? RU : EN;
  return (
    <PageShell title={ru ? "Политика конфиденциальности" : "Privacy Policy"} intro={ru ? "Какие данные HiMeet собирает, зачем, как хранит и как вы можете управлять ими — включая Google OAuth и YouTube." : "What data HiMeet collects, why, how it is stored and how you can control it — including Google OAuth and YouTube."}>
      {secs.map(([h, ps]) => (
        <section key={h} className="space-y-1.5">
          <h2 className="text-lg font-semibold">{h}</h2>
          {ps.map((p) => <p key={p} className="text-sm opacity-85">{p}</p>)}
        </section>
      ))}
    </PageShell>
  );
}
