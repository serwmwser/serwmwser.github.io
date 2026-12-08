# HiMeet Services Exchange — нормативная спецификация переработки

**Статус:** обязательный технический план реализации. Основан на `PROJECT_ARCHITECTURE.md` и проверенных файлах `web/app/services/page.tsx`, `server/src/services.ts`, `server/src/links.ts`, `server/src/social.ts`, `server/src/index.ts`, `server/contracts/HiMeetServicesEscrow.sol`. Спецификация описывает целевое поведение, а не утверждает, что текущий код ему соответствует.

## 1. Неизменяемые бизнес-правила

1. Один HiMeet-профиль может иметь вход через Telegram/Google и другие login methods. Это способы входа, не платёжные кошельки.
2. У профиля один подтверждённый основной финансовый кошелёк. Владение подтверждается серверным одноразовым challenge и подписью. Клиентский адрес сам по себе не доказательство.
3. Один и тот же финансовый кошелёк профиля используется для оплаты заказов и получения выплат.
4. **Платит только заказчик. Исполнитель не платит за принятие и выполнение заказа.**
5. `task`: владелец объявления — заказчик/buyer; автор выбранного отклика — исполнитель/seller.
6. `service`: владелец объявления — исполнитель/seller; автор принятого отклика — заказчик/buyer. При прямой покупке услуги buyer — покупатель, seller — владелец услуги.
7. Валюта — USDC Polygon mainnet (chain ID 137), 6 decimals. Публикация и отклик бесплатны.
8. Деньги заказчика блокируются в escrow. При штатном завершении исполнитель получает 90%, HiMeet — 10%.
9. Запись SQLite, статус `awaiting_payment` или отправка tx hash не доказывают оплату. Состояние меняется только после проверки успешного Polygon receipt и правильного события правильного контракта.
10. До подтверждённого funding: `due_at=0`, `work_deadline=0`, таймер не идёт, чат заказа закрыт, работа не начинается.
11. Нельзя массово менять существующие объявления, отклики, заказы, роли, кошельки и платежи при импорте, старте или чтении API. Никаких production тестовых заказов/платежей и действий с чужими средствами.
12. Старые неоднозначные записи не угадывать и не переписывать. Сначала read-only отчёт, backup, отдельный dry-run миграции и согласование.

## 2. Сущности и идентичность

- Profile ID — канонический социальный профиль из проверенной сессии после разрешения login alias через `mainOf()`.
- Payment wallet — кошелёк, подтверждённый и сохранённый в `profile_payment_wallets`.
- Buyer/seller — социальные профили; buyer_wallet/seller_wallet — снимки финансовых адресов, подтверждённые на момент funding.
- Все EVM адреса сравнивать без учёта регистра. Функция канонизации единая для объявлений, откликов, заказов, сообщений и платежей.
- Роли нового заказа фиксируются при его создании. Нельзя каждый раз выбирать «последний отклик» и тем самым менять стороны старого заказа.
- Исторические роли можно показывать вычисленными только при однозначном доказательстве по listing kind, owner, accepted offer и wallet snapshots. Если неоднозначно — пометка для ручного разбора, не изменение данных.

## 3. Полный пользовательский сценарий

### 3.1 Объявление
Авторизованный профиль публикует `service` (предлагаю услугу) или `task` (ищу исполнителя). Сервер берёт owner только из сессии, проверяет содержание, цену, сроки, media и USDC. Создаёт `active`. Никаких approve, USDC списаний, escrow и платежных записей при публикации.

### 3.2 Отклик
Другой профиль отправляет текст и цену. Запрещены собственный отклик, закрытое объявление и дубли активного отклика. Владелец видит входящие отклики; автор — собственный. Отклик не создаёт заказ и не списывает деньги.

### 3.3 Выбор исполнителя
Только владелец может принять отклик. В одной SQLite-транзакции сервер повторно проверяет listing active, offer sent, отсутствие действующего заказа; определяет buyer/seller по типу; создаёт заказ `awaiting_payment`, уникальный `chain_order_id`, фиксирует цену/комиссию/валюту, `due_at=0`, `work_deadline=0`; переводит listing в недоступное для второго выбора состояние, выбранный offer в accepted, остальные — closed. Повторные и конкурентные запросы создают ровно один заказ. Выбор исполнителя не запускает срок. Кнопка оплаты показывается только buyer.

### 3.4 Прямая покупка услуги
Только другая учётная запись может купить активную услугу с установленной ценой. Сервер атомарно проверяет активность и отсутствие уже созданного заказа, создаёт `awaiting_payment` с buyer=покупатель, seller=владелец. Повторный клик/request не создаёт дубликат. Оплачивает только buyer.

### 3.5 Привязка кошелька и escrow funding
1. Buyer остаётся авторизованным в HiMeet через Telegram/Google/иной вход.
2. Если payment wallet отсутствует, UI подключает кошелёк без выхода из профиля.
3. Сервер выдаёт одноразовый challenge для канонического профиля, конкретного адреса, nonce и срока. Подпись проверяется сервером. Один payment wallet не может быть привязан к двум профилям.
4. Сервер сам загружает buyer/seller payment wallet. Не принимает их как доверенные поля клиента.
5. Authorization подписывает именно admin, установленный в контракте. Подписываемые поля: chain ID, escrow address, chain order ID, buyer wallet, seller wallet, сумма USDC base units, deadline, admin.
6. Deadline фиксируется для конкретного заказа и не пересчитывается после открытия кошелька/ожидания подтверждения. Он не запускает UI-таймер до подтверждённого funding.
7. Клиент проверяет Polygon 137, делает USDC approve на сумму заказа и вызывает `fundOrder`. Ждёт receipt.
8. Сервер проверяет chain ID, успешный receipt, transaction.to, transaction.from, контрактный адрес лога, event topic, ровно одно ожидаемое событие, chain order ID, buyer, seller, сумму, deadline и состояние заказа.
9. В одной DB-транзакции проверяет, что заказ ещё awaiting_payment и tx не использован; записывает payment ledger, buyer_wallet, seller_wallet, fund_tx, work_deadline, due_at и status=paid. `due_at=work_deadline*1000`. Условный UPDATE должен изменить ровно одну строку.
10. Только после этого UI показывает paid, запускает таймер и открывает чат.

### 3.6 Выполнение и выплата
- Чат доступен только участникам и только после подтверждённого funding.
- Только seller, используя привязанный seller payment wallet, может начать работу и вызвать `submitWork` до workDeadline.
- Сервер проверяет receipt и `WorkSubmitted` (контракт, chain, order ID, отправитель, состояние), затем фиксирует submitted.
- Только buyer, используя buyer payment wallet, может вызвать `confirmAndRelease`.
- Сервер проверяет `OrderReleased`, sender=buyer, sellerAmount=90%, platformFee=10%, затем фиксирует completed и release_tx.
- Контрактный `finalizeAfterReview` после review period также должен синхронизировать DB в read-only проверяемом процессе; иначе статус не должен навсегда оставаться submitted.
- Просрочка без submit: показывать возможность refund по контракту. Нельзя говорить «возврат выполнен» до подтверждённой транзакции.
- Все повторы и повторные события идемпотентны.

### 3.7 Спор и отмена
- Неоплаченный заказ можно отменить только разрешённым сценарием с проверкой участников и атомарным возвратом объявления в допустимый статус.
- После funding DB-only отмена запрещена. Использовать on-chain `raiseDispute` и контрактное разрешение.
- Статусы disputed/refunded фиксировать только после проверки соответствующего on-chain события.
- Никакой односторонней правки балансов или вывода средств администратором приложения.

## 4. Состояния и инварианты

Целевые состояния: `awaiting_payment`, `paid`, `in_progress`, `submitted`, `completed`, `disputed`, `refunded`, `cancelled`.

- awaiting_payment ⇒ fund_tx NULL, due_at=0, work_deadline=0.
- paid/in_progress/submitted/completed/disputed/refunded ⇒ подтверждённый fund_tx, кроме старых записей, которые отдельно классифицированы.
- due_at>0 только после проверенного funding.
- completed ⇒ release_tx не NULL.
- Один заказ — один chainOrderId, один fund tx, submit tx и release tx; уникальные ограничения.
- Каждый переход проверяет ожидаемый предыдущий статус, полномочия роли, on-chain событие и число обновлённых строк.
- Не использовать float как внутренний источник истины для денег. Хранить сумму/fee в USDC base units целым числом или десятичной строкой; правила округления должны совпадать в TS, UI и Solidity.

## 5. Целевой API

Все endpoints требуют действительную HiMeet-сессию. owner/buyer/seller/wallet/amount/fee/status/deadline/chainOrderId из тела запроса не считаются доверенными.

- GET `/api/services/list`: публичный каталог активных объявлений, стабильная пагинация.
- GET `/api/services/mine`: объявления, свои отклики, входящие отклики и все заказы профиля с каноническими ролями; фильтрация до пагинации, не LIMIT 1000 до фильтра.
- POST `/api/services/save`: создать/обновить только своё объявление.
- POST `/api/services/offer`: создать/обновить отклик на чужое активное объявление.
- POST `/api/services/order`: принять отклик, идемпотентно.
- POST `/api/services/buy`: прямая покупка, идемпотентно.
- POST `/api/services/order/authorization`: только buyer; сервер возвращает проверенные wallets, signature, chainId, escrow, amountUnits, deadline.
- POST `/api/services/order/pay-usdc`: только buyer; принимает tx hash и deadline, не wallet/amount/status; меняет БД только после on-chain verification.
- POST `/api/services/order/start`: только seller после paid.
- POST `/api/services/order/submit`: только seller; проверка tx/event.
- POST `/api/services/order/complete`: только buyer; проверка release tx/event.
- POST `/api/services/order/dispute`: участник, on-chain подтверждение.
- GET `/api/services/order/status`: read-only статус DB и контракта, без мутаций.
- GET/POST `/api/services/chat`, `/api/services/message`: только участники профинансированного заказа.
- Внутренний sync событий должен быть идемпотентным, проверяемым и не доступным как произвольная запись клиента.
- Ошибки — стабильные machine codes, UI переводит их в ясные сообщения.

## 6. Схема и миграции

Целевые данные: listing owner/kind/content/price/currency/media/deadline/status; offer listing/author/message/price/status; order buyer/seller profile IDs, buyer/seller wallet snapshots, amount/fee base units, currency, status, deadline, chain ID, escrow address, tx hashes, timestamps; ledger событий с уникальностью chain+contract+tx+logIndex+event.

Миграции выполняются только отдельно:
1. Read-only инвентаризация реальной production DB и статистики состояний.
2. Backup.
3. Только additive schema migration, совместимая со старой версией.
4. Dry-run отчёт, какие строки затрагиваются.
5. Неоднозначные старые роли/платежи не исправлять автоматически.
6. Integrity checks и rollback-план.
Никаких UPDATE/DELETE пользовательских данных при импорте модуля, старте backend или GET API.

## 7. UI требования

- Всегда явно показывать «Вы — заказчик» / «Вы — исполнитель», контрагента, сумму, комиссию, валюту и статус.
- Оплата только buyer и только awaiting_payment.
- Seller не видит оплату и не получает ошибки подключения buyer wallet.
- Начать работу — только seller после paid; отправить работу — seller в in_progress; подтвердить/выплатить — buyer в submitted.
- Таймер не идёт до confirmed funding; чат закрыт до оплаты.
- После переключения профиля/кошелька, входа через Telegram/Google и возвращения на страницу сессия и данные обновляются без устаревшего token/profile state.
- Различать ошибки: кошелёк не подключён, нет привязки payment wallet, подключён не тот кошелёк, неверная сеть, недостаточно USDC/POL, RPC недоступен, authorization mismatch, tx reverted/unverified.

## 8. Безопасность

- Проверять chain ID 137, точный USDC token, точный escrow address, receipt status, transaction.to/from, log.address/topic, args и состояние контракта.
- Проверять replay, duplicate tx, duplicate chain order ID, race condition, повторный accept и повторную direct purchase.
- RPC timeout не должен менять статус. Возвращать retriable ошибку, состояние остаётся прежним.
- Серверный приватный ключ не передавать клиенту и не писать в логи.
- Сверить `server/contracts/HiMeetServicesEscrow.sol` с `contracts/HiMeetServicesEscrow.sol`, ABI, адресом и реальным production deployment до изменений контракта.

## 9. План полной переработки в отдельной ветке

1. Проверить актуальные файлы и техническую карту; проследить frontend → API → session → handler → SQLite → contract → event verification.
2. Сверить обе копии Solidity, ABI, token address, escrow address, chain ID и фактический production deployment.
3. Создать чистый backend модуль с отдельными функциями: resolveActor, resolveParties, createListing, createOffer, acceptOffer, createDirectOrder, getMine, issueAuthorization, verifyFunding, startWork, verifySubmission, verifyRelease, syncStatus.
4. Добавить тесты на временной SQLite DB и mock chain verifier. Не использовать production DB и production кошельки.
5. Переписать frontend types/API/state: роли и статусы брать из backend, не угадывать buyer/seller на клиенте и не показывать успех до server confirmation.
6. Запустить проверки до сборки: npm ci; backend typecheck; unit/integration tests; проверки schema/SQL; frontend typecheck; статические проверки запрета startup/read mutations; только затем frontend/backend build.
7. Проверить diff и соответствие каждому правилу этого документа.
8. Обновить PROJECT_ARCHITECTURE.md и README.
9. Отдельно подготовить backup, migration dry-run, rollback и production rollout. Не обновлять VPS и не перезапускать backend без согласованного окна и доказанной совместимости.

## 10. Обязательные тесты до сборки

1. task: owner → provider offer → owner accept → owner buyer, provider seller.
2. service: provider owner → buyer offer accepted → buyer buyer, owner seller.
3. direct buy: buyer buyer, listing owner seller.
4. Seller не может получить buyer authorization или fund order.
5. Buyer не может начать/отправить работу как seller.
6. awaiting_payment всегда due_at=0, work_deadline=0, чат закрыт.
7. Неверный chain/contract/sender/amount/deadline/event/reverted receipt не меняет DB.
8. Валидный OrderFunded атомарно записывает paid, wallet snapshots, fund_tx, work_deadline и due_at.
9. Валидные WorkSubmitted и OrderReleased меняют статусы ровно один раз; повтор отвергается.
10. RPC outage/retry не портит состояние.
11. Mixed-case login alias разрешается в тот же профиль.
12. /mine не скрывает заказы из-за LIMIT до фильтрации.
13. Два параллельных accept дают ровно один заказ.
14. Параллельная прямая покупка не создаёт дубликаты.
15. Старые неоднозначные заказы читаются без мутаций и помечаются.
16. Старт модуля на fixture DB не выполняет UPDATE/DELETE пользовательских строк.
17. Комиссия и base units совпадают с Solidity, включая дробные суммы и округление.
18. После review period контрактный release/refund синхронизируется корректно.

## 11. Критерий готовности

Биржа готова только когда все тесты проходят, все Actions зелёные, frontend/backend собраны из одного commit, адреса/ABI/token совпадают с production, read-only аудит не выявил повреждения старых сделок, миграция и rollback документированы, а полный сценарий buyer → funding → seller work → submit → buyer release проверен в изолированной тестовой среде. Зелёная сборка сама по себе не доказывает работоспособность платежа или выплаты.
