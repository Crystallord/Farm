# CSS naming in app.html

One file, one global stylesheet: a short class name used twice = two components styling each other
(`.tn` of the wardrobe broke the plot tiles, `.out` broke the walking pet, `pbob` keyframes clashed).

## Rules for NEW code
1. **Every new component gets a 2–3 letter prefix** and all its classes start with it: `rt-` route sheet, `wd-` wardrobe,
   `cl-` changelog, `xm-` Christmas, `ml-` mail… Pick one that `grep -c 'prefix-' app.html` shows as free and add it below.
2. **No new bare short names** (`.tn`, `.on`, `.out`, `.x`, `.r`): either prefixed (`.wd-node`) or scoped
   under the component root (`.wd .node{}`).
3. **State classes** (`on`, `ok`, `done`, `dn`, `open`) only together with the component class: `.wd-node.on{}`, never `.on{}`.
4. **Keyframes and CSS variables** use the same prefix: `@keyframes rt-bob`, `--rt-gap`.
5. `bump.sh` runs `tools/csscheck.py`: a new global rule for a class name that already existed anywhere in the
   last commit stops the push. Fix it by renaming or scoping — never by editing the check.

## Prefixes in use
| prefix | component |
|---|---|
| `rt-` | 🗺️ route of the day (new code from 03.12) |
| `mo-` | 💰 money view (owner, 07.12) |
| `dwt-` | 🍬 daily wheel prize waiting for the norm (14.12) |
| `rl-` | 📅 release teaser «🔜» (15.12) |
| `bm-` | ⚖️ «Баланс місяця» card (owner, 14.12) |
| `gm-` | ⚔️ «Імперія», the owner's investing game (16.12) |

Old code keeps its names; when a block is reworked, move it to a prefix.
| `fz-` | 👨‍👩‍👧 «Ферма сьогодні» mini-dashboards (feature famdash, 21.12) |
| `lx-` | 🏠 податок на нову ділянку, the owner's panel (22.12) |
| `bd-` | 📊 «Бюджет» родини (22.12) |
| `hb-` | 🎂 birthday greeting (27.12) |
| `sk-` | 📒 альбом наліпок (feature stk, 29.12) |
| `vz-` | ⚡ заходи персонажів: таблиця, список справ, налаштування (feature chn, 30.12) |
