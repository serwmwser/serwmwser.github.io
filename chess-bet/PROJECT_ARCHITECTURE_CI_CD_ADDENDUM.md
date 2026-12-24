# HiMeet CI/CD — техническое дополнение

Дата: 24.12.2026

## Основной репозиторий и Actions

- Основной репозиторий приложения и CI/CD: https://github.com/serwmwser/serwmwser.github.io
- Основная ветка: `main`.
- Основная панель запусков: https://github.com/serwmwser/serwmwser.github.io/actions
- Frontend находится в `chess-bet/web`, backend — в `chess-bet/server`.

## Сборка frontend

Workflow: `.github/workflows/pages.yml`.

- Запускается при push в `main` и вручную через `workflow_dispatch`.
- Выполняется на GitHub-hosted runner (`ubuntu-latest`), а не на VPS.
- Использует Node.js 20 и `npm ci`.
- Выполняет `npm run typecheck`, затем `npm run build`.
- Для Next.js задаётся `NODE_OPTIONS=--max-old-space-size=6144`.
- Собирает статический экспорт с `GITHUB_PAGES=1` и публикует `chess-bet/web/out` через GitHub Pages.

Таким образом, production frontend build не должен запускаться на VPS с 1 ГБ RAM. VPS используется для backend/API и обслуживания приложения; GitHub Actions выполняет frontend build и публикацию Pages.

## Проверки pull request

Workflow `.github/workflows/himeet-world-check.yml` выполняет frontend typecheck/build и backend typecheck для pull request с изменениями в `chess-bet/web/**` или `chess-bet/server/**`.

Workflow `.github/workflows/server-check.yml` выполняет backend typecheck при push backend-изменений в `main` и вручную.

## Важное разделение deployment

- GitHub Pages workflow публикует только frontend.
- Он не обновляет backend на VPS и не перезапускает `chessbet.service`.
- Backend deployment выполняется отдельно, после безопасной синхронизации проверенного кода на VPS.
- Не выполнять `git reset --hard`, `git clean` или безусловный pull на VPS: там могут находиться незакоммиченные рабочие изменения.
- При сборке/деплое других функций не перемещать, не переименовывать и не удалять файлы книги и не менять её пути.

## Инцидент сборки VPS (24.12.2026)

На VPS с 960 MiB RAM сборка Next.js завершилась ошибкой V8 heap out of memory; повторная попытка с лимитом heap 2 ГБ исчерпала доступную RAM и swap. Процесс сборки был остановлен, память восстановилась. Вывод: production frontend build выполнять через GitHub Actions, не на VPS.
