# XAVERO (ex-XWALLET) — полный контекст проекта

> Внутренняя документация для агента и разработчика. Основа для всех будущих правок.
> Дата сборки контекста: 2026-12-08. Бренд на экранах: **xavero**. Внутренние имена
> (пакеты, ключи, модуль бэкенда) до сих пор содержат `xwallet` / `xw` / `xlavelia` —
> это нормально и **не переименовывается** без отдельного запроса.

---

## 0. TL;DR

- **xavero** — мобильный веб-кошелёк + мини-игры + маркетплейсы + NFT + P2P, тёмный
  интерфейс, кремово-золотой акцент `#f0dfad` (`--xlavelia`).
- **Фронтенд**: React 19 + Vite 7, один каталог плоских файлов `.jsx/.js/.css`,
  вход `index.html → Main.jsx → road.jsx`.
- **Бэкенд**: Go 1.25, стандартный `net/http`, PostgreSQL через `pgx`, JWT, bcrypt,
  модульная раскладка `<домен>_http` + `<домен>_sql` + движки `*_engine`.
- UI построен вокруг парадигмы **«страница = нижний лист (bottom sheet)»**:
  `PageTransition` открывает экран снизу и закрывается свайпом вниз.
- Токен/валюта платформы: **LAVX** (`lavxBalance`, `--xlavelia`).
- Всё оформление глобальное (обычный CSS, не CSS-модули), с префиксами по фичам.

---

## 1. Расположение и окружение

```
C:\Users\X\Desktop\xwallet V2        ← актуальный фронтенд (xavero)
C:\Users\X\Desktop\xwallet GO        ← актуальный бэкенд (Go, модуль xwallet-server)
C:\Users\X\Desktop\xwallet V2 - …    ← СТАРАЯ копия фронтенда, не трогать/не путать
```

- Обе актуальные папки — **git-репозитории** (`.git` присутствует). Перед крупными
  правками смотреть `git status`, не затирать чужие изменения.
- Фронтенд: `package.json` → `npm run dev` / `npm run build` / `npm run preview`.
  `node_modules` уже установлен.
- `C:\Users\X\Desktop\xwallet V2\.env.local`:
  `VITE_API_BASE=https://xwallet-go-cd6c.onrender.com` (боевой API на Render).
  Фолбэк в коде: `http://localhost:8080`.
- Бэкенд: `go run .` из `xwallet GO`. Папка слушает `PORT` (по умолчанию 8080),
  health-check: `GET /health` → `ok`.
- Бэкенд `.env` (gitignored, значения не документируем): `DATABASE_URL`,
  `JWT_SECRET`, `ALLOWED_ORIGIN`, `PORT`.
- Платформа разработки: Windows (PowerShell). Пути с кириллицей и пробелами
  встречаются — всегда заключать в кавычки.

---

## 2. Стек

### Frontend (`xwallet V2`)

| Что | Версия / примечание |
|---|---|
| React | 19.2 |
| React DOM | 19.2 |
| Vite | 7.3 + `@vitejs/plugin-react` |
| React Router | 7.11 (`BrowserRouter`, `Routes`, lazy-страницы) |
| Framer Motion | 12 (`AnimatePresence`, `MotionConfig`) |
| Графики | `lightweight-charts` 5, `recharts` 3 |
| Игры/визуалы | `pixi.js` 7 |
| QR | `qrcode`, `jsqr` |
| Язык | **JavaScript / JSX, без TypeScript** |
| Стили | обычный глобальный CSS, 12 файлов |

### Backend (`xwallet GO`)

| Что | Примечание |
|---|---|
| Go | 1.25.4, модуль `xwallet-server` |
| HTTP | стандартный `net/http` + `http.DefaultServeMux` |
| Postgres | `github.com/jackc/pgx/v5` |
| Auth | JWT `golang-jwt/jwt/v5`, пароли `golang.org/x/crypto` (bcrypt) |
| Масштаб | ~292 `.go` файла, ~29 600 строк |

---

## 3. Архитектура фронтенда

### 3.1 Точка входа и роутинг

```
index.html
  └─ Main.jsx               → createRoot → <App/>
       └─ road.jsx          → BrowserRouter + AuthStatusProvider + Routes
            ├─ Route "/"    → RootGate + LoadingGate + <Outlet/>
            │     ├─ islandRoutes (50+ страниц, все lazy + PageTransition + RequireAuth)
            │     └─ /balancecard (RequireAuth, без PageTransition)
            ├─ /services    (вне основного листа)
            ├─ /admin       (RequireAuth → RequireAdmin → AdminPanel)
            └─ *            → Navigate to "/"
```

- **Все маршруты объявлены в `road.jsx`** одним массивом `islandRoutes`.
  Новая страница = `lazy(() => import("./Xxx"))` + запись в массив.
- Каждая островная страница обёрнута в `<PageTransition>`; `/balancecard`
  открывается поверх главной как отдельный слой (Home остаётся смонтированным,
  получает `inert`).
- `BottomNav` сейчас возвращает пустой `<nav className="bnav-wrap" />` —
  вкладки отключены намеренно, не «чинить» без запроса.

### 3.2 Гейты и авторизация

- `RootGate`: читает `xw_token` + `xw_session` из localStorage, проверяет
  `GET /auth/me` (таймаут 60 с, ретрай каждые 3 с). Пока идёт проверка —
  стартовый чёрный экран `xw-boot` с буквой `x`; гость → `Welcome`,
  авторизован → `Home`.
- `LoadingGate`: плоское интро после входа (`lg-*`, старое CSS-арт), ждёт
  загрузки баланса (`useWalletBalance`), затем плавно убирает заставку.
  Гостям не показывается, чтобы не перекрывать онбординг.
- `BanGate` и `MaintenanceOverlay` — глобальные состояния поверх приложения.
- Статус доступен через `useAuthStatus()` (`checking | guest | authed`), там же
  `reducedMotion`.
- Токен и флаг сессии: `localStorage["xw_token"]`, `localStorage["xw_session"]`.
  JWT кладётся в `Authorization: Bearer …` в `authFetch` (`apiClient.js`).
- `currentPlayerId()` декодирует payload JWT (без проверки подписи) только для
  разделения локальных настроек по аккаунтам.

### 3.3 API-клиент

`apiClient.js`:

```js
authFetch(path, options)
// BASE = import.meta.env.VITE_API_BASE || "http://localhost:8080"
// добавляет Authorization: Bearer <token>, парсит JSON,
// при !res.ok бросает Error(data.error || "Request failed (status)")
```

Все хуки ходят в API только через `authFetch` (или напрямую в `RootGate`).

### 3.4 Слой данных: хуки

26 хуков `use*.js` (по одному на домен): `useAccount`, `useWallet`, `useCard`,
`useBankCards`, `useHomeAccounts`, `useHomeSummary`, `useP2P`, `useNft`, `useMining`,
`useEmpire`, `useSlots`, `useStocks`, `useCommodities`, `useSavings`, `useRewards`,
`useBattlePass`, `usePrime`, `useReferral`, `useRewards`, `useTransfers`, `useVouchers`,
`usePositions`, `usePlayerProfile`, `useBalance`, `useCardFunding`, `useCardHistory`.

Типовой паттерн хука:

```js
var [data, setData] = useState(null);
var [isLoading, setIsLoading] = useState(true);
var [error, setError] = useState(null);
var refresh = useCallback(() => authFetch("/path").then(setData)…, []);
useEffect(() => { refresh(); /* слушатели xw-* событий, cleanup */ }, [refresh]);
```

- Глобального стора (Redux/Zustand) **нет**: локальный state + хуки + обмен событиями.
- Живые данные обновляются опросом (например, баланс — каждые 10 с) и при
  `visibilitychange`.
- Новые хуки используют `AbortController` и отмену гонок (см. `useP2P.js`).

### 3.5 Локальные ключи и события

localStorage (все с префиксом `xw-` / `xwallet-`):

```
xw_token, xw_session                 авторизация
xw-home-view, xw-home-account        состояние главной (grid/single, выбранный аккаунт)
xw-hide-balances                     скрытие балансов
xw-reduce-motion                     ручное отключение анимаций
xw-full-card-info                    карта
xwallet-favorite-, xwallet-market-recent   маркетплейс
```

Кастомные события окна (межкомпонентный «автобус»):

```
xw-profile-changed      (шлётся вручную после смены профиля)
xw-accounts-changed     (слушается хуками после операций с аккаунтами)
xw-preferences-changed  (смена настроек: балансы/анимации)
```

### 3.6 Стиль и структура кода

- Файлы лежат **плоско** в корне проекта; группировка по префиксам имён
  (`Home*`, `P2P*`, `Nft*`, `Markets*`, `Admin*`, `use*`).
- Смешанная эпоха кода: старые файлы на `var function()`, новые — на `const`/стрелках.
  Не переписывать чужой файл на новый стиль без причины; держаться стиля файла.
- Комментарии — **на русском**, часто объясняют причину решения, а не «что делает код».
- Никаких CSS-модулей: классы глобальные, с префиксом фичи.
- Иконки только из `icons.jsx` (`<Icon name="…" />`), не рисовать свои SVG в страницах.
- Форматирование денег/чисел: `tabular-nums`, утилиты вида `formatUsd` в шаред-модулях.

---

## 4. Архитектура бэкенда

### 4.1 Модульность

Каждый домен = пара пакетов:

```
auth_http      → HTTP-хендлеры, CORS, middleware (RequireAuth, RequireAdmin, RequireAuthAllowingBanned)
auth_sql       → SQL-запросы, создание/миграции таблиц
wallet_http ↔ wallet_sql
card_http   ↔ card_sql
p2p_http    ↔ p2p_sql
… (announcements, bankcards, battlepass, commodities, contacts, empire, flip, mining, nft,
   pixel, positions, prime, profile, promo, referral, rewards, rocket, savings,
   slots, stocks, ticket, transfer, user_vouchers, users, voucher, admin, home)
```

Плюс движки и оракулы (фоновые горутины, запускаются из `main.go`):

```
flip_engine, pixel_engine, rocket_engine          игры/множители
positions_engine (time-trade settler), liquidation worker
priceoracle, stockoracle, commodityoracle         цены
p2p expiry worker, savings interest worker
```

### 4.2 `main.go`

1. Проверка `JWT_SECRET` (обязательно) и предупреждение про `ALLOWED_ORIGIN`.
2. Подключение к БД (`db_connection.CreateConnection`).
3. **Все миграции выполняются на старте**: `CreateXTable`, `MigrateXSchema`,
   `SeedX` для каждого домена. Новая таблица = новая функция в `<домен>_sql` +
   строка вызова в `main.go`.
4. Сидирование админа `000001 / xlavelia` (bcrypt-хеш), если его нет.
5. Регистрация ~150 хендлеров через `http.HandleFunc("/path", WithCORS(RequireAuth(Handler(pool))))`.
6. Запуск воркеров/оракулов, затем `http.ListenAndServe(":"+PORT)`.

### 4.3 Группы API (ориентир)

- `/auth/*` — register, login, generate-id, me, status, change-password,
  update-username, delete-account.
- `/wallet`, `/home/summary`, `/history/activity`.
- `/positions/*` — открытие/закрытие, открытые/закрытые, time-trade, ликвидации.
- `/transfers/*`, `/contacts/*` (list отдаёт `avatarUrl`), `/users/search`
  (`q` может быть пустым — подборка до 9 игроков с аватарами).
- `/card`, `/card/history`, `/swap`, `/tradecoin`, `/bankcards/*`.
- `/stocks/*`, `/commodities/*` — каталог, график, портфель, buy/sell.
- Игры: `/rocket/*`, `/pixel/*`, `/flip/*`, `/ticket/*`, `/slots/*`, `/empire/*`.
- `/p2p/*` — листинги, сделки, мерчант, вывод депозита.
- `/nft/*` — состояние, рынок, коллекции, паки, upgrade, merge.
- `/rewards/*`, `/battlepass/*`, `/prime/*`, `/savings/*`, `/referral`, `/promo/redeem`.
- `/vouchers/*`, `/mining/*`.
- `/announcements/*` — active, dismiss (новостной баннер на главной).
- `/admin/*` — stats, users, балансы, статусы, бан, maintenance, NFT/progress,
  announcements (list/create/reset/delete).
- `/app/status`, `/health`.

---

## 5. ДИЗАЙН-СИСТЕМА XAVERO (главное)

### 5.1 Идея и характер

- **Мобильное приложение в браузере**: вертикальный телефонный layout, крупные
  скругления, свайпы, нижние шторки. Десктопного лэйаута фактически нет.
- **Тёмный «финансовый люкс»**: почти чёрный фон, графитовые карточки, один
  тёплый кремово-золотой акцент. Не неон, не градиентный «крипто-китч».
- **Акцент = деньги/ценность**: кремовый `#f0dfad` на чёрном, чёрный текст на
  кремовом. Зелёный/красный — только семантика прибыли/убытка.
- Настроение: спокойное, дорогое, минималистичное; крупная типографика,
  много воздуха, тонкие рамки, редкие блики.

### 5.2 Цветовые токены

Базовый бренд:

```css
--xlavelia: #f0dfad;      /* ГЛАВНЫЙ акцент: крем/шампань. Он же LAVX */
```

Фоны и поверхности:

```css
--bg / --bg-dark: #000000;     /* самый низ */
--panel / --g-bg: #101010;     /* фон листа-страницы */
--card / --g-card: #1c1c1c;    /* карточки, инпуты, панели */
--g-elevated: #252525;         /* приподнятые элементы */
--px-bg: #090c0a;             /* фон игрового Pixel */
```

Текст:

```css
--text: #ffffff;              /* основной */
--g-text: #ececec;            /* чуть мягче */
--dim: rgba(255,255,255,.4);   /* вторичный */
--muted: rgba(255,255,255,.5); /* подписи */
--faint: rgba(255,255,255,.28);
```

Границы/стекло:

```css
--border: rgba(255,255,255,.06);
--border-hi: rgba(255,255,255,.11);
backdrop-filter: blur(...);    /* 86 использований по CSS */
```

Семантика:

```css
--up / green:  #39d98a · #00d4aa
--down / red:  #ff6b6b · #ff4466
```

Правила:

- Новый цвет не вводить, если его можно выразить токеном.
- Акцент не размазывать: один акцентный элемент на экран/секцию.
- Красный/зелёный — только P&L, ошибки, статусы; не декор.
- Чистый чёрный `#000` — низ приложения; `#101010` — поверхность страницы;
  `#1c1c1c` — карточка. Не путать эти три уровня.
  - не использывать рамки где попало и не по обходимости, избегать в карточках

### 5.3 Типографика

```css
--font-display: 'Unbounded', sans-serif;   /* заголовки, бренд, цифры-хиро и основной контент */
--font-ui: 'Inter', sans-serif;            /* в краинем случае*/
```

- **Unbounded** — фирменный шрифт (самохостинг: `assets/fonts/unbounded-*.woff2`,
  variable 200–900, latin/cyrillic). Используется для заголовков, названий, сумм.
- **Inter** — утилитарный UI-текст.
- **Archivo** — основной текст на Markets (`markets.css`).
- **Michroma** — микро-лейблы/кикеры: 7–10 px, uppercase, `letter-spacing: .2em`.
- **Syne** импортируется в `Main.css` и применяется точечно.
- Спец-шрифты (`Permanent Marker`, `Yellowtail`) — только для отдельных NFT/BP-акцентов.
- Числа — `font-variant-numeric: tabular-nums` (балансы, цены, таблицы).
- Заголовки плотные: `letter-spacing: -0.02…-0.03em`, крупный вес 500–800.
- Микро-кикер над заголовком (eyebrow) — характерный приём:
  `Explore → Services`, `XAVERO / YOUR CARD`.

### 5.4 Иконки

Единый источник: `icons.jsx` (`<Icon name="send" size={18} />`).

- viewBox `0 0 24 24`, `fill: none`, `stroke: currentColor`.
- Толщина `strokeWidth = 1.8`, `strokeLinecap/Linejoin = round`.
- Сетка 24, оптический размер 16–22.
- Неизвестное имя → `spark` (фолбэк).
- Набор уже покрывает финансы, игры, NFT, P2P, профиль, маркет. Новую иконку
  добавлять в `ICONS`, а не рисовать локально.

### 5.5 Геометрия, рамки, тени

- Радиусы (частоты): `12px` (111), `16px` (104), `14px` (68), `10px` (48),
  `18px` (45), `20px` (43), `11px` (38), `8px` (38), `999px` (32), `24px` (31).
  Итого: контролы 10–14, карточки 16–20, крупные панели/листы 24–28, пилюли 999.
- Лист страницы: `border-radius: 28px 28px 0 0`, тень
  `0 -12px 40px rgba(0,0,0,.21), 0 -2px 10px rgba(0,0,0,.15)`.
- Границы тонкие (1px, 6–11% белого), часто вместо тени.
- Стекло: полупрозрачный фон + `backdrop-filter: blur()` + тонкая рамка.
- Хайрлайны и внутренние обводки (`inset 0 0 0 1px`) активно используются в картах NFT.

### 5.6 Движение

```css
/* лист */
animation: sheetOpen .75s cubic-bezier(.16, 1, .3, 1);
/* закрытие листа */
transition: transform .5s cubic-bezier(.32, .72, 0, 1);
/* общие токены */
--xw-ease-out:     cubic-bezier(.22, 1, .36, 1);
--xw-ease-spring:  cubic-bezier(.2, .85, .25, 1.08);
--xw-press-time:   110ms;
--xw-release-time: 420ms;
```

- `PageTransition` (физика свайпа): сопротивление `0.62`, порог закрытия 110 px
  или скорость 0.5 px/ms, `CLOSE_DURATION_MS = 440`.
- Скорость свайпа сглаживается (EMA 0.7/0.3), drag не вызывает ререндер на каждый
  `touchmove` (refs + setState только для смещения).
- Уважать `prefers-reduced-motion` и `xw-reduce-motion`: `MotionConfig`,
  флаг `reducedMotion`, класс `.xw-reduce-motion` на `<html>`.

### 5.7 Компонентные паттерны

- **Страница-лист** (`PageTransition`): ручка-грабер 62×5 px сверху
  (`rgba(255,255,255,.24)`), контент скроллится внутри, верхняя панель `10.8vh`.
- **Главная** (`Home.jsx` → `hv2-page hxr-home`): hero-секция; шапка
  `аватар · поиск · подарок`; пейджер банковских карт (`grid`/`single`);
  4 действия (`Create`, `NFT`, `Send`, `View`); лента «Transaction» и «Mini games».
- **Банковские карты** (`BalanceCard.jsx`, `bankCardVisuals.jsx`, `main8.css`):
  процедурные SVG-арты + 16 webp-скинов (`assets/cards/*.webp`), слово
  `XAVERO` как SVG-вордмарк, владелец по умолчанию `xavero member`,
  редакции (`XAVERO / EDITION`), блеск и параллакс. Это в��зуальное ядро бренда.
- **Модалки/шторки**: у каждой фичи свои классы-обёртки (`hm-modal`, `bp-sheet`,
  `nft-sheet`, `nft-dialog`, `pf-modal`, `hmp-card`) и общий язык: тёмная
  поверхность, радиусы, ручка, `AnimatePresence`.
- **Загрузка**: `lg-*` — плоское интро после входа: две сферические заливки,
  кольца и «берст» на CSS; `xw-boot` — стартовый чёрный экран с буквой `x`,
  пока проверяется сессия.
- **Welcome / онбординг**: слайды с eyebrow/title/text; тон — английский,
  короткий, уверенный (`xavero own your flow`). Композиция — исходное
  плоское CSS-арт (2 сферы, 2 кольца, звёздочка, «берст»); сферы, кольца и
  звёздочка мягко пересобираются на каждом шаге.
- **Пустые состояния**: приглушённый текст, без иллюстраций-«грусти».

### 5.8 Префиксы CSS по фичам (нейминг)

```
hv2-, hxr-      Home / главная
svc-            Services
mkt-            Markets
bp-             Battle Pass
nft-, upg-      NFT / upgrade
pf-             Profile
sav-            Savings
stx-            Stocks
rkt-            Rocket
pxl-            Pixel
flp-            Flip
slt-            Slots
mng-            Mining
emp-            Empire
tk-             Ticket
xcd3-           Balance card / card designer
lg-             Loading gate (плоское CSS-интро)
wlc-            Welcome / onboarding
bnav-           Bottom nav
hm-, hmp-       Home modal / pickers
nws-            News overlay (новостной баннер на главной)
adn-            Admin: блок Announcements
```

Новый компонент: придумать короткий префикс фичи и держаться его во всех классах/файлах.

### 5.9 Чек-лист дизайна перед сдачей

- [ ] Палитра только из токенов; акцент один.
- [ ] Шрифт: заголовки Unbounded, UI Inter; кикеры Michroma uppercase.
- [ ] Иконки только из `icons.jsx` (24/1.8/round).
- [ ] Радиусы из шкалы (10–28, пилюли 999).
- [ ] Фон/поверхность/карточка = #000/#101010/#1c1c1c.
- [ ] Числа `tabular-nums`, деньги отформатированы единой утилитой.
- [ ] Анимации на кривых проекта, есть reduced-motion фолбэк.
- [ ] Мобильная ширина, safe-area, ничего не вылезает по горизонтали.
- [ ] Классы с префиксом фичи, без коллизий в глобальном CSS.

---

## 6. Правила работы с кодом

1. **Сначала git status** в соответствующем репозитории; не смешивать фронтенд и бэкенд коммиты.
2. Не переименовывать `xw_*`, `xwallet-*`, `xwallet-server`, `--xlavelia` при
   косметическом ребрендинге в xavero.
3. Стиль файла важнее общего стиля: старый файл на `var`/`function` не переписывать.
4. Комментарии в коде — по-русски, по делу (причина, а не пересказ).
5. Иконки только из `icons.jsx`; новые добавлять туда.
6. API — только через `authFetch`; не хардкодить URL, брать `API_BASE`.
7. Новая страница: файл `Xxx.jsx` → lazy + маршрут в `road.jsx` → стили с префиксом.
8. Новый хук: `useXxx.js` по паттерну (loading/error/refresh/cleanup/AbortController).
9. Новая сущность на бэкенде: `xxx_sql` (таблица + миграция) → `xxx_http`
   (хендлеры) → регистрация в `main.go` → вызов миграции в `main.go`.
10. Секреты из `.env`/`.env.local` не выводить в чат/доки/коммиты.
11. `dist/` и `node_modules/` не редактировать руками.
12. Перед фичей — свериться с этим файлом; после крупной фичи — обновить его разделы.

---

## 7. Карта ключевых файлов фронтенда

```
Main.jsx                  вход React
road.jsx                  роутинг всего приложения
apiClient.js              authFetch, API_BASE, currentPlayerId
AuthStatusContext.jsx     статус авторизации + reducedMotion
RootGate.jsx              guest/authed/checking, /auth/me
LoadingGate.jsx           интро-загрузка (только для authed, ждёт баланс)
RequireAuth.jsx / RequireAdmin.jsx / BanGate.jsx / MaintenanceOverlay.jsx
PageTransition.jsx        нижний лист + свайп-закрытие
BottomNav.jsx             пустой контейнер (вкладки отключены)
Home.jsx / HomeAccounts.jsx / HomeCardFocus.jsx / HomePickers.jsx
NewsOverlay.jsx / news.css                новостной баннер на главной + секция Announcements в админке
Send.jsx / send.css                       Send: шаг поиска получателя (ремейк) + шаг суммы, всё в кадре 86vh
BalanceCard.jsx / bankCardVisuals.jsx     банковские карты (ядро бренда)
Welcome.jsx               онбординг/авторизация
Services.jsx              хаб всех модулей
icons.jsx                 единая библиотека иконок
Main.css + main2…main8.css + markets.css + hub.css + Transfersystem.css
assets/cards/*.webp       16 скинов карт
assets/fonts/*.woff2      Unbounded (self-hosted)
```

---

## 8. Подводные камни и риски

- **Дубли бренда**: UI говорит `xavero`, код/ключи/деплой — `xwallet`, `xw`,
  `xlavelia`. Это осознанная «полу-миграция».
- **Регистр имён CSS**: `index.html` подключает `main.css`, `main2.css`…, а файлы
  называются `Main.css`, `main2.css`. На Windows работает, на Linux-сборке может
  сломаться. При деплое проверять.
- **Глобальный CSS**: 8+ больших файлов, легко получить коллизию классов.
- **`wallet-v2-trash.css`** и папка `dist/` — легаси; не источник истины.
- **`xwallet_backup.dump`** лежит в корне фронтенда — это дамп БД, потенциально
  чувствительный; не коммитить/не публиковать.
- **Старая копия** `xwallet V2 - …` на рабочем столе: не путать с актуальной.
- **JWT в localStorage**: осознанный выбор, но XSS-риск; менять только по запросу.
- **`package.json`**: `"type": "commonjs"` при ESM-коде; `postinstall` вызывает
  `chmod`, которого нет в Windows cmd (установка могла идти через Git Bash).
- **`index.html`**: два `<meta name="viewport">`, второй перетирает первый
  (`user-scalable=no` теряется). Мелочь, но знать.
- **`PageTransition`**: JS ждёт 440 мс, CSS закрывает за 500 мс — небольшой рассинхрон.
- **Бэкенд**: миграции на старте; ошибка в любой миграции валит запуск (`log.Fatal`).
  Тяжёлый старт, зато без отдельного мигратора.
- **CORS**: `ALLOWED_ORIGIN` должен совпадать с origin фронтенда, иначе бэкенд
  заблокирует запросы.
- **Сети/данные**: API на Render может «спать» — первый запрос долгий (в `RootGate`
  таймаут 60 с и ретраи не случайны).

---

## 9. Процесс разработки (договорённость)

1. Обсуждение задачи → решение.
2. Перед правкой: `git status`, прочитать затронутые файлы, свериться с этим документом.
3. Реализация в стиле проекта, маленькими шагами.
4. Проверка: `npm run build` (фронт) / `go build ./...` (бэк), затем ручной сценарий.
5. Обновить этот документ, если изменились архитектура, токены или конвенции.
6. Коммит — осмысленный, отдельно фронт/бэк.

---

## 10. NORD — инженерная мини-игра (временно отключена)

> **Статус:** модуль убран из приложения по просьбе владельца. Файлы и бэкенд
> остаются на диске, но маршрут `/nord` не зарегистрирован, `Nord` не
> импортируется, из `Services.jsx` запись удалена, а на главной вместо NORD
> снова кнопка **NFT** (`/nft`, та же иконка). Всё описанное ниже — архив на
> случай возвращения модуля.

Самостоятельный модуль внутри Xavero: пользователь собирает компактный
вычислительный сервер из комплектующих, прокладывает кабели, оптимизирует
конфигурацию и конвертирует добытый NORD в Xavero Dollars.

### 10.1 Маршрут и подключение

- Итоговый маршрут был: **`/nord`** (сейчас не зарегистрирован).
- В `Services.jsx` запись модуля была добавлена, сейчас удалена.
- В `road.jsx` маршрут был зарегистрирован так:

```jsx
const Nord = lazy(() => import("./Nord"));
// внутри islandRoutes:
{ path: "nord", element: routeElement(Nord) },
```

- На главной (`Home.jsx`) кнопка NFT была заменена на NORD; сейчас всё
  наоборот: NORD убран, NFT вернулся (`kind: "nft"`, `/nft`, иконка `nft`).

### 10.2 Фронтенд-файлы

```
Nord.jsx          главный экран, док, оверлеи, drag&drop, проводка
Nord3D.jsx        React-обёртка над Three.js
nordScene.js      3D-движок: шасси, слои, слоты, детали, порты, кабели, анимации
nordLayout.js     физическая раскладка слотов и портов (общие ID с бэкендом)
nordShared.js     метаданные категорий/редкостей, форматирование, statChips
useNord.js        API-слой (state, buy, sell, install, remove, connect, disconnect, exchange)
NordSheet.jsx     общий нижний лист
NordShop.jsx      рынок комплектующих
NordExchange.jsx  обмен NORD → USD
NordParts.jsx     инвентарь, установленные детали, карта кабелей
NordGuide.jsx     встроенное руководство на русском + туториал + диагностика
nord.css          дизайн-система NORD
```

3D: `three@0.187` (`OrbitControls`, `RoundedBoxGeometry`, `RoomEnvironment`).
Вращение/зум — OrbitControls; установка деталей; порты; кабели с анимацией
отрисовки; разборка слоёв; приглушённый графит и кремовый акцент вместо неона.

### 10.3 Бэкенд-файлы

```
nord_sql/catalog.go     каталог ~68 деталей, категории, редкости, цены, статы
nord_sql/slots.go       слоты, порты, типы шин
nord_sql/stats.go       инженерная модель и экономика (единственный источник правды)
nord_sql/migrate.go     таблицы
nord_sql/state.go       тик пассивного дохода, DTO, GetState
nord_sql/actions.go     покупка/продажа/установка/снятие/проводка/обмен
nord_sql/battlepass.go  хук выдачи компонентов из Battle Pass
nord_sql/stats_test.go  тесты модели и целостности каталога
nord_http/handlers.go   HTTP-хендлеры
```

Таблицы: `nord_profile`, `nord_inventory`, `nord_build`, `nord_wires`,
`nord_events`. Миграция вызывается из `main.go` при старте.

### 10.4 API

```
GET  /nord/state
POST /nord/shop/buy          { componentId, qty }
POST /nord/shop/sell         { componentId, qty }
POST /nord/build/install     { slotId, componentId }
POST /nord/build/remove      { slotId }
POST /nord/wire/connect      { from, to }
POST /nord/wire/disconnect   { from, to }
POST /nord/exchange          { amount } → { usd }
```

### 10.5 Экономика (калибровка под Xavero)

- `1 NORD = $0.10`, комиссия обмена **5%**, минимум **10 NORD**.
- Обслуживание: **10%** валового дохода + $0.02 за установленную деталь.
- Пассивный доход начисляется тиком при каждом чтении/действии, офлайн
  catch-up ограничен 12 часами (как в Mining).
- Стартовая сборка (тест): **7.5 NORD/ч ≈ $0.75/ч**, эффективность 88.8%,
  температура 32°, стабильность 73 — это уровень входного сервера Mining
  ($30 → $0.7/ч). Средние и топовые сборки растут до уровня нескольких
  серверов Mining, но без «исчерпания» копий.
- Все цифры меняются в `nord_sql/catalog.go` и `nord_sql/stats.go`.

### 10.6 Инженерная модель

`ComputeBuildStats` считает: compute, memory, bandwidth, потребление и
мощность БП, тепло и охлаждение, температуру, стабильность, эффективность
0–100, валовой/чистовой доход. Правила:

- деталь без кабеля питания/данных — офлайн;
- перегрузка БП режет мощность пропорционально;
- перегрев >75° троттлит, >95° останавливает;
- качество кабеля зависит от класса кабеля, расстояния портов и коннекторов;
- синергия производителя/поколения с backplane даёт бонус к compute;
- без онлайн-процессора доход равен нулю (статус `idle`).

### 10.7 Интеграция с Battle Pass и квестами

Метрики (через `BPTrackEvent`): `nord_income_usd`, `nord_components_bought`,
`nord_components_installed`, `nord_cables_connected`, `nord_efficiency`
(max), `nord_compute` (max), `nord_spent_usd`, `nord_boots`,
`nord_exchanged_usd`.

- В `bp_quest_config.go` добавлены daily/weekly/monthly и paid-квесты NORD.
- В BP-каталоги добавлены награды вида `nord` (`ComponentID` + `Label`).
- `battlepass_sql.NordGrantHook` регистрируется из `nord_sql.init()`, поэтому
  нет циклического импорта; выдача идёт в `nord_inventory` в той же транзакции,
  что и клейм.

### 10.8 Дизайн NORD

- Фон строго `#101010`, панели `#141517`/`#1c1d1f`, графитовый металл.
- Единственный акцент — кремовый `#f0dfad`; зелёный/красный только для
  статусов и P&L.
- Главный экран без заголовка, баланса и статистики: только 3D-сервер и
  **ровно четыре** круглые liquid-glass кнопки (Магазин, Обменник, Руководство, Детали).
- Шрифт **Unbounded используется во всём модуле** (заголовки, числа, тело, кнопки).
- Иконки только из `icons.jsx` (добавлены `cpu`, `layers`, `cable`, `power`,
  `gauge`, `book`).
- У всех интерактивных блоков есть видимая граница; нижние кнопки дока —
  металлический графитовый градиент с внутренними бликами, а не плоский цвет.
- Оверлеи центрированы по горизонтали и открываются с верхним отступом
  (не нижние листы), со скримом, анимацией входа/выхода и лесенкой элементов.
- Интерфейс и руководство на русском; названия комплектующих и технические
  сокращения остаются английскими.
- Анимации на кривых проекта, уважается reduced-motion.

### 10.9 Как расширять

- Новая деталь: одна строка в `NordCatalog` (`catalog.go`) — магазин, гайд и
  3D подхватят её автоматически (3D рисует по категории).
- Новая категория: добавить в `Category`, `SlotFamily`, при необходимости в
  `NORD_CATEGORY`/`NORD_CATEGORY_ORDER` на фронте и в раскладку слотов.
- Новый слот: `Slots` в `slots.go` + `NORD_SLOTS` в `nordLayout.js` (ID должны совпадать).
- Проверка: `go test ./nord_sql`, `go build ./...`, `npm run build`,
  `esbuild Nord.jsx --bundle`.

---

## 11. Новостной баннер (Announcements)

Оверлей-карточка по центру главного экрана при входе в приложение. Закрывается
**только крестиком** (клик по фону и Escape игнорируются); после закрытия
новость больше не показывается этому пользователю.

### 11.1 Поведение

- `NewsOverlay.jsx` монтируется в `Home.jsx` рядом с `<main>` и рендерится
  порталом в `document.body` (Home — `position: fixed`, иначе оверлей обрезался бы).
  Префикс классов — `nws-`, стили — в `news.css` (подключён в `index.html`).
- Home остаётся смонтированным на вложенных маршрутах, поэтому очередь
  запрашивается один раз, когда `location.pathname === "/"`; вне главной
  оверлей не рендерится.
- `GET /announcements/active` возвращает непогашенные текущим юзером новости
  (свежие — первыми, как в админке). Несколько новостей идут очередью:
  `AnimatePresence mode="wait"` — закрыл одну, следующая сразу выезжает на её
  место; внизу точки и счётчик `1 / N`.
- Закрытие: карточка оптимистично убирается из очереди, `POST /announcements/dismiss`
  `{id}` уходит в фоне (с повторами при ошибке сети, запрос идемпотентный).
  Локально закрытые id не хранятся — поэтому админский сброс работает.
- Стиль: фон `#1c1c1c`, акцент `var(--xlavelia)`, без рамок; Unbounded в
  заголовке, Inter в тексте, Michroma в кикере; иконки `news`/`close` из
  `icons.jsx`. Есть `prefers-reduced-motion` и `.xw-reduce-motion` фолбэки.
- Бэкенд: `announcements_sql` (`migrate.go` — `MigrateSchema` вызывается из
  `main.go`; `store.go` — запросы и валидация) + `announcements_http/handlers.go`.

### 11.2 Таблицы

```
announcements(id BIGSERIAL PK, title TEXT, body TEXT, created_at TIMESTAMPTZ)
announcement_dismissals(announcement_id BIGINT FK→announcements ON DELETE CASCADE,
                        user_id INT FK→users ON DELETE CASCADE,
                        dismissed_at TIMESTAMPTZ, PK(announcement_id, user_id))
```

Лимиты: заголовок ≤ 120 символов, текст ≤ 2000 (пробелы по краям обрезаются,
пустые поля → 400).

### 11.3 API

| Метод и путь | Доступ | Назначение |
|---|---|---|
| `GET /announcements/active` | RequireAuth | `{items:[{id,title,body,createdAt}]}` — не закрытые юзером |
| `POST /announcements/dismiss` `{id}` | RequireAuth | отметить закрытой (идемпотентно; 404 если нет) |
| `GET /admin/announcements` | RequireAdmin | `{items:[…+dismissedCount], totalUsers}` |
| `POST /admin/announcements/create` `{title, body}` | RequireAdmin | создать (201) |
| `POST /admin/announcements/reset` `{id}` | RequireAdmin | удалить все dismissals объявления → `{ok, reset}` |
| `POST /admin/announcements/delete` или `DELETE …?id=` | RequireAdmin | удалить объявление (dismissals каскадом) |

### 11.4 Админка

Секция **Announcements** на странице `/admin` (`AdminPanel.jsx`, классы `adn-*`):
кнопка `Create` раскрывает форму (Title + Announcement text, счётчик символов,
`Publish`); список всех новостей с `#ID`, датой, текстом, счётчиком
`Closed by X of N` и кнопками `Reset` / `Delete` (удаление — с подтверждением,
как удаление юзера). Счётчики обновляются опросом раз в 15 с и после действий.

---

## 12. Send — ремейк модуля перевода

`Send.jsx` + `send.css` (подключён в `index.html` после `news.css`); `SendCheck.jsx`
не менялся. Все `.snd-*`/`.SendContent`-стили вынесены из `main2.css`, `main3.css`
и `main4.css` в `send.css`; префикс классов — `snd-`.

### 12.1 Каркас и переходы

- `.SendContent` — лист `#101010` высотой `86vh` (`max-height: 100%`,
  `overflow: hidden`), `.snd-flow` — относительный контейнер на 100%. Оба шага
  `.snd-step` лежат `absolute inset: 0` и переключаются классом `.at-search` /
  `.at-amount`.
- Переход «поиск → сумма»: поиск уезжает влево и затухает, сумма входит справа
  с лёгким scale; при возврате всё разворачивается обратно, запрос и выбранный
  получатель сохраняются.
- Шаг суммы по логике не менялся: сумма занимает свободную высоту (`flex: 1`),
  отступы и шрифты на `clamp(...)`, свайп-трек 72px. На шаге суммы
  вместо кнопки «Change» круглая кнопка заметки (как back: круг 52px,
  иконка `edit`; при наличии заметки — иконка `plus` в акценте). Нумпад увеличен (по
  фидбеку): `gap: 10px`, кнопки `padding: clamp(14px, 2.9vh, 25px) 0`,
  `border-radius: 18px`, шрифт `clamp(20px, 3.4vh, 26px)`; на невысоких экранах
  (`@media (max-height: 620px)`) шапка, зазор и клавиши компактнее, чтобы
  «Swipe to Send» не обрезался. Свайп-логика `/transfers/send` → `/sendcheck`
  прежняя; константы `THUMB_SIZE = 60`, `THUMB_INSET = 4`, `SWIPE_RANGE = 68`
  в `Send.jsx` совпадают с `.snd-swipe-thumb`.

### 12.2 Шаг 1 — поиск получателя

Вторая итерация (по фидбеку): без режимов, теней, свечений, тиков
и счётчиков — строгий список в палитре листа. Заголовок возвращён к
изначальному варианту (`snd-search-header`: `snd-eyebrow` «Step 1 of 2» +
`snd-title` «Send USDT»), аватары-заглушки — чёрные инициалы Unbounded 800
на цвете из `colorForId`, фокус — нейтральный (без жёлтого: `caret-color`
белый, иконка поиска при фокусе серая, `:focus-visible` — серый outline).

- Один режим — поиск по имени или player ID (`searchUsers(query)` →
  `/users/search?q=…`); переключателя By ID / By Account Number и поиска по
  картам (`searchCards`) в Send больше нет. Пустой запрос — не ошибка: бэкенд
  отдаёт до 9 зарегистрированных игроков (сначала контакты по свежести, затем
  остальные по алфавиту; без себя, `banned` и `banned_devices`), поэтому экран
  сразу при открытии показывает список.
- Структура: `snd-search-header` (`snd-eyebrow` «Step 1 of 2» + `snd-title`
  «Send USDT» — изначальный заголовок) → `snd-search` (иконка `search`, input
  16px, clear-кнопка, спиннер) → `snd-scroll` с группами `snd-group`
  (заголовок `snd-group-label` обычным Inter 12px: «Contacts» / «Other players»
  при пустом запросе и «Results» при поиске, без счётчиков) → `snd-list`
  (панель `#1c1c1c`, r20, тонкие разделители `::before`) → `snd-step-footer`
  с `snd-next-btn` (активна только при выбранном получателе, акцент
  `--xlavelia`).
- `PlayerRow` — плоская строка: `SndAvatar` 42px (фото из `avatarUrl`, если это
  `data:image/…`, иначе чёрные инициалы Unbounded 800 (13px) на цвете
  `colorForId`), имя (Unbounded 13/600), `#id` (Inter 11.5), кнопка
  add/remove контакта (`person-plus` ↔ `check`, `is-added` — кремовая). Выбор
  получателя — кольцо `2px --xlavelia` вокруг
  аватара; отдельной карточки «picked» и галочки нет, повторный тап снимает
  выбор.
- Заметка к переводу: на шаге суммы есть круглая кнопка (как back) для
  открытия редактора заметки. Лимит — 40 символов (`NOTE_MAX`), ввод
  отсекает по кодпоинтам; Enter — сохранить, Escape — закрыть, клик по
  затемнению закрывает. При возврате на шаг поиска редактор закрыт.
  Заметка отправляется в `POST /transfers/send` полем `note` и возвращается
  в деталях перевода (`TransferDetail.Note`).
- Состояния: скелетоны `snd-skeleton-list` при первичной загрузке пустого
  запроса, `snd-empty` для «No players found» / «No players yet» и ошибки с
  кнопкой `Try again` (`searchRevision`); если выбранного игрока не осталось в
  новой выдаче, выбор сбрасывается. Debounce 220 мс при непустом запросе.
- Логика: `contacts.js` (`decorate` пробрасывает `avatarUrl`, `searchUsers("")`
  разрешён), add/remove, `sendSearchState` (`{query, mode: "id", results}`),
  `inputRef.focus()` после очистки, blur активного элемента перед переходом к
  сумме, `autoComplete="off"`, `spellCheck={false}`, лог `[Send] mounted` /
  `[Send] UNMOUNTED`.
- Анимации сдержанные: появление `snd-list` (`snd-list-in`, 0.28s), framer-motion
  `AnimatePresence` только для clear-кнопки и спиннера. Теней, градиентов,
  `snd-aura`, sheen и entrance-кадров по шагам нет.
- Бэкенд: `contacts_sql/contacts_model.go` — `UserSearchResult` и `ContactItem`
  получили `AvatarURL` (`json:"avatarUrl,omitempty"`); `contacts_sql/search_users.go`
  — `LEFT JOIN user_profiles` (`avatar_thumb` → `data:image/jpeg;base64,…`,
  миниатюра ≤12KB, полный `avatar` в списки не попадает), `LEFT JOIN contacts`,
  пустой `q` отдаёт до 9 игроков (`ORDER BY is_contact DESC,
  c.created_at DESC NULLS LAST, lower(username), player_id`), экранирование
  `%`, `_`, `\`; `contacts_sql/list_contacts.go` тоже отдаёт `avatar_thumb`;
  `contacts_http/search_users_handler.go` больше не возвращает `[]` на пустой
  `q` (только обрезает запрос до 32 рун).

### 12.3 Reduced motion

`.xw-reduce-motion` (из `useAuthStatus()`) и `@media (prefers-reduced-motion: reduce)`
отключают анимации и transition внутри `.SendContent`; `MotionConfig` в
`AuthStatusProvider` покрывает framer-motion.

---

*Конец. Вопросы по проекту → см. разделы 3–5; вопросы «где что лежит» → разделы 1, 7; NORD → раздел 10; новостной баннер → раздел 11; Send → раздел 12.*
