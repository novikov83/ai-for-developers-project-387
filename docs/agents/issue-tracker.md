# Трекер задач: GitHub

Задачи и спецификации этого репозитория хранятся как GitHub Issues. Все операции
выполняются через CLI `gh`.

## Соглашения

- **Создать задачу**: `gh issue create --title "..." --body "..."`. Для
  многострочного тела используйте heredoc.
- **Прочитать задачу**: `gh issue view <number> --json
  number,title,body,labels,comments`.
- **Список задач**: `gh issue list --state open --json
  number,title,body,labels,comments --jq '[.[] | {number, title, body, labels:
  [.labels[].name], comments: [.comments[].body]}]'` с нужными фильтрами
  `--label` и `--state`.
- **Сделать задачу подзадачей родительской**: `gh issue create --parent <parent>
  ...` или `gh issue edit <parent> --add-sub-issue <child>` после создания (`gh`
  2.94+). Для более старых версий: `gh api --method POST
  repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`
  (числовой database id, см. **Блокировка** ниже). Без подзадач добавьте `Part
  of #<parent>` в начало тела дочерней задачи.
- **Блокировка**: нативные зависимости GitHub Issues, это каноническое и видимое
  в интерфейсе представление. Добавить связь: `gh issue create --blocked-by
  <n>,<n> ...` или `gh issue edit <child> --add-blocked-by <blocker>` (`gh`
  2.94+). Для более старых версий: `gh api --method POST
  repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F
  issue_id=<blocker-db-id>`, где `<blocker-db-id>` это числовой **database id**
  блокирующей задачи (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, а не
  `#number` и не `node_id`). Если зависимости недоступны, добавьте строку
  `Blocked by: #<n>, #<n>` в начало тела задачи. Задача разблокирована, когда
  закрыты все блокеры.
- **Подсчитать открытые блокеры**: `gh api repos/<owner>/<repo>/issues/<n> --jq
  .issue_dependencies_summary.blocked_by` (только открытые; 0 означает, что
  задачу можно начинать). `gh issue view <n> --json blockedBy` возвращает и
  закрытые блокеры, поэтому фильтруйте: `--jq '[.blockedBy.nodes[] |
  select(.state == "OPEN")] | length'`.
- **Комментарий к задаче**: `gh issue comment <number> --body "..."`.
- **Добавить или убрать метки**: `gh issue edit <number> --add-label "..."` /
  `--remove-label "..."`.
- **Закрыть**: сначала оставьте объяснение через `gh issue comment <number>
  --body "..."`, затем `gh issue close <number>`. У уже закрытой задачи `gh
  issue close --comment` молча отбрасывает комментарий, но возвращает код 0.
- **Закрыть через PR**: в описании PR укажите `Closes #<n>` (английское ключевое
  слово, см. `AGENTS.md`). GitHub закроет issue после слияния. Закрывайте вручную
  через `gh issue close`, только если автозакрытие не сработало, и оставьте
  комментарий со ссылкой на PR.

Репозиторий определяется по `git remote -v`. `gh` делает это автоматически
внутри клона.

Задачи создаются только в собственном репозитории. Никогда не создавайте задачи
в `mattpocock/skills`, если вы не являетесь его владельцем. В форке `gh` может
по умолчанию выбрать upstream-репозиторий, поэтому перед первым `gh issue
create` в сессии проверьте цель командой `gh repo view --json nameWithOwner` и
подтвердите её с пользователем, если это не его репозиторий.

## Pull requests как поток запросов

**PR как поток запросов: нет.** _(Установите `yes`, если внешние PR в этом
репозитории считаются запросами на доработку; `/triage` читает этот флаг.)_

Если флаг `yes`, PR проходят через те же метки и состояния, что и задачи, с
эквивалентами из `gh pr`:

- **Прочитать PR**: `gh pr view <number>`, затем `gh pr view <number>
  --comments` (вне TTY `--comments` выводит только комментарии, без тела), и `gh
  pr diff <number>` для диффа.
- **Список внешних PR для triage**: `gh api --paginate
  'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association
  | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author:
  .user.login, author_association, labels: [.labels[].name]}'`.
- **Комментарий / метка / закрытие**: `gh pr comment`, `gh pr edit
  --add-label`/`--remove-label`, `gh pr close`.

GitHub использует общую нумерацию для задач и PR, поэтому `#42` может быть как
тем, так и другим. Сначала проверьте `gh pr view 42`, а при неудаче используйте
`gh issue view 42`.

## Когда скилл говорит «опубликовать в трекер задач»

Создать задачу в GitHub Issues.

## Когда скилл говорит «найти связанную задачу»

Прочитать её, как в разделе **Прочитать задачу** выше.

## Операции wayfinding

Используются `/wayfinder`. **Карта** это одна задача с **дочерними** задачами
как тикетами.

- **Карта**: одна задача с меткой `wayfinder:map`, в теле которой разделы Notes
  / Decisions-so-far / Fog. `gh issue create --label wayfinder:map`.
- **Дочерний тикет**: задача, связанная с картой как подзадача GitHub (см.
  **Сделать задачу подзадачей родительской**). Если подзадачи не включены,
  добавьте дочерний элемент в список задач в теле карты и `Part of #<map>` в
  начало тела дочерней задачи. Метки: `wayfinder:<type>`
  (`research`/`prototype`/`grilling`/`task`). После того как тикет взят в
  работу, на него назначается разработчик, который ведёт задачу.
- **Блокировка**: см. **Блокировка** в разделе Соглашения.
- **Запрос следующей доступной задачи**: открытые подзадачи карты без
  исполнителя и без открытых блокеров, в порядке карты; побеждает первая. `gh
  api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] |
  select(.state == "open" and (.assignees | length) == 0 and
  .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`. Без
  подзадач читайте дочерние элементы из списка задач карты и пропускайте те, у
  которых есть исполнитель или открытая задача в строке `Blocked by`.
- **Взять в работу**: `gh issue edit <n> --add-assignee @me`. Это первая запись
  сессии.
- **Закрыть решение**: `gh issue comment <n> --body "<ответ>"`, затем `gh issue
  close <n>`, затем добавьте указатель на контекст (суть и ссылка) в раздел
  карты `## Decisions so far`.
