# «Менеджер» (`manager.html`): rules

A companion for the physical board game, 3 players, one phone (the owner's), opened by `/manager`. A wrong number spoils a real game: **exactness first**.

## Work rules
1. **No rounding, ever.** Shares are whole percents (0-99, the owner keeps at least 1%), money is counted in hundredths and shown as is («37,5»). Never round for looks or for banknotes.
2. **The sums add up:** what the payer gives + the payer's own share = the rent. All taxes = the tax of all owned companies.
3. **Equal shares get equal money**, a share twice as big gets twice as much. Nobody with a share gets 0, except by a promise.
4. **Nothing changes silently.** An impossible choice is disabled, not «fixed» by the page.
5. **Show where the number comes from:** the rent, how many companies in the industry, everyone's share, the last round of a deal.
6. **Don't invent game rules.** Not confirmed by the owner → listed below as such, and he is asked.
7. A change of numbers or rules → first a case in `tools/managercheck.js`, then the code. Run it before showing the page and before a push. A bug he finds → a new case.
8. The farm is not touched: no API, no balances. No real names in the code: the owner sends `/manager A, B, C` once, the bot keeps them (`MANAGER_NAMES`) and passes them after «#». Money and dice stay on the table; the page asks for as few taps as possible.

## Screen rules
- Start from the moment at the table: someone lands → «X платить N», big; below, who gets how much. No signs or codes to decode («+», «−», «%»).
- Colours are the pieces of the box: green, blue, red, yellow; each player picks one. A player is one colour everywhere: the tax on top, the company, the share strip, the labels in deals.
- Reading first, changing second: owner and shares are edited behind one button; buying is one tap.
- Wherever a share is chosen, its cost is shown at once: percent of the base price. A wrong number is refused with a reason, never corrected.
- Fractions look like «37,5». Names stay in the nominative (they are typed by hand and can't be declined).

## Game rules, confirmed
- Rent depends on how many of the 3 companies of the industry the official owner has. Tax office and inspection: 100 / 200 / 300 / 400 per company by the side of the board.
- Shares of rent, debts and «no rent for a few rounds» are allowed.

## Taken by default, NOT confirmed
- A. The official owner landing on their own company pays nobody, even if others have a share.
- B. A shareholder landing there pays the rent without their own share.
- C. A promise «you don't pay» covers only the part of the one who gave it.
- D. Partners pay the tax by their shares.
- E. A promise made in round N for K rounds works through round N+K.
