# Офлайн-игры HiMeet

Пять бесплатных игр без ставок и без сети: крестики-нолики, 2048, змейка, сапёр, пятнашки. Все модули — обычные ES-модули без фреймворков, CDN и внешних шрифтов. Во время игры не выполняется ни одного сетевого запроса.

## Где лежит

- `public/games/core/` — оболочка: `registry.js`, `player.js`, `player.css`, `storage.js`, `i18n.js`.
- `public/games/locales/` — тексты `en.json` (исходный язык, по умолчанию) и `ru.json` (русский перевод).
- `public/games/<id>/` — игра: `game.js`, `style.css` (у крестиков-ноликов ещё `ai.js`).
- `public/sw.js` — сервис-воркер, кэш `himeet-static-v3`.
- `public/offline.html` — офлайн-заглушка для навигации.
- `components/OfflineGames.tsx` — подключение оболочки в разделе «Играть» (`app/play/page.tsx`).

## Интерфейс модуля игры

Каждая игра экспортирует функцию-фабрику (`createTtt`, `createG2048`, …), возвращающую объект:

```js
{
  init(container, ctx), // container — DOM-элемент; ctx = { i18n, storage, telegram, save, clearSave, sync, setBusy }
  destroy(),            // снять ВСЕ слушатели, таймеры, rAF, убрать DOM
  pause(reason),        // reason: "auto" | "manual" | "nav"
  resume(),
  saveState(),          // -> JSON-строка или объект; null — сохранения нет
  loadState(json),      // принимает строку/объект; битый JSON не роняет игру
  restart(),
  recordRows(),         // [{ label, value }] для окна рекордов (необязательно)
}
```

`ctx`:

- `i18n` — `t(key, params)`; ключи лежат в `locales/en.json` (исходный язык) и `locales/ru.json`.
- `storage` — безопасная обёртка над `localStorage`: `loadState/saveState/clearState`, `loadRecords/saveRecords`, `loadSettings/saveSettings`. Ключи: `himeet.games.<id>.state`, `himeet.games.<id>.records`, `himeet.games.settings`; внутри JSON есть `version`.
- `telegram` — `showBack(handler)`, `hideBack()`; если Telegram WebApp недоступен, работает как заглушка.
- `save()` — сохранить текущее состояние игры (оболочка вызывает его на паузе, при уходе с экрана, `visibilitychange`, `beforeunload`).
- `clearSave()` — удалить сохранение игры.
- `sync()` — обновить кнопку «Отменить ход» в шапке.
- `setBusy()` — оставлено для совместимости.

Оболочка (`mountGames(container, { lang, translateTo })`) сама показывает список игр, шапку, рекорды, загружает `style.css` игры и сохраняет/восстанавливает состояние. Исходный язык игр — английский (`lang: "en"`). Если передан `translateTo: "ru"`, в интерфейсе появляется кнопка «🌐 Translate / Оригинал», которая переключает тексты games между английским оригиналом и встроенным русским переводом. На остальных языках сайта английские тексты автоматически переводит общий переводчик страницы (`lib/pageTranslate.ts`), поэтому исходные строки игр должны быть на английском.

## Как добавить игру

1. Создайте папку `public/games/<id>/` с `game.js` (фабрика по интерфейсу выше) и `style.css` (классы с префиксом `.hmg-`).
2. Добавьте её в `public/games/core/registry.js`:

```js
import { createMyGame } from "../mygame/game.js";

export const GAMES = [
  // ...
  { id: "mygame", titleKey: "mygame.title", descKey: "mygame.desc", icon: "◆", style: "../mygame/style.css", factory: createMyGame },
];
```

3. Добавьте ключи `mygame.title`, `mygame.desc` и тексты игры в `public/games/locales/ru.json` и `en.json`.
4. Добавьте файлы игры в массив `GAME_ASSETS` в `public/sw.js`.
5. Поднимите версию кэша (ниже), чтобы у пользователей обновилась офлайн-копия.

Ядро (`player.js`, `storage.js`, `i18n.js`) при добавлении новой игры не меняется.

## Как поднять версию сервис-воркера

В `public/sw.js` измените:

```js
const CACHE = "himeet-static-v3"; // было "himeet-static-v2"
```

При активации новый воркер удалит старые кэши `hm-offline-*` и `himeet-static-*`, а также прекеширует страницы и все файлы из `GAME_ASSETS`. Обновление применяется при следующем запуске приложения, без назойливых окон.

## Проверка офлайна

1. Соберите сайт и откройте `/play/` онлайн один раз, чтобы установился сервис-воркер.
2. В DevTools → Network включите Offline и перезагрузите страницу.
3. Раздел «Играть» и все 5 игр должны открываться и играть без сети; вкладка Network не должна показывать запросов во время хода.
4. Перезагрузите страницу посреди партии — игра продолжится с сохранённого места.

## Сохранность и приватность

Игры не используют сеть, аналитику, аккаунты и платежи. Рекорды и незаконченные партии хранятся только в `localStorage` этого браузера.
