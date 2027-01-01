# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes (sections 1–4 from
multica-ai/andrej-karpathy-skills), plus token economy and this project's rules.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding
**Don't assume. Don't hide confusion. Surface tradeoffs.**
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First
**Minimum code that solves the problem. Nothing speculative.**
- No features beyond what was asked. No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

## 3. Surgical Changes
**Touch only what you must. Clean up only your own mess.**
- Don't "improve" adjacent code, comments, or formatting. Match existing style.
- Don't refactor things that aren't broken.
- Unrelated dead code or bugs you notice: mention them, don't fix them silently.
- Remove only what YOUR changes made unused.
The test: every changed line traces directly to the user's request.

## 4. Goal-Driven Execution
**Define success criteria. Loop until verified.**
- "Fix the bug" → reproduce it first, then make the check pass.
- For multi-step tasks state a brief plan: `step → verify: check`.

## 5. Token Economy
**Every tool call re-reads the whole conversation. Fewer, bigger steps.**
- Read narrowly: grep for the function, read only its lines. Never dump big files.
- Batch edits: one script that changes 10 places beats 10 calls.
- Verify in proportion: text change → syntax check only; money/ledger → mock test.
- Don't rerun a passing test. Don't screenshot unless the look is the point.
- Long task → its own branch/chat; keep the main chat for decisions.

## Project: «Сімейний фонд» + farm «Пан Врожайчик»
Family capital app (Telegram Mini App) with an ArcheRage farm as one way to earn into the fund.

**Talking to the owner**
- Answer in Ukrainian, short. When he only asks or discusses — don't code, don't push.
  Code only after «роби / так / давай / пуш».
- His facts about his own situation are the starting point; look for the cause in the system.
- Say plainly what was and wasn't verified.

**People:** the owner, a child (8 y.o., the main player) and the spouse. Telegram IDs and names live only in bot state, never in docs.
Servers: "America" / "Asia" (never "RU"). Crop and item names stay in English.

**Hard rules**
- Never call the owner «Тато» in the fund or the app — it's a family trust.
- Secrets only in Script Properties (BOT_TOKEN etc.). Repo is public: no secrets, no family money figures in code.
  Family data goes in via a trust.json file sent to the bot.
- Screenshots: no winter theme.
- Patch notes (`changelog.json`) are for an 8-year-old: 1–2 headline cards, the rest folded (skill farm-patch-notes).

**Money model (since 14.12.2026)**
- The farm pays 💎 to the player; the ₴ value piles up in the fund as «накопичено» (≈, by gold price).
  When gold is sold, piles are credited at the real price. A share of the income → new plots (`landSave`/`landGold`):
  % by person and income in `cfg.tax`, the owner's panel (default: harvests 20%, the rest 0). 💎 for quests, autofarm and tasks are always paid in full; farm income is shown in 💎 only.
  Since 29.12.2026 a harvest pays a fixed wage by person (`cfg.wage`, `harvPay`; same panel): 💎 + ₴ to the person's pile; the land % is counted from the harvest's full value, the rest goes to the owner's pile.
  Since 30.12.2026 (feature `chn`) the norm = visits to characters (`st.cfg.vis.who`: visit 1 / visit 2 → person; `p.norm` is derived), not harvests. Harvests are not marked at all since 1.01.2027 (no button, farm timer or reminder); `appHarvest` is left only for the pet's route stops and pays nothing.
  Since 1.01.2027 the gold is counted by visits (`visEn`): one America visit = a full gauge (`vis.cap`) at the gold-per-labor rate of Improved Flower → land % of who made it + the owner's pile; Asia = 0. Energy beyond the visits = the quest «Енергія» (`appEnergy`, the person's total for the day): same gold rate, 💎 as `g2` per full gauge. Pay: `cfg.wage` `g1`/`g2` (💎 per visit, America), `a1`/`a2` (Asia), `nu` (₴ for the norm, moved from the owner's pile); a full day = a free sticker egg each. Never show ₴ in the farm.
- The unit (пай) price floats (since 23.12.2026): `trPrice` = `trNav` / units; ВЧА = ОВДП at nominal + accrued coupons + REIT at the live price + cash.
  Deposits buy units at the price of the day.
  Since 28.12.2026 nobody gets monthly payouts: on the 1st `trPay` takes the home loan payment (+ insurance in its month, `trNeed`) from the cash, all units alike; the rest stays in the fund.
  One exception (since 01.01.2027): `T.pocket` = one person the owner picks; `trPocket` pays them monthly their capital × the REIT's net dividend yield, from the cash into «Можна витратити»; units don't change.
  The budget has neither the fund's income nor the loan. `trPlan` = the owner's Inzhur plan (`trSim`) and the forecast of the loan's share of the capital. The bot keeps its cash in the «Готівка (бот)» row of the sheet's tab «Активи».
  `trDeal` (app: «Купив або продав папір») changes «Активи» and logs to «Операції»; `trNavLog` adds a daily row to «Історія ВЧА».
- The old UAH balance, rent, shares, goals, payouts are off when `TRUST_ON(st)` — don't revive them.

## Code map
- `app.html` — the Mini App (one file). State `S`, `act()`/`call()`, `render()`, `sheet()`/`unsheet()`.
  Fund UI: `tz*` functions, CSS prefix `tz-`. New CSS classes need their own prefix (`tools/CSS.md`, `tools/csscheck.py`).
- `bot/farm_reminder_bot.gs` — Google Apps Script bot (~6700 lines). State in Script Properties.
  - Fund: `trustOf`, `trustView`, `appTrust`, `trPay`, `trFarmAdd`, `trMigrate`, `trImport`.
  - Visits: `VIS_STEPS`, `visCfg`, `visView`, `appVisit`, `visGrant`, `postVisit`; app: `visDash`, `vzSheet`, `vzSet` (CSS `vz-`).
  - Harvest money: `credit()`. Reminders: `remText`, `postReminder`, `harvestButtons`. Nags: `postNag`.
  - Daily/evening: `postDaily`, `postEvening`. App API: `appApi` → `appState`.
  - Chat messages: `sayK(st, key, text)` keeps one message per key. Texts are inline (TODO: one `MSG` object).
- `manager.html` — companion of the board game «Менеджер» (`/manager`), separate from the farm. Before any change read `tools/MANAGER.md`; check: `node tools/managercheck.js`.
- `changelog.json` — «Що нового». `img/guide/` — opening guides.

## Checks
- Syntax: `node -e "new Function(require('fs').readFileSync('bot/farm_reminder_bot.gs','utf8'))"`;
  app scripts: extract `<script>` blocks and `new Function` them.
- Money/ledger changes: run the bot in a Node mock of Apps Script on a real backup; ledger warnings must be 0.
- UI: Playwright on a local `python3 -m http.server`, `app.html?demo=1`.

## Releases (since 15.12.2026)
- **Fix / rebalance / fund & admin / refactor** → push at once (after «пуш»), no schedule. Rebalance = one line in «Змінено».
- **Kid-facing feature** (something new the child will notice) → on a schedule: at most one every 3 days, never two at once
  (the novelty effect lasts ~3 days; a batch burns out).
- A feature ships to main **dark**: `FEATURES` in the bot (`featOn(k)`, `featView()` → `S.feat`, app `FT(k)`).
  `on: ''` = hidden, no date; `on: 'YYYY-MM-DD'` = turns on by itself that day, no push or /update needed.
  Its `changelog.json` entry gets `"f": key` (hidden until on; set `d` to the release day). Items/slots get `feat: key`. Beta sees all.
- Teaser «🔜» (`ann` by days left) on top of «Сьогодні». Build hype step by step, don't spoil: day −3 only «скоро оновлення»,
  then a hint (e.g. «накопичуй пазли»), the last day says what it is. The owner writes or approves the texts.
- No teaser on another feature's release day (the code hides it): that day belongs to the new feature.
- The owner sets the dates. Queue (15.12): advent 16.12, `pzdrag` 19.12, a music feature 25.12 (not built yet); `stk` (sticker album) 29.12 without schedule (owner).

**Shipping a new kid feature — steps for every feature chat**
1. At the start say: «це фіча → піде за графіком» (or «це фікс/ребаланс → одразу»). Unsure → ask the owner.
2. Add `FEATURES.<key> = { on: '', ann: {} }` (key: short, latin). Gate every visible part with `featOn('<key>')` in the bot
   and `FT('<key>')` in the app; new house slots/items get `feat: '<key>'`. Old behaviour must keep working while it's off.
3. Changelog entry gets `"f": "<key>"`. Beta (`/beta`) shows it on — test there.
4. Before the push: one command, `node tools/featcheck.js <backup> <key>` (appState OFF/ON for everyone; backup path in memory repo.md).
   Don't write your own mock for this; add more only if the feature touches money.
5. Push dark («пуш») → then ask the owner for the date. Propose the nearest free one: ≥3 days after the previous
   release, not the same day as another release, teaser days must not fall on another release day.
6. Write `ann` drafts (−3 «скоро оновлення», −2 hint, −1 says what it is), the owner approves; set `on`, push.
7. Update the queue line above and the roadmap picture (`/mnt/project-files/roadmap/roadmap-dec.html` → Chrome headless 1600×900).

## Release
`./bump.sh && git add -A && git commit -m "…" && git push origin main`
- `bump.sh` stamps version = commit count + 1 into the app and the bot (shown as v###) and runs csscheck.
- The bot updates only after the owner sends `/update` (GitHub raw can lag ~5 min; the reply shows the version).
- Push only after the owner's explicit «пуш». End commit messages with the session's attribution lines.
