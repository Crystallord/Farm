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
  When gold is sold, piles are credited at the real price. 20% of every harvest → new plots (`landSave`).
- The old UAH balance, rent, shares, goals, payouts are off when `TRUST_ON(st)` — don't revive them.

## Code map
- `app.html` — the Mini App (one file). State `S`, `act()`/`call()`, `render()`, `sheet()`/`unsheet()`.
  Fund UI: `tz*` functions, CSS prefix `tz-`. New CSS classes need their own prefix (`tools/CSS.md`, `tools/csscheck.py`).
- `bot/farm_reminder_bot.gs` — Google Apps Script bot (~6700 lines). State in Script Properties.
  - Fund: `trustOf`, `trustView`, `appTrust`, `trPay`, `trFarmAdd`, `trMigrate`, `trImport`.
  - Harvest money: `credit()`. Reminders: `remText`, `postReminder`, `harvestButtons`. Nags: `postNag`.
  - Daily/evening: `postDaily`, `postEvening`. App API: `appApi` → `appState`.
  - Chat messages: `sayK(st, key, text)` keeps one message per key. Texts are inline (TODO: one `MSG` object).
- `changelog.json` — «Що нового». `img/guide/` — opening guides.

## Checks
- Syntax: `node -e "new Function(require('fs').readFileSync('bot/farm_reminder_bot.gs','utf8'))"`;
  app scripts: extract `<script>` blocks and `new Function` them.
- Money/ledger changes: run the bot in a Node mock of Apps Script on a real backup; ledger warnings must be 0.
- UI: Playwright on a local `python3 -m http.server`, `app.html?demo=1`.

## Release
`./bump.sh && git add -A && git commit -m "…" && git push origin main`
- `bump.sh` stamps version = commit count + 1 into the app and the bot (shown as v###) and runs csscheck.
- The bot updates only after the owner sends `/update` (GitHub raw can lag ~5 min; the reply shows the version).
- Push only after the owner's explicit «пуш». End commit messages with the session's attribution lines.
