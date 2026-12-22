# Инструкции для агентов

## Проверки

- Перед тем как считать изменение готовым, запустите `mise run check`.
  Команда должна завершиться с кодом 0.
- Эта же команда запускается в GitHub Actions на каждый push и раз в неделю.
- Для автоматических исправлений форматирования используйте `mise run format`.
- Сообщения коммитов проверяет `mise run commits`. Формат: `тип: описание`,
  где тип один из `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`,
  `refactor`, `revert`, `style`, `test`.
- Критерии авторевью PR — в `REVIEW.md`. Описание PR — по
  `.github/pull_request_template.md`.

## Правила

- Не отключайте правила линтеров, чтобы пройти проверку. Исключение допускается
  только узкое, с причиной в комментарии, и по решению человека.
- В описании PR связанные issue закрываются английскими ключевыми словами
  `Closes #N`, `Fixes #N` или `Resolves #N`. Русское «Закрывает» GitHub не
  распознаёт, и issue останется открытым.
- Не редактируйте `.github/workflows/hexlet-check.yml`: файл сгенерирован
  Хекслетом и нужен для автоматических тестов.
- Не переименовывайте репозиторий: автотесты Хекслета привязаны к нему
  (см. `.github/workflows/README.md`).
- Не редактируйте `backend/dist` и `frontend/dist`: это результат сборки.
- Фоновые серверы запускайте через daemons mise: `mise daemons start`,
  состояние смотрите через `mise daemons status`, останавливайте через
  `mise daemons stop`.

## Структура

- Корневого `package.json` нет. `backend/` и `frontend/` — два независимых
  pnpm-проекта с собственными `pnpm-lock.yaml`. Команды pnpm запускайте через
  `pnpm --dir backend ...` или `pnpm --dir frontend ...`.
- `backend/`: Fastify 5, TypeScript, ESM. Точка входа — `backend/src/server.ts`
  (порт из `PORT`, по умолчанию 3000). Приложение собирает `buildApp()` в
  `backend/src/app.ts`, маршруты лежат в `backend/src/routes/`.
- `frontend/`: Vite 8, React 19, UI на Mantine (не shadcn/ui). Точка входа —
  `frontend/src/main.tsx`.
- Реализованы: `GET /health`; владелец (`/owner/settings`, `/owner/meeting-types`,
  `/owner/meetings`); гость (`/guest/owner`, `/guest/meeting-types`,
  `/guest/slots`, `/guest/meetings`). Хранилище в памяти (`backend/src/store.ts`).
  Не реализована тема встречи (#9, тикеты #11–#13). Продуктовое описание — в
  `README.md`. Docker-образ собирается из `Dockerfile` в корне (`mise run
  docker:build`): бэкенд и фронтенд работают в одном процессе. Render пересобирает
  его из ветки `main`.
- Версии Node, pnpm, hk и линтеров зафиксированы в `mise.toml`. Используйте
  инструменты через mise.

## Команды

- Все задачи: `mise tasks`. Определения — в `mise.toml`.
- Полная проверка перед тем, как считать работу готовой: `mise run check`.
  Та же команда запускается в pre-push и в CI.
- Один тестовый файл бэкенда: `cd backend && pnpm exec vitest run app.test.ts`.
  Фронтенд проверяется `frontend:typecheck`, `frontend:build` и e2e-тестами
  Playwright (`mise run frontend:e2e`, файлы в `frontend/e2e/`).
- Типы: `mise run typecheck` (бэкенд), `mise run frontend:typecheck`.
- Линтер: `mise run lint`, запускается с `--deny-warnings`, предупреждения тоже
  валят проверку. Форматирование: `mise run format` (автофикс), проверка —
  `mise run format:check`.
- `mise run commits` проверяет коммиты от `origin/main` до HEAD. В CI база
  задаётся через `COMMITS_FROM` (предыдущий коммит пуша).
- Dev-серверы в фоне: `mise daemons start` поднимает оба (backend на 3000,
  frontend на 5173), `mise daemons urls` показывает адреса. Без фона:
  `mise run dev` (backend) и `mise run frontend:dev`.

## Git-хуки

- По умолчанию не установлены: в `.git/hooks` только образцы. Установка —
  `mise run install` (вызывает `hk install`). Без неё коммиты не проверяются.
- pre-commit (`hk.pkl`): oxfmt, oxlint, typos, rumdl, jactionlint, betterleaks.
  Шаги работают с `fix` и `stage`: правки форматирования сами попадают в индекс.
- commit-msg: Conventional Commits по `commitlint.config.cjs`.
- коммит ссылается на тикет
- pre-push: `mise run check`.

## Нюансы кода

- В `backend/` относительные импорты пишутся с расширением `.js`
  (`import { buildApp } from "./app.js"`), даже для `.ts`-файлов (NodeNext).
- Бэкенд отдаёт маршруты без префикса `/api`. Фронтенд ходит на `/api/...`, а
  Vite proxy (`frontend/vite.config.ts`) срезает префикс и шлёт запрос на
  `localhost:3000`.
- Тесты бэкенда используют `buildApp({ logger: false })` и `app.inject`, без
  порта. Дымовой тест `backend/test/smoke.test.ts` поднимает реальный порт на
  127.0.0.1 и входит в `mise run check`.
- Фоновые процессы в `[daemons]` требуют `experimental = true` в `[settings]`
  `mise.toml`.
- Интерфейс и документация — на русском (`lang="ru"` в `index.html`, `README.md`,
  этот файл). Идентификаторы и код — на английском.

## Agent skills

### Issue tracker

Задачи ведутся в GitHub Issues репозитория
`novikov83/ai-for-developers-project-387` через `gh`.
См. `docs/agents/issue-tracker.md`.

### Triage labels

Стандартные метки: `needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`. См. `docs/agents/triage-labels.md`.

### Domain docs

Single-context: один `GLOSSARY.md` и `docs/adr/` в корне репозитория.
См. `docs/agents/domain.md`.
