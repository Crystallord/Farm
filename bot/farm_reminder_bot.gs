/**
 * ArcheRage farm bot (NA) for a family Telegram group, on Google Apps Script (free, no server).
 *
 * Everything is done with buttons. /menu in the group opens the menu; the owner changes settings with buttons
 * in a private chat (⚙️ Налаштування). Commands exist only for the start: /menu, /go, /iam <ім'я>.
 *
 * Two land timers, each with its own reminder and buttons
 *  - 🌱 Грядки: says what to plant this time (Narcissus/Clover 30 min, Corn 1 h, Cactus/Turmeric 3 h by turns).
 *  - 🪱 Компостери (1 h 30 min) or 📦 Бандли (2 h 50 min).
 *  "✅ Зібрано!" credits the reward to the person; the timer counts from that moment.
 *  "⏳ Зараз не можу" keeps the buttons, so someone else can harvest now; otherwise it reminds again later.
 *  Every reminder shows each person's daily norm (harvests a day, set per person in the settings).
 * Daily checklist at dayStart (calendar, vigor, farmhands on 3 characters).
 * Evening summary at 23:59 (the day ends at midnight): today and this week per person, and how much money each can get now.
 * Money: "💸 Отримати мої гроші" sets the person's balance to 0 and tells the owner privately whom to pay.
 * 📈 Статистика: a table per day of the week (or per week of the month) for each person and the farm in total.
 * Farm bank: bankPct % of every harvest goes to the bank; the reward people see is the rest (the bank is not shown
 *   to them, only to the owner in the settings). The bank pays for race prizes.
 * 🏁 Races: on a random morning the bot starts a race of 2-4 days, then 1-2 days of break. Most harvests wins.
 *   The prize is secret until the winner opens it: 1-3 ice creams, a paid day off, or 10-30% of the bank.
 * 🔥 Streaks and 💎 crystals: norm done -> the streak grows and pays crystals (5, 6, 7, 8, then 10 a day); two hours
 *   before the end of the day the bot warns whoever's streak is at risk. 🛒 Магазин: freezes and chores for crystals,
 *   unlocked by the streak length.
 * 💼 Investments: new plots are bought with UAH from the balances; their harvests pay invWage% to whoever harvests
 *   and the rest to the owners by shares (founder land keeps 85/15 with the 🐷 piggy bank).
 * 🏅 Досягнення: badges for harvests, streaks, earnings, land, races, the shop (no money or crystals for them).
 * Telegram features used in the group: personal (ephemeral) messages for inventory/shop/achievements/investments/
 *   questions, colored and disabled buttons, a rich evening summary with folding blocks, tags under names (the bot
 *   needs the admin right "manage tags"), reactions, a quiz. Ideas for the private chat with Марія: see FUTURE at the end.
 * 🐾 Pets: a quest (animal care + Daru form), food for crystals, levels, clothes; from level 3 the Helper adds a % of a
 *   composter/bundle harvest done in Daru form, never more than that character's Daru costume gives (⚙️ → 🐾).
 * ❓ Питання: answers for the kids about every mechanic, numbers taken from the settings.
 * 🎒 Інвентар: each person's prizes, used with a button (ice cream -> the owner is asked to buy it; day off ->
 *   today's norm is done and a day's pay goes to the balance; money -> to the balance).
 *
 * Setup (once, ~10 minutes)
 *  1. Telegram: @BotFather -> /newbot -> copy the token.
 *  2. script.google.com -> New project -> paste this file. Project Settings: Time zone (GMT+02:00) Kyiv.
 *     Script properties: BOT_TOKEN = <token>, SECRET = <any random word>.
 *  3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone.
 *     Copy the Web app URL into script property WEBAPP_URL. Run setup() once and allow the permissions.
 *     Check with checkWebhook(): pending_update_count 0 and no last_error_message.
 *     After any code change: Deploy -> Manage deployments -> edit -> Version: New version, then run setup().
 *  4. Private chat with the bot: /start. Add the bot to the family group, send /bind there.
 *     Each person sends /iam <name> in the group. In the morning: /go.
 */

// ---------------------------------------------------------------- chat texts (MSG.<function>.<key>; only moved here, see the function)
const MSG = {
  loadState: {
    my_onovyly_kolory: '🎨 Ми оновили кольори будки — тепер усі в одному стилі. За куплені раніше кольори повертаємо ',
    obery_novi_v: ' 💎. Обери нові в 🖌️ Ремонті!'
  },
  cPrizeText: {
    kormiv: ' кормів',
    aura_na: '✨ Аура на ',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    keshbek: '💸 кешбек ',
    do: ' (до ',
    korona_na: '👑 Корона на ',
    dniv_2: ' днів',
    morozyvo: '🍦 морозиво',
    shmatochok_pazla: '🧩 шматочок пазла',
    na: ' 💎 на ',
    pokupky_v_kramnytsi: ' покупки в крамниці',
    kistochka_z_miasom: '🦴 кісточка з м’ясом',
    turboty: ' турботи',
    snizhynok: ' сніжинок',
    hariachyi_shokolad_na: '☕ Гарячий шоколад на 24 год',
    razom_na_poliuvannia: '🐾 «Разом на полювання!» на 24 год'
  },
  buyExcl: {
    zabrav: 'забрав',
    zabrala: 'забрала',
    ekskliuzyv: ' ексклюзив «',
    na_tyzhden_poky: '» на тиждень! Поки що ні в кого іншого такого не буде 😎'
  },
  sendMenu: {
    meniu_fermy: '🌾 Меню ферми'
  },
  inText: {
    zaraz: 'зараз',
    cherez: 'через '
  },
  nextText: {
    hotovi_zaraz_chekaiut: 'готові зараз, чекають на «Зібрано!»',
    na_pauzi_pochaty: 'на паузі (▶️ Почати день)',
    shcho_dali_n: '⏰ Що далі:\n🌱 Грядки: ',
    n_pidsumky_dnia: '\n🌙 Підсумки дня: '
  },
  whenText: {
    o: 'о ',
    zavtra_o: 'завтра о ',
    pisliazavtra_o: 'післязавтра о '
  },
  rewardText: {
    hrn: ' грн',
    u_fond: ' ₴ у фонд'
  },
  remText: {
    use_hotovo: '🌱🪱 Усе готово',
    hriadky_hotovi: '🌱 Грядки готові',
    khrobaky_hotovi: '🪱 Хробаки готові',
    n_nichnyi_urozhai: '\n🌙 Нічний урожай — як Cactus/Turmeric'
  },
  statsText: {
    zarobleno_na_fermi: '📊 Зароблено на фермі сьогодні:\n',
    n_n_tsei: '\n\n📅 Цей тиждень (з ',
    n_n_mozhna: '\n\n💰 Можна отримати:\n'
  },
  postReminder: {
    hotovi_zbir: ' готові! (збір ',
    sohodni: ' сьогодні)',
    n_nahoroda_za: '\n💰 Нагорода за збір: ',
    nichnyi_urozhai_iak: ' (нічний урожай — як Cactus/Turmeric)'
  },
  postBoth: {
    use_hotovo_razom: '🧺 Усе готово разом! (🌱 збір ',
    zbir: ' збір ',
    sohodni: ' сьогодні)',
    n_nahoroda: '\n💰 Нагорода: ',
    hriadky_nichnyi_urozhai: ' (грядки: нічний урожай — як Cactus/Turmeric)'
  },
  postNag: {
    fermere: 'фермере',
    strik: ': стрік ',
    shche: ' · ще '
  },
  postDaily: {
    shchodenni_spravy: '☀️ Щоденні справи · +',
    za_personazha: ' за персонажа',
    shchodenni_spravy_na: '☀️ Щоденні справи на кожному персонажі:\n',
    zrobyv_la_vse: ' Зробив(ла) все на одному персонажі — +',
    natyskai_za_kozhnoho: '. Натискай за кожного!'
  },
  postEvening: {
    hrn: ' грн',
    pidsumky_dnia_n: '🌙 Підсумки дня\n',
    hriadky: '🌱 Грядки: ',
    n_norma: '\n🎯 Норма: ',
    dokhid_vlasnykiv: '💼 Дохід власників',
    striky_i_krystaly: '🔥 Стріки й кристали',
    n_vytratyty_krystaly: '\n🛒 Витратити кристали: Магазин у /menu',
    tyzhden_z: '📅 Тиждень з ',
    hroshi_za_zoloto: '🏦 Гроші за золото — у Сімейному фонді в додатку.',
    mozhna_otrymaty_n: '💰 Можна отримати:\n',
    nkhochete_hroshi_natysnit: '\nХочете гроші? Натисніть кнопку, бот сам побачить, хто натиснув 👇',
    n_nna_dobranich: '\n\nНа добраніч! Завтра о ',
    t00_shchodenni_spravy: ':00 щоденні справи.',
    striky: '🔥 Стріки',
    tyzhden: '🏆 Тиждень: '
  },
  payout: {
    skyn_hroshi: '💸 Скинь гроші: ',
    zapyt_o: ' (запит о '
  },
  farmText: {
    hrn: ' грн',
    sht: ' шт',
    neitralna_zemlia: '  Нейтральна земля: ',
    bandl: 'бандл',
    bandly: 'бандли',
    bandliv: 'бандлів',
    neitralna_zemlia_2: '  Нейтральна земля: ~',
    komposter: 'компостер',
    kompostery: 'компостери',
    komposteriv: 'компостерів',
    u_serednomu_bo: ' (у середньому, бо крадуть)',
    nasha_ferma_n: '🏡 Наша ферма\n',
    nroste: '\nРосте: ',
    hriadka: 'грядка',
    hriadky: 'грядки',
    hriadok: 'грядок',
    i: ' і ',
    n_n_odyn: '\n\n🌾 Один збір: грядки ',
    n_iakshcho_vse: '\n📅 Якщо все зібрати за день (грядки ',
    n_na_misiats: '\n🗓 На місяць (30 днів): ',
    n_n_vartist: '\n\n💎 Вартість ферми: '
  },
  startRace: {
    perehony: 'ПЕРЕГОНИ!',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    finish: ', фініш: ',
    o_24_00: ' о 24:00.\n',
    khto_bilshe_raziv: 'Хто більше разів збере врожай, отримає ',
    taiemnyi_pryz: '🎁 таємний приз',
    nshcho_vseredyni_diznaietes: '.\nЩо всередині, дізнаєтесь лише в кінці 😏\n',
    zibrano_vse_na: '«Зібрано все!» на спільному нагадуванні = 2 збори.\n\nНа старт… увага… ЗБИРАЙ! 🚜'
  },
  prizeText: {
    morozyvo: 'МОРОЗИВО',
    morozyva: 'МОРОЗИВА',
    morozyv: 'МОРОЗИВ',
    oplachuvana_vidpustka: 'ОПЛАЧУВАНА ВІДПУСТКА!',
    nodyn_den_bez: '\nОдин день без роботи з повною зарплатою (',
    hroshovyi_pryz: 'ГРОШОВИЙ ПРИЗ: ',
    hrn: ' грн!'
  },
  openPrizes: {
    tut_nemaie_pryzu: 'Тут немає призу для тебе 😉',
    vidkryv: 'відкрив',
    vidkryla: 'відкрила',
    pryz_n: ' приз…\n'
  },
  invText: {
    nevidkrytyi_pryz: '🎁 Невідкритий приз × ',
    morozyvo: '🍦 Морозиво × ',
    oplachuvana_vidpustka: '🏖 Оплачувана відпустка × ',
    den: ' (день = ',
    hroshovyi_pryz: '💰 Грошовий приз: ',
    zamorozka_striku: '❄️ Заморозка стріку × ',
    spratsiuie_sama: ' (спрацює сама)',
    korm_dlia_uliublentsia: '🍖 Корм для улюбленця × ',
    inventar: 'Інвентар: ',
    krystaly: ' Кристали: ',
    strik: ' · 🔥 Стрік: ',
    den_2: 'день',
    dni: 'дні',
    dniv: 'днів',
    poky_porozhno_vyhravai: 'Поки порожньо. Вигравай перегони 🏁 і купуй у 🛒 Магазині'
  },
  useItem: {
    tse_ne_tvii: 'Це не твій інвентар. Відкрий свій: 🎒 у /menu',
    morozyvo: ': морозиво',
    khoche_morozyvo: ' хоче морозиво → ',
    kupy_morozyvo_tse: '🍦 Купи морозиво, це приз для: ',
    t1_sht: ' (1 шт).',
    ty_vzhe_sohodni: 'Ти вже сьогодні у відпустці 😎',
    norma: '🏖 Норма ✅',
    u_vidpusttsi_norma: ' у відпустці · норма ✅',
    hrn: ' грн',
    sohodni_u_vidpusttsi: ' сьогодні у відпустці!\nНорма зарахована, +',
    klychi: '. Кличі ',
    ioho: 'його',
    ii: 'її',
    sohodni_ne_chipaiut: ' сьогодні не чіпають 😎',
    u_fond_mozhna: ' у фонд «Можна витратити»',
    do_balansu: ' до балансу ',
    otrymaty_u_menu: '. Отримати: 💸 у /menu.',
    tsoho_vzhe_nemaie: 'Цього вже немає'
  },
  raceSettingsText: {
    n_u_banku: '\n🏦 У банку: ',
    nu_bank_ide: '\nУ банк іде ',
    z_kozhnoho_zboru: ' з кожного збору (людям видно лише свою частину)',
    n_rozdilyty_bank: '\n🎁 «Розділити банк» — усе, що в банку, ділиться порівну між усіма (',
    osib_i_ide: ' осіб) і йде на баланс.',
    n_morozyvo_koshtuie: '\n🍦 Морозиво коштує банку: ',
    n_vidpustka_denna: '\n🏖 Відпустка: денна норма людини в гривнях',
    n_hroshovyi_pryz: '\n💰 Грошовий приз: 10–30% банку',
    n_perehony: '\n🏁 Перегони: ',
    uvimkneni: 'увімкнені',
    vymkneni: 'вимкнені',
    n_tryvaiut: '\n  тривають ',
    vidpochynok_mizh_nymy: ', відпочинок між ними ',
    vypadkovo_v_tsykh: ' (випадково в цих межах)',
    zaraz_idut_do: ', зараз ідуть до ',
    nastupni_mozhut_pochatysia: ', наступні можуть початися з '
  },
  earnPickText: {
    zarobyty_krystaly: 'Заробити кристали',
    n_nde_hraiemo: '\n\nДе граємо?'
  },
  earnText: {
    zarobyty_krystaly_archerage: 'Заробити кристали · ArcheRage',
    n_chekaie_pidtverdzhennia: '\n⏳ Чекає підтвердження: ',
    sohodni: ' · сьогодні ×',
    norma_shchodnia: 'Норма щодня',
    za_strik_5: ' — за стрік 5–10 ',
    ponad_normu: 'Понад норму',
    hrn: ' грн)',
    za_kozhni: ' за кожні ',
    hrn_do: ' грн, до ',
    na_den: ' на день',
    sohodni_vzhe: ' · сьогодні вже +',
    n_nzrobyv_la: '\n\nЗробив(ла) — натисни кнопку нижче. На кількох персонажах — натискай за кожного. ',
    pidtverdzhuie_i_krystaly: ' підтверджує, і кристали твої 👍'
  },
  earnWowText: {
    zarobyty_krystaly_wow: 'Заробити кристали · WoW',
    n_chekaie_pidtverdzhennia: '\n⏳ Чекає підтвердження: ',
    danzhi_wow_forever: 'Данжі WoW Forever',
    n_pershe_prokhodzhennia: '\n🆕 Перше проходження: ',
    povtorne: ' · 🔁 повторне: ',
    nproideno_riznykh: '\nПройдено різних: ',
    z: ' з ',
    alians_do: ' · Альянс, до ',
    rivnia: ' рівня',
    sohodni: ' · сьогодні ×',
    n_n_novi: '\n━━━━━━━━━━━━━━━━━━━━\n★ — нові в Forever. Пройшов(ла) — натисни данж нижче. ',
    pidtverdzhuie_i_krystaly: ' підтверджує, і кристали твої 👍'
  },
  doTask: {
    tse_zavdannia_inshoi: 'Це завдання іншої людини. Відкрий свої: 💎 у /menu',
    takoho_zavdannia_nemaie: 'Такого завдання немає',
    shchodenni_spravy_na: '✓ Щоденні справи на цих персонажах сьогодні вже відмічені',
    nadislano_na_pidtverdzhennia: '⏳ Надіслано на підтвердження: '
  },
  doIncomeTask: {
    vidmit_u_dodatku: '📱 Відміть у додатку: Завдання → ',
    obery_kvest: 'Обери квест',
    na_tsykh_personazhakh: ' на цих персонажах сьогодні вже зараховано',
    abo_hs_nyzhche: ' (або ГС нижче ',
    na_tsykh_personazhakh_2: '🔒 На цих персонажах автоферма вимкнена',
    hrn: ' грн',
    nadislano_na_pidtverdzhennia: '⏳ Надіслано на підтвердження: '
  },
  doCustomTask: {
    takoho_zavdannia_nemaie: 'Такого завдання немає',
    obery_personazha_iakomu: 'Обери персонажа, якому це вже можна',
    shche_ne_mozhna: '⏳ Ще не можна — дивись таймер',
    hrn: ' грн',
    nadislano_na_pidtverdzhennia: '⏳ Надіслано на підтвердження: '
  },
  treatBuy: {
    koshyk_porozhnii: 'Кошик порожній',
    ne_vystachaie: 'Не вистачає ',
    hrn: ' грн',
    oplacheno: '🍬 Оплачено ',
    hrn_2: ' грн! ',
    skoro_vydast: ' скоро видасть 🙂'
  },
  treatText: {
    kupyv: 'купив',
    kupyla: 'купила',
    smakolyky_vydai_bud: ' смаколики — видай, будь ласка:\n',
    n_n_oplacheno: '\n\n💰 Оплачено ',
    hrn: ' грн',
    z_balansu: ' з балансу',
    n_n_vydano: '\n\n✅ Видано'
  },
  treatGiven: {
    zamovlennia_ne_znaideno: 'Замовлення не знайдено',
    vydano: '✅ Видано'
  },
  pendingText: {
    usi_zavdannia_perevireno: ' Усі завдання перевірено ✅',
    na_pidtverdzhennia: 'На підтвердження: ',
    n_i_shche: '\n…і ще '
  },
  decideTasks: {
    vzhe_vyrisheno: 'Вже вирішено',
    zavdannia: 'завдання',
    zavdan: 'завдань',
    hrn: ' грн',
    ne: ' не ',
    pidtverdyv: 'підтвердив',
    pidtverdyla: 'підтвердила',
    iakshcho_tse_pomylka: '. Якщо це помилка — напиши в чат 🙂',
    zarakhovano: '✅ Зараховано: ',
    vidkhyleno: '❌ Відхилено: '
  },
  streakWarnText: {
    zrobyv: '{зробив}',
    zrobyv_2: 'зробив',
    zrobyla: 'зробила',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    hrn: ' грн',
    zrobyv_la: 'зробив(ла)'
  },
  postStreakWarn: {
    n_ie_zamorozka: '\n(❄️ Є заморозка, вона врятує, але кристалів за день не буде.)'
  },
  shopText: {
    mahazyn: 'Магазин',
    strik: ' · 🔥 стрік ',
    n_krystalnyi_sezon: '\n💎 Кристальний сезон: −',
    na_vse: '% на все!',
    ntsyfra_zliva_z: '\nЦифра зліва — з якого дня стріку відкривається товар. Купуєш те саме за тиждень ще раз — дорожче на ',
    z_ponedilka_tsiny: '% (з понеділка ціни знову звичайні).\n\n',
    i_raz_tsoho: '-й раз цього тижня (було ',
    shche: ' · ще ',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    n_shche: '\n🌙 Ще ',
    tovar: 'товар',
    tovary: 'товари',
    tovariv: 'товарів',
    vidpochyvaiut_z_iavliatsia: ' відпочивають — з\'являться в інші дні'
  },
  foodShopText: {
    korm_dlia_uliublentsia: 'Корм для улюбленця',
    za_shtuku: ' за штуку',
    u_tebe: ' · у тебе ',
    n_sezonna_propozytsiia: '\n💎 Сезонна пропозиція: ',
    kormu_za: ' корму за ',
    n_u_krystalnyi: '\n💎 У кристальний сезон — набір ',
    za: ' за '
  },
  buyFood: {
    nabir_buvaie_lyshe: 'Набір буває лише в 💎 кристальний сезон',
    ne_vystachaie: 'Не вистачає ',
    kormu: ' корму',
    kormu_2: ' корму · '
  },
  buy: {
    tse_mahazyn_inshoi: 'Це магазин іншої людини. Відкрий свій: 🛒 у /menu',
    takoho_tovaru_nemaie: 'Такого товару немає',
    vidkryietsia_na: '🔒 Відкриється на ',
    i_den_striku: '-й день стріку (зараз ',
    sohodni_tsoho_tovaru: '🌙 Сьогодні цього товару немає — завтра будуть інші',
    ne_vystachaie: 'Не вистачає ',
    kupleno: '✅ Куплено'
  },
  useCoupon: {
    tsoho_vzhe_nemaie: 'Цього вже немає',
    spershu_norma_kupon: '🎯 Спершу норма! Купон спрацює, коли збереш ',
    hrn_zaraz: ' грн (зараз ',
    shche: ', ще ',
    sohodni_vzhe_vykorystano: 'Сьогодні вже використано ',
    odnu_spravu: 'одну справу',
    odna_sprava_na: '. Одна справа на день — це завтра 🌙',
    fukh_ne_sohodni: '🛡 Фух, не сьогодні… Купон згорів 🔥',
    zakhyshchenyi: 'захищений',
    zakhyshchena: 'захищена',
    kupon_zhoriv: ', купон згорів 🔥',
    khtos: 'хтось'
  },
  refreshSeason: {
    chvert_shliakhu_pozadu: 'Чверть шляху позаду, так тримати! 💪',
    polovyna_my_vzhe: 'Половина! Ми вже на півдорозі! 🔥',
    try_chverti_zovsim: 'Три чверті! Зовсім трохи лишилось! 🚀',
    my_tse_zrobyly: 'Ми це зробили! 🏆'
  },
  startSeason: {
    novyi_sezon: 'НОВИЙ СЕЗОН: ',
    n_n_khto: '\n\n🎖 Хто виконає умову сезону — отримає сезонний значок у 🏅 Досягненнях!'
  },
  finishSeason: {
    sezon: 'СЕЗОН ',
    zaversheno: ' ЗАВЕРШЕНО!',
    sezonnyi_znachok: '🎖 Сезонний значок: ',
    tsoho_razu_bez: 'Цього разу без значків — наступного сезону вийде! 💪',
    n_tsil: '\n🤝 Ціль «',
    ne_vstyhly_ale: '» не встигли, але вона продовжується у фоні — все відкладене на місці.',
    n_n_zavtra: '\n\n😌 Завтра день відпочинку, а потім — новий сезон!'
  },
  seasonEvening: {
    zavtra_novyi_sezon: 'Завтра новий сезон?',
    noberit_shcho_bude: '\nОберіть, що буде завтра. Не оберете — завтра ще день відпочинку.'
  },
  seasonFitText: {
    vstyhaiemo_za: '✅ Встигаємо за ',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    potribno: '⚠️ Потрібно ',
    a_sezon: ', а сезон ',
    pidnimit_abo_zminit: '. Підніміть % (або змініть бюджет у групі), щоб встигнути.'
  },
  onSeasonButton: {
    iakyi_sezon: 'Який сезон?',
    zavtra_den_vidpochynku: '😌 Завтра день відпочинку. Запитаю знову ввечері.',
    sezon: '🎪 Сезон ',
    skasovano_vidpochyvaiemo: ' скасовано. Відпочиваємо 😌',
    n_tsil_prodovzhuietsia: '\n🤝 Ціль продовжується у фоні.',
    perehony_skasovano_vidpochyvaiemo: '🏁 Перегони скасовано. Відпочиваємо 😌',
    skasovano: 'Скасовано',
    sezonu_nemaie: 'Сезону немає',
    sezon_zaversheno: 'Сезон завершено',
    rannia_ptashka: 'Рання пташка',
    n_ndo_kotroi: '\n\nДо котрої години збір вважається раннім? Зараз: ',
    nskilky_dniv: '\nСкільки днів?',
    n_nskilky_dniv: '\n\nСкільки днів?',
    iaka_tsil_bude: '🤝 Яка ціль буде сезонною?',
    dni_nkoly_pochynaiemo: ' дні.\nКоли починаємо?',
    tsiiei_tsili_vzhe: 'Цієї цілі вже немає',
    khtos_uzhe_vidkladaie: 'Хтось уже відкладає багато в інших цілях',
    komandnyi_sezon: 'Командний сезон',
    dni: ' дні',
    oberit_sezon: 'Оберіть сезон',
    zaraz_uzhe_idut: 'Зараз уже йдуть ',
    sezon_2: 'сезон',
    perehony: 'перегони',
    spershu_zavershit_u: '. Спершу завершіть у ⚙️ → 🎪 Сезони',
    pochaly: '🎪 Почали!',
    pochavsia_v_simeinomu: ' почався в сімейному чаті!',
    zavtra_zranku_pochnetsia: '📅 Завтра зранку почнеться сезон ',
    dni_2: ' дні).'
  },
  seasonSettingsText: {
    sezony: 'Сезони',
    zaraz_idut_perehony: '🏁 Зараз ідуть перегони (запущені ще до сезонів), фініш ',
    zaraz: 'Зараз: ',
    den: ', день ',
    z: ' з ',
    zaplanovano_na: 'Заплановано на ',
    zaraz_vidpochynok: 'Зараз відпочинок 😌',
    n_nsezon_3: '\n\nСезон 3–4 дні, потім день відпочинку. Увечері дня відпочинку я питаю, що буде завтра; не оберете — ще день відпочинку.',
    n_bonus_za: '\n🌅 Бонус за збори до ',
    n_nmynuli: '\n\nМинулі: '
  },
  fundOf: {
    zemlia_fermy_koshtuie: '⚠️ Земля ферми коштує ',
    a_nerukhomist_liudei: ', а нерухомість людей разом — ',
    riznytsia: '. Різниця ',
    treba_rozibratysia: ' — треба розібратися'
  },
  fundBuy: {
    vklav: 'вклав',
    vklala: 'вклала',
    u_nerukhomist_fermy: ' ₴ у нерухомість ферми!'
  },
  goalForText: {
    dlia_vsiiei_sim: 'для всієї сім\'ї 👨‍👩‍👧',
    dlia_sebe: 'для себе',
    dlia: 'для '
  },
  etaText: {
    zbir: 'збір',
    zbory: 'збори',
    zboriv: 'зборів',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    iakshcho_vsi_v: ', якщо всі в цілі робитимуть норму'
  },
  finishGoal: {
    tsil_dosiahnuto: 'Ціль досягнуто!',
    n_my_razom: '\n💰 Ми разом відклали ',
    hrn: ' грн',
    zbir: 'збір',
    zbory: 'збори',
    zboriv: 'зборів',
    razom: ' разом',
    n_ndiakuiemo_n: '\n\nДякуємо:\n',
    n_ntse_zrobyly: '\n\nЦе зробили ми всі разом 💪',
    tsil: '🎉 Ціль «',
    dosiahnuto: ') досягнуто',
    vidkladeno: ': відкладено ',
    hrn_z_nahorod: ' грн з нагород учасників (на баланси не нараховувалось) — час купувати!'
  },
  cancelGoal: {
    tsil: '🤝 Ціль «',
    skasovano: '» скасовано (',
    vidkladene_povernulos_kozhnomu: ' Відкладене повернулось кожному на баланс 💰'
  },
  onGoalButton: {
    skasovano: 'Скасовано',
    zabahato_ty_vzhe: 'Забагато: ти вже відкладаєш ',
    v_inshykh_tsiliakh: '% в інших цілях (максимум ',
    dlia_koho_napyshy: '✏️ Для кого? Напиши в чат так:\n',
    n_mama: '/n Мама',
    maksymum: 'Максимум ',
    na_vsi_tsili: '% на всі цілі',
    hrn: ' грн',
    zboriv: ' зборів',
    shche_ne_vse: 'Ще не все заповнено',
    prydumav: 'придумав',
    prydumala: 'придумала',
    novu_tsil_n: ' нову ціль!\n\n',
    vy_z_namy: ', ви з нами? 👇',
    tsil_stvoreno: '🎉 Ціль створено!',
    klyche: 'кличе',
    tebe_v_tsil: ' тебе в ціль!\n\n',
    n_niakshcho_pohodyshsia: '\n\nЯкщо погодишся, з кожного твого збору ',
    vidkladatymetsia_na_tsiu: '% відкладатиметься на цю ціль.',
    n_ntsil_bezkoshtovna: '\n\nЦіль безкоштовна — нічого не відніматиметься, просто збираємо разом.',
    tsiiei_tsili_vzhe: 'Цієї цілі вже немає',
    tebe_ne_klykaly: 'Тебе не кликали в цю ціль 🙂',
    ty_vzhe_v: 'Ти вже в цілі ✅',
    ty_vzhe: 'Ти вже ',
    vidpoviv: 'відповів',
    vidpovila: 'відповіла',
    ne_mozhna_razom: 'Не можна: разом з іншими цілями вийде більше ',
    vidkladan: '% відкладань',
    ty_v_tsili: '🤝 Ти в цілі!',
    z_tvoikh_zboriv: ' З твоїх зборів відкладатиметься ',
    dobre_bez_tebe: 'Добре, без тебе цього разу',
    tse_mozhe_lyshe: 'Це може лише той, хто придумав ціль',
    vzhe_vidkladaie_bahato: ' вже відкладає багато в інших цілях',
    teper: '% → тепер ',
    pry_povnykh_normakh: ' при повних нормах',
    tebe_v_tsii: 'Тебе в цій цілі немає',
    ty_avtor_mozhna: 'Ти автор — можна лише скасувати ціль',
    vyity_z: '🚪 Вийти з «',
    nbilshe_nichoho_ne: '»?\nБільше нічого не відкладатиметься з твоїх зборів.',
    n_nty_vzhe: '\n\nТи вже ',
    vklav: 'вклав',
    vklala: 'вклала',
    hrn_shcho_z: ' грн. Що з ними зробити?',
    vyishov: 'вийшов',
    vyishla: 'вийшла',
    z_tsili: ' з цілі «',
    i: ' і ',
    zabrav: 'забрав',
    zabrala: 'забрала',
    svoi: ' свої ',
    hrn_povernulos_na: ' грн повернулось на баланс',
    ty: 'Ти ',
    z_tsili_2: ' з цілі',
    tochno_skasuvaty: '❌ Точно скасувати «',
    nvidkladeni: '\nВідкладені ',
    hrn_povernutsia_kozhnomu: ' грн повернуться кожному на баланс.'
  },
  onGoalText: {
    spershu_natysny_spilni: 'Спершу натисни «🤝 Спільні цілі» → «➕ Нова ціль» 🙂',
    napyshy_chyslo_napryklad: 'Напиши число, наприклад /n 75'
  },
  offerIncomeText: {
    vlasnykam: '📈 Власникам ≈ ',
    na_misiats: ' на місяць',
    okupytsia_za: ' · окупиться ≈ за ',
    dniv: ' днів',
    n_n_i: '\n\n<i>Деталі за день (еталон):</i>\nДілянка заробляє ≈ ',
    hrn: ' грн',
    mists_bandly_clover: ' місць: ⅔ бандли Clover, ⅓ компостери × ',
    zbir: 'збір',
    zbory: 'збори',
    zboriv: 'зборів',
    po: ' по ≈',
    hriadky_cactus_turmeric: ' грядки Cactus/Turmeric × ',
    tomu_khto_zbyraie: '% — тому, хто збирає: ≈ ',
    vlasnykam_2: '% — власникам: ≈ ',
    minus_podatok: ' (мінус податок ',
    hrn_2: ' грн)'
  },
  offerText: {
    ferma_kupuie_novu: 'Ферма купує нову ділянку!',
    n_tsina: '\n💰 Ціна: ',
    hrn: ' грн',
    hrn_mis: ' грн/міс',
    n_shche_treba: '\n⬜ Ще треба: ',
    n_nkupymo_koly: '\n\nКупимо, коли разом зберемо 100% 🎯 Вкладай зі свого балансу, мінімум ',
    hrn_2: ' грн.',
    zibrano_100: 'Зібрано 100%!',
    kupuie_dilianku_v: ' купує ділянку в грі. Скоро вона буде наша!'
  },
  pledge: {
    tsei_zbir_uzhe: 'Цей збір уже закрито',
    ty_shche_nichoho: 'Ти ще нічого не вклала в цю ділянку',
    hrn_povernuto_na: ' грн повернуто на баланс',
    zabrav: 'забрав',
    zabrala: 'забрала',
    svii_vnesok: ' свій внесок (',
    hrn_z_dilianky: ' грн) з ділянки «',
    n_sezonni_krystaly: '\n🏡 Сезонні кристали за внески теж повернулись: −',
    dilianku_vzhe_povnistiu: 'Ділянку вже повністю зібрано 🎉',
    minimum: 'Мінімум ',
    hrn: ' грн',
    na_balansi_lyshe: 'На балансі лише ',
    na: '🎉 На «',
    zibrano_100: '» зібрано 100% (',
    hrn_kupuite_dilianku: ' грн)! Купуйте ділянку в грі й натисніть «✅ Куплено в грі».',
    vklav: 'вклав',
    vklala: 'вклала',
    u_dilianku: ' у ділянку «',
    teper_tse: '»! Тепер це ',
    dilianky_nna_balansi: ' ділянки 🌱\nНа балансі лишилось ',
    hrn_2: ' грн.',
    n_sezonnyi_bonus: '\n🏡 Сезонний бонус: +'
  },
  closeOffer: {
    zbir_na: '❌ Збір на «',
    skasovano_usi_vnesky: '» скасовано. Усі внески повернуто на баланс.',
    kuplena: '» куплена!',
    n_nvlasnyky_n: '\n\nВласники:\n',
    hrn: ' грн)',
    n_nz_sohodnishnoho: '\n\nЗ сьогоднішнього вечора — перші дивіденди!'
  },
  famInvText: {
    investytsii_rodyny: 'Інвестиції родини',
    zemlia_v_investytsiiakh: 'Земля в інвестиціях',
    hrn: ' грн',
    prynosyt_misiats: 'Приносить / місяць',
    n_npoky_nemaie: '\n\nПоки немає інвестиційної землі.',
    persha_vzhe_zbyraietsia: ' Перша вже збирається 👇',
    skoro_bude: ' Скоро буде! 🏗',
    z_budynkom: ' з будинком',
    hrn_mis: ' грн/міс',
    zbir: ' · збір ',
    zibrano_skoro_kupymo: '✅ Зібрано! Скоро купимо',
    shche_treba: 'Ще треба ',
    hrn_mis_n: ' грн/міс\n'
  },
  myInvText: {
    portfel: 'Портфель · ',
    vartist_chastok: 'Вартість часток',
    hrn: ' грн',
    dokhid_misiats: 'Дохід / місяць',
    dokhidnist: 'Дохідність',
    mis: '% / міс',
    okupnist: 'Окупність',
    den: 'день',
    dni: 'дні',
    dniv: 'днів',
    vkladeno_v_zbory: 'Вкладено в збори',
    do_vyplaty: '🏦 До виплати: ',
    n_na_balansi: '\n💰 На балансі: ',
    u_zborakh: ' · 🏗 у зборах: ',
    n_do_vyplaty: '\n🏦 До виплати: ',
    n_npoky_v: '\n\nПоки в тебе немає своєї землі. ',
    zaraz_ide_zbir: 'Зараз іде збір на нову ділянку — дивись «🏡 Усі інвестиції ферми» 👇',
    koly_ferma_vidkryie: 'Коли ферма відкриє збір на нову ділянку, вклади частину гривень — і вона щодня заробляє тобі гроші 🌱',
    z_budynkom: ' з будинком',
    hrn_mis: ' грн/міс (',
    na_den: ' на день)',
    n_sohodni: '\n   Сьогодні ',
    uzhe_v: ' (уже в 🏦)',
    hriadky: ' (грядки ',
    z: ' з ',
    bandly: ', бандли ',
    ide_zbir: ' — йде збір',
    zibrano: ' зібрано',
    tvii_vnesok: 'Твій внесок ',
    hrn_2: ' грн → +',
    hrn_mis_2: ' грн/міс',
    t100_hrn: '100 грн → +'
  },
  plotDetailText: {
    nkuplena: '\nКуплена ',
    vlasnyky: 'Власники',
    chastka: 'Частка',
    vartist: 'Вартість',
    den: 'День',
    mis: 'Міс',
    iak_rakhuietsia: 'Як рахується',
    etalonnyi_den_n: ' (еталонний день)\n',
    za_den_hriadky: 'За день (грядки ',
    khrobaky: ', хробаки ',
    zbir: 'збір',
    zbory: 'збори',
    zboriv: 'зборів',
    u_hryvniakh_n: '), у гривнях:\n',
    hriadky_cact_turm: ' грядки Cact/Turm',
    mists_bandl_komp: ' місць ⅔бандл ⅓комп',
    dilianka_za_den: 'Ділянка за день',
    tomu_khto_zbyraie: '% тому, хто збирає',
    podatok_za_den: '− податок за день',
    vlasnykam_za_den: 'Власникам за день',
    n_npodatok: '\n\nПодаток: ',
    sert_tyzh: ' серт./тиж × ',
    tyzh_7: '/тиж ÷ 7 = ',
    den_2: '/день',
    fakt: 'Факт',
    nsohodni: '\nСьогодні +',
    t7_dniv: ' · 7 днів +',
    nvsoho_zarobyla_vlasnykam: '\nВсього заробила власникам: '
  },
  sellShare: {
    tse_ne_tvoia: 'Це не твоя частка',
    tsiiei_chastky_vzhe: 'Цієї частки вже немає',
    prodaty_mozhna_z: '⏳ Продати можна з ',
    zemlia_liubyt_terpinnia: '. Земля любить терпіння 🌱',
    prodaty_svoiu_chastku: '↩️ Продати свою частку ',
    dilianky: ' ділянки «',
    vykupyt_ii_za: ' викупить її за ',
    ntodi_shchodennyi_dokhid: '.\nТоді щоденний дохід з неї припиниться.\nВже отримано: ',
    hrn_vony_lyshaiutsia: ' грн — вони лишаються твоїми.',
    hrn: ' грн',
    prodav: 'продав',
    prodala: 'продала',
    svoiu_chastku_dilianky: ' свою частку ділянки «',
    za: '» за ',
    hroshi_vzhe_na: '. Гроші вже на балансі.'
  },
  landText: {
    z_budynkom: ' з будинком',
    neitralna: 'нейтральна',
    nasha_zemlia: 'Наша земля',
    zasnovnytska: 'Засновницька',
    vlasnyk: ' (власник ',
    nz_nei: '\nЗ неї: ',
    tomu_khto_zibrav: '% тому, хто зібрав · ',
    u_skarbnychku: '% у 🐷 скарбничку',
    investorska: 'Інвесторська',
    ndetali_i_chastky: '\nДеталі й частки — у 🏡 Ферма → 💼 Інвестиції.\nЗ неї: ',
    vlasnykam: '% власникам',
    npoky_nemaie_skoro: '\nПоки немає. Скоро буде! 🏗',
    n_n_u: '\n\n🐷 У скарбничці: '
  },
  investSettingsText: {
    ninvestorski_dilianky: '\nІнвесторські ділянки: ',
    tomu_khto_zibrav: ' тому, хто зібрав · ',
    vlasnykam_bez_skarbnychky: ' власникам (без скарбнички)',
    npodatok_16_16: '\nПодаток 16×16 (',
    sertyfikativ_tyzh_vidnimaietsia: ' сертифікатів/тиж) віднімається з доходу власників.',
    nminimalnyi_vnesok: '\nМінімальний внесок ',
    hrn_prodaty_chastku: ' грн, продати частку можна через ',
    dniv_za_tsinoiu: ' днів за ціною покупки.',
    zbir: 'Збір «',
    hrn_n: ' грн\n',
    zibrano: ' зібрано ',
    hrn_vlasnykam: ' грн · власникам ≈ ',
    hrn_mis: ' грн/міс',
    n_100_mozhna: '\n✅ 100% — можна купувати!',
    nkupuiemo_lyshe_koly: '\nКупуємо лише коли зберемо 100%.',
    n_n_insha: '\n\n🏷 Інша ціна? /price 30000',
    dlia_kilkokh_zboriv: ' — для кількох зборів з номером: /price 2 30000',
    u_zoloti_iakshcho: ' (у золоті). Якщо грошей уже вистачає — збір завершиться, а зайве повернеться вам.\n\n',
    vidkryty: '➕ Відкрити ',
    shche_odyn_zbir: 'ще один збір',
    zbir_na_novu: 'збір на нову ділянку',
    napyshit_meni_tut: ' — напишіть мені тут:\n/newplot 16 36000 Сонячна\n(тип 8, 16, 24 або 28 · ціна в золоті, можна 36k · назва як у грі)',
    z: ', з ',
    hrn_mis_2: ' грн/міс: '
  },
  startAch: {
    nove_dosiahnennia: 'Нове: досягнення!',
    n_nkozhen_khto: '\n\nКожен, хто працював на фермі з самого початку, отримує особливий значок 🌅 ',
    z_pershoho_dnia: '«З першого дня»',
    nbilshe_ioho_ne: '\nБільше його не отримає ніхто й ніколи 🤫\n\n',
    n_nreshta_znachkiv: '\n\nРешта значків рахується з сьогодні. Усі досягнення: 🏅 у /menu'
  },
  achText: {
    dosiahnennia: 'Досягнення: ',
    z: ' з ',
    z_pershoho_dnia: 'З першого дня',
    osoblyvyi_znachok_bilshe: ' — особливий значок, більше його не отримає ніхто'
  },
  faqText: {
    pytannia: 'Питання',
    nobery_temu: '\nОбери тему 👇'
  },
  petXpOld: {
    riven: ' рівень'
  },
  petQuestText: {
    kvest_dovira: 'Квест «Довіра»',
    n_nbilia_fermy: '\n\nБіля ферми в кущах хтось шарудить… Видно тільки два блискучі оченятка 👀\n',
    khtos_malenkyi_i: 'Хтось маленький і дуже наляканий. Він боїться людей і довіряє лише дару.\n\nПокажи, що вмієш доглядати за тваринками, а потім стань дару — щоб воно не втекло.',
    dohliad_za_tvarynkoiu: 'Догляд за тваринкою',
    pytannia: ' · питання ',
    z: ' з ',
    ocheniatka_trokhy_nablyzylys: '🌿 Оченятка трохи наблизились… Хтось уже не тремтить, але все ще ховається в тіні.\n\n',
    ostannii_krok: '🐾 Останній крок: ',
    peretvorys_u_hri: 'перетворись у грі на дару',
    peretvory: '. Перетвори',
    vsia: 'вся',
    las: 'лась',
    natysny_knopku_i: '? Натисни кнопку, і ',
    pidtverdyt: ' підтвердить.',
    chekaiemo_poky: '🌿 Чекаємо, поки ',
    pidtverdyt_shcho_ty: ' підтвердить, що ти ',
    stav: 'став',
    stala: 'стала',
    daru: ' дару… ⏳',
    ty_teper_daru: '✨ Ти тепер дару. Із кущів обережно виходить… Ти нарешті можеш роздивитись! Це…',
    malenke: '✨ …маленьке ',
    vono_obniukhalo_tvoiu: ' Воно обнюхало твою лапку й довірливо лизнуло її.\n\nЦе хлопчик чи дівчинка?',
    iak_nazvesh: ' Як назвеш ',
    ioho: 'його',
    ii: 'її',
    nnapyshy_v_chat: '?\nНапиши в чат: ',
    n_im_ia: '/n Ім\'я',
    napryklad_n_businka: ' (наприклад /n Бусінка)'
  },
  petApprove: {
    shche_ne_bachyt: ' ще не бачить тебе в дару. Перетворись у грі й натисни ще раз 🐾'
  },
  petCloth: {
    obnovka: '👕 Обновка! ',
    teper_maie: ') тепер має '
  },
  onPetButton: {
    ne_zovsim: '🤔 Не зовсім',
    pravylno: '✅ Правильно!',
    pidtverdyt: ' підтвердить',
    kazhe_shcho_stav: 'каже, що став',
    kazhe_shcho_stala: 'каже, що стала',
    daru_kvest_dovira: ' дару (квест «Довіра» для улюбленця). Так?',
    tse_vzhe_stare: 'Це вже старе питання 🙂',
    niam: '🍖 Ням!',
    niam_2: '🍖 Ням! +',
    sytosti_5: '% ситості, +5 ⭐'
  },
  onPetName: {
    napyshy_im_ia: 'Напиши ім\'я так: /n Бусінка',
    znaishov: 'знайшов',
    znaishla: 'знайшла',
    druha: ' друга: ',
    hoduvaty_vchyty_v: 'Годувати, вчити в дару — і з 3 рівня ',
    dopomahatyme_zbyraty: ' допомагатиме збирати 🐾'
  },
  petHungryText: {
    tobi: ' тобі ',
    doviryvsia: 'довірився',
    dovirylas: 'довірилась',
    vin: 'Він',
    vona: 'Вона',
    prytulyvsia: 'притулився',
    prytulylas: 'притулилась',
    do_tebe_i: ' до тебе й тихенько ',
    niavknuv: 'нявкнув',
    niavknula: 'нявкнула',
    zaskavchav: 'заскавчав',
    zaskavchala: 'заскавчала',
    duzhe: ' дуже ',
    holodnyi: 'голодний',
    holodna: 'голодна',
    sytist: ': ситість ',
    mabut_davno_nichoho: '. Мабуть, давно нічого не ',
    iv: 'їв',
    ila: 'їла',
    v_tykh_kushchakh: ' в тих кущах…\n',
    nahodui: 'Нагодуй ',
    ioho: 'його',
    ii: 'її',
    korm: ' — корм ',
    sytosti_vid: '% ситості). Від ',
    zmozhe_dopomahaty_tobi: ' зможе допомагати тобі 🐾'
  },
  petSettingsText: {
    zaraz_personazha_ne: '🐾 Зараз персонажа не питаємо: будь-який збір у дару дає знахідку (до ',
    personazhi: 'Персонажі',
    bonus_kostiuma_daru: ' (бонус костюма дару на Farming; Помічник не дає більше за нього):\n',
    vminnia_daru: ' · вміння дару ',
    khto_de_zazvychai: 'Хто де зазвичай збирає',
    persha_knopka_v: ' (перша кнопка в питанні «на кому?»):\n',
    n_n_stelia: '\n\n🐾 Стеля Помічника: ',
    korm: ' · корм ',
    odiah: ' · одяг ',
    za_rich: ' за річ',
    n_korm: '\n🍖 Корм +',
    nabir_u_sezon: ' · набір у 💎 сезон ',
    za: ' за ',
    n_holod: '\n🍖 Голод: −',
    kozhni: ' кожні ',
    hod: ' год (≈',
    na_den_pomichnyk: '% на день) · Помічник працює від ',
    sytosti_pislia_zboru: ' ситості · після збору в дару −',
    nuliublentsi: '\nУлюбленці: ',
    riv: ' рів. (',
    kvest: 'квест',
    shche_nemaie: 'ще немає'
  },
  petNewsText: {
    khto_zh_khovaietsia: 'Хто ж ховається в кущах?',
    n_nbilia_fermy: ' 👀\n\nБіля ферми з\'явився маленький звір. Він боїться людей… і довіряє лише дару.\n\n',
    podruzhys_i_vin: 'Подружись — і він стане твоїм: росте, вбирається, а згодом допомагає заробляти 💰\n\nШукай: «👤 Я» → «🐾 Улюбленець»'
  },
  newsPrompt: {
    anons_uliublentsiv: '📣 Анонс улюбленців',
    z_kartynkoiu: ' з картинкою',
    bez_kartynky_nadishlit: ' (без картинки: надішліть мені її як фото, щоб додати)',
    nadislaty_v_simeinyi: '. Надіслати в сімейний чат?'
  },
  settingsText: {
    nastupne: ', наступне ',
    vruchnu: ' (вручну)',
    iak_roste: ' (як росте)',
    u: ' (у ',
    nmahazyn_sam_sortuie: ')\nМагазин сам сортує товари від дешевого до дорогого: кожен день стріку відкриває наступний. У 💎 сезон діє знижка.\n',
    bulo: ' (було ',
    lyshe_marii: ' · лише Марії',
    n_korm: '\n🍖 Корм: ',
    nabir_u_sezon: ' · набір у 💎 сезон: ',
    za: ' за ',
    nzaraz: '\nЗараз: ',
    vyberit_kulturu: '. Виберіть культуру:',
    netalonnyi_den_fermy: '\nЕталонний день ферми: ',
    hrn: ' грн',
    etalon_hriadky_cactus: ' (еталон: грядки Cactus/Turmeric, ⅔ місць — бандли Clover, ⅓ — компостери, по 6 зборів на день). Не залежить від того, що посаджено сьогодні; росте разом із землею. Норма — частка від нього.\n',
    na_den: ' на день ',
    shche_nikoho_nemaie: '  ще нікого немає (/iam у групі)',
    n_shchob_bot: '\n♀/♂ — щоб бот писав «зібрала» чи «зібрав». Квадратик — колір людини в прогрес-барах (натисни, щоб змінити).',
    nasha_zasnovnytska_zemlia: ' — наша (засновницька) земля\n',
    sht: ' шт',
    n_plius_investorski: '\n🌱 Плюс інвесторські — додаються самі після «Куплено», сюди їх не додавайте:\n',
    n_razom_zemli: '\n  Разом землі: ',
    dilianok: ' ділянок',
    nmists_pid_kompostery: '\nМісць під компостери/бандли на ділянках: ',
    shcho_na_nykh: '. Що на них стоїть і що на нейтральній землі — ⚙️ → 📦 Що росте.',
    nnahoroda_za_zbir: '\nНагорода за збір рахується з цього сама: грядки ',
    pislia: ' (після ',
    u_bank: '% у банк).',
    n_hriadky_kozhni: '\n  🌱 Грядки: кожні ',
    kozhni: ': кожні ',
    n_razom_iakshcho: '\n🧺 Разом: якщо грядки й ',
    hotovi_z_riznytseiu: ' готові з різницею до ',
    khv: ' хв',
    t0_vymkneno: '0 (вимкнено)',
    chekaiu_na_piznishe: ', чекаю на пізніше і надсилаю одне нагадування',
    n_iak_roste: '\n«Як росте» — за часом росту. ±15 хв — вручну, «🔄» — знову як росте.',
    n_iakshcho_nahaduvannia: '\n  Якщо нагадування висить без реакції ',
    klychu_kozhnu_khvylynu: ', кличу кожну хвилину',
    vymkneno: 'вимкнено',
    n_hifok_i: '\n  Гіфок і стікерів для кличів: ',
    shchob_dodaty_nadishlit: '. Щоб додати — надішліть їх мені сюди.',
    n_obmin_1: '\n💱 Обмін: 1 ',
    za_zbir: ' · 🌾 за збір: ',
    kultura_1_hod: ' (культура ≤1 год — +',
    n_n_krystaly: '\n\n💎 Кристали зараз: ',
    knopky_vnyzu_tochno: ' (кнопки внизу; точно: /gems Сашко 45)',
    nzavdannia_mozhna_robyty: '\nЗавдання можна робити скільки завгодно разів (на кожному персонажі); кожне ви підтверджуєте тут у приватному чаті. Плюс понад норму: +1 ',
    za_kozhni: ' за кожні ',
    hrn_2: ' грн (',
    vid_etalonnoho_dnia: '% від еталонного дня ферми), до ',
    na_den_2: ' на день.',
    na_nashykh_diliankakh: 'На наших ділянках',
    mists_bandl_zaimaie: ' місць; бандл займає місце компостера):',
    n_bandliv: '\n  📦 бандлів ',
    komposteriv: ' · 🪱 компостерів: ',
    na_neitralnii_zemli: 'На нейтральній землі',
    u_serednomu_bo: ' (у середньому, бо крадуть)',
    nrostut_bandly: '\nРостуть: бандли ',
    kompostery: ', компостери ',
    nzbir_odyn_na: '\nЗбір один на всіх: нагадую, коли готове те, що росте довше (',
    n_1_bandl: '\n💰 1 бандл за збір ≈ ',
    g_1_komposter: 'g, 1 компостер ≈ ',
    niakyi_bandl_sadzhaiemo: '\nЯкий бандл саджаємо:',
    n_kurs_1000g: '\n  Курс: 1000g = ',
    hrn_america: ' грн (America) · ',
    hrn_asia: ' грн (Asia)',
    n_zaraz_ne: '\n  «Зараз не можу»: ',
    n_nahaduiu_z: '\n  Нагадую з ',
    t00_do: ':00 до ',
    t00_den_i: ':00 · день і стрік — до 24:00',
    n_hriadky: '\n🌱 Грядки: ',
    komposteriv_2: ' · 🪱 компостерів ',
    bandliv: ' · 📦 бандлів ',
    n_za_zbir: '\n💰 За збір людям: грядки ',
    z_dilianok_i: ' (з ділянок і цін), щоденні справи +',
    za_personazha: ' за персонажа',
    n_bank: '\n🏦 Банк: ',
    z_kozhnoho_zboru: '% з кожного збору · 🏁 Перегони: ',
    uvimkneni: 'увімкнені',
    vymkneni: 'вимкнені',
    n_normy: '\n🎯 Норми: ',
    n_dilianky: '\n🏡 Ділянки: ',
    neitralna: ', нейтральна — ',
    komposteriv_3: ' компостерів',
    n_hriadky_kozhni_2: '\n⏰ Грядки кожні ',
    kozhni_2: ' кожні ',
    n_klychi: '\n📣 Кличі: ',
    cherez: 'через ',
    khv_movchannia: ' хв мовчання',
    n_nvyberit_shcho: '\n\nВиберіть, що змінити:'
  },
  gemExchange: {
    stilky_krystaliv_nemaie: 'Стільки кристалів немає',
    hrn: ' грн',
    obminiav: 'обміняв',
    obminiala: 'обміняла',
    na: ' на '
  },
  splitBank: {
    bank_fermy_rozdileno: 'Банк ферми розділено!',
    nkozhnomu_na_balans: '\nКожному на баланс: '
  },
  appApi: {
    zabrav: 'забрав',
    zabrala: 'забрала',
    dokhid_iz_zemli: ' дохід із землі: '
  },
  appLook: {
    onovyv: 'оновив',
    onovyla: 'оновила',
    svii_styl: ' свій стиль: '
  },
  mailRoll: {
    distaie_z_poshtovoi: ' дістає з поштової скриньки смаколик — видай, будь ласка (зі скарбнички):\n• '
  },
  xmasMood: {
    spivaie_koliadky_bilia: ') співає колядки біля ялинки! ',
    khv_shchob_pryity: ' хв, щоб прийти в гості й зарядити ялинку: ❄️ +',
    vidkryi_dim_u: '. Відкрий 🧸 Дім → 🚪 У гості'
  },
  xmasOp: {
    prykras: ' прикрас',
    yla: 'ила',
    yv: 'ив',
    budku_do_rizdva: ' будку до Різдва повністю! 🎄'
  },
  wheelTakeW: {
    vyhraie_na_kolesi: ' виграє на колесі фортуни: ',
    vydai_bud_laska: ' — видай, будь ласка (з рахунку Додатку, ',
    hrn: ' грн)'
  },
  candyText: {
    tsukerky_kolesa_fortuny: 'Цукерки колеса фортуни',
    nshans_navpaky_do: '\nШанс — навпаки до ціни: дешевші випадають частіше. Платить сейф фонду.\n\n',
    hrn: ' грн',
    dodaty: 'Додати:',
    nadishly_siudy_foto: ' надішли сюди фото з підписом «Назва — ціна», напр. «Корівка — 4».\nТак само можна замінити картинку чи ціну.'
  },
  goodsOp: {
    kupuie_z_tvoikh: ' купує з твоїх запасів: ',
    z_vyplat_fondu: ' з виплат фонду',
    tobi_na_balans: ' тобі на баланс',
    vydai_bud_laska: '. Видай, будь ласка'
  },
  petWalk: {
    riven: ' рівень'
  },
  huntAlong: {
    riven: ' рівень'
  },
  appHouse: {
    tobi_lyst_u: '📬 Тобі лист у поштовій скриньці 🦴 Відкрий 🧸 Дім'
  },
  appTree: {
    postavyv: 'поставив',
    postavyla: 'поставила',
    svoiu_rizdvianu_ialynku: ' свою різдвяну ялинку! Прикрашай сніжинками — щоранку під нею подарунки 🎁',
    ialynka: '🎄 Ялинка ',
    vyrosla_do: ' виросла до ',
    rivnia: ' рівня! ✨'
  },
  appTrust: {
    vkazhy_sumu: 'Вкажи суму',
    zaiavku_na: '📨 Заявку на ',
    stvoreno: ' ₴ створено',
    na_maibutnikh_ditei: ' · на майбутніх дітей',
    mozhna_vytratyty_lyshe: 'Можна витратити лише ',
    zaiavku_na_kartku: ' ₴ — заявку на картку створено',
    vyplaty_itymut_odrazu: '💳 Виплати йтимуть одразу на картку',
    vyplaty_lyshaiutsia_v: 'Виплати лишаються в «Можна витратити»',
    lyshe_dlia_upravlinnia: 'Лише для управління фондом',
    fond_zberezheno: '🏦 Фонд збережено',
    zaiavky_nemaie: 'Заявки немає',
    zaiavku_vidkhyleno: 'Заявку відхилено',
    zarakhovano: '✅ Зараховано ',
    paiu: ' паю',
    nakopycheno_lyshe: 'Накопичено лише ',
    prodazh: '🪙 Продаж ',
    zaiavka: ' ₴ → заявка',
    nichoho_ne_nakopycheno: 'Нічого не накопичено',
    vkazhy_zoloto_i: 'Вкажи золото й гривні',
    prodano: '🪙 Продано ',
    zolota_za: ' золота за ',
    za_1000_zaiavky: ' за 1000) → заявки на ',
    nemaie_takoho_perekazu: 'Немає такого переказу',
    perekazano: '💳 Переказано',
    vyplacheno: '💸 Виплачено ',
    nemaie_serednoho_dokhodu: 'Немає середнього доходу',
    kalendar_onovleno: '📗 Оновлено з таблиці · ',
    podii: ' подій',
    ne_vdalosia_prochytaty: 'Не вдалося прочитати календар',
    nevidoma_diia: 'Невідома дія'
  },
  onTrade: {
    spershu_natysny_pochaty: 'Спершу натисни ▶️ Почати день у /menu',
    nemaie_takoi_liudyny: 'Немає такої людини',
    zabahato_vidkrytykh_uhod: 'Забагато відкритих угод. Заверши якусь 🙂',
    tsiiei_uhody_vzhe: 'Цієї угоди вже немає',
    tse_ne_tvoia: 'Це не твоя угода 🙂',
    uhodu_skasovano: 'Угоду скасовано',
    chernetku_vydaleno: 'Чернетку видалено',
    skasuvav: 'скасував',
    skasuvala: 'скасувала',
    uhodu: ' угоду',
    zaraz_cherha: '⏳ Зараз черга ',
    uhoda_porozhnia_dodai: 'Угода порожня: додай, що віддаєш або що хочеш',
    nadislano: '📨 Надіслано ',
    spershu_nadishly_uhodu: 'Спершу надішли угоду — ',
    maie_pohodytys: ' має погодитись',
    ne_vystachaie: 'Не вистачає: ',
    uhodu_ukladeno: '🤝 Угоду укладено!',
    za: ' за '
  },
  doPost: {
    onovlennia_ne_vdalosia: '⚠️ Оновлення не вдалося: '
  },
  onButton: {
    nalashtuvannia_miniaie_lyshe: 'Налаштування міняє лише власник',
    zberezheno: 'Збережено',
    nemaie_vidkrytoho_zboru: 'Немає відкритого збору',
    shche_ne_100: 'Ще не 100%: зібрано ',
    z: ' з ',
    hrn: ' грн',
    skasovano: 'Скасовано',
    sezony_obyraie_vlasnyk: 'Сезони обирає власник',
    pidtverdzhuie_lyshe_vlasnyk: 'Підтверджує лише власник',
    pidtverdzheno: '🐾 Підтверджено',
    ok: 'Ок',
    vzhe_vyrisheno: 'Вже вирішено',
    pidtverdzheno_2: '✅ Підтверджено',
    shche_ni: '❌ Ще ні',
    lyshe_vlasnyk: 'Лише власник',
    nadislano: '📣 Надіслано',
    anons_nadislano_v: '📣 Анонс надіслано в сімейний чат ✅',
    n_kupleno: '\n✅ Куплено ',
    morozyvo_chekaie: ': морозиво чекає',
    zapysav: '✅ Записав',
    tse_stara_dovidka: 'Це стара довідка — дивись найновішу',
    tsei_chat_ne: 'Цей чат не прив\'язаний',
    diakuiu: 'Дякую, ',
    chekaiu_na_zibrano: '! Чекаю на «Зібрано!»',
    zbyraie: ' збирає',
    hroshi_teper_u: '🏦 Гроші тепер у Сімейному фонді в додатку: «На картку»',
    zaraz_mizh_sezonamy: '😌 Зараз між сезонами — відпочиваємо. Новий сезон скоро!',
    meniu_shcho_ty: '🌾 Меню: що ти вже ',
    zibrav: 'зібрав',
    zibrala: 'зібрала',
    meniu_zakryto: '🌾 Меню: закрито',
    pauza_do_zavtra: '😴 Пауза до завтра (',
    pauza_do_zavtra_2: '😴 Пауза до завтра увімкнена.',
    krystaly_teper_ne: '💎 Кристали тепер не міняються на гривні',
    tse_ne_tvoi: 'Це не твої інвестиції',
    poky_nichoho_zabyraty: 'Поки нічого забирати',
    hrn_na_balans: ' грн на баланс',
    zabrav: 'забрав',
    zabrala: 'забрала',
    dokhid_iz_zemli: ' дохід із землі: ',
    hrn_2: ' грн, ',
    zrobyv: 'зробив',
    zrobyla: 'зробила',
    use_o: ' усе о ',
    nahadaiu: 'Нагадаю ',
    nahadaiu_2: ': нагадаю ',
    vzhe_zibrano_nastupne: 'Вже зібрано, наступне ',
    tse_stare_nahaduvannia: 'Це старе нагадування, дивіться нове нижче',
    za_zbir: ' за збір',
    zarakhovano: '✅ Зараховано: +',
    dali: ' · далі ',
    cherez: ' — через ',
    dobre_do_zavtra: 'Добре, до завтра!',
    na_sohodni_vse: ': на сьогодні все'
  },
  pricesNag: {
    tsiny_na_auktsioni: '💹 Ціни на аукціоні старші за 3 дні',
    skan: ' (скан ',
    zroby_scan_v: '. Зроби Scan в аддоні й скинь мені файл history_….json — виплати, норми й автоферма перерахуються.'
  },
  onMedia: {
    hrn_na_kolesi: ' грн, на колесі фортуни ✅\nУсі цукерки: /candy',
    tsia_vzhe_ie: 'Ця вже є.',
    dodav_teper_dlia: '🎞 Додав! Тепер для кликів є ',
    hifka: 'гіфка',
    hifky: 'гіфки',
    hifok: 'гіфок',
    stikeriv: ' / стікерів.'
  },
  onMessage: {
    vy_vlasnyk_bota: 'Ви власник бота. Додайте мене в сімейний чат і напишіть там /bind. Налаштування: /menu',
    tsei_bot_uzhe: 'Цей бот уже має власника.',
    bot_u_hrupi: '🩺 Бот у групі: ',
    zrobit_administratorom: ' ⚠️ (зробіть адміністратором)',
    vymkneno: 'вимкнено ✅',
    uvimkneno_bot_bachyt: 'увімкнено (бот бачить звичайні повідомлення лише як адмін)',
    nhrupa: '\nГрупа: ',
    onovlennia_ne_vdalosia: '⚠️ Оновлення не вдалося: ',
    beta_poky_lyshe: 'Бета поки лише для власника ферми',
    spershu_pidkliuchy_zastosunok: 'Спершу підключи застосунок: /app',
    beta_budynochok_i: 'Бета: будиночок і пазли',
    nokrema_kopiia_fermy: '\nОкрема копія ферми з тестовим балансом. Усе, що робиш тут, не змінює справжню ферму й не пише в групу.',
    napyshit_adresu_storinky: '📱 Напишіть адресу сторінки застосунку: /app https://ваш-нік.github.io/farm/',
    zastosunok_pidkliucheno: 'Застосунок підключено!',
    n_nostannii_krok: '\n\nОстанній крок — у @BotFather:\n/mybots → ваш бот → Bot Settings → Configure Mini App → Enable Mini App і вставте цю адресу:\n\n<code>',
    pislia_tsoho_v: 'Після цього в меню групи з\'явиться кнопка «📱 Відкрити ферму», а тут, у приватному чаті, — кнопка «🌱 Ферма» біля поля вводу.',
    ne_znaiu: 'Не знаю «',
    krystaly: '💎 Кристали: ',
    nzminyty_gems_sashko: '\nЗмінити: /gems Сашко 45',
    hrupa_onovylas_do: '🔄 Група оновилась до супергрупи — бот перейшов разом з вами. Усе працює як раніше!',
    pryv_iazaty_chat: 'Прив\'язати чат може лише власник бота.',
    hotovo_kozhen_napyshit: 'Готово! Кожен напишіть /iam <ім\'я>, наприклад /iam Марія. Далі все через /menu.',
    napyshit_iam_im: 'Напишіть /iam <ім\'я>, наприклад /iam Марія',
    pryvit: 'Привіт, ',
    teper_zbory_rakhuvatymutsia: '! Тепер збори рахуватимуться на вас. Норма: ',
    hrn_na_den: ' грн на день.'
  }
};

// ---------------------------------------------------------------- settings (changed with buttons, see settingsPanel)
const DEFAULTS = {
  honorPrice: 0.042,   // gold for 1 honor point on the AH (27.11.2026)
  autoGold: 400,       // gold one autofarm run brings (1.12: 400)
  questPct: 50,        // the norm counts this share of all daily quests on all characters
  gemPerUah: 1,        // pay taken in crystals: 1 UAH = 1 💎 (3.12)
  bedCrop: 'tc',       // what grows in the seedbeds (see CROPS)
  bundles: 70,         // seed bundles planted in place of composters (one bundle per composter spot)
  bundleCrop: 'clover',// which bundle (see BUNDLES)
  bedTimer: 0,         // minutes between seedbed reminders; 0 = growth time of the crop
  plotTimer: 0,        // minutes between composter/bundle reminders; 0 = growth time
  snooze: 20,          // minutes for "Зараз не можу"
  dayStart: 10,        // reminders from 10:00 (the daily checklist comes then) ...
  dayEnd: 22,          // ... to 22:00; quiet at night (the day itself ends at midnight: summary at 23:59)
  norm: 40,            // fallback norm in UAH; a person's norm = share % of what the farm can give a day (farmMax)
  share: 20,           // share % of a new person
  overPct: 4, overMax: 10, // over the norm: +1 💎 for every overPct % of farmMax (≈10 UAH now), at most overMax 💎 a day
  dailyReward: 0,      // was UAH for the daily checklist; dailies pay crystals now (TASKS.daily)
  plots8: 11,          // how many plots of each size the farm owns (what fits on each: see PLOTS)
  plots16: 12,
  plots24: 2,
  plots28: 1,          // 28×28 lent by the guild: composters only
  neutral: 50,         // composters on neutral land between our plots: how many survive on average (others can steal them)
  nbundles: 0,         // bundles on neutral land (same crop as on the plots)
  uahPer1000: 15,      // UAH for 1000 gold (America; real FunPay sales, net of the 6% withdrawal)
  uahPer1000Asia: 14,  // UAH for 1000 gold on Asia (FunPay: ~5% cheaper)
  nagAfter: 10,        // minutes without any reaction to a reminder before the bot starts to nag (0 = never)
  nagEvery: 1,         // minutes between nag messages
  together: 20,        // seedbeds and composters/bundles due within this many minutes come as one reminder (0 = never)
  fundKeep: 40,        // 🏦 the farm fund (beta): % of its income it keeps in the treasury (the bank); the rest goes to shareholders
  fundLock: 30,        // days a lot of shares works before it can be sold back
  bankPct: 15,         // % of every harvest that goes to the farm bank (0-40); people see the rest as their reward
  shopDaily: 3,        // 🛒 how many of the unlocked items are on sale each day (they rotate)
  shopRise: 30,        // 🛒 +% to an item's price for each time this person bought it this week
  gemUah: 0.5,         // 💱 one crystal is worth this many UAH when exchanged (inventory)
  harvestGem: 1,       // 💎 for every harvest (any crop, any land)
  icePrice: 30,        // UAH the bank pays for one ice cream prize
  races: true,         // the bot starts races by itself
  invWage: 50,         // investor plots: % of a harvest to whoever harvests, the rest to the owners
  iplots: [],          // investor plots (see the investments section)
  taskGems: { daily: 2, dog: 1, quest: 5, neutral: 5, event: 2, restock: 5, flower: 1, alt: 25, gift: 1, nui: 1 },
  wowFirst: 15, wowRepeat: 10, // 🐉 WoW Forever: a dungeon the first time / again
  wowMaxLvl: 35,                // show dungeons that start at this level or lower // 💎 for the tasks in "Заробити кристали" (see TASKS)
  earlyHour: 12,       // 🌅 season: harvests before this hour give +1 💎
  raceMin: 2, raceMax: 4,  // a race lasts this many days (random in the range)
  restMin: 1, restMax: 2,  // days of break between races (random in the range)
  pet: { cap: 10, food: 1, feed: 25, pack: 10, packN: 12, cloth: 25, decay: 5, tickH: 6, min: 50, run: 5, anyChar: true }, // 🐾 pets: max Helper %, 💎 per meal / clothing item, satiety −% every 3 h, Helper works from this satiety %, −% satiety after a harvest in Daru; anyChar: don't ask which character, any harvest in Daru gets the find (the per-character costume check is kept, just off)
  chars: [{ name: 'Oleksa', pct: 14, daru: true }, { name: 'Tetan', pct: 0, daru: true }, { name: 'Maria', pct: 0, daru: true }], // game characters: Daru costume Farming Gain %, has the Daru Transformation skill; srv 'am' | 'asia', gs gear score, auto runs the autofarm, uid who plays it
};
const CROPS = {
  narcissus: { label: 'Narcissus', min: 30, plan: ['Narcissus'] },
  clover: { label: 'Clover', min: 30, plan: ['Clover'] },
  corn: { label: 'Corn', min: 60, plan: ['Corn'] },
  mr: { label: 'Mint / Rosemary', min: 90, plan: ['Mint', 'Rosemary'] }, // Grand: sold raw, only Rare is worth refining
  azalea: { label: 'Azalea', min: 10, plan: ['Azalea'] },
  chili: { label: 'Chili Pepper', min: 240, plan: ['Chili Pepper'], rare: true }, // sold raw
  tc: { label: 'Cactus / Turmeric', min: 120, plan: ['Turmeric', 'Cactus'],
    refine: { Turmeric: 'Ground Spices', Cactus: 'Dried Flowers' } },
  // one crop at a time (Today cards, «Маршрут дня»); not offered as the seedbed setting
  mint: { label: 'Mint', min: 90, plan: ['Mint'], grand: true, one: true },
  rosemary: { label: 'Rosemary', min: 90, plan: ['Rosemary'], grand: true, one: true },
  cactus: { label: 'Cactus', min: 120, plan: ['Cactus'], refine: { Cactus: 'Dried Flowers' }, one: true },
  turmeric: { label: 'Turmeric', min: 120, plan: ['Turmeric'], refine: { Turmeric: 'Ground Spices' }, one: true },
};
const COMPOSTER_MIN = 90; // a composter is ready in 1.5 h
// Seed bundles: 10 seeds + 5 Bait Worm (the 5th comes back) -> 24 crops; min = how long it really grows on our land.
const BUNDLES = {
  clover: { label: 'Clover', min: 90, crops: ['Clover'] },
  narcissus: { label: 'Narcissus', min: 170, crops: ['Narcissus'] },
  rose: { label: 'Rose', min: 170, crops: ['Rose'] },
  corn: { label: 'Corn', min: 180, crops: ['Corn'] },
};
// What fits on one plot (houses: 16×16 and 24×24 with a house) and what it costs to buy, in gold.
const PLOTS = {
  plots8:  { label: '8×8', beds: 0, bundles: 4, comps: 4, price: 0 },
  plots16: { label: '16×16 з будинком', beds: 2, bundles: 4, comps: 6, price: 30000 },
  plots24: { label: '24×24 з будинком', beds: 3, bundles: 20, comps: 30, price: 70000 },
  plots28: { label: '28×28 гільдії', beds: 0, bundles: 0, comps: 65, price: 0 }, // not ours: no value in the farm price
};
// Market prices in gold per item, NA, average of the 3-day and 14-day price (scan 02.12.2026). Update now and then.
const PRICES = {
  date: '02.12.2026',
  Narcissus: 0.1234, Rose: 0.13, Clover: 0.127, Corn: 0.1335, Mint: 0.2779, Rosemary: 0.2415, Azalea: 0.117, 'Chili Pepper': 0.2547, Cactus: 0.1826, Turmeric: 0.2075,
  'Ground Spices': 0.0625, 'Dried Flowers': 0.0574, 'Bait Worm': 0.0863, Beef: 0.1012, Pelt: 0.1537,
};
const PRICES0 = Object.assign({}, PRICES); // the prices in the code; a scan sent to the bot (st.prices) overrides them
const PRICE_CAP = { Mint: 0.30, Rosemary: 0.30 }; // 9.12 Сашко: the farm never counts these above 30 silver, whatever the auction says
function pricesApply(st) { Object.keys(PRICES0).forEach(function (k) { PRICES[k] = PRICES0[k]; }); const P = st.prices; if (P && P.p) { Object.keys(P.p).forEach(function (k) { if (k in PRICES0 && P.p[k] > 0) PRICES[k] = P.p[k]; }); PRICES.date = P.date; }
  Object.keys(PRICE_CAP).forEach(function (k) { if (PRICES[k] > PRICE_CAP[k]) PRICES[k] = PRICE_CAP[k]; }); }
// 💹 the owner sends the addon's scan (history_*.json) to the bot: the price of each item we use = the mean of its 3-day and 14-day price
function pricesFromScan(st, doc) {
  const f = tg('getFile', { file_id: doc.file_id }); if (!f.ok) return '⚠️ Не вдалося взяти файл';
  if (!TG_TOKEN) TG_TOKEN = props().getProperty('BOT_TOKEN');
  const res = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + TG_TOKEN + '/' + f.result.file_path, { muteHttpExceptions: true });
  let d; try { d = JSON.parse(res.getContentText()); } catch (e) { return '⚠️ Це не схоже на скан аукціону (history_….json)'; }
  if (d && d.trust) return trImport(st, d.trust); // 🏦 a private fund file: units, assets, income, the calendar
  const items = Array.isArray(d.items) ? d.items : null; if (!items) return '⚠️ У файлі немає цін (items)';
  const p = {}, old = Object.assign({}, PRICES);
  const med = function (L) { L = L.slice().sort(function (a, b) { return a - b; }); const m = L.length >> 1; return L.length % 2 ? L[m] : (L[m - 1] + L[m]) / 2; };
  items.forEach(function (x) { const k = x.name; if (!(k in PRICES0) || k === 'date') return; const D = (x.history || []).map(function (h) { return h.daily_avg; }).filter(function (v) { return v > 0; });
    if (!D.length) return; p[k] = Math.round((med(D.slice(-14)) + med(D.slice(-3))) / 2) / 10000; }); // 9.12: the median day of 14 and of the last 3, halved — one odd day doesn't move it
  if (!Object.keys(p).length) return '⚠️ У скані немає жодного нашого товару';
  const when = String(d.finished || '').slice(0, 10) || dayKey(Date.now(), st.cfg);
  st.prices = { date: when.split('-').reverse().join('.'), at: Date.now(), p: Object.assign({}, (st.prices || {}).p || {}, p) }; pricesApply(st); // a Scan skips items younger than 3 days: they keep their last prices
  const ch = Object.keys(p).map(function (k) { const a = old[k] || 0, b2 = PRICES[k], pc = a ? Math.round((b2 - a) / a * 100) : 0; return { k: k, a: a, b: b2, pc: pc }; }).filter(function (x) { return Math.abs(x.pc) >= 3 || (PRICE_CAP[x.k] && p[x.k] > PRICE_CAP[x.k]); }).sort(function (x, y) { return Math.abs(y.pc) - Math.abs(x.pc); });
  return '💹 ' + b('Ціни оновлено') + ' (скан ' + st.prices.date + ', ' + Object.keys(p).length + ' товарів)' + (ch.length ? '\n' + ch.slice(0, 12).map(function (x) { return (x.pc > 0 ? '📈 ' : '📉 ') + x.k + ': ' + x.a + ' → ' + x.b + ' (' + (x.pc > 0 ? '+' : '') + x.pc + '%)' + (PRICE_CAP[x.k] && p[x.k] > PRICE_CAP[x.k] ? ' · стеля, на аукціоні ' + p[x.k] : ''); }).join('\n') : '\nПомітних змін немає') + '\n\nВиплати за збори, норми й автоферма вже рахуються за новими цінами.';
}
// 🐃 the autofarm (farmhand) of a character: what one load brings, by its settings (capacity, bonus harvest, labor discount, what it grows)
const FH_LOAD = { narc: { label: '🌼 Нарциси' }, buff: { label: '🐃 Буйволи' } };
function autoCalc(c, name, ld) {
  const ch = charOf(c, name) || {}, cap = +ch.fcap || 1200, bon = (+ch.fbon || 0) / 100, disc = (+ch.fdisc || 0) / 100, load = FH_LOAD[ld] ? ld : FH_LOAD[ch.fload] ? ch.fload : 'narc';
  if (load === 'buff') { const n = Math.floor(cap / 10); return { load: load, n: n, gold: Math.round(n * (15 * PRICES.Beef + 51 * PRICES.Pelt) * (1 + bon) * AH_KEEP - n * 3.75), labor: Math.round(n * 20 * (1 - disc)), vigor: Math.round(n * 10 * (1 - disc)) }; }
  return { load: load, n: cap, gold: Math.round(cap * 3 * PRICES.Narcissus * (1 + bon) * AH_KEEP - cap * COSTS.basicSeed), labor: Math.round(cap * (1 - disc)), vigor: Math.round(cap * (1 - disc)) };
}
function autoMaxUah(c) { const L = (c.chars || []).filter(function (ch) { return ch.srv !== 'wow' && ch.auto !== false; }); return L.length ? Math.max.apply(null, L.map(function (ch) { return money(goldUah(c, Math.max(autoGoldOf(c, ch.name, 'narc'), autoGoldOf(c, ch.name, 'buff')), ch.srv)); })) : money(goldUah(c, c.autoGold)); }
function autoGoldOf(c, name, ld) { return name && charOf(c, name) ? autoCalc(c, name, ld).gold : c.autoGold; }
const COSTS = { basicSeed: 0.0375, grandSeed: 0.045, rareSeed: 0.09, composter: 0.12, badge: 0.0124 }; // gold; badge = Vocation Badge
const AH_KEEP = 0.95; // the auction house keeps 5%
// One harvest of one unit: gold after costs, and labor. Seedbed: 50 seeds -> 140 crops (Cactus/Turmeric x4.5 refined).
function bedHarvest(cfg) {
  if (cfg.bedCrop === 'tc') {
    const refined = (PRICES['Ground Spices'] + PRICES['Dried Flowers']) / 2;
    return { gold: 630 * refined * AH_KEEP - 50 * COSTS.rareSeed + 36 * COSTS.badge, labor: 132 };
  }
  const C = bedCrop(cfg);
  if (C.refine && C.one) return { gold: 630 * PRICES[C.refine[C.plan[0]]] * AH_KEEP - 50 * COSTS.rareSeed + 36 * COSTS.badge, labor: 132 };
  if (C.grand) return { gold: 140 * PRICES[C.label] * AH_KEEP - 50 * COSTS.grandSeed + 12 * COSTS.badge, labor: 60 };
  if (cfg.bedCrop === 'mr') { // Grand, sold raw; the two crops take turns, so the average price
    return { gold: 140 * (PRICES.Mint + PRICES.Rosemary) / 2 * AH_KEEP - 50 * COSTS.grandSeed + 12 * COSTS.badge, labor: 60 };
  }
  const price = PRICES[bedCrop(cfg).label];
  return { gold: 140 * price * AH_KEEP - 50 * (bedCrop(cfg).rare ? COSTS.rareSeed : COSTS.basicSeed) + 12 * COSTS.badge, labor: bedCrop(cfg).rare ? 90 : 30 }; // a rare seedbed takes 90 labor to harvest (7.12)
}
function bundleHarvest(cfg) { // one bundle: 24 crops, 10 seeds + 4 Bait Worm (the 5th comes back), 12 badges
  const B = bundleCrop(cfg), crop = B.crops.reduce(function (a, n) { return a + PRICES[n]; }, 0) / B.crops.length;
  return { gold: 24 * crop * AH_KEEP - 10 * COSTS.basicSeed - 4 * PRICES['Bait Worm'] + 12 * COSTS.badge, labor: 7 };
}
function composterHarvest() { return { gold: 50 * PRICES['Bait Worm'] * AH_KEEP - COSTS.composter, labor: 9 }; } // 50 Bait Worm

// Nag messages: one at random every nagEvery minutes until someone presses "Я ТУТ!". {name} = someone behind on the norm.
const NAGS = [
  '🐔 Курочки вже голодні! Хто піде на ферму?',
  '🌱 Грядки плачуть: «Нас забули!» 😢',
  '🪱 Черв\'ячки зібрали збори й вимагають, щоб їх нарешті забрали!',
  '🚜 Трактор завівся сам. Він натякає…',
  '🐮 Корова питає: «Мууу, а де фермери?»',
  '⏰ Тік-так! Врожай не чекатиме вічно!',
  '🥕 Морквина вже сама вилізла з грядки й стукає у вікно!',
  '💰 Гроші лежать на грядці. Просто лежать. Чекають на тебе.',
  '🦗 Цвіркуни вже співають пісню «Ніхто не прийшов»…',
  '🌵 Кактус образився. Колюче образився.',
  '🐝 Бджілки доповідають: фермерів не виявлено!',
  '📣 Увага-увага! Розшукуються фермери! Винагорода — гривні!',
  '🐷 Свинка вже намалювала плакат «ЗБЕРІТЬ НАС!»',
  '🌻 Соняшник повернувся до чату й чекає.',
  '🍄 Тут уже гриби почали рости від очікування!',
  '🐌 Навіть равлик зібрав би швидше! 🐌💨',
  '🎺 Ту-ру-ру! Фермерський оркестр кличе на роботу!',
  '🦊 Лисичка вже придивляється до врожаю… Поспіши!',
  '🧺 Кошик для врожаю порожній і сумний.',
  '🐸 Жабка квакає: «Ква-ква, де фермери?»',
  '🏆 Хто перший натисне — той сьогодні найкращий фермер!',
  '🦄 Навіть єдиноріг прилетів допомагати. А ти де?',
  '🐓 Півень кукурікає вже вдесяте! КУ-КУ-РІ-КУ!',
  '🤖 Біп-буп. Фермер-бот засмучений. Біп.',
  '🚀 Врожай готовий до запуску! Потрібен пілот-фермер!',
  '🐶 Песик приніс тапочки й чекає, поки ти збереш врожай!',
  '📣 {name}, ферма кличе! Чуєш? ФЕРМА. КЛИЧЕ.',
  '🥺 {name}, грядки дивляться на тебе отакими очима: 🥺',
  '🎁 {name}, там гроші за збір! Справжні гривні!',
  '🐢 {name}, навіть черепаха вже двічі збігала на ферму!',
];
const NAG_BUTTON = { inline_keyboard: [[{ text: '🙋 Я ТУТ! ЗАРАЗ ЗРОБЛЮ!', callback_data: 'here', style: 'primary' }]] };
const DAILY = [
  '📅 Забрати нагороду в календарі',
  '🫘 Забрати боб (Vigor) з ринку (клавіша N)',
  '🛍 Перевірити магазин Манашторму',
  '⚡ Витратити зелену енергію на переробку (якщо за ніч набралась)',
];
const CHARACTERS = 3;
// male names that end like female ones, for "зібрав / зібрала"
const MALE_A = ['микола', 'ілля', 'сава', 'кузьма', 'лука', 'фома', 'нікіта', 'савва'];

function bedCrop(cfg) { return CROPS[cfg.bedCrop] || CROPS.tc; }
function bundleCrop(cfg) { return BUNDLES[cfg.bundleCrop] || BUNDLES.clover; }
// What grows on the plots: composters, bundles or both. They are harvested together, when the slower one is ready.
function plotType(cfg) {
  const f = farmCalc(cfg), B = bundleCrop(cfg), hasB = f.bundles > 0, hasC = f.comps + f.neutral > 0;
  const todoC = 'зберіть черв\'яків і закладіть компостери', todoB = 'зберіть і посадіть бандли ' + B.label;
  const cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  if (hasB && hasC) return { label: 'Компостери й бандли', icon: '🪱📦', min: Math.max(COMPOSTER_MIN, B.min), todo: cap(todoC) + '; ' + todoB };
  if (hasB) return { label: 'Бандли ' + B.label, icon: '📦', min: B.min, todo: cap(todoB) };
  return { label: 'Компостери', icon: '🪱', min: COMPOSTER_MIN, todo: cap(todoC) };
}
// the two land timers: everything that differs between them
const KINDS = {
  beds: {
    title: function (c) { return '🌱 Грядки'; },
    cycle: function (c) { return c.bedTimer > 0 ? c.bedTimer : bedCrop(c).min; },
    full: function (c) { return toUah(farmCalc(c).oneBeds, c); },     // the real value of one harvest
    reward: function (c) { return money(payOf(KINDS.beds.full(c), c) + investFull(c, 'beds') * c.invWage / 100); }, // founder land minus the bank + the wage part of investor plots
    todo: function (c, k) {
      const p = bedCrop(c).plan, plant = p[(k - 1) % p.length], ref = bedCrop(c).refine && bedCrop(c).refine[plant];
      return 'Зберіть і посадіть: ' + plant + (ref ? ' (потім переробити в ' + ref + ')' : '');
    },
  },
  plots: {
    title: function (c) { return plotType(c).icon + ' ' + plotType(c).label; },
    cycle: function (c) { return c.plotTimer > 0 ? c.plotTimer : plotType(c).min; },
    full: function (c) { return toUah(farmCalc(c).onePlots, c); },
    reward: function (c) { return money(payOf(KINDS.plots.full(c), c) + investFull(c, 'plots') * c.invWage / 100); },
    todo: function (c) { return plotType(c).todo; },
  },
};

// ---------------------------------------------------------------- Ukrainian words
function plural(n, forms) { // forms for 1, 2-4, 5+
  if (n % 1) return forms[1];
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  return b === 1 ? forms[0] : b >= 2 && b <= 4 ? forms[1] : forms[2];
}
function times(n) { return n + ' ' + plural(n, ['раз', 'рази', 'разів']); }
function uahWords(n) { return b(money(n) + ' ' + plural(money(n), ['гривню', 'гривні', 'гривень'])); }
function minutesWords(n) { return n + ' ' + plural(n, ['хвилину', 'хвилини', 'хвилин']); }
function dur(min) { const h = Math.floor(min / 60), m = min % 60; return (h ? h + ' год' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' хв' : ''); }
function money(uah) { return Math.round(uah * 100) / 100; }
function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function b(t) { return '<b>' + esc(t) + '</b>'; }  // money is bold in every message
function grn(n) { return b(money(n) + ' грн'); }
// A received message back to HTML, keeping its bold parts, so an edit can append to it without losing them.
function toHtml(msg) {
  const text = msg.text || '', marks = (msg.entities || []).filter(function (e) { return e.type === 'bold'; });
  let out = '', pos = 0;
  marks.sort(function (x, y) { return x.offset - y.offset; }).forEach(function (e) {
    if (e.offset < pos) return;
    out += esc(text.slice(pos, e.offset)) + '<b>' + esc(text.substr(e.offset, e.length)) + '</b>';
    pos = e.offset + e.length;
  });
  return out + esc(text.slice(pos));
}
function isFemale(name) { const n = String(name).toLowerCase().trim(); return /[ая]$/.test(n) && MALE_A.indexOf(n) < 0; }
function verb(p, male, female) { return p && p.female ? female : male; }

// ---------------------------------------------------------------- storage
function props() { return PropertiesService.getScriptProperties(); }
// Script Properties hold at most 9 KB per value, so the state is stored in pieces: STATE_N = count, STATE_0…
// 🧪 SANDBOX: the owner's beta copy of the farm (BETA_* properties). Nothing reaches Telegram, no triggers are made.
let SANDBOX = false;
function betaMode(v) { SANDBOX = !!v; } // tests
// 📅 FEATURE RELEASES (CLAUDE.md «Releases»): a kid-facing feature ships dark and turns on by itself on its day (Kyiv).
// on: 'YYYY-MM-DD', or '' = hidden, no date yet. ann: the in-game teaser by days left (only the days listed are shown).
// Changelog entries with "f": key stay hidden until the feature is on. The beta sees everything.
const FEATURES = {
  pzdeal: { on: '2026-12-21', ann: {} }, // 🧩 puzzles can be traded in deals (Maria's idea, 21.12)
  pzdrag: { on: '2026-12-19', ann: { // 🧩 drag puzzle pieces yourself + curtains, picture, toy shelf
    3: 'Скоро оновлення! Залишилось всього 3 дні!',
    2: 'Нова розвага вже скоро! Всього 2 дні!\nНакопичуй пазли, бо скоро вони тобі знадобляться🫵😉',
    1: 'Завтра!!! Можливість розставляти пазли самій та купа нових меблів чекають на тебе вже з наступного ранку!' } },
  advent: { on: '2026-12-16', ann: { // 🗓 the advent calendar (the beta: every window opens without a key)
    1: 'Завтра!!! У будці з’явиться чарівний календар: щодня нове віконце, а за ним — подарунок 🎁' } }
};
function featOn(k) { const f = FEATURES[k]; return SANDBOX || !!(f && f.on && dayKey(Date.now()) >= f.on); }
function featView() { const d = dayKey(Date.now()), on = {}; let ann = null;
  Object.keys(FEATURES).forEach(function (k) { const f = FEATURES[k]; on[k] = featOn(k); if (!f.on || f.on <= d || !f.ann) return;
    const left = Math.round((Date.parse(f.on + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 86400000);
    if (f.ann[left] && (!ann || left < ann.left)) ann = { key: k, left: left, text: f.ann[left] }; });
  if (Object.keys(FEATURES).some(function (k) { return FEATURES[k].on === d; })) ann = null; // a release day belongs to that feature: no teaser of the next one
  return { on: on, ann: ann }; }
function stateKey() { return SANDBOX ? 'BETA' : 'STATE'; }
// ⚡ 7.12 storage v2: every top-level key of the state is stored on its own (K.<key>.0, K.<key>.1…, index in K_I), and the
// action history in small buckets of HIST_B entries (K.hist~<n>.0). A save writes only what changed since the load —
// before, every request (even just opening the app) rewrote the whole ~120 KB.
const ST_CH = 2500, HIST_B = 4; // 2500 chars ≤ 9 KB even if every char takes 3 bytes
let ST_OLD = {}; // stateKey -> { name: the stored string } as loaded / last saved
function stNames(st) { // the state as named strings
  const out = {};
  Object.keys(st).forEach(function (k) { if (st[k] === undefined) return;
    if (k === 'hist' && Array.isArray(st.hist)) { const B = {}; st.hist.forEach(function (e) { const n = Math.floor((+e.id || 0) / HIST_B); (B[n] = B[n] || []).push(e); });
      Object.keys(B).forEach(function (n) { out['hist~' + n] = JSON.stringify(B[n]); }); return; }
    out[k] = JSON.stringify(st[k]); });
  return out;
}
function stRead(all, K) { // -> { names: {name: string}, json: the whole state as a JSON string } or null
  if (all[K + '_V'] === '2') {
    const I = JSON.parse(all[K + '_I'] || '{}'), names = {};
    Object.keys(I).forEach(function (nm) { let v = ''; for (let i = 0; i < I[nm]; i++) v += all[K + '.' + nm + '.' + i] || ''; names[nm] = v; });
    const parts = [], hist = []; Object.keys(names).forEach(function (nm) { if (nm.indexOf('hist~') === 0) hist.push([+nm.slice(5), names[nm]]); else parts.push(JSON.stringify(nm) + ':' + names[nm]); });
    if (hist.length) parts.push('"hist":[' + hist.sort(function (a, b) { return a[0] - b[0]; }).map(function (h) { return h[1].slice(1, -1); }).filter(Boolean).join(',') + ']');
    return { names: names, json: '{' + parts.join(',') + '}' };
  }
  const n = +(all[K + '_N'] || 0); if (!n) return all[K] ? { names: null, json: all[K] } : null;
  let s = ''; for (let i = 0; i < n; i++) s += all[K + '_' + i] || ''; return { names: null, json: s };
}
function readState() {
  const all = props().getProperties(), K = stateKey(), r = stRead(all, K);
  if (!r) { ST_OLD[K] = null; if (SANDBOX) return betaSeed(all); return ''; }
  ST_OLD[K] = r.names; return r.json;
}
function stClear(K) { const p = props(), all = p.getProperties(); Object.keys(all).forEach(function (k) { if (k === K || k.indexOf(K + '_') === 0 || k.indexOf(K + '.') === 0) p.deleteProperty(k); }); ST_OLD[K] = null; }
function betaSeed(all) { // the first beta run: a light copy of the real farm (no logs, no messages)
  const r0 = stRead(all, 'STATE'), s = r0 ? r0.json : '{}';
  const st = JSON.parse(s || '{}');
  ['msgs', 'eph', 'gemLog', 'dayLog', 'trackSnap', 'contestLog', 'normLog', 'pend', 'trades', 'gifs'].forEach(function (k) { delete st[k]; });
  Object.keys(st.stats || {}).filter(function (k) { return k[0] === 'd'; }).sort().slice(0, -14).forEach(function (k) { delete st.stats[k]; });
  st.timers = {}; st.beta = true;
  return JSON.stringify(st);
}
function loadState() {
  const s = readState();
  const st = s ? JSON.parse(s) : {}; LED_PEND = {}; LED_GVAL = {}; LED_GL = null;
  st.cfg = Object.assign({}, DEFAULTS, st.cfg || {});
  REF_OVR = st.cfg.ref || null; pricesApply(st);
  if (!st.cfg.mig16 && st.cfg.plots16 === 10) st.cfg.plots16 = 12; // bought 2 more 16×16 on 9.11
  st.cfg.mig16 = true;
  if (st.cfg.taskGems.daily === undefined) st.cfg.taskGems = Object.assign({ daily: 5 }, st.cfg.taskGems); // dailies moved to crystals
  if (st.cfg.taskGems.dog === undefined) st.cfg.taskGems = Object.assign({}, st.cfg.taskGems, { dog: 1 });
  st.cfg.dailyReward = 0; // dailies pay crystals now, not hryvnias
  st.stats = st.stats || {};      // 'd:YYYY-MM-DD' / 'w:<monday>' / 'm:YYYY-MM' -> { uid: { n, uah } }
  st.count = st.count || {};      // 'YYYY-MM-DD' -> { beds: n, plots: n } harvests of each kind today
  st.timers = st.timers || {};    // kind -> { id, due }
  st.payouts = st.payouts || [];  // last payouts: { uid, uah, at }
  st.balance = st.balance || {};  // uid -> UAH ready to get
  st.people = st.people || {};    // uid -> { name, female, norm }
  st.bank = st.bank || 0;         // UAH in the farm bank (pays for race prizes)
  st.trades = st.trades || [];     // 🔁 deals between people (see TRADE)
  st.inv = st.inv || {};          // uid -> { ice, vac: [UAH...], cash, gift: [hidden prizes] }
  st.vacation = st.vacation || {};// 'YYYY-MM-DD' -> { uid: true } people on a paid day off
  st.streak = st.streak || {};    // uid -> { n, last, best } days in a row with the norm done
  st.normLog = st.normLog || {};  // 'YYYY-MM-DD' -> { uid: 1 done / 0 not / 2 frozen }
  st.ach = st.ach || {};          // uid -> { achievement id: 'YYYY-MM-DD' }
  st.raceWins = st.raceWins || {};// uid -> races won
  st.gemLog = st.gemLog || {};    // 'YYYY-MM-DD' -> { uid: { bonus: 💎 over the norm, tasks: { id: 💎 } } }
  st.cfg.taskGems = Object.assign({}, DEFAULTS.taskGems, st.cfg.taskGems || {});
  st.cfg.pet = Object.assign({}, DEFAULTS.pet, st.cfg.pet || {});
  st.cfg.chars = (st.cfg.chars || DEFAULTS.chars).map(function (c) { return Object.assign({}, c); });
  st.cfg.ctasks = st.cfg.ctasks || []; CT_ST = st;
  st.pets = st.pets || {};          // uid -> pet (see PETS)
  if (st.offer) { st.offerSeq = (st.offerSeq || 0) + 1; st.offers = (st.offers || []).concat([Object.assign({ id: 'o' + st.offerSeq }, st.offer)]); if (st.msgs && st.msgs.offer) { st.msgs['offer:o' + st.offerSeq] = st.msgs.offer; delete st.msgs.offer; } delete st.offer; }
  st.offers = st.offers || [];      // open fundraisings for new investor plots (several at once)
  if (!st.cfg.normUah) { // 17.11: the norm was harvests a day; now it is UAH a day, set from each person's usual day
    Object.keys(st.people).forEach(function (id) {
      const days = Object.keys(st.stats).filter(function (k) { return /^d:/.test(k); }).sort().slice(-7)
        .map(function (k) { const r = st.stats[k][id]; return r ? r.g || r.uah : 0; }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
      const med = days.length ? days[Math.floor((days.length - 1) / 2)] : 0;
      st.people[id].norm = med ? Math.max(20, Math.round(med * 0.9 / 5) * 5) : 40;
    });
    st.cfg.norm = 40; st.cfg.normUah = true;
  }
  if (!st.cfg.chars1130) { // 30.11: characters know their server, gear score, autofarm and who plays them
    st.cfg.chars.forEach(function (c) { c.srv = c.srv || 'am'; if (c.gs === undefined) c.gs = 8000; if (c.auto === undefined) c.auto = true; });
    Object.keys(st.people).forEach(function (id) { const n = myChar(st, id), c = st.cfg.chars.filter(function (x) { return x.name === n; })[0]; if (c && !c.uid && String(id) !== String(st.owner)) c.uid = String(id); });
    st.cfg.chars.forEach(function (c) { if (!c.uid && st.owner) c.uid = String(st.owner); });
    st.cfg.chars1130 = true;
  }
  if (!st.cfg.fixExtra1130) { // 30.11: tasks done less often than once a day (WoW transmutation) went to the balance only — put them in the stats as "outside the norm"
    (st.cfg.ctasks || []).forEach(function (ct) {
      if (ctInNorm(ct)) return;
      const m = (st.clast || {})[ct.id] || {};
      Object.keys(m).forEach(function (ch) {
        const at = m[ch], day = dayKey(at, st.cfg), c = charOf(st.cfg, ch), uid = String((c && c.uid) || st.owner), g = ((st.gemLog || {})[day] || {})[uid] || {}, gem = !!((g.tasks || {})['c_' + ct.id]);
        ['d:' + day, 'w:' + weekKey(day), 'm:' + monthKey(at)].forEach(function (key) {
          const b = st.stats[key] = st.stats[key] || {}, r = b[uid] = b[uid] || { n: 0, uah: 0 };
          if (r.g === undefined) r.g = r.uah; r.x = money((r.x || 0) + ct.uah); if (!gem) r.uah = money(r.uah + ct.uah);
          const G = r.gm = r.gm || {}, gg = G[ct.game || 'wow'] = G[ct.game || 'wow'] || {}; gg['c_' + ct.id] = money((gg['c_' + ct.id] || 0) + ct.uah);
        });
      });
    });
    st.cfg.fixExtra1130 = true;
  }
  if (!st.cfg.pai1208 && st.cfg.iplots1208 && FUND_ON(st)) { const B = money(st.bank || 0); st.cfg.fundKeep = 0; st.cfg.pai1208 = true; // 8.12: no treasury — what it held goes to the паї owners
    if (B > 0) { const F = fundOf(st), tot = fundTotal(st); st.invWallet = st.invWallet || {}; Object.keys(F.lots).forEach(function (id) { const a = money(B * fundShares(st, id) / (tot || 1)); if (a > 0) { st.invWallet[id] = money((st.invWallet[id] || 0) + a); led(st, 'bank', 'wal:' + id, a, 'split'); } }); st.bank = 0; } }
  if (!st.cfg.iplots1208) { // 8.12: one fund, one tax. The old investor plots become ordinary farm land (their shares are already in the fund);
    const c = st.cfg; (c.iplots || []).forEach(function (p) { if (PLOTS[p.type]) c[p.type] = (c[p.type] || 0) + 1; }); c.iplots = [];
    (st.offers || []).forEach(function (o) { Object.keys(o.pledges || {}).forEach(function (id) { const v = money(o.pledges[id] || 0); if (v > 0) { st.balance[id] = money((st.balance[id] || 0) + v); led(st, 'pl:' + id, 'bal:' + id, v, 'back'); } }); }); // open fundraisings: the money goes back
    st.offers = []; c.iplots1208 = true; }
  if (!st.cfg.ref1208 && !SANDBOX) { st.cfg.ref = Object.assign({}, st.cfg.ref || {}, { bedCrop: 'narcissus' }); st.cfg.ref1208 = true; REF_OVR = st.cfg.ref; } // 8.12: the reference day plants what pays best per labor
  if (!st.cfg.fee1207 && !SANDBOX) { st.cfg.bankPct = 25; st.cfg.fee1207 = true; } // 7.12: the owner's 25% tax
  if (!st.cfg.noBeta1201 && !SANDBOX) { // 1.12: the beta copy is dropped — free its properties
    try { stClear('BETA'); } catch (e) {}
    st.cfg.noBeta1201 = true;
  }
  if (!st.cfg.shelf2112) { // 21.12: the festive shelf moved from its own slot to looks w1/w2 of the toy shelf (shown one, if any, goes on)
    Object.keys(st.house || {}).forEach(function (u) { const h = st.house[u]; if (!h || !h.open) return; h.own = h.own || {};
      ['v1', 'v2'].forEach(function (v, n) { if (h.own['pet:shelf:' + v] || h.open['pet:shelf'] === v) h.own['pet:wshelf:w' + (n + 1)] = 1; delete h.own['pet:shelf:' + v]; });
      const on = h.open['pet:shelf']; delete h.open['pet:shelf'];
      if (on) { h.open['pet:wshelf'] = on === 'v2' ? 'w2' : 'w1'; h.pos = h.pos || {}; const p = h.pos['pet:shelf'] || { x: 13, y: 31 }; if (!h.pos['pet:wshelf']) h.pos['pet:wshelf'] = { x: p.x + 2.75, y: p.y + 6 }; }
      if (h.pos) delete h.pos['pet:shelf']; });
    st.cfg.shelf2112 = true;
  }
  if (!st.cfg.xbone2012) { // 20.12: the festive bone moved from its own wall slot to a look of the roof bone
    Object.keys(st.house || {}).forEach(function (u) { const h = st.house[u]; if (!h || !h.open) return;
      const had = h.open['pet:xbone'] || (h.own || {})['pet:xbone:v1']; delete h.open['pet:xbone']; if (h.own) delete h.own['pet:xbone:v1']; if (h.pos) delete h.pos['pet:xbone'];
      if (had) { h.own = h.own || {}; h.own['pet:bone:w1'] = 1; h.open['pet:bone'] = 'w1'; } });
    st.cfg.xbone2012 = true;
  }
  if (!st.cfg.bw1201) { // 1.12: black & white colours removed — back to natural, bought ones refunded (15 💎 each)
    Object.keys(st.house || {}).forEach(function (u) { const h = st.house[u]; if (!h || !h.open) return; let back = 0;
      Object.keys(h.own || {}).forEach(function (k) { if (/^pet:(walls|roof|floor|frames|bone):v1[01]$/.test(k)) { back += 15; delete h.own[k]; } });
      ['walls', 'roof', 'floor', 'frames', 'bone'].forEach(function (z) { const k = 'pet:' + z; if (h.open[k] === 'v10' || h.open[k] === 'v11') h.open[k] = 'v1'; });
      if (back && st.people[u]) inv(st, u).gems = money(inv(st, u).gems + back); });
    st.cfg.bw1201 = true;
  }
  if (!st.cfg.task1203) { // 3.12: tasks that bring the farm no money — halved with 1 UAH = 1 💎
    Object.assign(st.cfg.taskGems, { daily: 2, restock: 5, alt: 25, flower: 1, event: 2 }); st.cfg.wowFirst = 15; st.cfg.wowRepeat = 10; st.cfg.task1203 = true; }
  if (!st.cfg.eco1203) { // 3.12 economy: 1 💎 per 1 UAH of pay; cheaper looks and boosts; the day's goods −30%; boost prices start over
    st.cfg.gemPerUah = 1; const sp = st.cfg.shopPrices || {}; Object.keys(sp).forEach(function (k) { sp[k] = Math.round(sp[k] * 0.7); }); st.bpx = {}; st.cfg.eco1203 = true; }
  if (!st.cfg.gem1203) { st.cfg.harvestGem = 0; st.cfg.overMax = 0; st.cfg.gem1203 = true; } // 3.12: no more small bonus 💎 for a harvest / over the norm / the norm
  if (!st.cfg.pal1201) { // 1.12: one palette for walls/roof/floor/frames — paid colours back to natural, bought colours refunded (15 💎 each)
    Object.keys(st.house || {}).forEach(function (u) { const h = st.house[u]; if (!h || !h.open) return; let back = 0;
      Object.keys(h.own || {}).forEach(function (k) { if (/^pet:(walls|roof|floor|frames):/.test(k)) { back += 15; delete h.own[k]; } });
      ['walls', 'roof', 'floor', 'frames'].forEach(function (z) { const k = 'pet:' + z; if (h.open[k] && h.open[k] !== 'v1' && h.open[k] !== 'v7') h.open[k] = 'v1'; });
      if (back && st.people[u]) { inv(st, u).gems = money(inv(st, u).gems + back); try { say(Number(u), MSG.loadState.my_onovyly_kolory + back + MSG.loadState.obery_novi_v); } catch (e) {} } });
    st.cfg.pal1201 = true;
  }
  if (!st.cfg.pet1201) { // 1.12: new pet levels (walks/paws), new hunger and the clothes tree — every pet starts as a tiny puppy, with 10 cans of food
    Object.keys(st.pets || {}).forEach(function (u) { const pe = st.pets[u]; if (!pe) return; pe.lvl = 1; pe.laps = 0; pe.lapsAll = 0; pe.tree = {}; pe.gear = {}; pe.fed = 100; pe.fedAt = Date.now(); delete pe.find; delete pe.miss; inv(st, u).food = (inv(st, u).food || 0) + 10; });
    st.cfg.pet1201 = true;
  }
  if (!st.cfg.auto1201) { st.cfg.autoGold = 400; st.cfg.auto1201 = true; } // 1.12: an autofarm run is worth 400 gold
  if (!st.cfg.frz1214) { Object.keys(st.inv || {}).forEach(function (u) { const x = st.inv[u]; if (x && x.freeze > 0) { x.gems = money((x.gems || 0) + x.freeze * ((st.cfg.shopPrices || {}).freeze || 14)); x.freeze = 0; } }); Object.keys(st.shopWeek || {}).forEach(function (u) { delete st.shopWeek[u].freeze; }); st.cfg.frz1214 = true; } // 14.12: ❄️ now costs the norm — old ones melt, their 💎 come back
  if (!st.cfg.isle1210) { st.cfg.ctasks = st.cfg.ctasks || []; st.cfg.ctasks.push({ id: 't' + ((st.cfg.ctSeq = (st.cfg.ctSeq || 0) + 1)), icon: '🏝️', name: 'Райський острів', game: 'am', per: 'day', chars: [], each: true, gs: 0, amt: 133.34, price: 15, uah: 2 }); st.cfg.isle1210 = true; } // 10.12 Сашко: 2 ₴ or 2 💎, no character to pick (the chest ≈ 81 g + 1100 honor ≈ 46 g)
  if (!st.cfg.rate1201) { st.cfg.uahPer1000 = 15; st.cfg.uahPer1000Asia = 14; st.cfg.rate1201 = true; } // 1.12: real FunPay sales — 15 ₴ (America), 14 ₴ (Asia) per 1000 gold
  if (!st.cfg.fixGm1130) { // 30.11: the day's own tasks were done before the games were tracked — put them under their game and task
    (st.cfg.ctasks || []).forEach(function (ct) {
      const m = (st.clast || {})[ct.id] || {};
      Object.keys(m).forEach(function (ch) {
        const at = m[ch], day = dayKey(at, st.cfg), c = charOf(st.cfg, ch), uid = String((c && c.uid) || st.owner);
        ['d:' + day, 'w:' + weekKey(day), 'm:' + monthKey(at)].forEach(function (key) {
          const r = ((st.stats[key] || {})[uid]); if (!r) return;
          const G = r.gm = r.gm || {}, g = G[ct.game || 'wow'] = G[ct.game || 'wow'] || {}, k = 'c_' + ct.id;
          if (!g[k]) g[k] = money(ct.uah);
        });
      });
    });
    st.cfg.fixGm1130 = true;
  }
  if (!st.cfg.daruAll) { st.cfg.chars.forEach(function (c) { c.daru = true; }); st.cfg.daruAll = true; } // 17.11: everyone has Daru
  if (!st.fixBeds1123 && st.timers) { // 23.11: the seedbeds were switched to another crop while a Cactus timer ran
    st.fixBeds1123 = true;
    const g = (st.grown || {}).beds, cyc = KINDS.beds.cycle(st.cfg);
    if (g && g - Date.now() > cyc * 60000 + 60000) {
      const ripe = g - 120 * 60000 + cyc * 60000; st.grown.beds = ripe; st.grownMin = st.grownMin || {}; st.grownMin.beds = cyc;
      if (st.timers.beds && !(st.open || {}).beds) { try { startTimerAt(st, 'beds', nextActive(Math.max(Date.now() + 60000, ripe), st.cfg)); } catch (e) { console.error(e); } }
    }
  }
  if (!st.fixEve24 && st.timers && st.group) { // 23.11: the day ends at midnight: move the evening summary and the warning
    st.fixEve24 = true;
    if (hourOf(Date.now()) >= st.cfg.dayEnd && st.timers.evening) st.eveningDone = dayKey(Date.now(), st.cfg); // today's summary already ran at dayEnd
    try { startTimerAt(st, 'evening', nextEvening()); startTimerAt(st, 'warn', nextHour(Math.max(st.cfg.dayStart, WARN_HOUR))); } catch (e) { console.error(e); }
  }
  if (!st.quest1216 && st.timers && st.group) { st.quest1216 = true; try { armQuest(st); } catch (e) { console.error(e); } } // 16.12: start the Halcyona/RD pings
  if (!st.fixDishes1123) { // 23.11: Maria used the dishes coupon before the "norm first" rule: give it back
    st.fixDishes1123 = true;
    Object.keys(st.people || {}).filter(function (u) { return String(u) !== String(st.owner) && /^Мар/.test(st.people[u].name || ''); }).forEach(function (u) {
      const cd = (st.choreDay || {})[u];
      if (cd && cd.item === 'dishes' && cd.day === '2026-11-23') { delete st.choreDay[u]; const x = inv(st, u); x.coupons.dishes = (x.coupons.dishes || 0) + 1; }
    });
  }
  if (!st.petEco2) { Object.assign(st.cfg.pet, { food: 1, feed: 25, pack: 10, packN: 12, decay: 5, tickH: 6, run: 5 }); st.petEco2 = true; } // 21.11: cheaper food, slower hunger
  if (!st.petFix10) { // pets named before "found hungry" (17.11): never fed yet -> they come out of the bushes hungry too
    Object.keys(st.pets).forEach(function (id) { const pet = st.pets[id]; if (pet.stage === 'ok' && !pet.meals) { pet.fed = Math.min(pet.fed, 10); pet.fedAt = Date.now(); } });
    st.petFix10 = true;
  }
  Object.keys(st.people).forEach(function (id) { // the norm follows the land: share % of the farm's daily maximum
    const p = st.people[id];
    if (p.share === undefined) p.share = String(id) === String(st.owner) ? 50 : st.cfg.share;
    p.norm = normFor(st.cfg, p.share);
  });
  if (st.names) {                 // v5 kept only names
    Object.keys(st.names).forEach(function (id) {
      st.people[id] = st.people[id] || { name: st.names[id], female: isFemale(st.names[id]), norm: st.cfg.norm };
    });
    delete st.names;
  }
  return st;
}
// 📒 what changed today per person, for the stats and the daily contests: crystals in / out, pet XP, money put into
// fundraisings. Taken as the difference since the last save, so every way of earning or spending counts by itself.
function dayTrack(st) {
  if (!st.people) return;
  const day = dayKey(Date.now(), st.cfg || DEFAULTS), snap = st.trackSnap = st.trackSnap || {}, log = st.dayLog = st.dayLog || {};
  Object.keys(st.people).forEach(function (u) {
    const x = (st.inv || {})[u], pet = (st.pets || {})[u];
    const now = { g: x ? +x.gems || 0 : 0, xp: pet && pet.xp || 0, iv: (st.offers || []).reduce(function (a, o) { return a + (o.pledges[u] || 0); }, 0) };
    const was = snap[u];
    if (was) {
      const r = (log[day] = log[day] || {})[u] = log[day][u] || { gin: 0, gout: 0, xp: 0, inv: 0 };
      const dg = money(now.g - was.g); if (dg > 0) r.gin = money(r.gin + dg); else if (dg < 0) r.gout = money(r.gout - dg);
      if (now.xp > was.xp) r.xp += now.xp - was.xp;
      if (now.iv > was.iv + 0.004) r.inv = money(r.inv + now.iv - was.iv);
    }
    snap[u] = now;
  });
  Object.keys(log).sort().slice(0, -35).forEach(function (k) { delete log[k]; });
}
function dayAdd(st, u, k, n) {
  const day = dayKey(Date.now(), st.cfg), log = st.dayLog = st.dayLog || {}, d = log[day] = log[day] || {};
  const r = d[u] = d[u] || { gin: 0, gout: 0, xp: 0, inv: 0 }; r[k] = money((r[k] || 0) + n);
}
// ---------------------------------------------------------------- 💰 ledger (7.12): double-entry money journal
// Every ₴ move is from → to. Stored accounts live in the state: bal:<id> (balance), wal:<id> (investment wallet),
// goal:<id> (put into money goals), pl:<id> (pledged to a plot fundraising), cash:<id> (race prize cash), bank (the fund's safe).
// External accounts: farm (gold from the game), tax:<id> (the fund's share of a harvest), gem:<id> (₴ turned into 💎 — that gold
// is the owner's now), dad (the owner's pocket: payouts, treats, chores), prize (race prizes), land (plots bought in the game), adm.
// Every save checks the stored accounts against the last snapshot: a move without a led() line is booked as '?' with the action.
let LED_PEND = {}, LED_WHY = null, LED_GVAL = {};
const LED_DAYS = 21;
function ledOf(st) { return st.ledger = st.ledger || { days: {}, snap: null, plan: null }; }
function ledDay(st) { const L = ledOf(st), day = dayKey(Date.now(), st.cfg); return L.days[day] = L.days[day] || { m: {}, g: {} }; }
function ledRaw(st, from, to, uah, why) { const D = ledDay(st), k = from + '>' + to + '|' + String(why || '').replace(/[|>]/g, ' ').slice(0, 24); D.m[k] = money((D.m[k] || 0) + uah); }
function led(st, from, to, uah, why) {
  uah = money(+uah || 0); if (uah < 0) { const t = from; from = to; to = t; uah = -uah; } if (uah < 0.01 || from === to) return;
  LED_PEND[from] = money((LED_PEND[from] || 0) - uah); LED_PEND[to] = money((LED_PEND[to] || 0) + uah); ledRaw(st, from, to, uah, why);
}
// 📱 ₴ a person took as 💎 instead of ₴: the owner's money for the app (kept apart, its own gold); the 💎 count as 'valuable'
function ledGem(st, from, id, uah, why) { uah = money(+uah || 0); if (uah < 0.01) return; led(st, from, 'gem:' + id, uah, why); st.appBank = money((st.appBank || 0) + uah); led(st, 'gem', 'app', uah, why);
  LED_GVAL[id] = money((LED_GVAL[id] || 0) + uah * (st.cfg.gemPerUah || 1)); }
function ledGold(st, who, srv, gold) { gold = Math.round(+gold || 0); if (!gold) return; const D = ledDay(st), g = D.g[who] = D.g[who] || {}; g[srv || 'am'] = (g[srv || 'am'] || 0) + gold; }
function uahGold(c, uah, srv) { return uah * 1000 / (srv === 'asia' ? (c.uahPer1000Asia || c.uahPer1000) : c.uahPer1000); }
function ledAccts(st) {
  const A = {}, put = function (k, v) { v = money(+v || 0); if (Math.abs(v) >= 0.01) A[k] = money((A[k] || 0) + v); };
  Object.keys(st.balance || {}).forEach(function (id) { put('bal:' + id, st.balance[id]); });
  Object.keys(st.invWallet || {}).forEach(function (id) { put('wal:' + id, st.invWallet[id]); });
  Object.keys(st.inv || {}).forEach(function (id) { put('cash:' + id, (st.inv[id] || {}).cash); });
  (st.goals2 || []).forEach(function (g) { if (g.price) Object.keys(g.parts || {}).forEach(function (id) { put('goal:' + id, (g.parts[id] || {}).uah); }); });
  (st.offers || []).forEach(function (o) { Object.keys(o.pledges || {}).forEach(function (id) { put('pl:' + id, o.pledges[id]); }); });
  put('bank', st.bank); put('app', st.appBank); put('save', st.landSave);
  return A;
}
function ledCheck(st) {
  if (!st.people || !st.cfg) return;
  const L = ledOf(st), now = ledAccts(st), was = L.snap;
  if (was) {
    const keys = {}; Object.keys(now).concat(Object.keys(was)).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) { const d = money((now[k] || 0) - (was[k] || 0) - (LED_PEND[k] || 0));
      if (Math.abs(d) >= 0.01) { ledRaw(st, d > 0 ? '?' : k, d > 0 ? k : '?', Math.abs(d), (ACT && ACT.label) || LED_WHY || 'sys'); console.warn('ledger: ' + k + ' ' + d + ' without a line (' + ((ACT && ACT.label) || LED_WHY || 'sys') + ')'); } });
  }
  const G = {}; Object.keys(st.inv || {}).forEach(function (id) { G[id] = money(+(st.inv[id] || {}).gems || 0); }); // 💎: every change booked under the action that made it
  if (L.gsnap) { const D = ledDay(st), lab = String(LED_GL || (ACT && ACT.label) || LED_WHY || 'sys').replace(/[|]/g, ' ').slice(0, 30); D.gm = D.gm || {};
    Object.keys(Object.assign({}, G, LED_GVAL)).forEach(function (id) { if (!(id in G)) G[id] = 0; const val = LED_GVAL[id] || 0, d = money(G[id] - (L.gsnap[id] || 0) - val);
      if (val >= 0.01) D.gm['val|' + id] = money((D.gm['val|' + id] || 0) + val);
      if (Math.abs(d) >= 0.01) { const k = (d > 0 ? 'in|' : 'out|') + id + '|' + lab; D.gm[k] = money((D.gm[k] || 0) + Math.abs(d)); } }); }
  L.gsnap = G; LED_GVAL = {}; LED_GL = null;
  L.snap = now; LED_PEND = {};
  Object.keys(L.days).sort().slice(0, -LED_DAYS).forEach(function (k) { delete L.days[k]; });
}
// what a move means for a person, for the money view
const LED_USE = { gem: ['💎', 'Отримав алмазами', 'Отримала алмазами'], fund: ['📈', 'Вклав у фонд', 'Вклала у фонд'], treat: ['🍬', 'Купив смаколиків', 'Купила смаколиків'],
  goods: ['🛒', 'Купив з запасів', 'Купила з запасів'], out: ['💸', 'Вивів', 'Вивела'], goal: ['🎯', 'Відклав у ціль', 'Відклала в ціль'], plot: ['🏡', 'Вклав у ділянку', 'Вклала в ділянку'],
  give: ['🔁', 'Передав іншим', 'Передала іншим'], back: ['↩️', 'Повернулось на баланс', 'Повернулось на баланс'], other: ['❓', 'Інше', 'Інше'] };
const LED_SAFE = { wheel: '🎡 Цукерки з колеса', sell: '🔐 Викуп нерухомості', race: '🏁 Призи перегонів', split: '🎁 Розділили між усіма', adm: '⚙️ Зміна вручну', '?': '❓ Без опису' };
const LED_APP = { mail: '🍬 Смаколики з пошти', wheel: '🎡 Цукерки з колеса', race: '🏁 Призи перегонів' };
const LED_SRC = { beds: '🌾 Грядки', plots: '🪱 Ділянки', quest: '⚔️ Квести', auto: '🤖 Автоферма', task: '📋 Завдання', extra: '📋 Завдання', land: '🏡 Земля фонду', pet: '🐶 Улюбленець', vacation: '🏖 Відпустка', race: '🏁 Приз', sell: '🔐 Продаж акцій', split: '🎁 Банк' };
function ledAcc(a) { const i = a.indexOf(':'); return i < 0 ? [a, ''] : [a.slice(0, i), a.slice(i + 1)]; }
// One day of the journal, put together for people: earned (gold + ₴), what each did with it, the tax, the fund and the safe
function ledReport(st, day) {
  const c = st.cfg, D = ((ledOf(st).days || {})[day]) || { m: {}, g: {} }, P = {}, own = String(st.owner);
  const per = function (id) { return P[id] = P[id] || { id: id, name: nameOf(st, id), female: !!(st.people[id] || {}).female, earn: 0, gold: 0, src: {}, use: {}, tax: 0, div: 0, other: 0 }; };
  const R = { day: day, gold: { am: 0, asia: 0, other: 0 }, earn: 0, tax: 0, keep: 0, div: 0, safeIn: {}, safeOut: {}, safeOutSum: 0, unk: 0, unkList: [], land: 0, appIn: 0, appOut: {} };
  Object.keys(D.m).forEach(function (k) {
    const v = D.m[k], m = k.match(/^(.*?)>(.*?)\|(.*)$/); if (!m) return; const f = ledAcc(m[1]), t = ledAcc(m[2]), why = m[3];
    if (f[0] === 'farm') {
      if (t[0] === 'tax') { const p = per(t[1]); p.tax = money(p.tax + v); p.earn = money(p.earn + v); R.tax = money(R.tax + v); R.earn = money(R.earn + v); p.src[why] = money((p.src[why] || 0) + v); return; }
      if (why === 'land') { R.land = money(R.land + v); R.earn = money(R.earn + v); if (t[0] === 'bank') { R.keep = money(R.keep + v); R.safeIn.land = money((R.safeIn.land || 0) + v); } else { const p = per(t[1]); p.div = money(p.div + v); R.div = money(R.div + v); } return; }
      const p = per(t[1]); p.earn = money(p.earn + v); R.earn = money(R.earn + v); p.src[why] = money((p.src[why] || 0) + v);
      if (t[0] === 'gem') p.use.gem = money((p.use.gem || 0) + v); return;
    }
    if (f[0] === 'gem' && t[0] === 'app') { R.appIn = money(R.appIn + v); return; }
    if (f[0] === 'app') { R.appOut[why] = money((R.appOut[why] || 0) + v); return; }
    if (f[0] === 'tax') { if (t[0] === 'bank') { R.keep = money(R.keep + v); R.safeIn.tax = money((R.safeIn.tax || 0) + v); } else { const p = per(t[1]); p.div = money(p.div + v); R.div = money(R.div + v); } return; }
    if (f[0] === 'dad' || f[0] === 'prize') { if (t[1]) { const p = per(t[1]); p.other = money(p.other + v); p.src[why] = money((p.src[why] || 0) + v); } return; }
    if (f[0] === '?' || t[0] === '?') { R.unk = money(R.unk + v); const ac = ledAcc(f[0] === '?' ? m[2] : m[1]); R.unkList.push({ acct: ac[0], who: ac[1] ? nameOf(st, ac[1]) : '', uah: f[0] === '?' ? v : -v, why: why }); }
    if (f[0] === 'bank') { const kk = LED_SAFE[why] ? why : t[0] === '?' ? '?' : 'other'; R.safeOut[kk] = money((R.safeOut[kk] || 0) + v); R.safeOutSum = money(R.safeOutSum + v); return; }
    if (t[0] === 'bank') { R.safeIn[why] = money((R.safeIn[why] || 0) + v); }
    if (!f[1] || f[0] === '?') return; // only a person's own money from here on
    const p = per(f[1]); let u = null;
    if (t[0] === 'gem') u = 'gem'; else if (t[0] === 'bank') u = 'fund'; else if (t[0] === 'goal') u = 'goal'; else if (t[0] === 'pl') u = 'plot';
    else if (t[0] === 'dad') u = why === 'treat' ? 'treat' : why === 'out' ? 'out' : why === 'goal' ? null : 'other';
    else if (t[0] === 'bal' && t[1] !== f[1]) u = why === 'goods' ? 'goods' : 'give';
    else if (t[0] === 'bal' && (f[0] === 'goal' || f[0] === 'pl')) u = 'back';
    else if (t[0] === '?') u = 'other';
    if (u) p.use[u] = money((p.use[u] || 0) + v);
  });
  Object.keys(D.g || {}).forEach(function (who) { const g = D.g[who]; Object.keys(g).forEach(function (srv) { const k = srv === 'am' || srv === 'asia' ? srv : 'other'; R.gold[k] += g[srv]; if (who !== 'land') per(who).gold += g[srv]; }); });
  R.people = Object.keys(P).map(function (id) { return P[id]; }).filter(function (p) { return p.id && st.people[p.id]; }).sort(function (a, b) { return b.earn - a.earn; });
  R.people.forEach(function (p) { p.useList = Object.keys(p.use).map(function (u) { const L = LED_USE[u] || LED_USE.other; return { k: u, icon: L[0], t: p.female ? L[2] : L[1], uah: p.use[u] }; }).sort(function (a, b) { return b.uah - a.uah; });
    p.srcList = Object.keys(p.src).map(function (s) { return { k: s, t: LED_SRC[s] || s, uah: p.src[s] }; }).sort(function (a, b) { return b.uah - a.uah; }); p.owner = p.id === own; });
  R.safeOutList = Object.keys(R.safeOut).map(function (k) { return { k: k, t: LED_SAFE[k] || k, uah: R.safeOut[k] }; });
  R.bank = money(st.bank || 0); R.rate = c.uahPer1000; R.app = money(st.appBank || 0); R.appOutList = Object.keys(R.appOut).map(function (k) { return { k: k, t: LED_APP[k] || k, uah: R.appOut[k] }; });
  const GM = D.gm || {}, GP = {}; R.gems = { all: 0, val: 0, out: 0 }; // 💎 of the day: where from, where to, how much was bought with ₴
  Object.keys(GM).forEach(function (k) { const a = k.split('|'), id = a[1], v = GM[k], p = GP[id] = GP[id] || { id: id, name: nameOf(st, id), val: 0, inn: {}, out: {} };
    if (a[0] === 'val') { p.val = money(p.val + v); R.gems.val = money(R.gems.val + v); R.gems.all = money(R.gems.all + v); }
    else if (a[0] === 'in') { p.inn[a[2]] = money((p.inn[a[2]] || 0) + v); R.gems.all = money(R.gems.all + v); }
    else { p.out[a[2]] = money((p.out[a[2]] || 0) + v); R.gems.out = money(R.gems.out + v); } });
  const lst = function (o) { return Object.keys(o).map(function (k) { return { t: k === 'sys' ? '⏰ Сам бот (вечір, пошта, конкурси)' : k, n: o[k] }; }).sort(function (a, b) { return b.n - a.n; }); };
  R.gems.people = Object.keys(GP).filter(function (id) { return st.people[id]; }).map(function (id) { const p = GP[id]; return { id: id, name: p.name, val: p.val, inn: lst(p.inn), out: lst(p.out) }; });
  return R;
}
// 📦 What must lie apart in the game (America gold): the safe and everyone's ₴ except the owner's — the rest is the owner's
function ledTargets(st) {
  const A = ledAccts(st), c = st.cfg, gold = function (u) { return Math.round(u * 1000 / c.uahPer1000 / 100) * 100; }, own = String(st.owner), P = {};
  Object.keys(A).forEach(function (k) { const a = ledAcc(k); if (!a[1] || a[1] === own || !st.people[a[1]]) return; const p = P[a[1]] = P[a[1]] || { uah: 0, parts: {} }; p.uah = money(p.uah + A[k]); p.parts[a[0]] = A[k]; });
  const T = { bank: { uah: money(A.bank || 0), gold: gold(A.bank || 0) }, save: { uah: money(A.save || 0), gold: gold(A.save || 0) }, app: { uah: money(A.app || 0), gold: gold(Math.max(0, A.app || 0)) }, people: {} };
  Object.keys(P).forEach(function (id) { T.people[id] = { uah: P[id].uah, gold: gold(Math.max(0, P[id].uah)), parts: P[id].parts }; });
  return T;
}
function ledPlanRows(st) { // [key, name, now gold, delta vs the last confirmed]
  const T = ledTargets(st), plan = (ledOf(st).plan || {}), rows = [['bank', '🔐 Сейф фонду', T.bank.gold, T.bank.gold - (plan.bank || 0), !('bank' in plan)], ['app', '📱 Додаток (платить за призи)', T.app.gold, T.app.gold - (plan.app || 0), !('app' in plan)]];
  if (!T.bank.gold && !plan.bank) rows.shift(); // 8.12: no treasury any more
  if (T.save.gold || plan.save) rows.push(['save', '🏠 На нову ділянку', T.save.gold, T.save.gold - (plan.save || 0), !('save' in plan)]);
  Object.keys(st.people).filter(function (id) { return id !== String(st.owner); }).forEach(function (id) { const g = (T.people[id] || { gold: 0 }).gold;
    if (g || plan[id]) rows.push([id, colorOf(st, id) + ' ' + nameOf(st, id), g, g - (plan[id] || 0), !(id in plan)]); });
  return { rows: rows, T: T, first: !ledOf(st).plan, at: (ledOf(st).plan || {})._at || 0 };
}
function fmtG(n) { return String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' 🪙'; }
function ledDM(st, day) {
  if (!st.owner) return;
  const R = ledReport(st, day), PR = ledPlanRows(st), c = st.cfg, d = day.slice(8) + '.' + day.slice(5, 7);
  const goldAll = R.gold.am + R.gold.asia;
  let t = '💰 ' + b('Гроші за ' + d) + '\n🌾 Ферма заробила: ' + b(fmtG(goldAll)) + ' = ' + grn(R.earn) + (R.gold.asia ? ' (з них Asia ' + fmtG(R.gold.asia) + ')' : '');
  if (R.people.length) t += '\n' + R.people.filter(function (p) { return p.earn || p.div || p.useList.length; }).map(function (p) { return '  ' + colorOf(st, p.id) + ' ' + esc(p.name) + ': ' + money(p.earn) + ' ₴' + (p.div ? ' + ' + money(p.div) + ' ₴ дивіденди' : '') + p.useList.map(function (u) { return ' · ' + u.icon + ' ' + money(u.uah); }).join(''); }).join('\n');
  if (R.tax || R.land) t += '\n🏠 Оренда землі ' + grn(R.tax) + (R.keep ? ' → сейф ' + money(R.keep) + ' ₴,' : ' →') + ' власникам землі ' + money(R.div) + ' ₴';
  if (R.appIn || R.appOutList.length) t += '\n📱 Додаток: +' + grn(R.appIn) + ' (взяли алмазами)' + R.appOutList.map(function (x) { return ', ' + x.t + ' −' + money(x.uah) + ' ₴'; }).join('');
  if (R.gems.all) t += '\n💎 Нових алмазів: ' + Math.round(R.gems.all) + ', з них вартісних ' + Math.round(R.gems.val) + ' (' + Math.round(R.gems.val / R.gems.all * 100) + '%)';
  if (R.safeOutSum) t += '\n🔐 Сейф витратив ' + grn(R.safeOutSum) + ': ' + R.safeOutList.map(function (x) { return x.t + ' ' + money(x.uah) + ' ₴'; }).join(', ');
  t += '\n\n📦 ' + b(PR.first ? 'Відклади в грі (America):' : 'Переклади в грі (America):');
  PR.rows.forEach(function (r) {
    const dd = Math.round(r[3] / 100) * 100;
    t += '\n' + esc(r[1]) + ': ' + (PR.first || r[4] ? 'поклади ' + b(fmtG(r[2])) : dd > 0 ? 'доклади ' + b(fmtG(dd)) + ' → ' + fmtG(r[2]) : dd < 0 ? 'забери ' + b(fmtG(dd)) + ' → ' + fmtG(r[2]) : 'без змін · ' + fmtG(r[2]));
  });
  t += '\n🧔 Твоє: усе інше золото' + (R.unk ? '\n\n⚠️ Є рух без опису: ' + grn(R.unk) + ' — глянь «💰 Рух грошей» у застосунку' : '');
  ledOf(st).offer = (function () { const o = { _at: Date.now(), _day: day, bank: PR.T.bank.gold, app: PR.T.app.gold }; Object.keys(PR.T.people).forEach(function (id) { o[id] = PR.T.people[id].gold; }); return o; })();
  say(st.owner, t, { inline_keyboard: [[button('✅ Переклав', 'led:ok:' + day)]] });
}
// ---------------------------------------------------------------- 🏆 daily contests
// Every day two: one about earning, one about spending (rotating). Settled with the evening summary; prizes wait in the app.
// Prizes ≈ 10–12 💎 of value a win (Maria earns ~50–70 💎 a day): small enough not to inflate the shop.
const CONTESTS = {
  earn: [
    { id: 'gin', icon: '💎', label: 'Хто заробить більше кристалів', unit: '💎', hint: 'Збирай урожай, роби завдання, забирай нагороди · ⚖️ рахується відносно твоєї норми', go: 'tasks' },
    { id: 'walk', icon: '🐾', label: 'Хто більше гулятиме з улюбленцем', unit: 'прог.', hint: 'Збирай культури з 🗺️ маршруту дня — кожна зупинка це прогулянка', go: 'house' },
    { id: 'tasks', icon: '📋', label: 'Хто виконає більше завдань', unit: 'завд.', hint: 'Тисни «Зроблено» в Завданнях — рахується одразу · ⚖️ рахується відносно твоєї норми', go: 'tasks' },
    { id: 'beds', icon: '🌱', label: 'Хто більше разів збере грядки', unit: 'зб.', hint: 'Будь-які грядки: Azalea, Narcissus, Mint… — кожен збір рахується · ⚖️ рахується відносно твоєї норми', go: 'today' },
    { id: 'bones', icon: '🦴', label: 'Хто першим подарує кісточки всім сусідам', unit: '', first: 1, hint: 'Кісточка кожному улюбленцю в сім’ї — хто раніше', go: 'house' },
    { id: 'care', icon: '💛', label: 'Хто набере більше турботи', unit: '💛', hint: 'Турбота в будці: годуй, грайся, гуляй, ходи в гості', go: 'house' },
    { id: 'trees', icon: '🎄', label: 'Хто першим зарядить ялинки всіх сусідів', unit: '', first: 1, xmas: 1, hint: 'Заходь у гості, коли улюбленці співають біля ялинки', go: 'house' },
  ],
  spend: [
    { id: 'style', icon: '🎨', label: 'Хто витратить більше 💎 на стиль', unit: '💎', hint: 'Аватари, рамки, титули й ексклюзиви — у «Мій стиль» · ⚖️ рахується відносно твоєї норми', go: 'style' },
    { id: 'shop', icon: '🛍️', label: 'Хто витратить більше 💎 у крамниці', unit: '💎', hint: 'Товари дня, корм і бусти — усе рахується · ⚖️ рахується відносно твоєї норми', go: 'shop' },
    { id: 'home', icon: '🧸', label: 'Хто витратить більше 💎 на Дім', unit: '💎', hint: 'Пазли, ремонт, корм, одяг, платні прогулянки · ⚖️ рахується відносно твоєї норми', go: 'house' },
  ],
};
// Prizes: drawn by the day (the same for everybody), never the same kind two days in a row; ✨ aura is rare.
const PRIZES = {
  earn: [[30, { t: 'gem', n: 5 }], [30, { t: 'bone' }], [14, { t: 'care', n: 30 }], [12, { t: 'boost', k: 'hunt' }], [6, { t: 'boost', k: 'choco', xmas: 1 }], [12, { t: 'snow', n: 30, xmas: 1 }], [6, { t: 'aura', days: 1 }]],
  spend: [[72, { t: 'disc', n: 5, k: 3 }], [20, { t: 'bone' }], [8, { t: 'aura', days: 1 }]], // 15.12: 🧩 only for the norm; 🦴 instead (it unlocks what 🧩 are spent on)
};
function dayIdx(day) { return Math.floor(Date.parse(day + 'T12:00:00Z') / 86400000); }
function xmasDay(day) { const md = day.slice(5); return md >= '12-01' || md <= '01-07'; }
function prizeOf(k, day, skip) {
  const L = PRIZES[k].filter(function (e) { return (!e[1].xmas || xmasDay(day)) && (e[1].t === 'gem' || e[1].t === 'disc' || JSON.stringify(e[1]) !== skip); }), tot = L.reduce(function (a, e) { return a + e[0]; }, 0);
  let h = (Math.imul(dayIdx(day), 2654435761) ^ (k === 'earn' ? 0x9e3779b9 : 0x85ebca6b)) >>> 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16;
  let r = (h >>> 0) / 4294967296 * tot; for (let i = 0; i < L.length; i++) { r -= L[i][0]; if (r < 0) return L[i][1]; } return L[0][1];
}
function contestsOf(day) {
  const i = dayIdx(day);
  return ['earn', 'spend'].map(function (k) { const C = CONTESTS[k].filter(function (c) { return !c.xmas || xmasDay(day); }), c = C[i % C.length];
    const prev = JSON.stringify(prizeOf(k, addDays(day, -1))); return Object.assign({ type: k, prize: prizeOf(k, day, prev) }, c); });
}
function cPrizeText(pz, val) {
  if (pz.t === 'gem') return '+' + pz.n + ' 💎';
  if (pz.t === 'food') return '🍖 ' + pz.n + MSG.cPrizeText.kormiv;
  if (pz.t === 'aura') return MSG.cPrizeText.aura_na + pz.days + ' ' + plural(pz.days, [MSG.cPrizeText.den, MSG.cPrizeText.dni, MSG.cPrizeText.dniv]);
  if (pz.t === 'cash') return MSG.cPrizeText.keshbek + pz.pct + '%' + (val !== undefined ? ' (+' + Math.min(pz.max, Math.round(val * pz.pct / 100)) + ' 💎)' : MSG.cPrizeText.do + pz.max + ' 💎)');
  if (pz.t === 'crown') return MSG.cPrizeText.korona_na + pz.days + MSG.cPrizeText.dniv_2;
  if (pz.t === 'ice') return MSG.cPrizeText.morozyvo;
  if (pz.t === 'piece') return MSG.cPrizeText.shmatochok_pazla;
  if (pz.t === 'disc') return '🏷 −' + pz.n + MSG.cPrizeText.na + pz.k + MSG.cPrizeText.pokupky_v_kramnytsi;
  if (pz.t === 'bone') return MSG.cPrizeText.kistochka_z_miasom;
  if (pz.t === 'care') return '💛 +' + pz.n + MSG.cPrizeText.turboty;
  if (pz.t === 'snow') return '❄️ +' + pz.n + MSG.cPrizeText.snizhynok;
  if (pz.t === 'boost') return pz.k === 'choco' ? MSG.cPrizeText.hariachyi_shokolad_na : MSG.cPrizeText.razom_na_poliuvannia;
  return '';
}
// 🏁 «who is first»: the moment someone finishes; earlier = better (the board shows the order)
function firstMark(st, id, k, done) { if (!done) return; const day = dayKey(Date.now(), st.cfg), f = st.firstLog = st.firstLog || {}; f[day] = f[day] || {}; f[day][k] = f[day][k] || {};
  if (!f[day][k][id]) f[day][k][id] = Date.now(); Object.keys(f).sort().slice(0, -3).forEach(function (d) { delete f[d]; }); }
function contestRaw(st, cid, u, day) {
  const r = ((st.dayLog || {})[day] || {})[u] || {};
  if (cid === 'gin') return money(r.gin || 0);
  if (cid === 'xp') return r.xp || 0;
  if (cid === 'style') return money(r.style || 0);
  if (cid === 'shop') return money(r.shop || 0);
  if (cid === 'home') return money(r.home || 0);
  if (cid === 'beds') { const k = (((st.stats || {})['d:' + day] || {})[u] || {}).k || {}; return Object.keys(k).filter(function (x) { return x.indexOf('b_') === 0; }).reduce(function (a, x) { return a + k[x]; }, 0); }
  if (cid === 'walk') { const pe = (st.pets || {})[u]; return pe && pe.walkDay === day ? pe.walks || 0 : 0; }
  if (cid === 'care') { const c = (((st.house || {})[u] || {}).care) || {}; return c.day === day ? c.pts || 0 : 0; }
  if (cid === 'bones' || cid === 'trees') { const t = (((st.firstLog || {})[day] || {})[cid] || {})[u]; return t ? Math.max(1, Math.round((dayIdx(day) * 86400000 + 86400000 * 1.5 - t) / 1000)) : 0; } // earlier → bigger (seconds)
  if (cid === 'ach') { const a = st.ach[u] || {}; return Object.keys(a).filter(function (k) { return a[k] === day; }).length; }
  if (cid === 'tasks') { const n = (((st.gemLog || {})[day] || {})[u] || {}).n || {};
    return Object.keys(n).reduce(function (a, k) { return a + n[k]; }, 0) + (st.pend || []).filter(function (x) { return String(x.uid) === String(u) && x.day === day; }).length; }
  return 0;
}
// ⚖️ fair races: what depends on how much one plays is scaled to the norm, so a big norm doesn't win by itself.
// Everybody is brought to the level of the biggest non-owner norm (the owner and small norms are scaled to it).
const CONTEST_NORMED = { beds: 1, gin: 1, tasks: 1, style: 1, shop: 1, home: 1 };
function contestK(st, u) {
  const own = (st.people[u] || {}).norm || 0, ref = Object.keys(st.people).filter(function (k) { return String(k) !== String(st.owner); }).reduce(function (a, k) { return Math.max(a, st.people[k].norm || 0); }, 0) || own;
  return own > 0 && ref > 0 ? ref / own : 1;
}
function contestVal(st, cid, u, day) {
  const v = contestRaw(st, cid, u, day);
  return CONTEST_NORMED[cid] ? money(v * contestK(st, u)) : v;
}
// ⚡ boosts: not crystals for crystals — each gives something else. st.boosts[uid] = { easy: { day, n, uah }, hunt: { until } }; st.shield = { day, uid } (one for the whole farm)
const BOOSTS = {
  leash: { icon: '🦮', label: 'Поводок', price: 8, own: 4, desc: '+1 крок маршруту понад силу собаки — так можна дійти до наступного колеса. Кожен наступний за день +4 💎' },
  hunt: { icon: '🐾', label: 'Разом на полювання!', price: 8, step: 1, desc: '24 год: твої прогулянки −½ ситості й +5 💛. Коли гуляє чийсь улюбленець — твій іде з ним: ½ лапки і +2 💛' },
  easy: { icon: '😴', label: 'Узаконити лінощі', price: 12, step: 1, max: 3, desc: '' },
  shield: { icon: '🛡', label: 'Фух, не сьогодні…', price: 20, step: 1, desc: 'До кінця дня чужі купони згорають без толку, твої працюють. Один на ферму — у кого він, видно 🛡 біля аватарки' },
  choco: { icon: '☕', label: 'Гарячий шоколад', price: 8, step: 1, xmas: 1, desc: '24 год: ❄️ ×2 за заряджання ялинок — твоїх і чужих' },
};
function leashN(st, id, day) { const l = ((st.boosts || {})[id] || {}).leash; return l && l.day === day ? l.n : 0; }
// 💸 dynamic prices, the same for everybody: every 2nd purchase of a boost in a day (all players) → +step at once;
// a day nobody bought it → −step; one purchase → stays. Within 70–150% of the base price.
function boostPx(st, k, now) {
  st.bpx = st.bpx || {}; const B = BOOSTS[k], d = dayIdx(dayKey(now || Date.now(), st.cfg));
  let e = st.bpx[k]; if (!e) e = st.bpx[k] = { d: d, p: B.price, n: 0 };
  if (e.d < d - 60) e.d = d - 60;
  while (e.d < d) { if (!e.n) e.p = Math.max(Math.round(B.price * 0.7), e.p - B.step); e.d++; e.n = 0; }
  return e;
}
function easyN(st, id, day) { const e = ((st.boosts || {})[id] || {}).easy; return e && e.day === day ? e.n || 1 : 0; }
function boostPrice(st, k, now, id) { const day = dayKey(now || Date.now(), st.cfg); if (BOOSTS[k].own) return BOOSTS[k].price + BOOSTS[k].own * leashN(st, String(id), day); const p = boostPx(st, k, now).p;
  return k === 'easy' ? p * Math.pow(2, easyN(st, String(id), day)) : p; } // 😴 14.12: each next one today ×2 (personal); 🦮 personal price, the others shared
function easyUah(st) { return normFor(st.cfg, 5); } // 😴 a norm of 5% of the reference (rounded the same way, so it covers such a norm)
function shieldOf(st, now) { const s = st.shield; return s && s.day === dayKey(now || Date.now(), st.cfg) ? s : null; }
function chocoOn(st, id) { const c = ((st.boosts || {})[id] || {}).choco; return !!c && c.until > Date.now(); }
function boostIcons(st, id) { // ⚡ active boosts, visible to everybody (avatar badge, doghouse)
  id = String(id); const now = Date.now(), b = (st.boosts || {})[id] || {}, day = dayKey(now, st.cfg), sh = shieldOf(st, now), out = [];
  if (sh && String(sh.uid) === id) out.push('🛡');
  if (b.easy && b.easy.day === day) out.push('😴');
  if (huntOn(st, id, now)) out.push('🐾');
  if (chocoOn(st, id)) out.push('☕');
  return out;
}
function huntOn(st, id, now) { const h = ((st.boosts || {})[id] || {}).hunt; return !!h && h.until > now; }
function boostState(st, id, now) {
  const b = (st.boosts || {})[id] || {}, day = dayKey(now, st.cfg);
  return Object.keys(BOOSTS).filter(function (k) { return !BOOSTS[k].xmas || XMAS_ON(); }).map(function (k) {
    const B = BOOSTS[k]; let on = 0, canBuy = true, desc = B.desc, note = '';
    if (k === 'choco') on = chocoOn(st, id) ? b.choco.until : 0;
    if (k === 'hunt') { on = huntOn(st, id, now) ? b.hunt.until : 0; const pe = petOf(st, id), h = pe && pe.hunt && pe.hunt.day === day ? pe.hunt : null; if (h) desc += ' · сьогодні разом: ' + h.n + '×'; }
    if (k === 'easy') { const e = b.easy && b.easy.day === day ? b.easy : null, n = e ? e.n || 1 : 0; on = n ? nextHour(0) : 0; canBuy = n < B.max; if (!canBuy) note = n + '/' + B.max + ' сьогодні';
      desc = 'Пан Врожайчик зарахує ' + easyUah(st) + ' грн у норму (🐷 скарбничку дня не відкриває). До ' + B.max + ' на день, кожен наступний ×2' + (n ? ' · сьогодні ' + n + '/' + B.max : ''); }
    if (k === 'leash') { const n = leashN(st, id, day); on = n ? nextHour(0) : 0; if (n) desc += ' · сьогодні +' + n; if (!petOk(petOf(st, id))) { canBuy = false; note = 'Спершу улюбленець'; } }
    if (k === 'shield') { const sh = shieldOf(st, now); if (sh) { canBuy = false; if (sh.uid === id) on = nextHour(0); else note = '🛡 має ' + nameOf(st, sh.uid); } }
    return { key: k, icon: B.icon, label: B.label, price: boostPrice(st, k, now, id), base: B.own ? boostPrice(st, k, now, id) : B.price, again: k === 'easy' || k === 'leash', desc: desc, until: on, canBuy: canBuy, note: note, step: B.step };
  });
}
function buyBoost(st, user, k, q) {
  const id = String(user.id), B = BOOSTS[k], now = Date.now(), day = dayKey(now, st.cfg);
  if (!B) { q.out.push('Такого немає'); return; }
  st.boosts = st.boosts || {}; const b = st.boosts[id] = st.boosts[id] || {};
  const e0 = b.easy && b.easy.day === day ? b.easy : null;
  if (k === 'easy' && e0 && (e0.n || 1) >= B.max) { q.out.push('Сьогодні вже ' + B.max + ' з ' + B.max + ' 😴'); return; }
  if (k === 'shield') { const sh = shieldOf(st, now); if (sh) { q.out.push(sh.uid === id ? 'Захист уже твій 🛡' : 'Захист уже має ' + nameOf(st, sh.uid) + ' 🛡'); return; } }
  if (k === 'choco' && !XMAS_ON()) { q.out.push('Свято минуло'); return; }
  if ((k === 'hunt' || k === 'leash') && !petOk(petOf(st, id))) { q.out.push('Улюбленця ще немає'); return; }
  const e = B.own ? { p: boostPrice(st, k, now, id), n: 0 } : boostPx(st, k, now), price = boostPrice(st, k, now, id), x = inv(st, id); if (x.gems < price) { q.out.push('Не вистачає ' + money(price - x.gems) + ' 💎'); return; }
  const before = doneToday(st, id, now), p = st.people[id];
  x.gems = money(x.gems - price); dayAdd(st, id, 'shop', price);
  if (k === 'leash') { b.leash = { day: day, n: leashN(st, id, day) + 1 }; const ls = routeLeash(st, id, now); q.out.push('🦮 Ще один крок маршруту відкрито: ' + ricon(ls.c) + ' ' + rcrop(ls.c).label + '!'); return; }
  e.n++; if (e.n % 2 === 0) e.p = Math.min(Math.round(B.price * 1.5), e.p + B.step); // every 2nd purchase today: dearer for everybody
  if (k === 'easy') { const r = e0 || { day: day, n: 0, uah: 0 }; if (e0 && r.n === undefined) r.n = 1; r.n++; r.uah = money((r.uah || 0) + easyUah(st)); b.easy = r; }
  if (k === 'shield') st.shield = { day: day, uid: id };
  if (k === 'choco') b.choco = { until: Math.max(now, (b.choco || {}).until || 0) + 86400000 };
  if (k === 'hunt') b.hunt = { until: Math.max(now, (b.hunt || {}).until || 0) + 86400000 };
  q.out.push(B.icon + ' ' + B.label + (k === 'easy' ? ' +' + easyUah(st) + ' грн у норму (🐷 скарбничку дня не відкриває — для неї потрібен справжній урожай)' : ' — увімкнено!'));
  if (k === 'easy' && p && before < p.norm && doneToday(st, id, now) >= p.norm) { const line = streakNow(st, id, now); q.out.push('🎯 Норму виконано!'); if (st.group) sayK(st, 'easy:' + id, '😴 🎯 ' + esc(p.name) + ' ✅' + line); }
}
function settleContests(st, at) {
  const day = dayKey(at, st.cfg); st.contestDone = st.contestDone || {};
  if (st.contestDone[day]) return '';
  st.contestDone[day] = 1; Object.keys(st.contestDone).sort().slice(0, -10).forEach(function (k) { delete st.contestDone[k]; });
  const wk = weekKey(day), lines = [];
  st.prizes = st.prizes || []; st.cwins = st.cwins || {}; st.cwins[wk] = st.cwins[wk] || {};
  st.contestLog = st.contestLog || {};
  st.contestLog[day] = contestsOf(day).map(function (c) { return { icon: c.icon, label: c.label, unit: c.unit, prize: cPrizeText(c.prize),
    board: Object.keys(st.people).map(function (u) { return { id: u, v: contestVal(st, c.id, u, day) }; }).sort(function (a, b) { return b.v - a.v; }) }; });
  Object.keys(st.contestLog).sort().slice(0, -7).forEach(function (k) { delete st.contestLog[k]; });
  contestsOf(day).forEach(function (c) {
    const vals = Object.keys(st.people).map(function (u) { return { u: u, v: contestVal(st, c.id, u, day) }; }), max = Math.max.apply(null, vals.map(function (x) { return x.v; }).concat([0]));
    if (max <= 0) return; // 14.12: nobody played — nothing to say
    vals.filter(function (x) { return x.v === max; }).forEach(function (x) {
      const pz = Object.assign({}, c.prize); if (pz.t === 'cash') { pz.t = 'gem'; pz.n = Math.max(1, Math.min(c.prize.max, Math.round(x.v * c.prize.pct / 100))); }
      st.prizeSeq = (st.prizeSeq || 0) + 1;
      st.prizes.push({ id: 'z' + st.prizeSeq, uid: x.u, day: day, icon: c.icon, label: c.label, prize: pz });
      st.cwins[wk][x.u] = (st.cwins[wk][x.u] || 0) + 1;
      const ft = c.first ? (((st.firstLog || {})[day] || {})[c.id] || {})[x.u] : 0;
      lines.push('🏁 ' + c.icon + ' ' + b(nameOf(st, x.u)) + ' 🥇 · ' + cPrizeText(pz));
    });
  });
  if (new Date(day + 'T12:00:00Z').getUTCDay() === 0) { // Sunday: the week's champion
    const w = st.cwins[wk], best = Math.max.apply(null, Object.keys(w).map(function (u) { return w[u]; }).concat([0]));
    Object.keys(w).filter(function (u) { return best > 0 && w[u] === best; }).forEach(function (u) {
      [{ t: 'crown', days: 7 }, { t: 'ice', n: 1 }, { t: 'bone' }].forEach(function (pz) { st.prizeSeq++; st.prizes.push({ id: 'z' + st.prizeSeq, uid: u, day: day, icon: '👑', label: 'Чемпіон тижня (' + best + ' ' + plural(best, ['перемога', 'перемоги', 'перемог']) + ')', prize: pz }); });
      lines.push('👑 ' + b(esc(nameOf(st, u))) + ': чемпіон тижня · ' + best + ' 🥇');
    });
    Object.keys(st.cwins).sort().slice(0, -4).forEach(function (k) { delete st.cwins[k]; });
  }
  st.prizes = st.prizes.filter(function (z) { return z.day >= addDays(day, -14); }); // unclaimed for 2 weeks: gone
  return lines.join('\n');
}
// ✨ temporary looks: st.temp[uid] = { aura: until }; exclusives (15.12: everyone can wear them, each their own): st.exclU[uid][key] = until
const EXCL = { crown: { icon: '👑', label: 'Корона', price: 38 }, sparkle: { icon: '🌟', label: 'Сяючий фон', price: 25 }, rainbow: { icon: '🌈', label: 'Веселкове ім’я', price: 32 } };
function exclOf(st, u) { st.exclU = st.exclU || {};
  if (st.excl) { Object.keys(st.excl).forEach(function (k) { const e = st.excl[k]; if (e && e.uid) { const m = st.exclU[e.uid] = st.exclU[e.uid] || {}; m[k] = Math.max(m[k] || 0, e.until); } }); delete st.excl; } // the old one-holder store
  return st.exclU[String(u)] = st.exclU[String(u)] || {}; }
function exclLeft(st, u, k) { const t = exclOf(st, u)[k] || 0; return t > Date.now() ? t : 0; }
function giveExcl(st, u, k, days) { const m = exclOf(st, u); m[k] = Math.max(Date.now(), m[k] || 0) + days * 86400000; return true; }
function claimPrize(st, id, key, q) {
  const list = (st.prizes || []).filter(function (z) { return String(z.uid) === String(id) && (key === 'all' || z.id === key); });
  if (!list.length) { q.out.push('Уже забрано'); return; }
  const x = inv(st, id), got = [];
  list.forEach(function (z) {
    const pz = z.prize;
    if (pz.t === 'gem') { if (!freeGems(st, id, pz.n)) { got.push(cPrizeText(pz) + ' (🐷 у скарбничку дня — відкриється з нормою)'); return; } }
    else if (pz.t === 'food') x.food += pz.n;
    else if (pz.t === 'ice') x.ice += pz.n || 1;
    else if (pz.t === 'aura') { st.temp = st.temp || {}; const t = st.temp[id] = st.temp[id] || {}; t.aura = Math.max(Date.now(), t.aura || 0) + pz.days * 86400000; }
    else if (pz.t === 'piece') { const h = houseOf(st, id); h.pc++; h.n++; }
    else if (pz.t === 'disc') { x.disc = { n: pz.n, left: ((x.disc && x.disc.n === pz.n ? x.disc.left : 0) || 0) + pz.k }; }
    else if (pz.t === 'bone') { const h = houseOf(st, id); h.bones = (h.bones || 0) + 1; h.meat = (h.meat || 0) + 1; }
    else if (pz.t === 'care') { const h = houseOf(st, id); careOf(h, dayKey(Date.now(), st.cfg)); careAdd(h, pz.n); }
    else if (pz.t === 'snow') { const h = houseOf(st, id), xm = xmOf(h); xm.snow = (xm.snow || 0) + pz.n; }
    else if (pz.t === 'boost') { st.boosts = st.boosts || {}; const bb = st.boosts[id] = st.boosts[id] || {}; bb[pz.k] = { until: Math.max(Date.now(), (bb[pz.k] || {}).until || 0) + 86400000 }; }
    else if (pz.t === 'crown' && !giveExcl(st, id, 'crown', pz.days)) { const gn = freeGems(st, id, 15); got.push('корона зайнята — замість неї +15 💎' + (gn ? '' : ' (🐷 у скарбничку дня — відкриється з нормою)')); return; }
    got.push(cPrizeText(pz));
  });
  st.prizes = st.prizes.filter(function (z) { return list.indexOf(z) < 0; });
  q.out.push('🎁 ' + got.join(' · '));
}
function buyExcl(st, id, k, q) {
  const E = EXCL[k]; if (!E) { q.out.push('Такого немає'); return; }
  const x = inv(st, id); if (x.gems < E.price) { q.out.push('Не вистачає ' + money(E.price - x.gems) + ' 💎'); return; }
  x.gems = money(x.gems - E.price); dayAdd(st, id, 'style', E.price); giveExcl(st, id, k, 7);
  q.out.push(E.icon + ' ' + E.label + ' твоя на 7 днів!');
  const pe = st.people[id]; if (false && pe) sayK(st, 'excl:' + k, E.icon + ' ' + esc(pe.name) + ' ' + verb(pe, MSG.buyExcl.zabrav, MSG.buyExcl.zabrala) + MSG.buyExcl.ekskliuzyv + E.label + MSG.buyExcl.na_tyzhden_poky);
}
function appContest(st, id, now) {
  const day = dayKey(now, st.cfg), wk = weekKey(day), w = (st.cwins || {})[wk] || {};
  return { ends: nextHour(0), done: !!(st.contestDone || {})[day],
    last: (function () { const ks = Object.keys(st.contestLog || {}).filter(function (k) { return k < day; }).sort(); return ks.length ? { day: ks[ks.length - 1], list: st.contestLog[ks[ks.length - 1]] } : null; })(),
    turbo: !!(((st.boosts || {})[id] || {}).turbo && st.boosts[id].turbo.day === day),
    list: contestsOf(day).map(function (c) { return { pz: c.prize, id: c.id, hint: c.hint, go: c.go, icon: c.icon, label: c.label, unit: c.unit, prize: cPrizeText(c.prize), first: !!c.first,
      board: Object.keys(st.people).map(function (u) { const ft = c.first ? (((st.firstLog || {})[day] || {})[c.id] || {})[u] : 0; return { id: u, v: contestVal(st, c.id, u, day), at: ft ? hhmm(ft) : '' }; }).sort(function (a, b) { return b.v - a.v; }) }; }),
    prizes: (st.prizes || []).filter(function (z) { return String(z.uid) === String(id); }).map(function (z) { return { id: z.id, icon: z.icon, label: z.label, text: cPrizeText(z.prize), day: z.day }; }),
    week: Object.keys(st.people).map(function (u) { return { id: u, wins: w[u] || 0 }; }).sort(function (a, b) { return b.wins - a.wins; }) };
}
// ↩️ Action history: what each press changed in money, crystals and stats (numbers only), so the owner can roll it back.
// A snapshot of these parts is taken when the state loads; saveState logs the difference under the current action.
const HIST_ROOTS = ['balance', 'inv', 'stats', 'bank', 'gemLog', 'dayLog', 'snow', 'qlog', 'qall', 'count', 'invWallet', 'house'];
let HSNAP = null, ACT = null;
function histPick(st) { const o = {}; HIST_ROOTS.forEach(function (k) { if (st[k] !== undefined) o[k] = st[k]; }); return JSON.stringify(o); }
function numDiff(a, b, path, out) {
  if (typeof b === 'number') { if (a === undefined || typeof a === 'number') { const d = b - (a || 0); if (Math.abs(d) > 1e-9) out.push([path, Math.round(d * 1e6) / 1e6]); } return; }
  if (b && typeof b === 'object' && !Array.isArray(b)) Object.keys(b).forEach(function (k) { numDiff(a && typeof a === 'object' && !Array.isArray(a) ? a[k] : undefined, b[k], path.concat(k), out); });
}
function histLog(st) {
  if (!HSNAP) return;
  const now = histPick(st);
  if (ACT && now !== HSNAP) {
    const d = []; numDiff(JSON.parse(HSNAP), JSON.parse(now), [], d);
    if (d.length) {
      const H = st.hist = st.hist || [], last = H[H.length - 1];
      if (last && last.req === ACT.req) last.d = mergeDiff(last.d, d);
      else H.push({ id: (st.histSeq = (st.histSeq || 0) + 1), req: ACT.req, at: Date.now(), uid: String(ACT.uid), label: ACT.label, d: d });
      while (H.length > 30) H.shift(); // 7.12: 30 actions of the last day (it was 150 of 4 days: ⅔ of the whole state)
      const cut = Date.now() - 86400000; while (H.length && H[0].at < cut) H.shift();
    }
  }
  HSNAP = histPick(st);
}
function mergeDiff(a, b) { const m = {}; a.concat(b).forEach(function (x) { const k = JSON.stringify(x[0]); m[k] = m[k] ? [x[0], Math.round((m[k][1] + x[1]) * 1e6) / 1e6] : x; }); return Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return Math.abs(x[1]) > 1e-9; }); }
function histUndo(st, id) {
  const e = (st.hist || []).filter(function (x) { return x.id === +id; })[0];
  if (!e || e.u) return null;
  e.d.forEach(function (x) {
    let o = st; const path = x[0];
    for (let i = 0; i < path.length - 1; i++) { if (!o[path[i]] || typeof o[path[i]] !== 'object') o[path[i]] = {}; o = o[path[i]]; }
    const k = path[path.length - 1]; o[k] = Math.round(((typeof o[k] === 'number' ? o[k] : 0) - x[1]) * 1e6) / 1e6;
  });
  e.u = Date.now(); return e;
}
// what an entry did to people's money and crystals, for the list
function histSum(e) {
  const o = {};
  e.d.forEach(function (x) { const p = x[0];
    if (p[0] === 'balance' && p.length === 2) { o[p[1]] = o[p[1]] || {}; o[p[1]].uah = money((o[p[1]].uah || 0) + x[1]); }
    if (p[0] === 'inv' && p[2] === 'gems') { o[p[1]] = o[p[1]] || {}; o[p[1]].gems = money((o[p[1]].gems || 0) + x[1]); }
    if (p[0] === 'stats' && p[1].indexOf('d:') === 0 && p[3] === 'g') { o[p[2]] = o[p[2]] || {}; o[p[2]].norm = money((o[p[2]].norm || 0) + x[1]); }
    if (p[0] === 'stats' && p[1].indexOf('d:') === 0 && p[3] === 'n') { o[p[2]] = o[p[2]] || {}; o[p[2]].n = (o[p[2]].n || 0) + x[1]; }
  });
  return o;
}
function btnLabel(st, parts) { // a bot button, said the same way as in the app
  const a = parts[0];
  if (a === 'done') { const k = KINDS[parts[1]]; return '🌾 Збір у чаті' + (k ? ': ' + k.title(st.cfg).replace(/^\S+\s/, '') : ''); }
  if (a === 'trt') return '🍬 Смаколики видано';
  if (a === 'tok') return '✅ Підтвердження завдань'; if (a === 'tno') return '❌ Відхилення завдань';
  if (a === 'task') return actLabel(st, 'task', { id: parts[1] });
  return '🤖 ' + parts.join(':').slice(0, 40);
}
function appHistory(st) {
  return (st.hist || []).slice().reverse().map(function (e) { return { id: e.id, at: e.at, uid: e.uid, who: nameOf(st, e.uid), label: e.label, undone: !!e.u, sum: histSum(e), n: e.d.length }; });
}
const ACT_LABELS = { treats: '🍬 Смаколики', harvest: '🌾 Збір', task: '📋 Завдання', buy: '🛍 Покупка', food: '🍖 Корм', gemx: '💱 Обмін кристалів', use: '🎟 Купон', feed: '🍖 Нагодувати', item: '🎒 Предмет', look: '🎨 Стиль', tr: '🤝 Торгівля', claim: '🏅 Досягнення', pledge: '💼 Внесок у збір', ivtake: '💰 Забрати дохід', tree: '🎄 Ялинка', house: '🧸 Будиночок', boost: '⚡ Буст', prize: '🏆 Приз', excl: '✨ Ексклюзив' };
// 💎 a coarse label for the crystals view: where crystals came from / went to
const GEM_HOUSE = { care: '💛 Турбота', give: '🦴 Подарунки', feed: '🥣 Корм', feederBuy: '🥣 Корм', feederUp: '🥣 Годівничка', buy: '🧸 Меблі й пазли', buyPiece: '🧸 Меблі й пазли', next: '🧸 Меблі й пазли', up: '🧸 Меблі й пазли',
  buyMail: '📮 Пошта', mailClaim: '📮 Пошта', mailOpen: '📮 Пошта', mailUp: '📮 Пошта', mailWant: '📮 Пошта', buyTree: '🎄 Свято', treeBuy: '🐶 Одяг улюбленця', wear: '🐶 Одяг улюбленця', tc: '🎄 Свято', tclick: '🎄 Свято',
  charge: '🎄 Свято', xbuy: '🎄 Свято', xchg: '🎄 Свято', snowBuy: '🎄 Свято', wheelSpin: '🎡 Колесо', wheelRe: '🎡 Колесо', wheelTake: '🎡 Колесо', adopt: '🐶 Цуценя', claim: '🏅 Нагороди', visit: '🚪 Гості', like: '🚪 Гості' };
const GEM_ACT = { fundBuy: '🏠 Бонус за вкладення', fundSave: '🏠 Бонус за вкладення', fundReNow: '🔁 Бонус за реінвест', fundRe: '🔁 Бонус за реінвест', fundGems: '🏠 Бонус за нерухомість', task: '📋 Завдання й квести', harvest: '🌾 Збори й маршрут', decide: '📋 Завдання й квести',
  claim: '🏅 Нагороди', prize: '🏆 Призи', boost: '⚡ Бусти', excl: '🎨 Стиль', look: '🎨 Стиль', wear: '🎨 Стиль', buy: '🛍 Магазин', food: '🍖 Корм', feed: '🍖 Корм', pet: '🐶 Улюбленець', tree: '🎄 Ялинка', tr: '🤝 Торгівля',
  item: '🎒 Предмети', use: '🎒 Предмети', goodsBuy: '🛒 Запаси', treats: '🍬 Смаколики', ivtake: '💼 Дохід з інвестицій', undo: '↩️ Скасування' };
function gemLabel(action, a) { return action === 'house' ? GEM_HOUSE[(a || {}).op] || '🧸 Будиночок' : GEM_ACT[action] || ACT_LABELS[action] || action; }
let LED_GL = null;
function actLabel(st, action, a) {
  a = a || {};
  if (action === 'harvest') { const k = KINDS[a.kind]; return '🌾 Збір: ' + (a.crop ? (CROPS[a.crop] || {}).label || a.crop : k ? k.title(st.cfg).replace(/^\S+\s/, '') : a.kind); }
  if (action === 'task') { const t = taskDef(String(a.id)); const qq = questById(String(a.quest || '')); return '📋 ' + (t ? (qq ? qq.label : t.label) : a.id) + (a.chars ? ' · ' + [].concat(a.chars).join(', ') : ''); }
  return ACT_LABELS[action] || action;
}
function saveState(st) {
  dayTrack(st);
  try { ledCheck(st); } catch (e) { console.error(e); }
  try { histLog(st); } catch (e) { console.error(e); }
  delete st._own;
  try { tgFlush(); } catch (e) { console.error(e); } // ⚡ the request's Telegram calls, all at once (message ids land in st first)
  saveV1(st); // 7.12 evening: back to the old, proven format (v2 hung the live bot)
}
function saveV1(st) {
  const s = JSON.stringify(st), out = {}, K = stateKey(), p = props();
  let n = 0; for (let i = 0; i < s.length; i += ST_CH) out[K + '_' + n++] = s.slice(i, i + ST_CH);
  out[K + '_N'] = String(n);
  if (V2_LEFT !== false) { // leftovers of v2 (or the beta copy while moving back): one call rewrites the store without them
    const all = p.getProperties(), junk = Object.keys(all).filter(function (k) { return k.indexOf(K + '.') === 0 || k === K + '_I' || k === K + '_V' || (!SANDBOX && k.indexOf('BETA') === 0); });
    if (junk.length) { const keep = {}, mine = new RegExp('^' + K + '_(\\d+|N)$'); Object.keys(all).forEach(function (k) { if (junk.indexOf(k) < 0 && !mine.test(k)) keep[k] = all[k]; });
      Object.keys(out).forEach(function (k) { keep[k] = out[k]; }); p.setProperties(keep, true); V2_LEFT = false; ST_OLD[K] = null; return; }
    V2_LEFT = false;
  }
  const old = +(p.getProperty(K + '_N') || 0);
  p.setProperties(out);
  for (let i = n; i < old; i++) p.deleteProperty(K + '_' + i);
  ST_OLD[K] = null;
}
let V2_LEFT = null;
function saveV2(st) {
  const K = stateKey(), now = stNames(st), old = ST_OLD[K], fresh = !old, out = {}, I = {}, gone = [];
  let oldI = null; if (!fresh) { oldI = {}; Object.keys(old).forEach(function (nm) { oldI[nm] = Math.max(1, Math.ceil(old[nm].length / ST_CH)); }); }
  Object.keys(now).forEach(function (nm) { const v = now[nm], n = Math.max(1, Math.ceil(v.length / ST_CH)); I[nm] = n;
    if (!fresh && old[nm] === v) return;
    for (let i = 0; i < n; i++) out[K + '.' + nm + '.' + i] = v.slice(i * ST_CH, (i + 1) * ST_CH);
    if (oldI && oldI[nm] > n) for (let i = n; i < oldI[nm]; i++) gone.push(K + '.' + nm + '.' + i); });
  if (oldI) Object.keys(oldI).forEach(function (nm) { if (!(nm in now)) for (let i = 0; i < oldI[nm]; i++) gone.push(K + '.' + nm + '.' + i); });
  if (fresh || JSON.stringify(I) !== JSON.stringify(oldI)) { out[K + '_I'] = JSON.stringify(I); out[K + '_V'] = '2'; }
  const p = props();
  if (fresh && !SANDBOX) try { stClear('BETA'); } catch (e) {} // the move needs room: the beta copy is rebuilt from the farm when opened
  if (Object.keys(out).length) p.setProperties(out);
  gone.forEach(function (k) { p.deleteProperty(k); });
  if (fresh) { const all = p.getProperties(); Object.keys(all).forEach(function (k) { if (k === K || /^(STATE|BETA)_(N|\d+)$/.test(k) && k.indexOf(K + '_') === 0) p.deleteProperty(k); }); } // the old format is gone
  ST_OLD[K] = now;
}
function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function person(st, user) {
  let p = st.people[user.id];
  if (!p) {
    const name = user.first_name || user.username || ('id ' + user.id);
    const share = String(user.id) === String(st.owner) ? 50 : st.cfg.share;
    p = st.people[user.id] = { name: name, female: isFemale(name), share: share, norm: normFor(st.cfg, share) };
  }
  return p;
}
function nameOf(st, id) { return st.people[id] ? st.people[id].name : 'id ' + id; }
// The owner's name as he introduced himself to the bot (/iam), used everywhere instead of "тато"
function ownerName(st) { return st.owner && st.people[st.owner] ? st.people[st.owner].name : 'власник'; }
function ownerVerb(st, m, f) { const p = st.people[st.owner]; return p ? verb(p, m, f) : m; }
// Each person's colour in progress bars: the owner green, then yellow, blue… (changeable in ⚙️ → 👥 Люди)
const COLORS = ['🟩', '🟨', '🟦', '🟪', '🟧', '🟥', '🟫'];
function colorOf(st, id) {
  const p = st.people[id];
  if (p && p.color) return p.color;
  if (String(id) === String(st.owner)) return COLORS[0];
  const others = Object.keys(st.people).filter(function (k) { return String(k) !== String(st.owner); });
  const i = others.indexOf(String(id));
  return COLORS[1 + (i < 0 ? 0 : i) % (COLORS.length - 1)];
}

// ---------------------------------------------------------------- Telegram
// 💾 every evening the whole state goes to the owner's private chat as a file (silent): a copy outside Google
function backupToOwner(st) {
  try {
    if (!st.owner) return;
    const name = 'farm-backup-' + dayKey(Date.now(), st.cfg) + '.json';
    UrlFetchApp.fetch('https://api.telegram.org/bot' + props().getProperty('BOT_TOKEN') + '/sendDocument', { method: 'post', muteHttpExceptions: true,
      payload: { chat_id: String(st.owner), disable_notification: 'true', caption: '💾 Резервна копія ферми', document: Utilities.newBlob(readState(), 'application/json', name) } });
  } catch (err) { console.error(err); }
}
// ⚡ 7.12: inside an app request or a button press, calls whose answer nobody waits for (deletes, edits, reactions,
// keyed group messages) are queued and sent together in parallel right before the state is saved.
let TG_Q = null, TG_TOKEN = null; const TG_DEFER = false; // 7.12 evening: off — every call is sent at once, as before
const TG_LATER = { deleteMessage: 1, deleteEphemeralMessage: 1, setMessageReaction: 1, editMessageText: 1, editMessageReplyMarkup: 1, editMessageCaption: 1 };
function tgUrl(method) { if (!TG_TOKEN) TG_TOKEN = props().getProperty('BOT_TOKEN'); return 'https://api.telegram.org/bot' + TG_TOKEN + '/' + method; }
function tgFlush() {
  if (!TG_Q || !TG_Q.length) return; const Q = TG_Q; TG_Q = [];
  let rs = []; try { rs = UrlFetchApp.fetchAll(Q.map(function (x) { return { url: tgUrl(x.m), method: 'post', contentType: 'application/json', payload: JSON.stringify(x.p), muteHttpExceptions: true }; })); } catch (e) { console.error(e); }
  Q.forEach(function (x, i) { let out = { ok: false }; try { out = JSON.parse(rs[i].getContentText()); } catch (e) {} if (!out.ok) console.error('Telegram ' + x.m + ' failed: ' + JSON.stringify(out).slice(0, 300));
    if (x.cb) try { x.cb(out); } catch (e) { console.error(e); } });
}
function tg(method, payload, cb) {
  if (SANDBOX) { const r0 = { ok: true, result: { message_id: 0 } }; if (cb) cb(r0); return r0; } // beta: nothing goes to Telegram
  if (TG_Q && TG_DEFER && (TG_LATER[method] || cb)) { TG_Q.push({ m: method, p: payload, cb: cb }); return { ok: true, result: {}, later: true }; }
  const url = tgUrl(method);
  const res = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true,
  });
  const out = JSON.parse(res.getContentText());
  if (!out.ok) console.error('Telegram ' + method + ' failed: ' + res.getContentText());
  return out;
}
// A message in the group that only one person sees (Bot API 10.2+): inventory, shop, achievements and the like.
// Personal things never go to the group for everyone: if Telegram refuses the ephemeral message, it goes to the
// person's private chat with the bot (works once they pressed Start there).
function ephParams(uid, q) { const e = { receiver_user_id: Number(uid) }; if (q && q.id) e.callback_query_id = q.id; return e; }
function sayTo(st, uid, text, markup, q, key) {
  key = 'view'; // one personal message per person at a time, whatever it is: the new one replaces the old
  dropEph(st, uid, key);
  const p = { chat_id: st.group, text: text, parse_mode: 'HTML', ephemeral_message_parameters: ephParams(uid, q) };
  if (markup) p.reply_markup = markup;
  let r = tg('sendMessage', p);
  if ((!r || !r.ok) && q) { p.ephemeral_message_parameters = ephParams(uid); r = tg('sendMessage', p); }
  if (r && r.ok) return keepEph(st, uid, key, r);
  console.error('ephemeral failed, sending privately to ' + uid);
  return keepEph(st, uid, key, say(uid, text, markup), true);
}
// One message of each kind in the group: a new one deletes the previous one of the same kind (like the menu).
function dropK(st, key) {
  st.msgs = st.msgs || {};
  if (st.msgs[key]) tg('deleteMessage', { chat_id: st.group, message_id: st.msgs[key] });
  delete st.msgs[key];
}
function keepK(st, key, r) { st.msgs = st.msgs || {}; if (r && r.ok && r.result && r.result.message_id) st.msgs[key] = r.result.message_id; return r; }
function sayK(st, key, text, markup) { dropK(st, key); // ⚡ queued inside a request: the message id is kept once it is sent
  if (TG_Q && TG_DEFER && !SANDBOX) { const p = { chat_id: st.group, text: text, parse_mode: 'HTML' }; if (markup) p.reply_markup = markup; return tg('sendMessage', p, function (r) { keepK(st, key, r); }); }
  return keepK(st, key, say(st.group, text, markup)); }
function sayKS(st, key, text, markup) { dropK(st, key); return keepK(st, key, say(st.group, text, markup)); } // when the caller needs the id right away
// Personal messages: one per person at a time; the older one is deleted.
function dropEph(st, uid, key) {
  st.eph = st.eph || {}; const m = (st.eph[uid] || {})[key];
  if (!m) return;
  if (m.e) tg('deleteEphemeralMessage', { chat_id: st.group, receiver_user_id: Number(uid), ephemeral_message_id: m.e });
  else if (m.p) tg('deleteMessage', { chat_id: uid, message_id: m.p });
  delete st.eph[uid][key];
}
function keepEph(st, uid, key, r, privately) {
  if (!key || !r || !r.ok || !r.result) return r;
  st.eph = st.eph || {}; st.eph[uid] = st.eph[uid] || {};
  st.eph[uid][key] = privately ? { p: r.result.message_id } : { e: r.result.ephemeral_message_id || r.result.message_id };
  return r;
}
function say(chatId, text, markup) {
  const p = { chat_id: chatId, text: text, parse_mode: 'HTML' };
  if (markup) p.reply_markup = markup;
  return tg('sendMessage', p);
}
function toast(q, text) {
  if (q && q.app) { if (text) q.out.push(String(text).replace(/<[^>]+>/g, '')); return; } // 📱 Mini App: collected and returned as JSON
  tg('answerCallbackQuery', { callback_query_id: q.id, text: String(text).slice(0, 190) });
}
// Button colors (Bot API 9.4): green to take/confirm, red to postpone/cancel, blue to buy/invest/use.
const BUTTON_STYLE = [
  [/^(done|daily:done|task|prize|payout|ivdone|ivsellok|ivtake|icebought|tok|petok|pet:take|pet:dar:)/, 'success'],
  [/^(later|stop|ivcancel|daily:later|faq:home|tno|petno)/, 'danger'],
  [/^(buy|iv:|ivshow|inv:|here|quiz|pet:feed|pet:start|pet:treat|pet:daru)/, 'primary'],
];
function button(text, data) {
  const b = { text: text, callback_data: data };
  BUTTON_STYLE.some(function (x) { if (x[0].test(data)) { b.style = x[1]; return true; } return false; });
  return b;
}
function lockedButton(text) { return { text: text, disabled: {} }; } // Bot API 10.3: shown, does nothing
function kindsOf(kind) { return kind === 'both' ? ['beds', 'plots'] : [kind]; }
function rewardOf(kind, cfg) { return kindsOf(kind).reduce(function (a, k) { return a + KINDS[k].reward(cfg); }, 0); }
// The first seedbed harvest of a day is the night crop (Chili Pepper, slow): it is paid like Cactus/Turmeric,
// whatever grows during the day.
function nightFirst(st, kind, now) { return kind === 'beds' && st.cfg.bedCrop !== 'tc' && !((st.count[dayKey(now || Date.now(), st.cfg)] || {}).beds); }
function hcfg(st, kind, now) { if (st._crop && kind === 'beds') return Object.assign({}, st.cfg, { bedCrop: st._crop }); return nightFirst(st, kind, now) ? Object.assign({}, st.cfg, { bedCrop: 'tc' }) : st.cfg; }
function rewardNow(st, kind) { return money(kindsOf(kind).reduce(function (a, k) { return a + KINDS[k].reward(hcfg(st, k)); }, 0)); }
function harvestButtons(kind, st) {
  const rows = [[button(TRUST_ON(st) ? (kind === 'both' ? '✅ Зібрано все! +' : '✅ Зібрано! +') + remGems(st, kind) + ' ' + GEM : (kind === 'both' ? '✅ Зібрано все! (отримати ' : '✅ Зібрано! (отримати ') + rewardNow(st, kind) + ' грн)', 'done:' + kind)],
                [button('⏳ Зараз не можу (+' + dur(st.cfg.snooze) + ')', 'later:' + kind)]];
  if (allNormsDone(st, Date.now())) rows.push([button('🛑 На сьогодні все', 'stop:' + kind)]);
  return { inline_keyboard: rows };
}
const MONEY_BUTTON = { inline_keyboard: [[button('💸 Отримати мої гроші', 'payout')]] };
// The menu holds what people actually want between reminders: start or pause the day, see what is next,
// get credit for a harvest done before the reminder came, see earnings, get money. Settings live only in the owner's private chat (/menu there).
// The menu is grouped (Hick's law: fewer choices at once = faster decisions, kids especially):
// on top what is done every day, then 3 folders. Folders and everything in them are personal messages,
// so one person browsing does not change the chat for the others; each view has "⬅️" back to its folder.
function menuKeyboard(st) {
  const s = st && st.season, app = appTgLink();
  return { inline_keyboard: (app ? [[{ text: '📱 Відкрити ферму', url: app }]] : []).concat(s ? [[button('🎪 ' + SEASONS[s.type].icon + ' Сезон: ' + SEASONS[s.type].name + ' · день ' + seasonDayN(st) + ' з ' + s.days, 'menu:season')]] : []).concat([
    [button('▶️ Почати день', 'menu:go'), button('⏰ Що далі?', 'menu:next')],
    [button('✅ Я вже зібрав(ла)…', 'menu:early')],
    [button('👤 Я', 'menu:my'), button('🎮 Ігри й нагороди', 'menu:play')],
    [button('🏡 Ферма', 'menu:farmg'), button('❓ Питання', 'menu:faq')],
  ]) };
}
// 📱 Mini App links: the page itself (with this bot's address in ?api=) and a t.me link that opens it from any chat
function appFullUrl() { const u = props().getProperty('APP_URL'), api = props().getProperty('WEBAPP_URL'); return u && api ? u + '?api=' + encodeURIComponent(api) : ''; }
function appTgLink() { const u = props().getProperty('BOT_USERNAME'); return u && props().getProperty('APP_URL') ? 'https://t.me/' + u + '?startapp=farm' : ''; }
const FOLDERS = {
  my: { title: '👤 Я', text: 'Твій заробіток, речі й значки.', rows: [
    [['📊 Зароблено на фермі', 'menu:stats'], ['🎒 Інвентар', 'menu:inv']],
    [['🏅 Досягнення', 'menu:ach'], ['🐾 Улюбленець', 'menu:pet']],
    [['🔁 Торгівля', 'menu:trade']] ] },
  play: { title: '🎮 Ігри й нагороди', text: 'Кристали, магазин і перегони.', rows: [
    [['💎 Заробити кристали', 'menu:earn']],
    [['🛒 Магазин', 'menu:shop'], ['🏁 Перегони', 'menu:race']] ] },
  farmg: { title: '🏡 Ферма', text: 'Наша земля, статистика всієї родини і пауза.', rows: [
    [['🏡 Наша ферма', 'menu:farm'], ['📈 Статистика', 'menu:table']],
    [['😴 Пауза до завтра', 'menu:pause']] ] },
};
const FOLDER_OF = { pet: 'my', stats: 'my', payout: 'my', inv: 'my', ach: 'my', trade: 'my', myinv: 'my', invest: 'farmg', earn: 'play', shop: 'play', race: 'play', goals: 'play', farm: 'farmg', table: 'farmg' };
function folderView(f, st, id) {
  const F = FOLDERS[f];
  return { text: f === 'my' && st && id ? myDash(st, String(id)) : F.title + '\n' + F.text, kb: { inline_keyboard: F.rows.map(function (r) { return r.map(function (x) { return button(x[0], x[1]); }); }).concat([[button('✖️ Закрити', 'menu:close')]]) } };
}
// 👤 Я: everything personal at a glance, the buttons below open the details
function myDash(st, id) {
  const now = Date.now(), pe = st.people[id], x = inv(st, id), lines = ['👤 ' + b(nameOf(st, id))];
  lines.push(TRUST_ON(st) ? GEM + ' ' + b(x.gems) : '💰 Баланс: ' + grn(st.balance[id] || 0) + ' · ' + GEM + ' ' + b(x.gems));
  if (pe) {
    const done = doneToday(st, id, now), norm = pe.norm || 0;
    lines.push('🎯 Сьогодні: ' + b(money(done) + ' / ' + norm + ' грн') + ' ' + (norm && done >= norm ? '✅ норму виконано' : sbar(norm ? done / norm : 0)));
  }
  const n = streakOf(st, id, now);
  lines.push('🔥 Стрік: ' + b(n + ' ' + plural(n, ['день', 'дні', 'днів'])));
  const sh = myShares(st, id), w = money((st.invWallet || {})[id] || 0);
  if (!TRUST_ON(st) && (sh.length || w)) lines.push('🏦 Інвестиції: +' + mon(sh.reduce(function (a, p) { return a + offerDaily(st, p) * shareOf(p, id); }, 0)) + ' грн/міс' + (w ? ' · до виплати ' + grn(w) : ''));
  const pet = petOf(st, id);
  if (pet && petOk(pet)) { petTick(st, pet, now); lines.push(petFace(pet) + ' ' + esc(pet.name) + ' · рівень ' + petLevel(pet) + ' · ситість ' + Math.round(pet.fed) + '%' + (pet.fed < st.cfg.pet.min ? ' 🥺 голодн' + pv(pet, 'ий', 'а') : '')); }
  const items = [];
  if (x.gift.length) items.push('🎁 приз чекає!');
  if (x.ice) items.push('🍦 ' + x.ice);
  if (x.vac.length) items.push('🏖 ' + x.vac.length);
  if (x.cash && !TRUST_ON(st)) items.push('💵 ' + money(x.cash) + ' грн');
  if (x.freeze) items.push('❄️ ' + x.freeze);
  if (x.food) items.push('🍖 ' + x.food);
  Object.keys(x.coupons).forEach(function (k) { const it = shopItem(k); if (it && x.coupons[k]) items.push(it.icon + ' ' + x.coupons[k]); });
  if (items.length) lines.push('🎒 ' + items.join(' · '));
  const tr = (st.trades || []).filter(function (t) { return t.sent && String(t.turn) === id; }).length;
  if (tr) lines.push('🔔 Угоди: ' + b(tr + ' ' + plural(tr, ['чекає', 'чекають', 'чекають'])) + ' твоєї відповіді');
  return lines.join('\n');
}
// "⬅️ <folder>" under a personal view; kind is a menu item or a folder
function withBack(kb, kind) {
  const f = FOLDERS[kind] ? kind : FOLDER_OF[kind];
  if (!f) return kb;
  const rows = ((kb && kb.inline_keyboard) || []).filter(function (r) { return !(r[0] && /^menu:(my|play|farmg|close)$/.test(r[0].callback_data)); });
  return { inline_keyboard: rows.concat([[button('⬅️ ' + FOLDERS[f].title, 'menu:' + f)]]) };
}
// Only one menu in the chat: a new /menu deletes the previous one.
function sendMenu(st) {
  if (st.menuMsg) tg('deleteMessage', { chat_id: st.group, message_id: st.menuMsg });
  const r = say(st.group, MSG.sendMenu.meniu_fermy, menuKeyboard(st));
  st.menuMsg = r && r.result ? r.result.message_id : null;
}
// "Я вже зібрав(ла)…": which harvest to count
function earlyKeyboard(st) {
  return { inline_keyboard: [
    [button('🌱 Грядки (+' + rewardNow(st, 'beds') + ' грн)', 'done:beds')],
    [button(KINDS.plots.title(st.cfg) + ' (+' + KINDS.plots.reward(st.cfg) + ' грн)', 'done:plots')],
    [button('◂ Назад', 'menu:back')],
  ] };
}
function inText(ms) { // "через 1 год 25 хв"
  const min = Math.max(0, Math.round((ms - Date.now()) / 60000));
  return min < 1 ? MSG.inText.zaraz : MSG.inText.cherez + dur(min);
}
function nextText(st, now) {
  const t = st.timers, open = st.open || {};
  const at = function (k) {
    if (t[k]) return whenText(t[k].due) + ' (' + inText(t[k].due) + ')';
    return open[k] ? MSG.nextText.hotovi_zaraz_chekaiut : MSG.nextText.na_pauzi_pochaty;
  };
  return MSG.nextText.shcho_dali_n + at('beds') + '\n' + KINDS.plots.title(st.cfg) + ': ' + at('plots') +
    MSG.nextText.n_pidsumky_dnia + (t.evening ? whenText(t.evening.due) + ' (' + inText(t.evening.due) + ')' : '—') +
    (normLine(st, now) ? '\n' + normLine(st, now) : '');
}

// ---------------------------------------------------------------- time helpers
function tz() { return Session.getScriptTimeZone(); }
function hhmm(ms) { return Utilities.formatDate(new Date(ms), tz(), 'HH:mm'); }
// farm day key: the day switches in the middle of the night, so a harvest at 01:00 still counts for the evening
function dayKey(ms, cfg) {
  return Utilities.formatDate(new Date(ms), tz(), 'yyyy-MM-dd'); // calendar days: a new day starts at midnight
}
function weekKey(day) { // Monday of the farm day's week, 'YYYY-MM-DD'
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
function shortDate(day) { return +day.slice(8) + '.' + day.slice(5, 7); }
function monthKey(ms) { return Utilities.formatDate(new Date(ms), tz(), 'yyyy-MM'); }
function hourOf(ms) { return +Utilities.formatDate(new Date(ms), tz(), 'H'); }
function inWindow(ms, cfg) { const h = hourOf(ms); return h >= cfg.dayStart && h < cfg.dayEnd; }
function nextActive(ms, cfg) { // first moment >= ms inside the active hours (night -> next dayStart:00)
  if (inWindow(ms, cfg)) return ms;
  let t = Math.ceil(ms / 60000) * 60000;
  for (let i = 0; i < 48 * 60 && !inWindow(t, cfg); i++) t += 60000;
  return t;
}
// The day ends at midnight everywhere (streaks, contests, the app): the evening summary runs at 23:59, still "today".
function nextEvening() { const t = nextHour(0) - 60000; return t > Date.now() + 30000 ? t : t + 86400000; }
const WARN_HOUR = 22; // "2 hours left" before midnight
function nextHour(hour) { // next moment at hour:00
  let t = Math.ceil(Date.now() / 3600000) * 3600000;
  for (let i = 0; i < 48 && hourOf(t) !== hour; i++) t += 3600000;
  return t;
}
function whenText(ms) { // "о 12:30", "завтра о 10:00"
  const fmt = function (d) { return Utilities.formatDate(d, tz(), 'yyyy-MM-dd'); };
  const days = Math.round((new Date(fmt(new Date(ms))) - new Date(fmt(new Date()))) / 864e5);
  return (days <= 0 ? MSG.whenText.o : days === 1 ? MSG.whenText.zavtra_o : MSG.whenText.pisliazavtra_o) + hhmm(ms);
}

// ---------------------------------------------------------------- timers
// st.timers[kind] = { id, due } for 'beds', 'plots', 'daily' (morning checklist) and 'evening' (summary)
function dropTrigger(id) {
  if (!id || SANDBOX) return;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getUniqueId() === id) ScriptApp.deleteTrigger(t); });
}
function cancelTimer(st, kind) { const t = st.timers[kind]; if (t) dropTrigger(t.id); delete st.timers[kind]; }
function startTimerAt(st, kind, due) {
  cancelTimer(st, kind);
  if (SANDBOX) { st.timers[kind] = { id: 'beta', due: due }; return; }
  const t = ScriptApp.newTrigger('fire_' + kind).timeBased().after(Math.max(60 * 1000, due - Date.now())).create();
  st.timers[kind] = { id: t.getUniqueId(), due: due };
}
function startTimer(st, kind, minutes) { startTimerAt(st, kind, nextActive(Date.now() + minutes * 60 * 1000, st.cfg)); }
function scheduleDayEvents(st) {
  startTimerAt(st, 'daily', nextHour(st.cfg.dayStart));
  startTimerAt(st, 'evening', nextEvening());
  startTimerAt(st, 'warn', nextHour(Math.max(st.cfg.dayStart, WARN_HOUR))); // streak at risk
}
function fire(kind, e) {
  withLock(function () {
    const st = loadState();
    dropTrigger(e.triggerUid);
    const t = st.timers[kind];
    if (!t || t.id !== e.triggerUid || !st.group) return;
    delete st.timers[kind];
    if (kind === 'daily') { startTimerAt(st, 'daily', nextHour(st.cfg.dayStart)); saveState(st); postDaily(st); if (TRUST_ON(st)) { trPay(st, Date.now()); trReitPull(st); if (!trSheetPull(st) && (new Date().getDate() === 1 || !trustOf(st).calAt || Date.now() - trustOf(st).calAt > 7 * 86400000)) trIcsPull(st); loanPull(st); } pricesNag(st); seasonMorning(st); schedLoad(st); armQuest(st); saveState(st); return; }
    if (kind === 'evening') {
      startTimerAt(st, 'evening', nextEvening());
      if (!st.timers.warn) startTimerAt(st, 'warn', nextHour(Math.max(st.cfg.dayStart, WARN_HOUR)));
      if (st.eveningDone === dayKey(Date.now(), st.cfg)) { saveState(st); return; } // already settled today (the old 23:00 run)
      st.eveningDone = dayKey(Date.now(), st.cfg);
      const at = hourOf(Date.now()) < st.cfg.dayStart ? Date.now() - (hourOf(Date.now()) + 1) * 3600000 : Date.now(); // the summary at 24:00 belongs to the day that just ended
      const streaks = settleStreaks(st, at).concat(dwSettle(st, at)), divs = payDividends(st, at), contest = settleContests(st, at);
      saveState(st); postEvening(st, streaks, divs); try { ledDM(st, dayKey(at, st.cfg)); } catch (e) { console.error(e); } if (contest) sayK(st, 'contest', contest); backupToOwner(st); checkAchAll(st); updateTags(st); maybeFinishRace(st); seasonEvening(st); saveState(st); return;
    }
    if (kind === 'warn') { startTimerAt(st, 'warn', nextHour(Math.max(st.cfg.dayStart, WARN_HOUR))); saveState(st); postStreakWarn(st); saveState(st); return; }
    if (kind === 'nag') { postNag(st); saveState(st); return; }
    if (kind === 'quest') { postQuest(st); armQuest(st); saveState(st); return; }
    if (!inWindow(Date.now(), st.cfg)) { startTimer(st, kind, 0); saveState(st); return; } // night: wait for the morning
    // Together: if the other kind is due within `together` minutes, wait for it and send one reminder for both.
    const other = kind === 'beds' ? 'plots' : 'beds', ot = st.timers[other], wait = ot ? ot.due - Date.now() : Infinity;
    if (st.cfg.together && wait <= 90 * 1000) { cancelTimer(st, other); postBoth(st); saveState(st); return; }
    if (st.cfg.together && wait <= st.cfg.together * 60 * 1000) { startTimerAt(st, kind, ot.due); saveState(st); return; }
    postReminder(st, kind);
    saveState(st);
  });
}
function fire_beds(e) { fire('beds', e); }
function fire_plots(e) { fire('plots', e); }
function fire_slot(e) { fire('plots', e); } // timers created by v3
function fire_daily(e) { fire('daily', e); }
function fire_evening(e) { fire('evening', e); }
function fire_nag(e) { fire('nag', e); }
function fire_warn(e) { fire('warn', e); }
function fire_quest(e) { fire('quest', e); }
// ⚔️ 16.12: 5 min before Halcyona and RD a message in the chat (only on servers where a character has the gear score; not at night)
const QUEST_PING = ['halcy', 'rd'];
function questPingOk(st) { const ok = {};
  st.cfg.chars.forEach(function (c) { QUEST_PING.forEach(function (id) { if ((+c.gs || 0) >= questById(id).gs) ok[id + ':' + (c.srv || 'am')] = 1; }); });
  return ok; }
function armQuest(st) {
  const now = Date.now(), ok = questPingOk(st), last = st.questLast || 0;
  const w = questWindows(st, now).filter(function (x) { const at = x.s - 300000; return ok[x.q + ':' + x.srv] && x.s > last && at > now && inWindow(at, st.cfg); })[0];
  if (w) startTimerAt(st, 'quest', w.s - 300000); else cancelTimer(st, 'quest');
}
function postQuest(st) {
  const now = Date.now(), ok = questPingOk(st);
  const ws = questWindows(st, now).filter(function (x) { return ok[x.q + ':' + x.srv] && x.s > (st.questLast || 0) && x.s <= now + 15 * 60000; });
  if (!ws.length) return;
  st.questLast = ws[ws.length - 1].s;
  const srvs = {}; ws.forEach(function (x) { srvs[x.srv] = 1; });
  const many = Object.keys(srvs).length > 1;
  sayK(st, 'quest', '⚔️ ' + b('Через 5 хв: ' + ws.map(function (x) { return questById(x.q).label + (many ? ' (' + SRV[x.srv] + ')' : ''); }).join(', ') + '!') + '\nХто йде? 🙋');
}

// ---------------------------------------------------------------- norms and stats
function today(st, now) { return st.stats['d:' + dayKey(now, st.cfg)] || {}; }
// The farm's reference day (еталон), the base of norms, plot income and payback: Cactus/Turmeric in the seedbeds,
// 2/3 of the composter spots as Clover bundles and 1/3 as composters (worms), 6 harvests of each a day. It does not
// depend on what is planted today, only on the land: more plots or neutral land -> more pay per harvest -> a bigger norm.
const BOT_VER = '420'; // set by bump.sh on every push
const REF_DEF = { bedCrop: 'narcissus', bundleCrop: 'clover', bundleShare: 2 / 3, runs: 6, bedRuns: 6, plotRuns: 6 };
let REF_OVR = null; // the owner's reference day (st.cfg.ref), set when the state is loaded
const REF = {
  get bedCrop() { return (REF_OVR || {}).bedCrop || REF_DEF.bedCrop; }, get bundleCrop() { return (REF_OVR || {}).bundleCrop || REF_DEF.bundleCrop; },
  get bundleShare() { const v = (REF_OVR || {}).bundleShare; return v === undefined ? REF_DEF.bundleShare : v; }, get runs() { return (REF_OVR || {}).runs || REF_DEF.runs; },
  get bedRuns() { const o = REF_OVR || {}; return o.bedRuns || o.runs || REF_DEF.bedRuns; }, get plotRuns() { const o = REF_OVR || {}; return o.plotRuns || o.runs || REF_DEF.plotRuns; }, // harvests a day: seedbeds and composters/bundles apart
};
function refCfg(c) { // the farm's config as in the reference day
  const f = farmCalc(c), nTot = (c.neutral || 0) + (c.nbundles || 0), nb = Math.round(nTot * REF.bundleShare);
  return Object.assign({}, c, { bedCrop: REF.bedCrop, bundleCrop: REF.bundleCrop, bedTimer: 0, plotTimer: 0,
    bundles: Math.round(f.spots * REF.bundleShare), nbundles: nb, neutral: nTot - nb });
}
function farmMax(c) {
  const r = refCfg(c), e = extraMax(c); // what work earns in a reference day (the harvester's pay): reachable by anyone who does their share
  return money(REF.bedRuns * KINDS.beds.reward(r) + REF.plotRuns * KINDS.plots.reward(r) + e.quest + e.auto);
}
// ⚔️ Daily quests and autofarms: income we can count exactly (honor sold on the AH, gold from RD, the buffalo autofarm).
// Halcyona: the first one of the day on a character also opens a chest with 12k honor (max 3 a day: 12k + 3 × 3.5k = 22.5k).
const QUESTS = [
  { id: 'cr', label: 'CR', honor: 4000, sch: 'CR' }, { id: 'gr', label: 'GR', honor: 4000, sch: 'GR' },
  { id: 'halcy', label: 'Halcyona', honor: 3500, first: 12000, max: 3, gs: 8000, sch: 'Halcy' },
  { id: 'ws', label: 'WS', honor: 4000 }, { id: 'aegis', label: 'Aegis', honor: 4000 }, { id: 'rd', label: 'RD', honor: 4000, gold: 400, gs: 7000, sch: 'RD' },
]; // gs: the gear score a character needs; sch: the event in timeuntil's schedule (WS and Aegis start when a zone goes to war: no schedule)
const INCOME_TASKS = { quest: 'q', dog: 'a' }; // tasks paid by the income they bring: UAH or crystals, per character
function questById(id) { return QUESTS.filter(function (q) { return q.id === id; })[0] || null; }
function goldUah(c, g, srv) { return money(g * (srv === 'asia' ? (c.uahPer1000Asia || c.uahPer1000) : c.uahPer1000) / 1000); }
function charSrv(c, ch) { const x = charOf(c, ch); return (x && x.srv) || 'am'; }
function questGold(c, q, first) { return (q.honor + (first && q.first ? q.first : 0)) * c.honorPrice + (q.gold || 0); }
function charQuestMax(c, ch) { return QUESTS.reduce(function (a, q) { return a + (!ch || canQuest(ch, q) ? (q.honor * (q.max || 1) + (q.first || 0)) * c.honorPrice + (q.gold || 0) : 0); }, 0); }
function charOf(c, name) { return (c.chars || []).filter(function (x) { return x.name === name; })[0] || null; }
function canQuest(ch, q) { return !q.gs || (+ch.gs || 0) >= q.gs; }
function canDo(c, name, task, q) { const ch = charOf(c, name); if (!ch || ch.srv === 'wow') return false; return task === 'dog' ? ch.auto !== false : !q || canQuest(ch, q); }
const SRV = { am: 'America', asia: 'Asia', wow: 'WoW' };
function charNames(c) { return (c.chars || []).map(function (x) { return x.name; }); }
// whose character it is by default in the app: the owner's is the first one, the others' by a name that sounds the same (Марія → Maria)
function myChar(st, id) {
  const names = charNames(st.cfg), p = st.people[id] || {}, own = (st.cfg.chars || []).filter(function (c) { return c.uid && String(c.uid) === String(id); })[0];
  if (own) return own.name;
  if (typeof p.char === 'string' && names.indexOf(p.char) >= 0) return p.char;
  if (String(id) === String(st.owner)) return names[0] || null;
  const T = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'e', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ю: 'u', я: 'a' };
  const lat = String(p.name || '').toLowerCase().split('').map(function (ch) { return T[ch] !== undefined ? T[ch] : ch; }).join('').slice(0, 3);
  return names.filter(function (n) { return lat && n.toLowerCase().slice(0, 3) === lat; })[0] || null;
}
function extraMax(c) {
  const L = (c.chars || []).length ? c.chars : null, n = L ? L.length : CHARACTERS;
  if (!L) return { quest: goldUah(c, charQuestMax(c) * n * c.questPct / 100), auto: goldUah(c, c.autoGold * n) };
  const ar = L.filter(function (ch) { return ch.srv !== 'wow'; }); // WoW characters have their own tasks, not ArcheRage quests
  return { quest: money(ar.reduce(function (a, ch) { return a + goldUah(c, charQuestMax(c, ch) * c.questPct / 100, ch.srv); }, 0)), auto: money(ar.filter(function (ch) { return ch.auto !== false; }).reduce(function (a, ch) { return a + goldUah(c, autoGoldOf(c, ch.name), ch.srv); }, 0)) };
}
// what one press is worth: the quest (or the autofarm) on these characters; Halcyona's chest only on a character's first one today
function incomeValue(st, x) {
  const c = st.cfg, q = x.task === 'quest' ? questById(x.quest) : null, D = ((st.qlog || {})[x.day]) || {};
  const seen = {}; (st.pend || []).forEach(function (y) { if (y !== x && y.task === 'quest' && y.quest === 'halcy' && y.day === x.day) (y.chars || []).forEach(function (ch) { seen[ch] = 1; }); });
  const uah = money((x.chars || []).reduce(function (a, ch) { return a + goldUah(c, q ? questGold(c, q, !(((D[ch] || {}).n || {})[q.id]) && !seen[ch]) : autoGoldOf(c, ch, x.load), charSrv(c, ch)); }, 0));
  return { uah: uah, gems: money(uah * c.gemPerUah) };
}
function rewardText(x) { return x.cur === 'uah' ? '+' + money(x.uah) + MSG.rewardText.hrn : '+' + x.gems + ' ' + GEM + (x.fund && x.uah ? ' · +' + money(x.uah) + MSG.rewardText.u_fond : ''); }
function grantIncome(st, x) {
  const c = st.cfg, q = x.task === 'quest' ? questById(x.quest) : null, t = taskDef(x.task);
  if (x.task === 'quest' && !q) return null;
  const L = st.qlog = st.qlog || {}, D = L[x.day] = L[x.day] || {}, A = st.qall = st.qall || {};
  let gold = 0;
  (x.chars || []).forEach(function (ch) {
    const r = D[ch] = D[ch] || { n: {}, q: 0, a: 0 }, all = A[ch] = A[ch] || { n: {}, q: 0, a: 0 }, k = q ? q.id : 'auto';
    const g = q ? questGold(c, q, !r.n[q.id]) : autoGoldOf(c, ch, x.load), u = goldUah(c, g, charSrv(c, ch));
    r.n[k] = (r.n[k] || 0) + 1; all.n[k] = (all.n[k] || 0) + 1;
    if (q) { r.q = money(r.q + u); all.q = money(all.q + u); } else { r.a = money(r.a + u); all.a = money(all.a + u); }
    gold += u;
  });
  Object.keys(L).sort().slice(0, -70).forEach(function (k) { delete L[k]; });
  x.uah = money(gold); x.gems = x.cur === 'gem' ? money(x.uah * c.gemPerUah) : 0;
  const g = gemLog(st, x.day, x.uid); g.n = g.n || {}; g.n[x.task] = (g.n[x.task] || 0) + (x.chars || []).length;
  if (x.gems) {
    g.tasks[x.task] = money((g.tasks[x.task] || 0) + x.gems);
    x.gems = money(x.gems + gemBoost(st, x.uid, x.gems)); // 💎 season: +20%
    inv(st, x.uid).gems = money(inv(st, x.uid).gems + x.gems);
    snowAdd(st, String(x.uid), Math.round(x.gems * SNOW.perGem)); // ❄️ winter
  }
  st._gm = (x.chars || []).map(function (ch) { const cc = charOf(c, ch); return [(cc && cc.srv) || 'am', q ? 'quest' : 'auto', 0]; });
  { // each character's share, by its server
    let i = 0; (x.chars || []).forEach(function (ch) { const g1 = q ? questGold(c, q, (D[ch].n[q.id] || 0) <= 1) : autoGoldOf(c, ch, x.load); st._gm[i++][2] = goldUah(c, g1, charSrv(c, ch)); });
    const sum = st._gm.reduce(function (a, e) { return a + e[2]; }, 0); if (sum && Math.abs(sum - x.uah) > 0.01) st._gm.forEach(function (e) { e[2] = money(e[2] * x.uah / sum); });
  }
  credit(st, { id: x.uid }, q ? 'quest' : 'auto', x.uah, x.day === dayKey(Date.now(), c) ? Date.now() : x.at, x.cur === 'uah'); // counts for the day's norm either way
  return t;
}
function normFor(c, share) { return Math.max(5, Math.round(farmMax(c) * share / 100 / 5) * 5); } // whole fives: easy to remember
function overStep(c) { return normFor(c, c.overPct); }
// what counts for the norm: UAH earned today (harvests and pet finds, before money set aside for goals)
function doneToday(st, id, now) {
  const r = today(st, now)[id], e = ((st.boosts || {})[id] || {}).easy, n = (r ? money(r.g !== undefined ? r.g : r.uah) : 0) + (e && e.day === dayKey(now, st.cfg) ? e.uah : 0); // 🛡 easy norm counts as one harvest
  return onVacation(st, id, now) ? Math.max(n, st.people[id] ? st.people[id].norm : 0) : n;
}
function onVacation(st, id, now) { return !!(st.vacation[dayKey(now, st.cfg)] || {})[id] || advRest(st, now); } // 🗓 25, 27, 31.12: a holiday for all
function allNormsDone(st, now) {
  const ids = Object.keys(st.people);
  return ids.length > 0 && ids.every(function (id) { return doneToday(st, id, now) >= st.people[id].norm; });
}
// 14.12: the short reminder — «🪱 Хробаки готові - 11 💎», a line, then whose norm is still open (people with noNorm are not shown)
function remGems(st, kind) { const u = rewardNow(st, kind); return Math.round((TRUST_ON(st) ? persUah(st, String(st.owner), u) : u) * (st.cfg.gemPerUah || 1)); }
function remText(st, kind, now) {
  const head = kind === 'both' ? MSG.remText.use_hotovo : kind === 'beds' ? MSG.remText.hriadky_hotovi : MSG.remText.khrobaky_hotovi;
  const night = kindsOf(kind).some(function (k) { return k === 'beds' && nightFirst(st, k, now); }) ? MSG.remText.n_nichnyi_urozhai : '';
  if (!st.noNormV) { st.noNormV = 1; if (st.people['144872974']) st.people['144872974'].noNorm = true; } // 14.12: Таня asked to be off the norm lines (👁 in ⚙️ Норми)
  const ids = Object.keys(st.people).filter(function (id) { return !st.people[id].noNorm; });
  const norms = ids.map(function (id) {
    const n = doneToday(st, id, now), norm = st.people[id].norm;
    return esc(st.people[id].name) + ': ' + (onVacation(st, id, now) ? '🏖' : Math.floor(n) + '/' + norm + (n >= norm ? ' ✅' : ''));
  });
  return head + ' - ' + remGems(st, kind) + ' ' + GEM + night + (norms.length ? '\n—————————\n' + norms.join('\n') : '') + raceLine(st, now) + (kind !== 'beds' ? petRemLine(st) : '');
}
function normLine(st, now) {
  const ids = Object.keys(st.people);
  if (!ids.length) return '';
  return '🎯 Норма на сьогодні: ' + ids.map(function (id) {
    const n = doneToday(st, id, now), norm = st.people[id].norm;
    return esc(st.people[id].name) + (onVacation(st, id, now) ? ' 🏖' : ' ' + Math.floor(n) + '/' + norm + ' грн' + (n >= norm ? ' 🔥' : ''));
  }).join(', ');
}
function earnedOf(r) { return r ? money((r.g !== undefined ? r.g : r.uah) + (r.x || 0)) : 0; } // all of the income: what went to the norm (also taken in crystals) + outside the norm
function earnedLines(st, bucket) {
  const ids = Object.keys(bucket || {});
  if (!ids.length) return '  поки ніхто не збирав';
  return ids.sort(function (a, b) { return earnedOf(bucket[b]) - earnedOf(bucket[a]); }).map(function (id) {
    const p = st.people[id];
    return '🤑 ' + esc(nameOf(st, id)) + ' ' + verb(p, 'зібрав', 'зібрала') + ' ' + times(bucket[id].n) +
      ', заробивши ' + uahWords(earnedOf(bucket[id]));
  }).join('\n');
}
function balanceLines(st) {
  const ids = Object.keys(st.balance).filter(function (id) { return st.balance[id] > 0; });
  if (!ids.length) return '  у всіх 0 грн';
  return ids.sort(function (a, b) { return st.balance[b] - st.balance[a]; }).map(function (id) {
    return '  ' + esc(nameOf(st, id)) + ': ' + grn(st.balance[id]);
  }).join('\n');
}
// Harvest kinds ('beds', 'plots') count as a harvest, feed the bank and score in a race;
// 'daily' (checklist) and 'vacation' (paid day off) only pay.
// 💎 for a harvest: crops that grow an hour or less give half (they are harvested more often)
function harvestGemFor(st, kind, now) {
  const g = st.cfg.harvestGem || 0;
  return KINDS[kind].cycle(hcfg(st, kind, now)) <= 60 ? g / 2 : g;
}
function gameAdd(st, uid, at, game, cat, uah) {
  const day = dayKey(at, st.cfg);
  ['d:' + day, 'w:' + weekKey(day), 'm:' + monthKey(at)].forEach(function (key) {
    const b = st.stats[key] = st.stats[key] || {}, r = b[uid] = b[uid] || { n: 0, uah: 0 }, G = r.gm = r.gm || {}, g = G[game] = G[game] || {};
    g[cat] = money((g[cat] || 0) + (+uah || 0));
  });
}
function credit(st, user, kind, uahAmount, now, pay) {
  const day = dayKey(now, st.cfg), harvest = !!KINDS[kind];
  if (harvest) {
    const full = KINDS[kind].full(hcfg(st, kind, now)); // the piggy bank gets its share of founder land only
    if (TRUST_ON(st)) { const fee = money(full * trTax(st)); uahAmount = money(full - fee); st._own = 0; // 🏦 14.12: one rule — 20% of every harvest buys new plots, no rent, no shares
      st.landSave = money((st.landSave || 0) + fee); led(st, 'farm', 'save', fee, 'tax'); ledGold(st, String(user.id), 'am', uahGold(st.cfg, fee)); } else {
    const fee0 = Math.max(0, full - payOf(full, st.cfg)), own = landOwn(st, String(user.id)), fee = money(fee0 * (1 - own)); uahAmount = money(uahAmount + fee0 - fee); st._own = money(fee0 - fee); // 🏡 8.12: rent only for the land of others
    led(st, 'farm', 'tax:' + user.id, fee, kind); ledGold(st, String(user.id), 'am', uahGold(st.cfg, fee)); if (FUND_ON(st)) fundIn(st, fee, now, 'tax', String(user.id)); else { st.bank = money(st.bank + fee); led(st, 'tax', 'bank', fee, 'tax'); } }
    const R = st.race;
    if (R && R.active && day >= R.start && day <= R.end) R.scores[user.id] = (R.scores[user.id] || 0) + 1;
    st._early = (st._early || 0) + earlyBonus(st, user.id, now);
    const hg = harvestGemFor(st, kind, now);
    if (hg) { inv(st, user.id).gems += hg; const g0 = gemLog(st, day, user.id); g0.harv = (g0.harv || 0) + hg; st._hgem = (st._hgem || 0) + hg; }
  }
  const cnt = st.count[day] = st.count[day] || {};
  if (harvest && kind === 'beds') { const bg = bedHarvest(hcfg(st, 'beds', now)).gold; cnt.bg = (cnt.bg || 0) + bg; cnt.bn = (cnt.bn || 0) + 1; cnt.lastBg = bg; } // 💼 the gold of what was really harvested (one bed): investor plots are paid from it
  if (harvest) cnt[kind] = (cnt[kind] || 0) + 1;
  const pn = (st.people[user.id] || {}).norm || 0, before = pn ? doneToday(st, String(user.id), now) : 0; // ❄️ winter: snowflakes for the harvest and for reaching the norm
  if (harvest) snowAdd(st, String(user.id), SNOW.harvest);
  if (harvest) { st.grown = st.grown || {}; st.grown[kind] = now + KINDS[kind].cycle(st.cfg) * 60000; st.grownMin = st.grownMin || {}; st.grownMin[kind] = KINDS[kind].cycle(st.cfg); } // when it is really ripe (the reminder may wait for the morning)
  Object.keys(st.count).sort().slice(0, -3).forEach(function (k) { delete st.count[k]; });
  const gross = uahAmount, counts = harvest || kind === 'pet' || kind === 'quest' || kind === 'auto' || kind === 'task'; // counts for the norm (7.12: investments don't — the norm is work)
  if (harvest && ((st.people[user.id] || {}).harvGem || trFarmOn(st, user.id)) && pay !== false) { // 💎 9.12 back (Марія asked): the person takes harvests in crystals: counts for the norm, pays crystals instead of UAH
    pay = false; const gcut = goalsTake(st, String(user.id), gross); st._cut = money((st._cut || 0) + gcut); st._gcut = 1; // goals take their share first, crystals come from the rest
    if (gcut) { led(st, 'farm', 'goal:' + user.id, gcut, kind); uahAmount = money(uahAmount - gcut); } // the ledger: the goal part as UAH, only the rest as crystals
    let hg2 = money((gross - gcut) * st.cfg.gemPerUah); hg2 = money(hg2 + gemBoost(st, String(user.id), hg2));
    inv(st, user.id).gems = money(inv(st, user.id).gems + hg2); const g1 = gemLog(st, day, user.id); g1.harvPay = money((g1.harvPay || 0) + hg2); st._hpay = money((st._hpay || 0) + hg2);
  }
  const lsrc = kind === 'pet' ? 'dad' : kind === 'vacation' ? 'prize' : kind === 'invest' ? null : 'farm'; // 💰 the ledger: invest income is booked by the fund
  if (lsrc === 'farm') { const gm = (kind === 'quest' || kind === 'auto' || kind === 'task' || kind === 'extra') && st._gm ? st._gm : [['am', kind, uahAmount]], gs = gm.reduce(function (a, e) { return a + (+e[2] || 0); }, 0) || 1;
    gm.forEach(function (e) { ledGold(st, String(user.id), e[0], uahGold(st.cfg, uahAmount * (+e[2] || 0) / gs, e[0])); }); }
  if (pay === false && lsrc) ledGem(st, lsrc, String(user.id), uahAmount, kind);
  if (pay === false && (harvest || kind === 'quest' || kind === 'auto' || kind === 'task' || kind === 'extra') && trFarmOn(st, user.id) && uahAmount > 0) { trFarmAdd(st, String(user.id), uahAmount); st._fund = money((st._fund || 0) + uahAmount); } // 🏦 the work's UAH wait in the fund for the gold sale
  if (pay === false) uahAmount = 0; // a quest / autofarm taken in crystals: counts for the norm, pays no UAH
  if (harvest && st._gcut) delete st._gcut;
  else if (harvest) { const cut = goalsTake(st, String(user.id), uahAmount); uahAmount = money(uahAmount - cut); st._cut = money((st._cut || 0) + cut); if (cut) led(st, 'farm', 'goal:' + user.id, cut, kind); }
  st.balance[user.id] = money((st.balance[user.id] || 0) + uahAmount); if (lsrc && uahAmount) led(st, lsrc, 'bal:' + user.id, uahAmount, kind);
  ['d:' + day, 'w:' + weekKey(day), 'm:' + monthKey(now)].forEach(function (key) {
    const b = st.stats[key] = st.stats[key] || {};
    const r = b[user.id] = b[user.id] || { n: 0, uah: 0 };
    if (harvest) { r.n += 1; r.k = r.k || {}; const what = kind === 'beds' ? 'b_' + (st._crop || (nightFirst(st, kind, now) ? 'tc' : st.cfg.bedCrop)) : kind; r.k[what] = (r.k[what] || 0) + 1; } // what was harvested: who likes what
    if (!counts && r.g === undefined) r.g = r.uah; // the norm part is set before money that doesn't count (investments) comes in
    if (counts) r.g = money((r.g !== undefined ? r.g : r.uah) + gross);
    if (kind === 'quest') r.q = money((r.q || 0) + gross); if (kind === 'auto') r.a = money((r.a || 0) + gross); if (kind === 'invest') r.i = money((r.i || 0) + gross); if (kind === 'pet') r.p = money((r.p || 0) + gross); if (kind === 'task') r.t = money((r.t || 0) + gross); if (kind === 'extra') { r.x = money((r.x || 0) + gross); if (r.g === undefined) r.g = r.uah; } // where the money came from ('extra': earned, but outside the norm — r.g, the norm, stays apart from r.uah)
    r.uah += uahAmount;
  });
  { // 🎮 the day's income by game and category (for the dashboard): callers may set st._gm = [[game, category, uah], …]
    const GK = { pet: 1, invest: 1, quest: 1, auto: 1, task: 1, extra: 1 };
    if (harvest || GK[kind]) { const L = st._gm || [['am', harvest ? 'farm' : kind, gross]]; L.forEach(function (e) { gameAdd(st, String(user.id), now, e[0], e[1], e[2]); }); }
    delete st._gm;
  }
  if (pn && before < pn && doneToday(st, String(user.id), now) >= pn) { if (harvest) snowAdd(st, String(user.id), SNOW.norm); housePiece(st, String(user.id), dayKey(now, st.cfg)); advKey(st, String(user.id), now);
    if (!harvest && st.group) { const sl = streakNow(st, String(user.id), now); if (sl) sayK(st, 'streakNow', '🎯 ' + esc((st.people[user.id] || {}).name || '') + ' ✅' + sl); } } // 🧩 the norm is closed: a puzzle piece
  if (harvest && (kind === 'beds' || kind === 'plots')) investNorm(st, kind, now);
  const keys = Object.keys(st.stats).sort(); // keep ~70 days, 12 weeks and 13 months
  [['d', 70], ['w', 12], ['m', 13]].forEach(function (p) {
    const ks = keys.filter(function (k) { return k[0] === p[0]; });
    ks.slice(0, Math.max(0, ks.length - p[1])).forEach(function (k) { delete st.stats[k]; });
  });
  // over the norm: +1 💎 for every full overStep UAH, at most overMax a day (the same for every crop)
  const p = st.people[user.id];
  if (!counts || !p) return 0;
  const c = st.cfg, gl = gemLog(st, day, user.id), done = doneToday(st, user.id, now);
  const due = Math.min(c.overMax, Math.max(0, Math.floor((done - p.norm) / overStep(c) + 1e-9))), add = due - (gl.overN || 0);
  if (add <= 0) return 0;
  gl.overN = due;
  const all = add + gemBoost(st, user.id, add); // 💎 season: +20%
  inv(st, user.id).gems += all;
  gl.bonus += all;
  return all;
}
function gemLog(st, day, id) {
  const d = st.gemLog[day] = st.gemLog[day] || {};
  Object.keys(st.gemLog).sort().slice(0, -35).forEach(function (k) { delete st.gemLog[k]; });
  return d[id] = d[id] || { bonus: 0, tasks: {} };
}
function statsText(st, now) {
  const day = dayKey(now, st.cfg), monday = weekKey(day);
  return MSG.statsText.zarobleno_na_fermi + earnedLines(st, st.stats['d:' + day]) +
    MSG.statsText.n_n_tsei + shortDate(monday) + '):\n' + earnedLines(st, st.stats['w:' + monday]) +
    (TRUST_ON(st) ? '' : MSG.statsText.n_n_mozhna + balanceLines(st));
}

// ---------------------------------------------------------------- messages
// Only the newest reminder of a kind keeps its buttons, so one harvest cannot be counted twice.
function closeReminder(st, kind) {
  st.open = st.open || {};
  if (st.open[kind]) tg('editMessageReplyMarkup', { chat_id: st.group, message_id: st.open[kind], reply_markup: { inline_keyboard: [] } });
  delete st.open[kind];
}
function postReminder(st, kind) {
  const c = st.cfg, K = KINDS[kind], now = Date.now(), k = ((st.count[dayKey(now, c)] || {})[kind] || 0) + 1;
  closeReminder(st, kind);
  const r = sayKS(st, 'rem:' + kind, TRUST_ON(st) ? remText(st, kind, now) : K.title(c) + MSG.postReminder.hotovi_zbir + k + MSG.postReminder.sohodni +
    '\n👉 ' + K.todo(c, k) +
    MSG.postReminder.n_nahoroda_za + grn(K.reward(hcfg(st, kind, now))) + (nightFirst(st, kind, now) ? MSG.postReminder.nichnyi_urozhai_iak : '') +
    (normLine(st, now) ? '\n' + normLine(st, now) : '') + raceLine(st, now) + (kind === 'plots' ? petRemLine(st) : ''), harvestButtons(kind, st));
  if (r && r.result && r.result.message_id) st.open[kind] = r.result.message_id;
  if (!st.timers.nag) armNag(st, c.nagAfter);
}
// One reminder for both kinds; "Зібрано все!" counts as two harvests (two norms) for the person.
function postBoth(st) {
  const c = st.cfg, now = Date.now(), cnt = st.count[dayKey(now, c)] || {};
  closeReminder(st, 'beds'); closeReminder(st, 'plots');
  const kb = (cnt.beds || 0) + 1, kp = (cnt.plots || 0) + 1;
  const r = sayKS(st, 'rem:both', TRUST_ON(st) ? remText(st, 'both', now) : MSG.postBoth.use_hotovo_razom + kb + ', ' + plotType(c).icon + MSG.postBoth.zbir + kp + MSG.postBoth.sohodni +
    '\n👉 🌱 ' + KINDS.beds.todo(c, kb) +
    '\n👉 ' + plotType(c).icon + ' ' + KINDS.plots.todo(c, kp) +
    MSG.postBoth.n_nahoroda + KINDS.beds.reward(hcfg(st, 'beds', now)) + ' + ' + KINDS.plots.reward(c) + ' = ' + grn(rewardNow(st, 'both')) + (nightFirst(st, 'beds', now) ? MSG.postBoth.hriadky_nichnyi_urozhai : '') +
    (normLine(st, now) ? '\n' + normLine(st, now) : '') + raceLine(st, now) + petRemLine(st), harvestButtons('both', st));
  if (r && r.result && r.result.message_id) { st.open = st.open || {}; st.open.beds = st.open.plots = r.result.message_id; }
  if (!st.timers.nag) armNag(st, c.nagAfter);
}

// ---------------------------------------------------------------- nagging when nobody reacts
// A reminder that stays without any button press for nagAfter minutes starts a nag message every nagEvery minutes,
// until someone presses "Я ТУТ!" (then the bot waits snooze minutes and starts again if still nobody harvested),
// "Зібрано!" or "Зараз не можу". Nag messages are deleted once someone reacts, so the chat stays clean.
function openKinds(st) { return Object.keys(st.open || {}).filter(function (k) { return st.open[k]; }); }
function armNag(st, minutes) {
  if (!st.cfg.nagAfter || !openKinds(st).length) { cancelTimer(st, 'nag'); return; }
  startTimer(st, 'nag', minutes);
}
function clearNags(st) {
  (st.nagMsgs || []).forEach(function (id) { tg('deleteMessage', { chat_id: st.group, message_id: id }); });
  st.nagMsgs = [];
}
function stopNag(st) { cancelTimer(st, 'nag'); clearNags(st); }
function postNag(st) {
  if (!openKinds(st).length || !inWindow(Date.now(), st.cfg)) { clearNags(st); return; }
  const now = Date.now(), behind = Object.keys(st.people).filter(function (id) { return doneToday(st, id, now) < st.people[id].norm; });
  const who = behind.length ? st.people[behind[Math.floor(Math.random() * behind.length)]].name : MSG.postNag.fermere;
  st.nagRecent = st.nagRecent || [];
  let i, tries = 0;
  do { i = Math.floor(Math.random() * NAGS.length); } while (st.nagRecent.indexOf(i) >= 0 && ++tries < 20);
  st.nagRecent = st.nagRecent.concat([i]).slice(-10); // no repeats among the last 10
  let text = esc(NAGS[i]).replace('{name}', b(who));
  const risk = atRisk(st, now), late = hourOf(now) >= WARN_HOUR; // in the last 2 hours: tag them
  if (risk.length) text += '\n' + risk.map(function (id) {
    const left = st.people[id].norm - doneToday(st, id, now), n = streakOf(st, id, now);
    return '🔥 ' + (late ? mention(st, id) : b(nameOf(st, id))) + MSG.postNag.strik + n + MSG.postNag.shche + Math.ceil(left);
  }).join('\n');
  if (st.nagEdit && (st.nagMsgs || []).length === 1 && st.nagMsgs[0] === st.nagEdit) { // 14.12: one nag message that changes, not a new one every time
    const e = tg('editMessageText', { chat_id: st.group, message_id: st.nagEdit, text: text, parse_mode: 'HTML', reply_markup: NAG_BUTTON });
    if (e && e.ok) { startTimer(st, 'nag', st.cfg.nagEvery); return; }
  }
  clearNags(st); st.nagEdit = null; // only the newest nag stays in the chat
  const gifs = st.gifs || [];
  if (gifs.length && Math.random() < 0.4) { // sometimes with a GIF or sticker the owner gave the bot
    const g = gifs[Math.floor(Math.random() * gifs.length)];
    const r0 = g.type === 'sticker' ? tg('sendSticker', { chat_id: st.group, sticker: g.id }) : null;
    if (r0 && r0.result) st.nagMsgs.push(r0.result.message_id);
    if (g.type === 'animation') {
      const r1 = tg('sendAnimation', { chat_id: st.group, animation: g.id, caption: text, parse_mode: 'HTML', reply_markup: NAG_BUTTON });
      if (r1 && r1.result) st.nagMsgs.push(r1.result.message_id);
      startTimer(st, 'nag', st.cfg.nagEvery);
      return;
    }
  }
  const r = say(st.group, text, NAG_BUTTON);
  if (r && r.result) { st.nagMsgs.push(r.result.message_id); st.nagEdit = r.result.message_id; }
  st.nagMsgs = st.nagMsgs.slice(-80);
  startTimer(st, 'nag', st.cfg.nagEvery);
}
function postDaily(st) {
  sayK(st, 'daily', TRUST_ON(st) ? MSG.postDaily.shchodenni_spravy + st.cfg.taskGems.daily + ' ' + GEM + MSG.postDaily.za_personazha + petMorningLine(st) : MSG.postDaily.shchodenni_spravy_na + DAILY.join('\n') + '\n\n' + GEM + MSG.postDaily.zrobyv_la_vse + st.cfg.taskGems.daily + ' ' + GEM + MSG.postDaily.natyskai_za_kozhnoho + petMorningLine(st), // 14.12: the list itself is in the app (📋 Завдання → ☀️)
    { inline_keyboard: [[button('☀️ Зроблено на моєму персонажі · +' + st.cfg.taskGems.daily + ' ' + GEM, 'task:daily:me')],
      [button('⏳ Пізніше (+1 год)', 'daily:later')], [button('▶️ Почати день', 'menu:go')]] });
}
function postEvening(st, streaks, divs) {
  const now = Date.now(), day = dayKey(now, st.cfg), monday = weekKey(day), cnt = st.count[day] || {};
  const week = st.stats['w:' + monday] || {}, weekTotal = Object.keys(week).reduce(function (a, id) { return a + earnedOf(week[id]); }, 0);
  const ids = Object.keys(st.people);
  const norms = ids.map(function (id) {
    const n = doneToday(st, id, now), norm = st.people[id].norm;
    return esc(st.people[id].name) + (onVacation(st, id, now) ? ' 🏖' : n >= norm ? ' 🔥' : ' ' + Math.floor(n) + '/' + norm + MSG.postEvening.hrn);
  }).join(', ');
  const anyMoney = !TRUST_ON(st) && Object.keys(st.balance).some(function (id) { return st.balance[id] > 0; });
  const head = MSG.postEvening.pidsumky_dnia_n +
    MSG.postEvening.hriadky + times(cnt.beds || 0) + ' · ' + plotType(st.cfg).icon + ' ' + plotType(st.cfg).label + ': ' + times(cnt.plots || 0) + '\n' +
    earnedLines(st, st.stats['d:' + day]) + (ids.length ? MSG.postEvening.n_norma + norms : '') + raceLine(st, now) + seasonLine(st) + (TRUST_ON(st) ? '' : goalLine(st));
  // the long parts fold away in the rich version (tap to open); the plain version shows everything
  const blocks = [];
  if (divs && divs.length && !TRUST_ON(st)) blocks.push([MSG.postEvening.dokhid_vlasnykiv, divs.join('\n')]);
  if (streaks && streaks.length) blocks.push([MSG.postEvening.striky_i_krystaly, streaks.join('\n') + MSG.postEvening.n_vytratyty_krystaly]);
  blocks.push([MSG.postEvening.tyzhden_z + shortDate(monday) + ': ' + money(weekTotal) + MSG.postEvening.hrn, earnedLines(st, week)]);
  const tail = (TRUST_ON(st) ? MSG.postEvening.hroshi_za_zoloto : MSG.postEvening.mozhna_otrymaty_n + balanceLines(st)) + (anyMoney ? MSG.postEvening.nkhochete_hroshi_natysnit : '') +
    MSG.postEvening.n_nna_dobranich + st.cfg.dayStart + MSG.postEvening.t00_shchodenni_spravy;
  if (TRUST_ON(st)) { // 14.12: one line per person, the rest folded
    const ppl = ids.filter(function (id) { return !st.people[id].noNorm || earnedOf((st.stats['d:' + day] || {})[id]) > 0; }).map(function (id) {
      const e = earnedOf((st.stats['d:' + day] || {})[id]); return esc(st.people[id].name) + ' ' + (onVacation(st, id, now) ? '🏖' : Math.round(e) + (doneToday(st, id, now) >= st.people[id].norm ? ' ✅' : ''));
    });
    const h2 = '🌙 ' + ppl.join(' · ') + raceLine(st, now) + seasonLine(st), B = [];
    if (streaks && streaks.length) B.push([MSG.postEvening.striky, streaks.join('\n')]);
    B.push([MSG.postEvening.tyzhden + Math.round(weekTotal) + ' ₴', Object.keys(week).filter(function (id) { return earnedOf(week[id]) > 0; }).sort(function (x, y) { return earnedOf(week[y]) - earnedOf(week[x]); }).map(function (id) { return esc(nameOf(st, id)) + ' ' + Math.round(earnedOf(week[id])); }).join(' · ') || '—']);
    const P2 = function (t) { return t.split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return '<p>' + l + '</p>'; }).join(''); };
    dropK(st, 'evening'); keepK(st, 'evening', sendView(st.group, { html: P2(h2) + B.map(function (x) { return '<details><summary>' + esc(x[0]) + '</summary>' + P2(x[1]) + '</details>'; }).join(''), text: h2 + B.map(function (x) { return '\n\n' + b(x[0]) + '\n' + x[1]; }).join('') }, null));
    return;
  }
  const P = function (t) { return t.split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return '<p>' + l + '</p>'; }).join(''); };
  const html = P(head) + blocks.map(function (x) { return '<details><summary>' + esc(x[0]) + '</summary>' + P(x[1]) + '</details>'; }).join('') + P(tail);
  const text = head + blocks.map(function (x) { return '\n\n' + b(x[0]) + '\n' + x[1]; }).join('') + '\n\n' + tail;
  dropK(st, 'evening'); keepK(st, 'evening', sendView(st.group, { html: html, text: text }, anyMoney ? MONEY_BUTTON : null));
}
// A person gets everything they earned so far: the balance becomes 0 and the owner gets a private message.
function payout(st, user, now) {
  const p = person(st, user), amount = money(st.balance[user.id] || 0);
  if (amount <= 0) return '💰 ' + esc(p.name) + ', поки немає що отримати: ' + grn(0) + '.';
  st.balance[user.id] = 0; led(st, 'bal:' + user.id, 'dad', amount, 'out');
  st.payouts.push({ uid: user.id, uah: amount, at: now });
  st.payouts = st.payouts.slice(-50);
  if (String(user.id) === String(st.owner)) return '💸 ' + esc(p.name) + ' ' + verb(p, 'забрав', 'забрала') + ' собі ' + grn(amount) + '.';
  if (st.owner) say(st.owner, MSG.payout.skyn_hroshi + esc(p.name) + ' — ' + grn(amount) + MSG.payout.zapyt_o + hhmm(now) + ')');
  return '💸 ' + esc(p.name) + ' отримує ' + grn(amount) + '. ' +
    esc(st.people[st.owner] ? st.people[st.owner].name : 'Власник') + ' скине найближчим часом.';
}

// ---------------------------------------------------------------- what the farm owns and earns
// Everything follows from the plots the farm owns (settings) and the prices: one harvest of all seedbeds and of all
// composters/bundles in gold, how many harvests fit in a day, and what the plots cost. Rewards are the real value.
function farmCalc(c) {
  let beds = 0, spots = 0, value = 0;
  Object.keys(PLOTS).forEach(function (k) {
    const P = PLOTS[k], n = c[k] || 0;
    beds += P.beds * n; spots += P.comps * n; value += P.price * n;
  });
  const bundles = Math.min(c.bundles || 0, spots), comps = spots - bundles; // a bundle takes a composter's spot
  const neutral = c.neutral || 0, nb = c.nbundles || 0; // neutral land: composters and bundles, harvested together with the plots
  const oneBeds = beds * bedHarvest(c).gold;
  const onePlots = (comps + neutral) * composterHarvest().gold + (bundles + nb) * bundleHarvest(c).gold;
  const f = { beds: beds, spots: spots, comps: comps, bundles: bundles + nb, pbundles: bundles, nbundles: nb, neutral: neutral, value: value, oneBeds: oneBeds, onePlots: onePlots };
  const window = (c.dayEnd - c.dayStart) * 60;
  const plotMin = c.plotTimer > 0 ? c.plotTimer : (bundles + nb > 0 && comps + neutral > 0 ? Math.max(COMPOSTER_MIN, bundleCrop(c).min) : bundles + nb > 0 ? bundleCrop(c).min : COMPOSTER_MIN);
  f.nBeds = Math.max(1, Math.floor(window / KINDS.beds.cycle(c)));
  f.nPlots = Math.max(1, Math.floor(window / plotMin));
  f.day = f.nBeds * oneBeds + f.nPlots * onePlots;
  return f;
}
function toUah(gold, c) { return Math.max(0, money(gold * c.uahPer1000 / 1000)); } // 9.12: kopecks, rounded only in the UI
function payOf(fullUah, c) { return money(fullUah * (100 - (c.bankPct || 0)) / 100); }
function farmText(st) {
  const c = st.cfg, f = farmCalc(c);
  const uah = function (gold) { return b(payOf(toUah(gold, c), c).toLocaleString('uk-UA') + MSG.farmText.hrn); }; // without the bank share
  const lines = Object.keys(PLOTS).filter(function (k) { return c[k] > 0; }).map(function (k) { return '  ' + PLOTS[k].label + ': ' + c[k] + MSG.farmText.sht; });
  const plotName = plotType(c).label.toLowerCase();
  if (f.nbundles) lines.push(MSG.farmText.neitralna_zemlia + f.nbundles + ' ' + plural(f.nbundles, [MSG.farmText.bandl, MSG.farmText.bandly, MSG.farmText.bandliv]));
  if (f.neutral) lines.push(MSG.farmText.neitralna_zemlia_2 + f.neutral + ' ' + plural(f.neutral, [MSG.farmText.komposter, MSG.farmText.kompostery, MSG.farmText.komposteriv]) + MSG.farmText.u_serednomu_bo);
  return MSG.farmText.nasha_ferma_n + lines.join('\n') +
    MSG.farmText.nroste + f.beds + ' ' + plural(f.beds, [MSG.farmText.hriadka, MSG.farmText.hriadky, MSG.farmText.hriadok]) + ' (' + bedCrop(c).label + '), ' +
    (f.comps + f.neutral) + ' ' + plural(f.comps + f.neutral, [MSG.farmText.komposter, MSG.farmText.kompostery, MSG.farmText.komposteriv]) +
    (f.bundles ? MSG.farmText.i + f.bundles + ' ' + plural(f.bundles, [MSG.farmText.bandl, MSG.farmText.bandly, MSG.farmText.bandliv]) + ' ' + bundleCrop(c).label : '') +
    MSG.farmText.n_n_odyn + uah(f.oneBeds) + ', ' + plotName + ' ' + uah(f.onePlots) +
    MSG.farmText.n_iakshcho_vse + times(f.nBeds) + ', ' + plotName + ' ' + times(f.nPlots) + '): ' + uah(f.day) +
    MSG.farmText.n_na_misiats + uah(f.day * 30) +
    MSG.farmText.n_n_vartist + b(toUah(f.value, c).toLocaleString('uk-UA') + MSG.farmText.hrn);
}

// ---------------------------------------------------------------- statistics table (📈 Статистика)
// One message the buttons edit: a week (a row per day) or a month (a row per week). Telegram shows <pre> in a
// monospace font, so the columns line up on a phone. Under the table, a bar per row for the farm total.
const WD = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const MONTHS_NOM = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
function addDays(day, n) { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function weekday(day) { return WD[new Date(day + 'T00:00:00Z').getUTCDay()]; }
function rnd(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function pad(t, n, left) { t = String(t); while (t.length < n) t = left ? ' ' + t : t + ' '; return t; }
function bucketSum(bucket) { return Object.keys(bucket || {}).reduce(function (a, id) { return a + earnedOf(bucket[id]); }, 0); }
// rows: [{ label, bucket, mark }] -> numbers per person and total, the best row, totals per person
function statData(st, rows) {
  const ids = Object.keys(st.people);
  const cells = rows.map(function (r) { return ids.map(function (id) { return r.bucket && r.bucket[id] ? Math.round(earnedOf(r.bucket[id])) : 0; }); });
  const vals = cells.map(function (c) { return c.reduce(function (a, v) { return a + v; }, 0); });
  const tot = ids.map(function (id, i) { return cells.reduce(function (a, c) { return a + c[i]; }, 0); });
  const sum = tot.reduce(function (a, v) { return a + v; }, 0), max = Math.max.apply(null, vals.concat([0]));
  return { ids: ids, cells: cells, vals: vals, tot: tot, sum: sum, best: max > 0 ? vals.indexOf(max) : -1 };
}
// The leaders under the table: 🥇 Марія — 473 грн · 52%
function leaders(st, d) {
  return d.ids.map(function (id, i) { return { id: id, v: d.tot[i] }; }).sort(function (a, b) { return b.v - a.v; })
    .map(function (x, i) { return (['🥇', '🥈', '🥉'][i] || '▫️') + ' ' + esc(nameOf(st, x.id)) + ' — ' + grn(x.v) + (d.sum ? ' · ' + Math.round(x.v / d.sum * 100) + '%' : ''); });
}
// A stats view in two forms: a native Telegram table (rich message, Bot API 10.1+) and plain text for the fallback.
function statView(st, title, lead, rows, totalLabel, notes) {
  const d = statData(st, rows), names = d.ids.map(function (id) { return nameOf(st, id); });
  const label = function (r, i) { return r.label + (i === d.best ? ' 🏆' : '') + (r.mark ? ' ' + r.mark : ''); };
  const td = function (v, bold) { return '<td align="right">' + (bold ? '<b>' + v + '</b>' : v) + '</td>'; };
  const html = '<h3>' + esc(title) + '</h3><p>' + lead(d) + '</p>' +
    '<table bordered striped><tr><th>' + esc(rows.unit) + '</th>' + names.map(function (n) { return '<th>' + esc(n) + '</th>'; }).join('') + '<th>Разом</th></tr>' +
    rows.map(function (r, i) { return '<tr><td>' + esc(label(r, i)) + '</td>' + d.cells[i].map(function (v, j) { const m = r.marks && r.marks[d.ids[j]]; return td(v + (m ? ' ' + m : '')); }).join('') + td(d.vals[i], i === d.best) + '</tr>'; }).join('') +
    '<tr><td><b>' + esc(totalLabel) + '</b></td>' + d.tot.map(function (v) { return td(v, true); }).join('') + td(d.sum, true) + '</tr></table>' +
    leaders(st, d).map(function (l) { return '<p>' + l + '</p>'; }).join('') + notes(d).map(function (n) { return '<p>' + n + '</p>'; }).join('');
  // fallback: a monospace table for clients or servers without rich messages
  const w = names.map(function (n) { return Math.max(5, Math.min(7, n.length)); }), lw = 9;
  const asc = { '🔥': '+', '💔': '-', '❄️': '*' };
  const line = function (l, vs, t, r) { return pad(l, lw) + vs.map(function (v, i) { const m = r && r.marks && asc[r.marks[d.ids[i]]]; return pad(v + (m || ' '), w[i] + 1, true); }).join('') + pad(t, 6, true); };
  const pre = [pad(rows.unit, lw) + names.map(function (n, i) { return pad(n.slice(0, w[i]), w[i] + 1, true); }).join('') + ' Разом']
    .concat(rows.map(function (r, i) { return line(r.label + (i === d.best ? '!' : ''), d.cells[i], d.vals[i], r); }))
    .concat([line(totalLabel, d.tot, d.sum)]);
  const text = b(title) + '\n' + lead(d) + '\n<pre>' + esc(pre.join('\n')) + '</pre>' + leaders(st, d).join('\n') +
    notes(d).map(function (n) { return '\n' + n; }).join('');
  return { html: html, text: text };
}
function weekView(st, monday) {
  const todayKey = dayKey(Date.now(), st.cfg), days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(monday, i); });
  const sunday = days[6];
  const title = '📈 ' + (+monday.slice(8)) + (monday.slice(5, 7) === sunday.slice(5, 7) ? '' : ' ' + MONTHS[+monday.slice(5, 7) - 1]) +
    '–' + (+sunday.slice(8)) + ' ' + MONTHS[+sunday.slice(5, 7) - 1];
  const rows = days.filter(function (d) { return d <= todayKey; }).map(function (d) {
    const log = st.normLog[d] || {}, marks = {};
    Object.keys(st.people).forEach(function (id) {
      if (d === todayKey && log[id] === undefined) marks[id] = doneToday(st, id, Date.now()) >= st.people[id].norm ? '🔥' : ''; // not settled yet
      else marks[id] = log[id] === 1 ? '🔥' : log[id] === 2 ? '❄️' : log[id] === 0 ? '💔' : '';
    });
    return { label: weekday(d) + ' ' + (+d.slice(8)), bucket: st.stats['d:' + d], mark: d === todayKey ? '⏳' : '', marks: marks };
  });
  rows.unit = 'День';
  if (!rows.some(function (r) { return r.bucket; })) return { html: '<h3>' + esc(title) + '</h3><p>За цей тиждень даних немає.</p>', text: b(title) + '\nЗа цей тиждень даних немає.' };
  const done = rows.filter(function (r) { return !r.mark; });
  const doneSum = done.reduce(function (a, r) { return a + Math.round(bucketSum(r.bucket)); }, 0);
  const prev = st.stats['w:' + addDays(monday, -7)];
  return statView(st, title, function (d) { return grn(d.sum) + ' заробили всі разом за тиждень'; }, rows, 'Разом', function (d) {
    const out = [];
    if (done.length) {
      let trend = '';
      if (prev && bucketSum(prev) > 0) { const pct = Math.round((doneSum / done.length) / (bucketSum(prev) / 7) * 100 - 100); trend = ' · ' + (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% до минулого тижня'; }
      out.push('📊 У середньому ' + grn(Math.round(doneSum / done.length)) + ' на день' + trend);
    }
    if (d.best >= 0) out.push('🏆 Найкращий день: ' + esc(rows[d.best].label) + ', ' + grn(d.vals[d.best]));
    out.push(streakLine(st, Date.now()));
    out.push('🔥 норму виконано · 💔 без норми, стрік обірвався · ❄️ врятувала заморозка');
    return out;
  });
}
function monthView(st, month) {
  const title = '📈 ' + MONTHS_NOM[+month.slice(5) - 1] + ' ' + month.slice(0, 4);
  const weeks = Object.keys(st.stats).filter(function (k) { return k.slice(0, 2) === 'w:' && k.slice(2, 9) === month; }).sort();
  if (!weeks.length) return { html: '<h3>' + esc(title) + '</h3><p>За цей місяць даних немає.</p>', text: b(title) + '\nЗа цей місяць даних немає.' };
  const cur = weekKey(dayKey(Date.now(), st.cfg));
  const rows = weeks.map(function (k) { const m = k.slice(2); return { label: (+m.slice(8)) + '–' + (+addDays(m, 6).slice(8)), bucket: st.stats[k], mark: m === cur ? '⏳' : '' }; });
  rows.unit = 'Тиждень';
  const m = st.stats['m:' + month];
  return statView(st, title, function (d) { return grn(m ? Math.round(bucketSum(m)) : d.sum) + ' заробили всі разом за місяць (з 1-го числа)'; }, rows, 'Разом',
    function (d) { return d.best >= 0 ? ['🏆 Найкращий тиждень: ' + esc(rows[d.best].label) + ', ' + grn(d.vals[d.best])] : []; });
}
// Rich message first; if Telegram refuses it, the same numbers as plain text.
function sendView(chat, v, markup) {
  const r = tg('sendRichMessage', { chat_id: chat, rich_message: { html: v.html }, reply_markup: markup });
  return r && r.ok ? r : say(chat, v.text, markup);
}
function sendViewTo(st, uid, v, markup, q, key) {
  key = 'view';
  dropEph(st, uid, key);
  let r = tg('sendRichMessage', { chat_id: st.group, rich_message: { html: v.html }, reply_markup: markup, ephemeral_message_parameters: ephParams(uid, q) });
  if (!r || !r.ok) r = tg('sendRichMessage', { chat_id: st.group, rich_message: { html: v.html }, reply_markup: markup, ephemeral_message_parameters: ephParams(uid) });
  return r && r.ok ? keepEph(st, uid, key, r) : sayTo(st, uid, v.text, markup, q, key);
}
function editViewEph(chat, uid, eid, v, markup) {
  const p = { chat_id: chat, receiver_user_id: Number(uid), ephemeral_message_id: eid, reply_markup: markup };
  const r = tg('editEphemeralMessageText', Object.assign({ rich_message: { html: v.html } }, p));
  if (!r || !r.ok) tg('editEphemeralMessageText', Object.assign({ text: v.text, parse_mode: 'HTML' }, p));
}
function editView(chat, mid, v, markup) {
  const r = tg('editMessageText', { chat_id: chat, message_id: mid, rich_message: { html: v.html }, reply_markup: markup });
  if (!r || !r.ok) tg('editMessageText', { chat_id: chat, message_id: mid, text: v.text, parse_mode: 'HTML', reply_markup: markup });
}
function weekKeyboard() { return withBack(_weekKeyboard.apply(null, arguments), 'farmg'); }
function _weekKeyboard(st, monday) {
  const prev = addDays(monday, -7), next = addDays(monday, 7), now = weekKey(dayKey(Date.now(), st.cfg));
  const has = function (w) { return !!st.stats['w:' + w]; };
  return { inline_keyboard: [[
    has(prev) ? button('◀️ ' + (+prev.slice(8)) + '–' + (+addDays(prev, 6).slice(8)), 'tab:w:' + prev) : button('·', 'noop'),
    button('📅 Місяць', 'tab:m:' + monday.slice(0, 7)),
    next <= now ? button('▶️', 'tab:w:' + next) : button('·', 'noop')]] };
}
function monthKeyboard() { return withBack(_monthKeyboard.apply(null, arguments), 'farmg'); }
function _monthKeyboard(st, month) {
  const d = new Date(month + '-01T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() - 1); const prev = d.toISOString().slice(0, 7);
  d.setUTCMonth(d.getUTCMonth() + 2); const next = d.toISOString().slice(0, 7);
  const cur = dayKey(Date.now(), st.cfg).slice(0, 7);
  return { inline_keyboard: [[
    st.stats['m:' + prev] ? button('◀️ ' + MONTHS_NOM[+prev.slice(5) - 1], 'tab:m:' + prev) : button('·', 'noop'),
    button('📅 Тиждень', 'tab:w:' + weekKey(dayKey(Date.now(), st.cfg))),
    next <= cur ? button('▶️ ' + MONTHS_NOM[+next.slice(5) - 1], 'tab:m:' + next) : button('·', 'noop')]] };
}

// ---------------------------------------------------------------- races (🏁) and prizes
// st.race = { active, start, end, scores: { uid: harvests } }; st.raceNext = the day the next race may start.
// A race starts on a morning (after the daily checklist) and ends with the evening summary of its last day.
const DAY_NAMES = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота'];
function raceDayN(st, now) { const R = st.race; return Math.round((new Date(dayKey(now, st.cfg)) - new Date(R.start)) / 864e5) + 1; }
function raceLen(R) { return Math.round((new Date(R.end) - new Date(R.start)) / 864e5) + 1; }
function standings(st) {
  const sc = st.race.scores, ids = Object.keys(st.people);
  return ids.map(function (id) { return { id: id, n: sc[id] || 0 }; }).sort(function (a, b) { return b.n - a.n; });
}
function raceLine(st, now) {
  const R = st.race;
  if (!R || !R.active || dayKey(now, st.cfg) < R.start) return '';
  const s = standings(st);
  return '\n🏁 Перегони, день ' + raceDayN(st, now) + ' з ' + raceLen(R) + ': ' + s.map(function (x, i) {
    const t = esc(nameOf(st, x.id)) + ' ' + x.n; return i === 0 && x.n > 0 ? b(nameOf(st, x.id) + ' ' + x.n) : t;
  }).join(' · ');
}
function startRace(st, now) {
  const day = dayKey(now, st.cfg), len = rnd(st.cfg.raceMin, st.cfg.raceMax);
  st.race = { active: true, start: day, end: addDays(day, len - 1), scores: {} };
  const end = st.race.end;
  sayK(st, 'race', '🏁 ' + b(MSG.startRace.perehony) + ' 🏁\n\n' + len + ' ' + plural(len, [MSG.startRace.den, MSG.startRace.dni, MSG.startRace.dniv]) + MSG.startRace.finish +
    DAY_NAMES[new Date(end + 'T00:00:00Z').getUTCDay()] + ' ' + shortDate(end) + MSG.startRace.o_24_00 +
    MSG.startRace.khto_bilshe_raziv + b(MSG.startRace.taiemnyi_pryz) + MSG.startRace.nshcho_vseredyni_diznaietes +
    MSG.startRace.zibrano_vse_na);
}
function maybeStartRace(st) {
  return; // races are a 🎪 season now (the owner starts them)
  if (!st.cfg.races || !st.group || (st.race && st.race.active)) return;
  const day = dayKey(Date.now(), st.cfg);
  if (!st.raceNext) { st.raceNext = addDays(day, Math.max(1, rnd(st.cfg.restMin, st.cfg.restMax))); return; }
  if (day >= st.raceNext) startRace(st, Date.now());
}
function raceStatus(st, now) {
  const R = st.race;
  if (!R || !R.active) return '🏁 Зараз перегонів немає. Перегони — це 🎪 сезон: коли він почнеться, бот скаже!';
  return '🏁 ' + b('Перегони') + ', день ' + raceDayN(st, now) + ' з ' + raceLen(R) + ', фініш ' + DAY_NAMES[new Date(R.end + 'T00:00:00Z').getUTCDay()] + ' ' + shortDate(R.end) + ' о 24:00\n' +
    standings(st).map(function (x, i) { return (['🥇', '🥈', '🥉'][i] || '▫️') + ' ' + esc(nameOf(st, x.id)) + ' — ' + b(x.n) + ' ' + plural(x.n, ['збір', 'збори', 'зборів']); }).join('\n') +
    '\n🎁 Приз — таємниця до фінішу.';
}
// What one day off pays: the person's norm × the average reward of one harvest.
function dayPay(st, id) {
  const c = st.cfg, p = st.people[id];
  return Math.round(p ? p.norm : c.norm); // the norm is UAH a day
}
// A random prize the bank can pay for; its value leaves the bank at once.
function drawPrize(st, id) {
  const ice = st.cfg.icePrice, vac = dayPay(st, id), opts = [];
  if (Math.max(0, st.appBank || 0) >= ice) opts.push('ice');
  if (Math.max(0, st.appBank || 0) >= vac) opts.push('vac');
  if (Math.max(0, st.appBank || 0) >= 20) opts.push('cash');
  const kind = opts.length ? opts[Math.floor(Math.random() * opts.length)] : 'ice';
  if (kind === 'ice') { const n = Math.max(1, Math.min(rnd(1, 3), Math.floor(Math.max(0, st.appBank || 0) / ice))); st.appBank = money((st.appBank || 0) - n * ice); led(st, 'app', 'prize', n * ice, 'race'); return { type: 'ice', n: n }; }
  if (kind === 'vac') { st.appBank = money((st.appBank || 0) - vac); led(st, 'app', 'prize', vac, 'race'); return { type: 'vac', uah: vac }; }
  const cash = Math.max(1, Math.round(Math.max(0, st.appBank || 0) * rnd(10, 30) / 100)); st.appBank = money((st.appBank || 0) - cash); led(st, 'app', 'prize', cash, 'race'); return { type: 'cash', uah: cash };
}
function prizeText(g) {
  if (g.type === 'ice') return '🍦 ' + b(g.n + ' ' + plural(g.n, [MSG.prizeText.morozyvo, MSG.prizeText.morozyva, MSG.prizeText.morozyv]) + '!');
  if (g.type === 'vac') return '🏖 ' + b(MSG.prizeText.oplachuvana_vidpustka) + MSG.prizeText.nodyn_den_bez + grn(g.uah) + ').';
  return '💰 ' + b(MSG.prizeText.hroshovyi_pryz + money(g.uah) + MSG.prizeText.hrn);
}
function inv(st, id) {
  const x = st.inv[id] = st.inv[id] || {};
  x.ice = x.ice || 0; x.vac = x.vac || []; x.cash = x.cash || 0; x.gift = x.gift || [];
  x.gems = x.gems || 0; x.freeze = x.freeze || 0; x.coupons = x.coupons || {}; x.food = x.food || 0;
  return x;
}
function maybeFinishRace(st) {
  const R = st.race;
  if (!R || !R.active || dayKey(Date.now(), st.cfg) < R.end) return;
  const s = standings(st), top = s.length ? s[0].n : 0;
  const winners = top > 0 ? s.filter(function (x) { return x.n === top; }) : [];
  if (seasonOn(st, 'race')) { st.season.winners = winners.map(function (x) { return String(x.id); }); st.season.board = s; }
  winners.forEach(function (x) { inv(st, x.id).gift.push(drawPrize(st, x.id)); st.raceWins[x.id] = (st.raceWins[x.id] || 0) + 1; checkAch(st, x.id); });
  st.race = { active: false, lastEnd: R.end };
  st.raceNext = addDays(R.end, 1 + rnd(st.cfg.restMin, st.cfg.restMax)); // days of break
  const text = '🏆 ' + b('Перегони закінчено!') + '\n\n' + s.map(function (x, i) {
    return (['🥇', '🥈', '🥉'][i] || '▫️') + ' ' + esc(nameOf(st, x.id)) + ' — ' + (i === 0 ? b(x.n) : x.n) + ' ' + plural(x.n, ['збір', 'збори', 'зборів']);
  }).join('\n') + '\n\n' + (winners.length ? winners.map(function (x) { return esc(nameOf(st, x.id)); }).join(' і ') +
    (winners.length > 1 ? ', вас чекають призи 🎁' : ', тебе чекає приз 🎁') : 'Ніхто нічого не зібрав, призу немає 🤷');
  sayK(st, 'raceEnd', text, winners.length ? { inline_keyboard: [[button('🎁 Відкрити приз', 'prize:open')]] } : null);
}
// The winner opens a hidden prize (from the race message or the inventory); the message shows it to everyone.
function openPrizes(st, user, q, old, edit) {
  const x = inv(st, user.id);
  if (!x.gift.length) { toast(q, MSG.openPrizes.tut_nemaie_pryzu); return; }
  const p = person(st, user), lines = x.gift.map(prizeText);
  x.gift.forEach(function (g) { if (g.type === 'ice') x.ice += g.n; else if (g.type === 'vac') x.vac.push(g.uah); else { x.cash = money(x.cash + g.uah); led(st, 'prize', 'cash:' + user.id, g.uah, 'race'); } });
  x.gift = [];
  toast(q, '🎁');
  const waiting = Object.keys(st.inv).some(function (id) { return st.inv[id].gift && st.inv[id].gift.length; });
  const fromRace = /^🏆/.test(q.message.text || '');
  const reveal = '\n\n🎁 ' + esc(p.name) + ' відкриває приз…\n' + lines.join('\n') + '\nВже в 🎒 Інвентарі.';
  if (fromRace) edit(old + reveal, waiting ? { inline_keyboard: [[button('🎁 Відкрити приз', 'prize:open')]] } : null);
  else { sayK(st, 'prize', '🎁 ' + esc(p.name) + ' ' + verb(p, MSG.openPrizes.vidkryv, MSG.openPrizes.vidkryla) + MSG.openPrizes.pryz_n + lines.join('\n')); edit(invText(st, user.id), invKeyboard(st, user.id)); }
}
function invText(st, id) {
  const x = inv(st, id), p = st.people[id], name = p ? p.name : nameOf(st, id);
  const items = [];
  if (x.gift.length) items.push(MSG.invText.nevidkrytyi_pryz + x.gift.length);
  if (x.ice) items.push(MSG.invText.morozyvo + x.ice);
  if (x.vac.length) items.push(MSG.invText.oplachuvana_vidpustka + x.vac.length + MSG.invText.den + grn(x.vac[0]) + ')');
  if (x.cash) items.push(MSG.invText.hroshovyi_pryz + grn(x.cash));
  if (x.freeze) items.push(MSG.invText.zamorozka_striku + x.freeze + MSG.invText.spratsiuie_sama);
  if (x.food) items.push(MSG.invText.korm_dlia_uliublentsia + x.food);
  Object.keys(x.coupons).forEach(function (k) { const it = shopItem(k); if (it) items.push(it.icon + ' ' + it.label + ' × ' + x.coupons[k]); });
  const n = streakOf(st, id, Date.now());
  return '🎒 ' + b(MSG.invText.inventar + name) + '\n' + GEM + MSG.invText.krystaly + b(x.gems) + MSG.invText.strik + b(n + ' ' + plural(n, [MSG.invText.den_2, MSG.invText.dni, MSG.invText.dniv])) +
    '\n\n' + (items.join('\n') || MSG.invText.poky_porozhno_vyhravai);
}
function invKeyboard() { return withBack(_invKeyboard.apply(null, arguments), 'my'); }
function _invKeyboard(st, id) {
  const x = inv(st, id), rows = [];
  if (x.gift.length) rows.push([button('🎁 Відкрити приз', 'prize:open')]);
  if (x.ice) rows.push([button('🍦 Хочу морозиво!', 'inv:ice:' + id)]);
  if (x.vac.length) rows.push([button('🏖 Хочу у відпустку (сьогодні)', 'inv:vac:' + id)]);
  if (x.cash) rows.push([button('💰 Забрати ' + money(x.cash) + ' грн', 'inv:cash:' + id)]);
  Object.keys(x.coupons).forEach(function (k) { const it = shopItem(k); if (it) rows.push([it.off ? button('↩️ ' + it.icon + ' ' + it.label + ' (недоступно) → +' + couponBack(st, it) + ' ' + GEM, 'inv:rf_' + k + ':' + id) : button('🎟 Використати: ' + it.icon + ' ' + it.label, 'inv:cpn_' + k + ':' + id)]); });
  if (x.gems > 0 && !TRUST_ON(st)) rows.push([button('💱 Ціна кристалів', 'gemx:menu')]);
  rows.push([button('🛒 Магазин', 'menu:shop')]);
  return rows.length ? { inline_keyboard: rows } : null;
}
function useItem(st, user, what, owner, q, edit) {
  if (String(owner) !== String(user.id)) { toast(q, MSG.useItem.tse_ne_tvii); return; }
  const x = inv(st, user.id), p = person(st, user), now = Date.now();
  if (what.indexOf('rf_') === 0) { refundCoupon(st, user, what.slice(3), q); edit(invText(st, user.id), invKeyboard(st, user.id)); return; }
  if (what.indexOf('cpn_') === 0) { useCoupon(st, user, what.slice(4), q); edit(invText(st, user.id), invKeyboard(st, user.id)); return; }
  if (what === 'ice' && x.ice > 0) {
    x.ice -= 1; toast(q, '🍦');
    if (String(user.id) === String(st.owner)) sayK(st, 'ice', '🍦 ' + esc(p.name) + MSG.useItem.morozyvo);
    else {
      sayK(st, 'ice', '🍦 ' + esc(p.name) + MSG.useItem.khoche_morozyvo + mention(st, st.owner));
      if (st.owner) say(st.owner, MSG.useItem.kupy_morozyvo_tse + esc(p.name) + MSG.useItem.t1_sht, { inline_keyboard: [[button('✅ Купив', 'icebought:' + user.id)]] });
    }
  } else if (what === 'vac' && x.vac.length) {
    if (onVacation(st, user.id, now)) { toast(q, MSG.useItem.ty_vzhe_sohodni); return; }
    const uah = x.vac.shift(), day = dayKey(now, st.cfg);
    st.vacation[day] = st.vacation[day] || {}; st.vacation[day][user.id] = true;
    Object.keys(st.vacation).sort().slice(0, -7).forEach(function (k) { delete st.vacation[k]; });
    if (TRUST_ON(st)) { credit(st, user, 'vacation', uah, now, false); toast(q, MSG.useItem.norma); sayK(st, 'vac', '🏖 ' + esc(p.name) + MSG.useItem.u_vidpusttsi_norma); } // 🏦 14.12: no UAH balance — the vacation closes the norm only
    else { credit(st, user, 'vacation', uah, now);
    toast(q, '🏖 +' + uah + MSG.useItem.hrn);
    sayK(st, 'vac', '🏖 ' + esc(p.name) + MSG.useItem.sohodni_u_vidpusttsi + grn(uah) + MSG.useItem.klychi + verb(p, MSG.useItem.ioho, MSG.useItem.ii) + MSG.useItem.sohodni_ne_chipaiut); }
  } else if (what === 'cash' && x.cash > 0) {
    const uah = x.cash; x.cash = 0;
    if (TRUST_ON(st)) { const T = trustOf(st), id = String(user.id); T.avail[id] = money((T.avail[id] || 0) + uah); trLog(T, id, 'prize', uah); led(st, 'cash:' + id, 'dad', uah, 'trust'); toast(q, '+' + uah + MSG.useItem.hrn); sayK(st, 'cash', '💰 ' + esc(p.name) + ': +' + grn(uah) + MSG.useItem.u_fond_mozhna); } // 🏦 14.12: a cash prize goes where the payouts are
    else { st.balance[user.id] = money((st.balance[user.id] || 0) + uah); led(st, 'cash:' + user.id, 'bal:' + user.id, uah, 'race');
    toast(q, '+' + uah + MSG.useItem.hrn);
    sayK(st, 'cash', '💰 +' + grn(uah) + MSG.useItem.do_balansu + esc(p.name) + MSG.useItem.otrymaty_u_menu); }
  } else { toast(q, MSG.useItem.tsoho_vzhe_nemaie); }
  edit(invText(st, user.id), invKeyboard(st, user.id));
}
function range(lo, hi) { return (lo === hi ? lo : lo + '–' + hi) + ' ' + plural(hi, ['день', 'дні', 'днів']); }
function raceSettingsText(st) {
  const c = st.cfg, R = st.race;
  return PAGES.race + MSG.raceSettingsText.n_u_banku + grn(st.bank) + MSG.raceSettingsText.nu_bank_ide + b(c.bankPct + '%') + MSG.raceSettingsText.z_kozhnoho_zboru +
    MSG.raceSettingsText.n_rozdilyty_bank + Object.keys(st.people).length + MSG.raceSettingsText.osib_i_ide +
    MSG.raceSettingsText.n_morozyvo_koshtuie + grn(c.icePrice) + MSG.raceSettingsText.n_vidpustka_denna +
    MSG.raceSettingsText.n_hroshovyi_pryz +
    MSG.raceSettingsText.n_perehony + b(c.races ? MSG.raceSettingsText.uvimkneni : MSG.raceSettingsText.vymkneni) +
    MSG.raceSettingsText.n_tryvaiut + b(range(c.raceMin, c.raceMax)) + MSG.raceSettingsText.vidpochynok_mizh_nymy + b(range(c.restMin, c.restMax)) + MSG.raceSettingsText.vypadkovo_v_tsykh +
    (R && R.active ? MSG.raceSettingsText.zaraz_idut_do + shortDate(R.end) : st.raceNext && c.races ? MSG.raceSettingsText.nastupni_mozhut_pochatysia + shortDate(st.raceNext) : '');
}

// ---------------------------------------------------------------- streaks (🔥), crystals (💎) and the shop (🛒)
// Every evening each person's day is checked: norm done -> the streak grows and pays crystals (day 1: 5, 2: 6, 3: 7,
// 4: 8, from day 5: 10). Norm not done -> a ❄️ freeze (bought in the shop) saves the streak, otherwise it starts again.
// Two hours before the end of the day the bot warns everyone whose streak is at risk.
// st.streak[uid] = { n, last: 'YYYY-MM-DD', best }; st.normLog['YYYY-MM-DD'][uid] = 1 done / 0 not / 2 frozen
const GEM = '💎';
function gemsFor(n) { return 0; } // 3.12: the streak gives no crystals any more (only the 🔥 and its looks)
// Price in crystals (≈ days of saving: ~20 💎 a day are free after the pet). kid: only for the children (not the owner).
// Each person's shop is sorted by price and opens one item per day of streak: 1st day the cheapest, 2nd the next ...
// off: 1 = paused (16.12): last in the list, can't be bought or used; a coupon already bought can be refunded (refundCoupon)
const SHOP = [
  { id: 'freeze', icon: '❄️', label: 'Заморозка стріку', price: 14, hint: 'рятує стрік, якщо день без норми (спрацьовує сама)' },
  { id: 'food', icon: '🍲', label: 'Насипати мені їсти увесь день', price: 18, off: 1 },
  { id: 'dishes', icon: '🍽', label: 'Мий за мною посуд увесь день', price: 18, off: 1 },
  { id: 'dogday', icon: '🐕', label: 'Приберай за собакою замість мене увесь день', price: 21, kid: true, off: 1 },
  { id: 'dogwash', icon: '🛁', label: 'Помий за мене собаку 1 раз', price: 21, kid: true, off: 1 },
  { id: 'game', icon: '🎮', label: 'Пограти зі мною в будь-яку гру 1 годину', price: 25 },
  { id: 'lesson', icon: '📚', label: 'Зроби за мене один урок', price: 28, kid: true, off: 1 },
  { id: 'watch', icon: '🎬', label: 'Я вибираю, що дивимось разом (до 30 хв)', price: 21 },
  { id: 'clean', icon: '🧹', label: 'Пропилососити та помити квартиру за мене 1 раз', price: 56, kid: true, off: 1 },
];
function shopFor(st, id) { // this person's items, the day of streak each one opens on
  const kid = String(id) !== String(st.owner);
  const pr = st.cfg.shopPrices || {};
  return SHOP.filter(function (it) { return kid || !it.kid; })
    .map(function (it, i) { return Object.assign({}, it, { price: it.id === 'freeze' ? freezeBase(st, id) : (pr[it.id] || it.price), ord: i }); })
    .sort(function (a, b) { return (b.id === 'freeze') - (a.id === 'freeze') || (a.off ? 1 : 0) - (b.off ? 1 : 0) || a.price - b.price || a.ord - b.ord; }) // ❄️ first, then cheapest first: one more opens each streak day
    .map(function (it, i) { const k = shopBought(st, id, it.id); return Object.assign(it, { need: i + 1, base: it.price, times: k, price: Math.round(it.price * Math.pow(it.id === 'freeze' ? 2 : 1 + st.cfg.shopRise / 100, k)) }); });
}
function freezeBase(st, id) { const p = st.people[String(id)]; return Math.max(1, Math.round((p && p.norm) || 14)); } // 14.12: a ❄️ costs the person's daily norm in 💎, each next one this week ×2
function shopBought(st, id, itemId) { // purchases of this item this week (the price grows with each)
  const w = weekKey(dayKey(Date.now(), st.cfg)), b = ((st.shopWeek || {})[id] || {});
  return b.w === w ? (b[itemId] || 0) : 0;
}
function shopToday(st, id) { // the unlocked items on sale (all of them since 9.12)
  const n = streakOf(st, id, Date.now()), open = shopFor(st, id).filter(function (it) { return n >= it.need && !it.off; });
  return open.map(function (it) { return it.id; }); // 9.12: all the unlocked items are on sale at once again (no daily window)
}
// the streak level of an item as a keycap: 1️⃣ 3️⃣ 5️⃣ 7️⃣ 🔟 1️⃣2️⃣
function lvl(n) { return n === 10 ? '🔟' : String(n).split('').map(function (d) { return d + '\uFE0F\u20E3'; }).join(''); }
const TASKS = [ // extra ways to earn crystals: as many times as done (many characters, many dailies); the owner approves each in private
  { id: 'daily', icon: '☀️', label: 'Щоденні справи', per: 'за персонажа', list: true },
  { id: 'restock', icon: '📦', label: 'Поповнити запаси ферми', per: 'за раз' },
  { id: 'flower', icon: '🌸', label: 'Купити буйволів за квіточки', per: 'за всіх персонажів', note: 'валюта «квітка»; одне натискання за всіх персонажів' },
  { id: 'alt', icon: '🧑‍🌾', label: 'Прокачати альта й поставити пугало', per: 'за альта' },
  { id: 'dog', icon: '🐃', label: 'Запустити автоферму', per: 'за персонажа' },
  { id: 'gift', icon: '🎁', label: 'Забрати подарунок', per: 'за персонажа' },
  { id: 'nui', icon: '🕯', label: 'Зробити квести Нуі', per: 'за персонажа' },
  { id: 'quest', icon: '⚔️', label: 'Щоденні квести', per: 'за квест на персонажі' },
  { id: 'neutral', icon: '🪱', label: 'Розставити компостери на нейтральній землі', per: 'за раз' },
  { id: 'event', icon: '🎉', label: 'Пройти івент розробників', per: 'за івент' },
];
const GAMES = { ar: '⚔️ ArcheRage', wow: '🐉 WoW' };
// WoW Forever dungeons by recommended level (zockify.com/forever/dungeons, 22.11.2026); ★ = new in Forever
const WOW_DUNGEONS = [
  ['rfc', 'Ragefire Chasm', '13-18'], ['hot', 'Hall of Thanes ★', '13-18'], ['rol', 'Ruins of Lordaeron ★', '15-20'], ['wc', 'Wailing Caverns', '17-25'],
  ['dm', 'The Deadmines', '18-23'], ['bfd', 'Blackfathom Deeps', '20-30'], ['sfk', 'Shadowfang Keep', '22-30'], ['stk', 'The Stockade', '22-30'],
  ['exc', 'Excavation Site ★', '24-29'], ['smg', 'SM: Graveyard', '26-36'], ['dal', 'City of Dalaran ★', '28-33'], ['gno', 'Gnomeregan', '29-38'],
  ['sml', 'SM: Library', '29-39'], ['rfk', 'Razorfen Kraul', '30-40'], ['sma', 'SM: Armory', '32-42'], ['smc', 'SM: Cathedral', '35-45'],
  ['drc', 'The Drowned City ★', '35-40'], ['rfd', 'Razorfen Downs', '40-50'], ['krs', "Krol'dok Stronghold ★", '40-55'], ['ulda', 'Uldaman', '42-52'],
  ['zf', "Zul'Farrak", '44-54'], ['mara', 'Maraudon', '46-55'], ['alc', 'Alcaz Prison ★', '48-53'], ['st', "Temple of Atal'Hakkar", '52-58'],
  ['brd', 'Blackrock Depths', '52-60'], ['dima', 'Dire Maul', '54-60'], ['bmh', 'Blackmaw Hold ★', '55-60'], ['lbrs', 'Lower Blackrock Spire', '55-60'],
  ['ubrs', 'Upper Blackrock Spire', '56-60'], ['scholo', 'Scholomance', '58-60'], ['strat', 'Stratholme', '58-60'], ['shap', "Shaper's Terrace ★", '58-60'],
];
const WOW_HORDE = ['rfc']; // we play Alliance: Ragefire Chasm is inside Orgrimmar
function wowList(st) { return WOW_DUNGEONS.filter(function (d) { return WOW_HORDE.indexOf(d[0]) < 0 && +d[2].split('-')[0] <= st.cfg.wowMaxLvl; }); }
function wowDone(st, uid, d) { return ((st.wowDone || {})[uid] || {})[d] || 0; }
function wowGems(st, uid, d) { return wowDone(st, uid, d) ? st.cfg.wowRepeat : st.cfg.wowFirst; }
function taskDef(id) { // a crystal task, a WoW dungeon ('wd_<id>') or the owner's own task ('c_<id>')
  if (String(id).indexOf('c_') === 0) { const ct = ctById(CT_ST, String(id).slice(2)); return ct ? { id: id, game: ct.game === 'wow' ? 'wow' : 'ar', icon: ct.icon, label: ct.name, per: ct.chars.length ? 'за персонажа' : 'за раз', custom: true } : null; }
  if (String(id).indexOf('wd_') === 0) { const d = WOW_DUNGEONS.filter(function (x) { return x[0] === id.slice(3); })[0]; return d ? { id: id, game: 'wow', icon: '🏰', label: 'WoW: ' + d[1], per: 'за данж' } : null; }
  return TASKS.filter(function (y) { return y.id === id; })[0] || null;
}
function gameOf(t) { return t.game || 'ar'; }
function earnPickText(st, id) { return GEM + ' ' + b(MSG.earnPickText.zarobyty_krystaly) + ' · ' + esc(nameOf(st, id)) + ': ' + b(inv(st, id).gems) + ' ' + GEM + MSG.earnPickText.n_nde_hraiemo; }
function earnPickKeyboard(st, id) { return withBack({ inline_keyboard: [Object.keys(GAMES).map(function (g) { return button(GAMES[g], 'earng:' + g); })] }, 'play'); }
function earnText(st, id, game) {
  game = game || (st.earnGame || {})[id] || 'ar';
  if (game === 'wow') return earnWowText(st, id);
  const day = dayKey(Date.now(), st.cfg), g = (st.gemLog[day] || {})[id] || { tasks: {}, bonus: 0, n: {} }, p = st.people[id];
  const n = g.n || {}, wait = (st.pend || []).filter(function (x) { return String(x.uid) === String(id); }).length;
  const tasks = TASKS.filter(function (t) { return gameOf(t) === 'ar'; }).sort(function (a, b) { return st.cfg.taskGems[b.id] - st.cfg.taskGems[a.id]; }); // the biggest reward first
  return GEM + ' ' + b(MSG.earnText.zarobyty_krystaly_archerage) + ' · ' + esc(nameOf(st, id)) + ': ' + b(inv(st, id).gems) + ' ' + GEM +
    (wait ? MSG.earnText.n_chekaie_pidtverdzhennia + b(wait) : '') + '\n━━━━━━━━━━━━━━━━━━━━' +
    tasks.map(function (t) {
      return '\n\n' + t.icon + ' ' + b(t.label) + '  ' + b('+' + st.cfg.taskGems[t.id] + ' ' + GEM) + ' ' + t.per + (n[t.id] ? MSG.earnText.sohodni + n[t.id] : '') +
        (t.note ? '\n      ' + t.note : '') + (t.list ? '\n' + DAILY.map(function (x) { return '      ' + x; }).join('\n') : '');
    }).join('') +
    '\n━━━━━━━━━━━━━━━━━━━━' +
    '\n🔥 ' + b(MSG.earnText.norma_shchodnia) + MSG.earnText.za_strik_5 + GEM +
    '\n🚜 ' + b(MSG.earnText.ponad_normu) + (p ? ' (' + p.norm + MSG.earnText.hrn : '') + ' — +1 ' + GEM + MSG.earnText.za_kozhni + overStep(st.cfg) + MSG.earnText.hrn_do + st.cfg.overMax + MSG.earnText.na_den + (g.bonus ? MSG.earnText.sohodni_vzhe + g.bonus + ' ' + GEM : '') +
    MSG.earnText.n_nzrobyv_la + esc(ownerName(st)) + MSG.earnText.pidtverdzhuie_i_krystaly;
}
function earnWowText(st, id) {
  const day = dayKey(Date.now(), st.cfg), g = (st.gemLog[day] || {})[id] || { n: {} }, n = g.n || {}, wait = (st.pend || []).filter(function (x) { return String(x.uid) === String(id); }).length;
  return GEM + ' ' + b(MSG.earnWowText.zarobyty_krystaly_wow) + ' · ' + esc(nameOf(st, id)) + ': ' + b(inv(st, id).gems) + ' ' + GEM +
    (wait ? MSG.earnWowText.n_chekaie_pidtverdzhennia + b(wait) : '') + '\n━━━━━━━━━━━━━━━━━━━━' +
    '\n🏰 ' + b(MSG.earnWowText.danzhi_wow_forever) + MSG.earnWowText.n_pershe_prokhodzhennia + b('+' + st.cfg.wowFirst + ' ' + GEM) + MSG.earnWowText.povtorne + b('+' + st.cfg.wowRepeat + ' ' + GEM) +
    MSG.earnWowText.nproideno_riznykh + b(wowList(st).filter(function (d) { return wowDone(st, id, d[0]); }).length + MSG.earnWowText.z + wowList(st).length) + MSG.earnWowText.alians_do + st.cfg.wowMaxLvl + MSG.earnWowText.rivnia + '\n\n' +
    wowList(st).map(function (d) { const k = wowDone(st, id, d[0]); return (k ? '✅' : '▫️') + ' ' + esc(d[1]) + ' · ' + d[2] + (k > 1 ? ' ×' + k : '') + (n['wd_' + d[0]] ? MSG.earnWowText.sohodni + n['wd_' + d[0]] : ''); }).join('\n') +
    MSG.earnWowText.n_n_novi + esc(ownerName(st)) + MSG.earnWowText.pidtverdzhuie_i_krystaly;
}
function earnKeyboard() { return withBack(_earnKeyboard.apply(null, arguments), 'play'); }
function _earnKeyboard(st, id, game) {
  game = game || (st.earnGame || {})[id] || 'ar';
  if (game === 'wow') {
    const r = [], bs = wowList(st).map(function (d) { return button((wowDone(st, id, d[0]) ? '🔁 ' : '🆕 ') + d[1].replace(' ★', '') + ' +' + wowGems(st, id, d[0]), 'task:wd_' + d[0] + ':' + id); });
    for (let i = 0; i < bs.length; i += 2) r.push(bs.slice(i, i + 2));
    r.push([button(GAMES.ar, 'earng:ar'), button('🛒 Магазин', 'menu:shop')]);
    return { inline_keyboard: r };
  }
  const rows = TASKS.filter(function (t) { return gameOf(t) === game; }).sort(function (a, b) { return st.cfg.taskGems[b.id] - st.cfg.taskGems[a.id]; })
    .map(function (t) { return [button('✅ ' + t.icon + ' ' + t.label + ' · +' + st.cfg.taskGems[t.id] + ' ' + GEM, 'task:' + t.id + ':' + id)]; });
  rows.push([button(game === 'wow' ? GAMES.ar : GAMES.wow, 'earng:' + (game === 'wow' ? 'ar' : 'wow')), button('🛒 Магазин', 'menu:shop')]);
  return { inline_keyboard: rows };
}
// Approved: crystals go to the person and count for the day the task was done.
function grantTask(st, x) {
  const t = taskDef(x.task); if (!t) return null;
  if (isCustom(x.task)) return grantCustom(st, x);
  if (INCOME_TASKS[x.task]) return x.chars && x.chars.length ? grantIncome(st, x) : null;
  if (t.game === 'wow') x.gems = wowGems(st, x.uid, x.task.slice(3)); // first time or again: decided when approved
  const g = gemLog(st, x.day, x.uid), gems = x.gems;
  g.tasks[x.task] = (g.tasks[x.task] || 0) + gems; g.n = g.n || {}; g.n[x.task] = (g.n[x.task] || 0) + (x.chars ? x.chars.length : 1);
  if (x.task === 'daily' && x.chars) { const L = st.dly = st.dly || {}, D = L[x.day] = L[x.day] || {}; x.chars.forEach(function (n) { D[n] = x.uid; }); Object.keys(L).sort().slice(0, -3).forEach(function (k) { delete L[k]; }); }
  x.gems = gems + gemBoost(st, x.uid, gems); // 💎 season: +20%
  inv(st, x.uid).gems += x.gems;
  snowAdd(st, String(x.uid), gems * SNOW.perGem); // ❄️ winter
  if (t.game === 'wow') { st.wowDone = st.wowDone || {}; st.wowDone[x.uid] = st.wowDone[x.uid] || {}; st.wowDone[x.uid][x.task.slice(3)] = wowDone(st, x.uid, x.task.slice(3)) + 1; }
  return t;
}
function doTask(st, user, taskId, owner, q, edit, a) {
  if (owner === 'me') { owner = String(user.id); edit = function () {}; } // from the morning message in the group
  if (String(owner) !== String(user.id)) { toast(q, MSG.doTask.tse_zavdannia_inshoi); return; }
  const t = taskDef(taskId), p = person(st, user);
  if (!t) { toast(q, MSG.doTask.takoho_zavdannia_nemaie); return; }
  if (isCustom(taskId)) { doCustomTask(st, user, t, a || {}, q); return; }
  if (INCOME_TASKS[taskId]) { doIncomeTask(st, user, t, a || {}, q); return; }
  let dchars = null;
  if (taskId === 'daily') { // ☀️ once a day on each ArcheRage character: which ones (the group button takes your next one)
    const done = dailyDone(st, dayKey(Date.now(), st.cfg)), ar = (st.cfg.chars || []).filter(function (c) { return c.srv !== 'wow'; }).map(function (c) { return c.name; });
    const free = function (n) { return ar.indexOf(n) >= 0 && !done[n]; };
    dchars = (Array.isArray((a || {}).chars) ? a.chars : []).map(String).filter(function (n, i, arr) { return arr.indexOf(n) === i && free(n); });
    if (!(a || {}).chars) { const mine = (st.cfg.chars || []).filter(function (c) { return String(c.uid) === String(user.id) && free(c.name); })[0]; if (mine) dchars = [mine.name]; else if (free(myChar(st, String(user.id)))) dchars = [myChar(st, String(user.id))]; }
    if (!dchars.length) { toast(q, MSG.doTask.shchodenni_spravy_na); return; }
  }
  const x = { id: (st.pendSeq = (st.pendSeq || 0) + 1), uid: String(user.id), task: taskId, gems: t.game === 'wow' ? wowGems(st, String(user.id), taskId.slice(3)) : st.cfg.taskGems[taskId] * (dchars ? dchars.length : 1), day: dayKey(Date.now(), st.cfg), at: Date.now() };
  if (dchars) x.chars = dchars;
  if (String(user.id) === String(st.owner)) { // the owner approves himself
    grantTask(st, x); toast(q, '+' + x.gems + ' ' + GEM);
    sayK(st, 'task', GEM + ' ' + esc(p.name) + ' +' + x.gems + ' · ' + t.icon + ' ' + esc(t.label));
  } else {
    st.pend = (st.pend || []).concat([x]);
    toast(q, MSG.doTask.nadislano_na_pidtverdzhennia + t.icon + ' +' + x.gems + ' ' + GEM);
    postPending(st);
  }
  edit(earnText(st, user.id, t.game || 'ar'), earnKeyboard(st, user.id, t.game || 'ar'));
}
// ⚔️ a quest or the autofarms: which quest, on which characters, paid in UAH or crystals (the app asks all three)
function doIncomeTask(st, user, t, a, q) {
  const names = charNames(st.cfg), chars = (Array.isArray(a.chars) ? a.chars : []).map(String).filter(function (ch, i, arr) { return names.indexOf(ch) >= 0 && arr.indexOf(ch) === i; });
  if (!chars.length) { toast(q, MSG.doIncomeTask.vidmit_u_dodatku + t.label); return; }
  if (t.id === 'quest' && !questById(String(a.quest))) { toast(q, MSG.doIncomeTask.obery_kvest); return; }
  const qq = t.id === 'quest' ? questById(String(a.quest)) : null, day0 = dayKey(Date.now(), st.cfg), D0 = (st.qlog || {})[day0] || {};
  const times = function (ch) { return (((D0[ch] || {}).n || {})[qq.id] || 0) + (st.pend || []).filter(function (y) { return y.task === 'quest' && y.quest === qq.id && y.day === day0 && (y.chars || []).indexOf(ch) >= 0; }).length; };
  const ok = chars.filter(function (ch) { return canDo(st.cfg, ch, t.id, qq) && (!qq || times(ch) < (qq.max || 1)); }); // a quest at most max times a day per character (Halcyona 3, the rest 1)
  if (!ok.length) { toast(q, qq ? '✓ ' + qq.label + MSG.doIncomeTask.na_tsykh_personazhakh + (qq.gs ? MSG.doIncomeTask.abo_hs_nyzhche + qq.gs + ')' : '') : MSG.doIncomeTask.na_tsykh_personazhakh_2); return; }
  chars.length = 0; ok.forEach(function (ch) { chars.push(ch); });
  const p = person(st, user), x = { id: (st.pendSeq = (st.pendSeq || 0) + 1), uid: String(user.id), task: t.id, quest: t.id === 'quest' ? String(a.quest) : null, chars: chars,
    cur: a.cur === 'uah' && !trFarmOn(st, user.id) ? 'uah' : 'gem', fund: trFarmOn(st, user.id) ? 1 : 0, day: dayKey(Date.now(), st.cfg), at: Date.now(), load: t.id === 'dog' && FH_LOAD[a.load] ? a.load : undefined };
  Object.assign(x, incomeValue(st, x));
  const what = t.icon + ' ' + b(incomeLabel(x)) + ' · ' + esc(chars.join(', '));
  if (String(user.id) === String(st.owner)) {
    grantIncome(st, x); toast(q, rewardText(x));
    sayK(st, 'task', GEM + ' ' + esc(p.name) + ' +' + (x.cur === 'uah' ? money(x.uah) + MSG.doIncomeTask.hrn : x.gems) + ' · ' + t.icon + ' ' + esc(incomeLabel(x)));
  } else {
    if (x.cur === 'uah') x.gems = 0;
    st.pend = (st.pend || []).concat([x]);
    toast(q, MSG.doIncomeTask.nadislano_na_pidtverdzhennia + incomeLabel(x) + ' ' + rewardText(x));
    postPending(st);
  }
}
// ⏰ Quest schedule: the ArcheRage addon timeuntil keeps the America (NA) timetable as a weekly table in server time
// (github.com/Strawberry-devs/ArcheRage-addons, timeuntil/NATimers.lua; days 1 = Sunday … 7 = Saturday). Every morning the bot
// takes the newest file; if GitHub fails, the last good copy (or this one, 30.11.2026) is used.
// Asia: the addon's second table (RuTimers.lua) — that server runs on UTC+3 (Moscow); checked in game 30.11.2026.
const SCHED_SRC = {
  am: { url: 'https://raw.githubusercontent.com/Strawberry-devs/ArcheRage-addons/master/timeuntil/NATimers.lua', zone: 'America/New_York', off: -5 },
  asia: { url: 'https://raw.githubusercontent.com/Strawberry-devs/ArcheRage-addons/master/timeuntil/RuTimers.lua', zone: 'Europe/Moscow', off: 3 },
};
const SCHED_DEF = {
  CR: [{ d: [1, 2, 3, 4, 5, 6, 7], t: [[0, 20, 10], [4, 20, 10], [8, 20, 10], [12, 20, 10], [16, 20, 10], [20, 20, 10]] }],
  GR: [{ d: [1, 2, 3, 4, 5, 6, 7], t: [[2, 20, 20], [6, 20, 20], [10, 20, 20], [14, 20, 20], [18, 20, 20], [22, 20, 20]] }],
  Halcy: [{ d: [1, 2, 3, 4, 5, 6, 7], t: [[8, 0, 30]] }, { d: [1, 7], t: [[12, 30, 60], [22, 30, 60]] }, { d: [2, 3, 4, 5, 6], t: [[14, 0, 60], [22, 0, 60]] }],
  RD: [{ d: [1, 2, 4, 6], t: [[7, 30, 60], [11, 0, 60], [20, 0, 60]] }],
};
const SCHED_DEF_ASIA = {
  CR: SCHED_DEF.CR, GR: SCHED_DEF.GR,
  Halcy: [{ d: [1, 2, 3, 4, 5, 6, 7], t: [[1, 30, 30], [11, 0, 90], [20, 30, 60]] }],
  RD: [{ d: [1, 2, 4, 6], t: [[2, 0, 30], [10, 30, 30], [20, 0, 30]] }],
};
function parseTimers(src) { // the Lua table → { CR: [{ d: [days], t: [[hour, minute, duration]] }], … } for the events our quests use
  const out = {}, want = {}, keys = [], re = /\[(?:eventsName\[locale\]\.(\w+)|"([^"]+)")\]\s*=\s*\{/g;
  QUESTS.forEach(function (q) { if (q.sch) want[q.sch] = 1; });
  let m; while ((m = re.exec(src))) keys.push({ k: m[1] || m[2], at: re.lastIndex });
  keys.forEach(function (x, i) {
    if (!want[x.k]) return;
    const body = src.slice(x.at, i + 1 < keys.length ? keys[i + 1].at : src.length), er = /times\s*=\s*\{([\s\S]*?)\}\s*,\s*days\s*=\s*\{([^}]*)\}/g;
    let e; const list = [];
    while ((e = er.exec(body))) {
      const t = [], tr = /hour\s*=\s*(\d+)\s*,\s*minute\s*=\s*(\d+)\s*,\s*duration\s*=\s*(\d+)/g; let h;
      while ((h = tr.exec(e[1]))) t.push([+h[1], +h[2], +h[3]]);
      const d = e[2].split(',').map(function (v) { return +v; }).filter(function (v) { return v >= 1 && v <= 7; });
      if (t.length && d.length) list.push({ d: d, t: t });
    }
    if (list.length) out[x.k] = list;
  });
  return out;
}
function schedLoad(st, force) { // once a day: the newest timetable from GitHub
  const now = Date.now(), day = dayKey(now, st.cfg), S = st.sched || {};
  if (!force && S.day === day) return false;
  S.day = day; st.sched = S;
  if (S.ev && S.ev.CR) S.ev = { am: S.ev }; // the old format: America only
  S.ev = S.ev || {}; S.err = '';
  Object.keys(SCHED_SRC).forEach(function (srv) {
    try {
      const r = UrlFetchApp.fetch(SCHED_SRC[srv].url, { muteHttpExceptions: true });
      const ev = r.getResponseCode() === 200 ? parseTimers(r.getContentText()) : null;
      if (ev && ev.CR && ev.Halcy) { S.ev[srv] = ev; S.at = now; } else S.err += srv + ': GitHub ' + r.getResponseCode() + ' ';
    } catch (err) { S.err += srv + ': ' + String(err.message || err).slice(0, 60) + ' '; }
  });
  return true;
}
function srvOffset(st, ms, srv) { // the server's UTC offset in ms at this moment (America follows US daylight saving time)
  const src = SCHED_SRC[srv || 'am'], z = String(Utilities.formatDate(new Date(ms), src.zone, 'Z')), m = /^([+-])(\d\d)(\d\d)$/.exec(z);
  return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60000 : src.off * 3600000;
}
function schedOf(st, srv) { const ev = (st.sched && st.sched.ev) || {}; if (ev.CR) return srv === 'am' ? ev : SCHED_DEF_ASIA; return ev[srv] || (srv === 'asia' ? SCHED_DEF_ASIA : SCHED_DEF); }
// windows of scheduled quests: ended up to 2 hours ago (to mark them done) … starting up to 26 hours ahead, on both servers: [{ q: quest id, srv, s: start ms, e: end ms }]
function questWindows(st, now) {
  const out = [];
  Object.keys(SCHED_SRC).forEach(function (srv) { const ev = schedOf(st, srv);
  for (let k = -1; k <= 1; k++) {
    const tz = srvOffset(st, now + k * 86400000, srv), sd = new Date(now + tz + k * 86400000), wd = sd.getUTCDay() + 1, base = Date.UTC(sd.getUTCFullYear(), sd.getUTCMonth(), sd.getUTCDate()) - tz;
    QUESTS.forEach(function (q) {
      (ev[q.sch] || []).forEach(function (blk) {
        if (blk.d.indexOf(wd) < 0) return;
        blk.t.forEach(function (t) { const s = base + (t[0] * 60 + t[1]) * 60000, e = s + t[2] * 60000;
          if (e > now - 2 * 3600000 && s < now + 26 * 3600000) out.push({ q: q.id, srv: srv, s: s, e: e }); });
      });
    });
  }
  });
  return out.sort(function (a, b) { return a.s - b.s; });
}
// 👥 the owner sets the characters: server, gear score, autofarm, who plays; new ones can be added (none removed: the pet keeps indices)
function appChars(st, id, a, q) { // the list comes back whole: changed, added (no "orig") and removed (missing) characters
  if (String(id) !== String(st.owner)) { q.out.push('Лише для власника ферми'); return; }
  const list = Array.isArray(a.list) ? a.list.slice(0, 20) : [], old = st.cfg.chars, out = [];
  list.forEach(function (x) {
    const name = String(x.name || '').trim().slice(0, 24), orig = x.orig ? String(x.orig) : '';
    let c = orig ? old.filter(function (y) { return y.name === orig; })[0] : null;
    if (!c) { if (!name || out.some(function (y) { return y.name === name; }) || old.some(function (y) { return y.name === name; })) return; c = { name: name, pct: 0, daru: true }; }
    if (out.indexOf(c) >= 0) return;
    c.srv = SRV[x.srv] ? x.srv : (c.srv || 'am');
    c.gs = Math.max(0, Math.min(30000, Math.round(+x.gs || 0)));
    c.auto = x.auto !== false;
    if (x.fcap !== undefined) { c.fcap = [1200, 1600].indexOf(+x.fcap) >= 0 ? +x.fcap : 1200; c.fbon = [0, 3, 5].indexOf(+x.fbon) >= 0 ? +x.fbon : 0; c.fdisc = [0, 5, 10, 15, 20].indexOf(+x.fdisc) >= 0 ? +x.fdisc : 0; c.fload = FH_LOAD[x.fload] ? x.fload : 'narc'; } // 🐃 the autofarm settings
    c.uid = x.uid && st.people[String(x.uid)] ? String(x.uid) : c.uid;
    if (Array.isArray(x.tasks)) (st.cfg.ctasks || []).forEach(function (t) { // ✓ which of the owner's own tasks this character does
      if (t.game !== c.srv) return;
      const on = x.tasks.indexOf('c_' + t.id) >= 0, k = t.chars.indexOf(c.name);
      if (on && k < 0) t.chars.push(c.name); if (!on && k >= 0) t.chars.splice(k, 1);
    });
    out.push(c);
  });
  if (!out.length) { q.out.push('Має лишитися хоча б один персонаж'); return; }
  const gone = old.filter(function (c) { return out.indexOf(c) < 0; });
  // the pet remembers characters by their place in the list: move those numbers to the new places
  const moved = function (k) { const c = old[k], n = out.indexOf(c); return n >= 0 ? n : 0; };
  Object.keys(st.people).forEach(function (u) { const p = st.people[u]; if (typeof p.char === 'number') p.char = moved(p.char); });
  Object.keys(st.pets || {}).forEach(function (u) { const m = (st.pets[u] || {}).miss; if (m && typeof m.ci === 'number') m.ci = moved(m.ci); });
  gone.forEach(function (c) { (st.cfg.ctasks || []).forEach(function (t) { const k = t.chars.indexOf(c.name); if (k >= 0) t.chars.splice(k, 1); }); });
  st.cfg.chars = out;
  try { armQuest(st); } catch (e) { console.error(e); } // the gear scores may have changed
  q.out.push('👥 Персонажів збережено' + (gone.length ? ' · видалено: ' + gone.map(function (c) { return c.name; }).join(', ') : ''));
}
// ➕ The owner's own tasks for any game: what to do, how often, on which characters, what it brings (game currency × sale price = UAH).
// A task that comes back less often than once a day (period > 24 h) pays, but does not count for the day's norm.
let CT_ST = null; // the state taskDef reads custom tasks from (set by loadState)
function isCustom(id) { return String(id).indexOf('c_') === 0; }
function ctById(st, id) { return ((st && st.cfg.ctasks) || []).filter(function (t) { return t.id === id; })[0] || null; }
function ctHours(ct) { return ct.per === 'day' ? 24 : +ct.per || 0; }
function ctInNorm(ct) { return ct.per === 'day' || ctHours(ct) <= 24; }
function ctNext(st, ct, ch, now) { // when this character (or '_': the task itself) can do it again; 0 = now
  const last = (((st.clast || {})[ct.id]) || {})[ch] || 0;
  if (!last || !ct.per) return 0;
  if (ct.per === 'day') return dayKey(last, st.cfg) === dayKey(now, st.cfg) ? nextHour(0) : 0;
  const t = last + ctHours(ct) * 3600000; return t > now ? t : 0;
}
function ctOne(ct, uid) { return ct.each ? '_' + uid : '_'; } // a task with no characters: once for the family, or (each) once for every person
function ctUnits(st, ct, chars, now, uid) { // who can do it now: the task's characters with the gear score, not on cooldown
  if (!ct.chars.length) return ctNext(st, ct, ctOne(ct, uid), now) ? [] : [ctOne(ct, uid)];
  return chars.filter(function (ch, i, a) { const c = charOf(st.cfg, ch); return a.indexOf(ch) === i && ct.chars.indexOf(ch) >= 0 && c && (+c.gs || 0) >= (ct.gs || 0) && !ctNext(st, ct, ch, now); });
}
function doCustomTask(st, user, t, a, q) {
  const ct = ctById(st, t.id.slice(2)), now = Date.now(); if (!ct) { toast(q, MSG.doCustomTask.takoho_zavdannia_nemaie); return; }
  const units = ctUnits(st, ct, (Array.isArray(a.chars) ? a.chars : []).map(String), now, String(user.id));
  if (!units.length) { toast(q, ct.chars.length ? MSG.doCustomTask.obery_personazha_iakomu : MSG.doCustomTask.shche_ne_mozhna); return; }
  const p = person(st, user), uah = money(ct.uah * units.length), x = { id: (st.pendSeq = (st.pendSeq || 0) + 1), uid: String(user.id), task: t.id, chars: units[0].charAt(0) === '_' ? [] : units,
    cur: a.cur === 'uah' && !trFarmOn(st, user.id) ? 'uah' : 'gem', fund: trFarmOn(st, user.id) ? 1 : 0, day: dayKey(now, st.cfg), at: now, uah: uah, gems: a.cur === 'uah' && !trFarmOn(st, user.id) ? 0 : money(uah * st.cfg.gemPerUah) };
  ctMark(st, ct, units, now); // the timer starts at once (also while waiting for approval)
  if (String(user.id) === String(st.owner)) { grantCustom(st, x); toast(q, rewardText(x)); sayK(st, 'task', GEM + ' ' + esc(p.name) + ' +' + (x.cur === 'uah' ? money(x.uah) + MSG.doCustomTask.hrn : x.gems) + ' · ' + ct.icon + ' ' + esc(ct.name)); }
  else { st.pend = (st.pend || []).concat([x]); toast(q, MSG.doCustomTask.nadislano_na_pidtverdzhennia + ct.name + ' ' + rewardText(x)); postPending(st); }
}
function ctMark(st, ct, units, now) { const L = st.clast = st.clast || {}, m = L[ct.id] = L[ct.id] || {}; units.forEach(function (u) { m[u] = now; }); }
function grantCustom(st, x) {
  const ct = ctById(st, x.task.slice(2)), t = taskDef(x.task); if (!ct || !t) return null;
  const at = x.day === dayKey(Date.now(), st.cfg) ? Date.now() : x.at, g = gemLog(st, x.day, x.uid); g.n = g.n || {}; g.n[x.task] = (g.n[x.task] || 0) + Math.max(1, (x.chars || []).length);
  if (x.cur === 'gem') { x.gems = money(x.uah * st.cfg.gemPerUah); g.tasks[x.task] = money((g.tasks[x.task] || 0) + x.gems); x.gems = money(x.gems + gemBoost(st, x.uid, x.gems)); inv(st, x.uid).gems = money(inv(st, x.uid).gems + x.gems); snowAdd(st, String(x.uid), Math.round(x.gems * SNOW.perGem)); }
  st._gm = [[ct.game || 'am', 'c_' + ct.id, x.uah]];
  if (ctInNorm(ct)) credit(st, { id: x.uid }, 'task', x.uah, at, x.cur === 'uah');
  else credit(st, { id: x.uid }, 'extra', x.uah, at, x.cur === 'uah'); // > 24 h: earned and in the stats, but it does not close the norm
  return t;
}
function appCtask(st, id, a, q) { // the owner adds or removes his own tasks
  if (String(id) !== String(st.owner)) { q.out.push('Лише для власника ферми'); return; }
  const L = st.cfg.ctasks = st.cfg.ctasks || [];
  if (a.del) { st.cfg.ctasks = L.filter(function (t) { return t.id !== String(a.del); }); q.out.push('🗑 Завдання прибрано'); return; }
  const name = String(a.name || '').trim().slice(0, 40), game = ['am', 'asia', 'wow', 'other'].indexOf(a.game) >= 0 ? a.game : 'am';
  if (!name) { q.out.push('Напиши, що робимо'); return; }
  const per = a.per === 'day' ? 'day' : Math.max(0, Math.min(24 * 30, Math.round(+a.per || 0)));
  const amt = Math.max(0, +a.amt || 0), price = Math.max(0, +a.price || 0), uah = money(amt * price / 1000);
  if (!uah) { q.out.push('Вкажи, скільки приносить'); return; }
  const chars = (Array.isArray(a.chars) ? a.chars : []).map(String).filter(function (n) { return charOf(st.cfg, n); });
  const old = a.edit ? L.filter(function (t) { return t.id === String(a.edit); })[0] : null; // ✏️ edit in place: the id (and the history) stays
  const T = { icon: String(a.icon || '⭐').slice(0, 4), name: name, game: game, per: per, chars: chars, gs: Math.max(0, Math.round(+a.gs || 0)), amt: amt, price: price, uah: uah };
  if (old) { Object.assign(old, T); q.out.push('✏️ Збережено: ' + name); return; }
  L.push(Object.assign({ id: 't' + ((st.cfg.ctSeq = (st.cfg.ctSeq || 0) + 1)) }, T));
  q.out.push('➕ Нове завдання: ' + name);
}
function dailyDone(st, day) { // ☀️ characters with today's chores done (or waiting for approval)
  const o = Object.assign({}, (st.dly || {})[day] || {});
  (st.pend || []).forEach(function (y) { if (y.task === 'daily' && y.day === day) (y.chars || []).forEach(function (n) { o[n] = y.uid; }); });
  return o;
}
function incomeLabel(x) { if (isCustom(x.task)) { const t = taskDef(x.task); return t ? t.label : 'Завдання'; } const qq = questById(x.quest); return x.task === 'quest' ? (qq ? qq.label : 'Квест') : 'Автоферма'; }
// 🍬 Treats: real sweets for real hryvnias (store prices without discounts, 28.11.2026). The basket is paid from the UAH balance;
// the owner gets a private message with what to hand out and a "handed out" button.
const TREATS = [
  { id: 'chips', name: 'Чіпси «Розумний вибір» зі смаком шашлику', w: '60 г', price: 18.9, img: 'img/treats/chips.jpg' },
  { id: 'yogurt', name: 'Йогурт «Ростишка» банан', w: '115 г', price: 18.9, img: 'img/treats/yogurt.jpg' },
  { id: 'papita', name: 'Печиво Papita з кокосом і драже', w: '33 г', price: 15.3, img: 'img/treats/papita.jpg' },
  { id: '2crack', name: 'Крекер Roshen 2 Crack з шоколадом', w: '190 г', price: 64.7, img: 'img/treats/2crack.jpg' },
  { id: 'kashtan', name: 'Морозиво «Каштан»', w: '75 г', price: 21.9, img: 'img/treats/kashtan.jpg' },
  { id: 'milkaoreo', name: 'Шоколад Milka & Oreo', w: '37 г', price: 32.3, img: 'img/treats/milkaoreo.jpg' },
  { id: 'jelly', name: 'Желе «Злагода» вишня', w: '120 г', price: 24.4, img: 'img/treats/jelly.jpg' },
  { id: 'juice', name: 'Сік Seniorik мультифруктовий', w: '200 мл', price: 16.7, img: 'img/treats/juice.jpg' },
];
function treatBuy(st, user, cart, q, fromTrust) { // fromTrust: 🏦 paid from the trust's «Можна витратити»
  const id = String(user.id), lines = [];
  let total = 0;
  Object.keys(cart || {}).forEach(function (k) { const t = TREATS.filter(function (x) { return x.id === k; })[0], n = Math.max(0, Math.min(20, Math.floor(+cart[k] || 0)));
    if (t && n) { lines.push({ id: t.id, name: t.name, w: t.w, n: n, price: t.price }); total += t.price * n; } });
  total = money(total);
  if (!lines.length) { toast(q, MSG.treatBuy.koshyk_porozhnii); return; }
  if (fromTrust) { const T = trustOf(st), have = T.avail[id] || 0; if (have < total) { toast(q, MSG.treatBuy.ne_vystachaie + money(total - have) + MSG.treatBuy.hrn); return; } T.avail[id] = money(have - total); trLog(T, id, 'shop', -total); }
  else {
  if ((st.balance[id] || 0) < total) { toast(q, MSG.treatBuy.ne_vystachaie + money(total - (st.balance[id] || 0)) + MSG.treatBuy.hrn); return; }
  st.balance[id] = money(st.balance[id] - total); led(st, 'bal:' + id, 'dad', total, 'treat');
  dayAdd(st, id, 'shop', total); }
  const o = { id: (st.treatSeq = (st.treatSeq || 0) + 1), uid: id, items: lines, total: total, at: Date.now(), done: false };
  st.treatOrders = (st.treatOrders || []).concat([o]).slice(-50);
  if (st.owner) { const r = say(st.owner, treatText(st, o), { inline_keyboard: [[button('✅ ' + verb(st.people[st.owner] || {}, 'Видав', 'Видала'), 'trt:' + o.id)]] }); o.msg = r && r.result ? r.result.message_id : null; }
  toast(q, MSG.treatBuy.oplacheno + total + MSG.treatBuy.hrn_2 + esc(ownerName(st)) + MSG.treatBuy.skoro_vydast);
}
function treatText(st, o) {
  return '🍬 ' + b(esc(nameOf(st, o.uid))) + ' ' + verb(st.people[o.uid], MSG.treatText.kupyv, MSG.treatText.kupyla) + MSG.treatText.smakolyky_vydai_bud +
    o.items.map(function (x) { return '• ' + esc(x.name) + ' (' + x.w + ') × ' + b(x.n); }).join('\n') + MSG.treatText.n_n_oplacheno + b(o.total + MSG.treatText.hrn) + MSG.treatText.z_balansu + (o.done ? MSG.treatText.n_n_vydano : '');
}
function treatGiven(st, oid, q, edit) {
  const o = (st.treatOrders || []).filter(function (x) { return x.id === +oid; })[0];
  if (!o) { toast(q, MSG.treatGiven.zamovlennia_ne_znaideno); return; }
  o.done = Date.now(); edit(treatText(st, o), { inline_keyboard: [] }); toast(q, MSG.treatGiven.vydano);
}
// The owner's private chat: one panel with everything waiting for approval (the old one is deleted).
function pendingText(st) {
  const list = st.pend || [];
  if (!list.length) return GEM + MSG.pendingText.usi_zavdannia_perevireno;
  return GEM + ' ' + b(MSG.pendingText.na_pidtverdzhennia + list.length) + '\n\n' + list.slice(0, 15).map(function (x, i) {
    const t = taskDef(x.task) || { icon: '?', label: x.task };
    if (INCOME_TASKS[x.task] || isCustom(x.task)) return (i + 1) + '. ' + esc(nameOf(st, x.uid)) + ' — ' + t.icon + ' ' + esc(incomeLabel(x)) + ' · ' + esc((x.chars || []).join(', ')) + ' · ' + rewardText(x) + ' (' + hhmm(x.at) + ')';
    return (i + 1) + '. ' + esc(nameOf(st, x.uid)) + ' — ' + t.icon + ' ' + esc(t.label) + (x.chars ? ' · ' + esc(x.chars.join(', ')) : '') + ' · +' + x.gems + ' ' + GEM + ' (' + hhmm(x.at) + ')';
  }).join('\n') + (list.length > 15 ? MSG.pendingText.n_i_shche + (list.length - 15) : '');
}
function pendingKeyboard(st) {
  const list = st.pend || [];
  if (!list.length) return null;
  const rows = list.slice(0, 15).map(function (x, i) {
    const t = taskDef(x.task) || { icon: '?' };
    return [button('✅ ' + (i + 1) + '. ' + nameOf(st, x.uid) + ' ' + t.icon, 'tok:' + x.id), button('❌ ' + (i + 1), 'tno:' + x.id)];
  });
  if (list.length > 1) rows.push([button('✅ Підтвердити всі (' + list.length + ')', 'tok:all'), button('❌ Відхилити всі', 'tno:all')]);
  return { inline_keyboard: rows };
}
function postPending(st) {
  if (!st.owner) return;
  if (st.pendMsg) tg('deleteMessage', { chat_id: st.owner, message_id: st.pendMsg });
  const r = say(st.owner, pendingText(st), pendingKeyboard(st));
  st.pendMsg = r && r.result ? r.result.message_id : null;
}
// tok:<id>|all approves, tno:<id>|all rejects; the group gets one short summary, a rejected person a personal note.
function decideTasks(st, ok, which, q, edit) {
  const list = st.pend || [], pick = list.filter(function (x) { return which === 'all' || String(x.id) === String(which); });
  if (!pick.length) { toast(q, MSG.decideTasks.vzhe_vyrisheno); edit(pendingText(st), pendingKeyboard(st)); return; }
  st.pend = list.filter(function (x) { return pick.indexOf(x) < 0; });
  const per = {};
  pick.forEach(function (x) {
    if (ok && grantTask(st, x)) { per[x.uid] = per[x.uid] || { gems: 0, n: 0, uah: 0 }; per[x.uid].gems = money(per[x.uid].gems + (x.gems || 0)); if (x.cur === 'uah') per[x.uid].uah = money(per[x.uid].uah + x.uah); per[x.uid].n++; }
  });
  if (ok && st.group) sayK(st, 'task', Object.keys(per).map(function (id) {
    const p = st.people[id] || { name: nameOf(st, id) };
    return GEM + ' ' + esc(p.name) + (per[id].gems ? ' +' + money(per[id].gems) : '') + ' · ' + per[id].n + ' ' + plural(per[id].n, [MSG.decideTasks.zavdannia, MSG.decideTasks.zavdannia, MSG.decideTasks.zavdan]) + (per[id].uah ? ' +' + money(per[id].uah) + MSG.decideTasks.hrn : '');
  }).join('\n'));
  if (!ok && st.group) {
    const ids = {}; pick.forEach(function (x) { ids[x.uid] = (ids[x.uid] || 0) + 1; });
    Object.keys(ids).forEach(function (id) { sayTo(st, id, '❌ ' + esc(ownerName(st)) + MSG.decideTasks.ne + ownerVerb(st, MSG.decideTasks.pidtverdyv, MSG.decideTasks.pidtverdyla) + ' ' + ids[id] + ' ' + plural(ids[id], [MSG.decideTasks.zavdannia, MSG.decideTasks.zavdannia, MSG.decideTasks.zavdan]) + MSG.decideTasks.iakshcho_tse_pomylka, null, null, 'taskNo'); });
  }
  if (ok) refreshSeason(st);
  toast(q, ok ? MSG.decideTasks.zarakhovano + pick.length : MSG.decideTasks.vidkhyleno + pick.length);
  edit(pendingText(st), pendingKeyboard(st));
}
function shopItem(id) { return SHOP.filter(function (x) { return x.id === id; })[0]; }
function streakOf(st, id, now) { // the streak as it stands today (a missed yesterday already broke it)
  const s = st.streak[id];
  if (!s) return 0;
  const today = dayKey(now, st.cfg);
  return s.last === today || s.last === addDays(today, -1) ? s.n : 0;
}
function mention(st, id) { return '<a href="tg://user?id=' + id + '">' + esc(nameOf(st, id)) + '</a>'; }
// The moment the norm is reached, the day counts for the streak (crystals right away). Returns a line or ''.
function streakNow(st, id, now) {
  id = String(id); dwRelease(st, id, now);
  const day = dayKey(now, st.cfg), p = st.people[id];
  if (!p || doneToday(st, id, now) < p.norm) return '';
  const s = st.streak[id] = st.streak[id] || { n: 0, last: '', best: 0 }, x = inv(st, id);
  if (s.last === day) { // the evening summary already ran today: the norm came later — fix the day it marked as missed / frozen
    const L = (st.normLog[day] || {})[id];
    if (L === 0) { let n0; if (s.lost && s.lost.day === day) n0 = s.lost.cont ? s.lost.n : 0;
      else { n0 = 0; for (let d = addDays(day, -1); [1, 2].indexOf((st.normLog[d] || {})[id]) >= 0; d = addDays(d, -1)) n0++; } // older state: count the streak back from the log
      s.n = n0 + 1; delete s.lost; }
    else if (L === 2) { s.n += 1; x.freeze = (x.freeze || 0) + 1; } // the freeze is not needed: give it back
    else return '';
    s.best = Math.max(s.best || 0, s.n); const g2 = gemsFor(s.n) + gemBoost(st, id, gemsFor(s.n)); x.gems += g2; s.gems = g2;
    st.normLog[day] = st.normLog[day] || {}; st.normLog[day][id] = 1;
    return ' · 🔥' + s.n + (g2 ? ' · +' + g2 + ' ' + GEM : ''); // 14.12: short — callers put «🎯 Ім'я ✅» before it
  }
  const cont = s.last === addDays(day, -1);
  s.n = cont ? s.n + 1 : 1; s.last = day; s.best = Math.max(s.best || 0, s.n);
  const g = gemsFor(s.n) + gemBoost(st, id, gemsFor(s.n)); x.gems += g; s.gems = g;
  st.normLog[day] = st.normLog[day] || {}; st.normLog[day][id] = 1;
  return ' · 🔥' + s.n + (g ? ' · +' + g + ' ' + GEM : '');
}
// Catch-up: someone reached the norm but the day was not counted yet (e.g. before an update) — count it now.
function catchUpStreaks(st, now) {
  if (!st.group || !st.people) return false;
  Object.keys(st.people).forEach(function (id) { advKey(st, id, now); });
  const lines = Object.keys(st.people).map(function (id) { const l = streakNow(st, id, now); return l ? '🎯 ' + esc(nameOf(st, id)) + ' ✅' + l : ''; }).filter(String);
  if (lines.length) sayK(st, 'streakNow', lines.join('\n'));
  return lines.length > 0;
}
// Evening: settle today for everyone; returns lines for the summary.
function settleStreaks(st, now) {
  const day = dayKey(now, st.cfg), out = [];
  st.normLog[day] = st.normLog[day] || {};
  Object.keys(st.people).forEach(function (id) {
    advKey(st, id, now);
    const s = st.streak[id] = st.streak[id] || { n: 0, last: '', best: 0 }, x = inv(st, id), name = esc(nameOf(st, id));
    if (s.last === day) { // counted already during the day, when the norm was reached
      if (st.normLog[day][id] === 1) out.push('🔥 ' + name + ': ' + b(s.n + ' ' + plural(s.n, ['день', 'дні', 'днів'])) + ' підряд' + (s.gems ? ' · +' + s.gems + ' ' + GEM : '') + extraGems(st, day, id));
      return;
    }
    const cont = s.last === addDays(day, -1), done = doneToday(st, id, now) >= st.people[id].norm;
    if (done) {
      s.n = cont ? s.n + 1 : 1; s.last = day; s.best = Math.max(s.best || 0, s.n);
      const g = gemsFor(s.n) + gemBoost(st, id, gemsFor(s.n)); x.gems += g; s.gems = g; st.normLog[day][id] = 1;
      out.push('🔥 ' + name + ': ' + b(s.n + ' ' + plural(s.n, ['день', 'дні', 'днів'])) + ' підряд' + (g ? ' · +' + g + ' ' + GEM : '') + extraGems(st, day, id));
    } else if (cont && s.n > 0 && x.freeze > 0) {
      x.freeze -= 1; s.last = day; st.normLog[day][id] = 2; // the streak stays, without crystals
      out.push('❄️ ' + name + ': заморозка врятувала стрік ' + b(s.n + ' ' + plural(s.n, ['день', 'дні', 'днів'])) + '' + extraGems(st, day, id));
    } else {
      st.normLog[day][id] = 0; s.lost = { day: day, n: s.n, cont: cont }; // kept: if the norm still comes before midnight, the streak is restored
      out.push(cont && s.n > 0 ? '💔 ' + name + ': стрік ' + s.n + ' ' + plural(s.n, ['день', 'дні', 'днів']) + ' обнулився' + extraGems(st, day, id)
        : '▫️ ' + name + ': норму не виконано, стріку немає' + extraGems(st, day, id));
      s.n = 0; s.last = day;
    }
  });
  Object.keys(st.normLog).sort().slice(0, -70).forEach(function (k) { delete st.normLog[k]; });
  return out;
}
const STREAK_WARN = [
  '🔥 {name}, твій стрік {streak} під загрозою! Ще {left} до норми, і він живе.',
  '😱 {name}! {streak} підряд… і все може згоріти сьогодні. Лишилось {left}.',
  '🦉 {name}, я не злюся. Я просто розчарований. Стрік {streak}, а норми ще нема ({left}).',
  '⏰ {name}, до кінця дня 2 години. {left} — і стрік {streak} в безпеці.',
  '💎 {name}, кристали самі себе не зароблять! Ще {left} до норми.',
  '🥺 {name}, стрік {streak} дуже хоче жити. Допоможи йому: {left}.',
  '🚨 Тривога! Стрік {name} ({streak}) ось-ось обнулиться. Потрібно ще {left}.',
  '🐔 Кури питають, де {name}. Стрік {streak} чекає ще {left}.',
  '🏃 {name}, ривок! {left} — і завтра стрік стане ще довшим.',
  '🔥 {name}, вогник стріку згасає… Підкинь дров: {left}.',
  '😤 {name}, {streak} не для того збирались, щоб згоріти через лінь! Ще {left}.',
  '🌱 {name}, ферма в тебе вірить. {left} до норми, стрік {streak}.',
  '🎯 {name}, лишилось зовсім трохи: {left}. Не дай стріку {streak} піти.',
  '🦉 {name}… Ти ж не хочеш почати з нуля? Ще {left}.',
  '💪 {name}, ти вже {зробив} стільки днів поспіль ({streak}). Сьогодні ще {left}!',
];
function extraGems(st, day, id) {
  const g = (st.gemLog[day] || {})[id];
  if (!g) return '';
  const t = Object.keys(g.tasks).reduce(function (a, k) { return a + g.tasks[k]; }, 0), parts = [];
  if (g.harv) parts.push('+' + g.harv + ' за збори');
  if (g.bonus) parts.push('+' + g.bonus + ' понад норму');
  if (t) parts.push('+' + t + ' за завдання');
  return parts.length ? ' · ' + parts.join(', ') + ' ' + GEM : '';
}
function wallet(x) { return ' (всього ' + x.gems + ' ' + GEM + (x.freeze ? ', ❄️ ' + x.freeze : '') + ')'; }
function streakWarnText(st, id, now) {
  const left = st.people[id].norm - doneToday(st, id, now), n = streakOf(st, id, now);
  const t = STREAK_WARN[Math.floor(Math.random() * STREAK_WARN.length)];
  return t.replace('{name}', mention(st, id)).replace(MSG.streakWarnText.zrobyv, verb(st.people[id] || {}, MSG.streakWarnText.zrobyv_2, MSG.streakWarnText.zrobyla)).replace('{streak}', b(n + ' ' + plural(n, [MSG.streakWarnText.den, MSG.streakWarnText.dni, MSG.streakWarnText.dniv])))
    .replace('{left}', b(Math.ceil(left) + MSG.streakWarnText.hrn)).replace(MSG.streakWarnText.zrobyv_la, st.people[id].female ? MSG.streakWarnText.zrobyla : MSG.streakWarnText.zrobyv_2);
}
function atRisk(st, now) {
  return Object.keys(st.people).filter(function (id) {
    return streakOf(st, id, now) > 0 && doneToday(st, id, now) < st.people[id].norm && !(st.streak[id] && st.streak[id].last === dayKey(now, st.cfg));
  });
}
function postStreakWarn(st) {
  const now = Date.now(), ids = atRisk(st, now);
  ids.forEach(function (id) {
    const x = inv(st, id);
    sayK(st, 'warn:' + id, streakWarnText(st, id, now) + (x.freeze ? MSG.postStreakWarn.n_ie_zamorozka : ''));
  });
}
function streakLine(st, now) {
  const ids = Object.keys(st.people);
  return ids.length ? '🔥 Стрік: ' + ids.map(function (id) { const n = streakOf(st, id, now); return esc(nameOf(st, id)) + ' ' + n; }).join(' · ') : '';
}
function shopText(st, id) {
  const now = Date.now(), n = streakOf(st, id, now), x = inv(st, id), today = shopToday(st, id);
  const hidden = shopFor(st, id).filter(function (it) { return n >= it.need && !it.off && today.indexOf(it.id) < 0; }).length, off = shopFor(st, id).filter(function (it) { return it.off; });
  return '🛒 ' + b(MSG.shopText.mahazyn) + '\n' + esc(nameOf(st, id)) + ': ' + GEM + ' ' + b(x.gems) + MSG.shopText.strik + b(n) +
    (seasonOn(st, 'gems') ? MSG.shopText.n_krystalnyi_sezon + SEASON_BOOST + MSG.shopText.na_vse : '') + MSG.shopText.ntsyfra_zliva_z + st.cfg.shopRise + MSG.shopText.z_ponedilka_tsiny + shopFor(st, id).filter(function (it) { return !it.off && (n < it.need || today.indexOf(it.id) >= 0); }).map(function (it) {
      const open = n >= it.need;
      // a locked item's name is never sent (a spoiler could be tapped open): only a blurred-looking placeholder
      return lvl(it.need) + ' ' + (open ? it.label : '🔒 ' + '▒'.repeat(Math.min(14, 6 + Math.round(it.label.length / 6)))) + ' — ' + (priceOf(st, it) < it.price ? '<s>' + it.price + '</s> ' + b(priceOf(st, it)) : it.price) + ' ' + GEM + (open && it.times ? ' · ' + (it.times + 1) + MSG.shopText.i_raz_tsoho + it.base + ')' : '') +
        (open ? '' : MSG.shopText.shche + (it.need - n) + ' ' + plural(it.need - n, [MSG.shopText.den, MSG.shopText.dni, MSG.shopText.dniv])) + (it.hint && open ? '\n    ' + it.hint : '');
    }).join('\n') + (hidden ? MSG.shopText.n_shche + hidden + ' ' + plural(hidden, [MSG.shopText.tovar, MSG.shopText.tovary, MSG.shopText.tovariv]) + MSG.shopText.vidpochyvaiut_z_iavliatsia : '') +
    (off.length ? '\n\n⏸ ' + b('Послуги-обов’язки тимчасово недоступні') + '\n' + off.map(function (it) { return it.icon + ' ' + it.label; }).join('\n') : '') + foodShopText(st, id);
}
function foodShopText(st, id) {
  const P = st.cfg.pet, x = inv(st, id);
  return '\n\n🍖 ' + b(MSG.foodShopText.korm_dlia_uliublentsia) + ' — ' + priceOf(st, { price: P.food }) + ' ' + GEM + MSG.foodShopText.za_shtuku + (x.food ? MSG.foodShopText.u_tebe + x.food : '') +
    (seasonOn(st, 'gems') ? MSG.foodShopText.n_sezonna_propozytsiia + b(P.packN + MSG.foodShopText.kormu_za + P.pack + ' ' + GEM) : MSG.foodShopText.n_u_krystalnyi + P.packN + MSG.foodShopText.za + P.pack + ' ' + GEM);
}
function buyFood(st, user, what, q, edit) {
  const P = st.cfg.pet, x = inv(st, user.id), p = person(st, user), pack = what === 'pack';
  if (pack && !seasonOn(st, 'gems')) { toast(q, MSG.buyFood.nabir_buvaie_lyshe); return; }
  const price = pack ? P.pack : priceOf(st, { price: P.food }), n = pack ? P.packN : 1;
  if (x.gems < price) { toast(q, MSG.buyFood.ne_vystachaie + (price - x.gems) + ' ' + GEM); return; }
  x.gems -= price; x.food += n; dayAdd(st, String(user.id), 'shop', price);
  toast(q, '🍖 +' + n + MSG.buyFood.kormu);
  if (pack) sayK(st, 'buy', '🛒 ' + esc(p.name) + ': 🍖 ' + n + MSG.buyFood.kormu_2 + price + ' ' + GEM);
  edit(shopText(st, user.id), shopKeyboard(st, user.id));
}
function shopKeyboard() { return withBack(_shopKeyboard.apply(null, arguments), 'play'); }
function _shopKeyboard(st, id) {
  const n = streakOf(st, id, Date.now());
  const today = shopToday(st, id);
  return { inline_keyboard: shopFor(st, id).filter(function (it) { return !it.off && (n < it.need || today.indexOf(it.id) >= 0); }).map(function (it) { // locked ones stay visible, but only show the level and the price
    return [n >= it.need ? button(lvl(it.need) + ' ' + it.label + ' · ' + priceOf(st, it) + ' ' + GEM + (priceOf(st, it) < it.price ? ' (−' + SEASON_BOOST + '%)' : it.times ? ' ↑' : ''), 'buy:' + it.id + ':' + id)
      : lockedButton('🔒 ' + lvl(it.need) + ' · ' + priceOf(st, it) + ' ' + GEM + ' · від ' + it.need + ' 🔥')];
  }).concat([[button('🍖 Корм × 1 · ' + priceOf(st, { price: st.cfg.pet.food }) + ' ' + GEM, 'food:one')].concat(seasonOn(st, 'gems') ? [button('🍖 × ' + st.cfg.pet.packN + ' · ' + st.cfg.pet.pack + ' ' + GEM + ' 💎', 'food:pack')] : [])]) };
}
function buy(st, user, itemId, owner, q, edit) {
  if (String(owner) !== String(user.id)) { toast(q, MSG.buy.tse_mahazyn_inshoi); return; }
  const it = shopFor(st, user.id).filter(function (x) { return x.id === itemId; })[0], x = inv(st, user.id), n = streakOf(st, user.id, Date.now()), p = person(st, user);
  if (!it) { toast(q, MSG.buy.takoho_tovaru_nemaie); return; }
  if (it.off) { toast(q, '⏸ Тимчасово недоступно'); return; }
  if (n < it.need) { toast(q, MSG.buy.vidkryietsia_na + it.need + MSG.buy.i_den_striku + n + ')'); return; }
  if (shopToday(st, user.id).indexOf(it.id) < 0) { toast(q, MSG.buy.sohodni_tsoho_tovaru); edit(shopText(st, user.id), shopKeyboard(st, user.id)); return; }
  const dsc = discOf(st, user.id), price = Math.max(0, priceOf(st, it) - dsc);
  if (x.gems < price) { toast(q, MSG.buy.ne_vystachaie + (price - x.gems) + ' ' + GEM); return; }
  x.gems -= price; x.bought = (x.bought || 0) + 1; dayAdd(st, String(user.id), 'shop', price); if (dsc) x.disc.left--;
  const w = weekKey(dayKey(Date.now(), st.cfg)); st.shopWeek = st.shopWeek || {};
  if (!st.shopWeek[user.id] || st.shopWeek[user.id].w !== w) st.shopWeek[user.id] = { w: w };
  st.shopWeek[user.id][it.id] = (st.shopWeek[user.id][it.id] || 0) + 1;
  if (it.id === 'freeze') x.freeze += 1; else x.coupons[it.id] = (x.coupons[it.id] || 0) + 1;
  toast(q, MSG.buy.kupleno);
  sayK(st, 'buy', '🛒 ' + esc(p.name) + ': ' + it.icon + ' ' + esc(it.label) + ' · ' + price + ' ' + GEM);
  edit(shopText(st, user.id), shopKeyboard(st, user.id));
  checkAch(st, String(user.id));
}
// 🧹 chores bought in the shop: only one of them a day per person (games and treats — any number)
const CHORES = ['dishes', 'dogwash', 'dogday', 'lesson', 'clean'];
function couponBack(st, it) { return (st.cfg.shopPrices || {})[it.id] || it.price; } // 💎 returned for a paused coupon
function refundCoupon(st, user, itemId, q) { // ↩️ a paused item's coupon back into 💎 (one per tap)
  const it = shopItem(itemId), x = inv(st, user.id), uid = String(user.id);
  if (!it || !it.off || !x.coupons[itemId]) { toast(q, MSG.useCoupon.tsoho_vzhe_nemaie); return false; }
  const n = couponBack(st, it);
  x.coupons[itemId] -= 1; if (!x.coupons[itemId]) delete x.coupons[itemId];
  x.gems += n; dayAdd(st, uid, 'shop', -n);
  toast(q, '↩️ +' + n + ' ' + GEM);
  return n;
}
function useCoupon(st, user, itemId, q) {
  const it = shopItem(itemId), x = inv(st, user.id), p = person(st, user), day = dayKey(Date.now(), st.cfg), uid = String(user.id);
  if (!it || !x.coupons[itemId]) { toast(q, MSG.useCoupon.tsoho_vzhe_nemaie); return false; }
  if (it.off) { toast(q, '⏸ Тимчасово недоступно — можна повернути ' + GEM); return false; }
  const nd = money(doneToday(st, uid, Date.now())); // a coupon works only after today's norm is done
  if (p.norm && nd < p.norm) { toast(q, MSG.useCoupon.spershu_norma_kupon + p.norm + MSG.useCoupon.hrn_zaraz + nd + MSG.useCoupon.shche + money(p.norm - nd) + ')'); return false; }
  if (CHORES.indexOf(itemId) >= 0) {
    st.choreDay = st.choreDay || {};
    const used = st.choreDay[uid];
    if (used && used.day === day) { const u = shopItem(used.item); toast(q, MSG.useCoupon.sohodni_vzhe_vykorystano + (u ? u.icon + ' ' + u.label : MSG.useCoupon.odnu_spravu) + MSG.useCoupon.odna_sprava_na); return false; }
  }
  const sh = shieldOf(st, Date.now());
  if (sh && sh.uid !== uid) { // 🛡 «Фух, не сьогодні…»: the coupon is used up and does nothing
    x.coupons[itemId] -= 1; if (!x.coupons[itemId]) delete x.coupons[itemId]; sh.burnt = (sh.burnt || 0) + 1; inboxAdd(st, sh.uid, '🛡', esc(nameOf(st, uid)) + ' ' + verb(p, 'використав', 'використала') + ' купон ' + it.icon + ' ' + esc(it.label) + ' — твій щит його спалив 🔥');
    toast(q, MSG.useCoupon.fukh_ne_sohodni);
    sayK(st, 'coupon', '🎟 ' + esc(p.name) + ': ' + it.icon + ' ' + esc(it.label) + ' — 🛡 ' + esc(nameOf(st, sh.uid)) + ' ' + verb(st.people[sh.uid] || {}, MSG.useCoupon.zakhyshchenyi, MSG.useCoupon.zakhyshchena) + MSG.useCoupon.kupon_zhoriv);
    return 'burn';
  }
  if (CHORES.indexOf(itemId) >= 0) st.choreDay[uid] = { day: day, item: itemId };
  x.coupons[itemId] -= 1; if (!x.coupons[itemId]) delete x.coupons[itemId];
  toast(q, it.icon);
  sayK(st, 'coupon', '🎟 ' + esc(p.name) + ' → ' + (String(user.id) === String(st.owner) ? MSG.useCoupon.khtos : mention(st, st.owner)) + ': ' + it.icon + ' ' + esc(it.label));
  return true;
}

// ================================================================ 🎪 SEASONS
// The owner picks a season of 3–4 days in his private chat; a rest day follows. On a rest day evening the bot asks
// what's next; no answer = one more rest day. During a season one pinned card shows its progress, every related
// action gets a season line, milestones (25/50/75/100%) are celebrated, and the finale hands out season badges.
// Investments, money goals and achievements run all the time; a season only adds bonuses and attention.
const SEASONS = {
  race: { icon: '🏁', name: 'Перегони' },
  team: { icon: '🤝', name: 'Командний' },
  gems: { icon: '💎', name: 'Кристальний' },
  early: { icon: '🌅', name: 'Рання пташка' },
  invest: { icon: '🏡', name: 'Інвестиційний' },
};
const SEASON_BOOST = 20, SEASON_INV_GEMS = 3;
function seasonWhat(st, type) {
  return { race: 'Хто більше разів збере врожай — отримає 🎁 таємний приз!',
    team: 'Разом досягаємо спільної цілі! Дійдемо до 100% за сезон — усі учасники отримають сезонний значок.',
    gems: '+' + SEASON_BOOST + '% до всіх кристалів і −' + SEASON_BOOST + '% цін у 🛒 магазині! Заробляй кристали щодня — отримаєш значок.',
    early: '+1 💎 за кожен збір до ' + st.cfg.earlyHour + ':00! Роби ранній збір щодня — отримаєш значок.',
    invest: '+' + SEASON_INV_GEMS + ' 💎 за внесок у ділянку — раз на день кожному! Вкладай щодня — отримаєш значок.' }[type];
}
function seasonOn(st, type) { return st.season && (!type || st.season.type === type) ? st.season : null; }
function sp(st, id) { const s = st.season; s.p = s.p || {}; return s.p[id] = s.p[id] || { days: {}, gems: 0, early: 0, inv: {}, invGems: 0 }; }
function seasonDays(s) { const out = []; for (let d = s.start; d <= s.end; d = addDays(d, 1)) out.push(d); return out; }
function seasonDayN(st) { const s = st.season; return seasonDays(s).indexOf(dayKey(Date.now(), st.cfg)) + 1 || 1; }
function sach(st, id, type) { return ((st.sach || {})[id] || {})[type] || 0; }
// 💎 season: +20% (rounded) to crystals earned; also marks the day as "earned crystals"
function gemBoost(st, id, n) {
  if (!seasonOn(st, 'gems') || n <= 0) return 0;
  const x = sp(st, String(id)), extra = Math.round(n * SEASON_BOOST / 100);
  x.days[dayKey(Date.now(), st.cfg)] = 1; x.gems += n + extra;
  return extra;
}
function discOf(st, id) { const d = inv(st, id).disc; return d && d.left > 0 ? d.n : 0; } // 🏷 a race prize: −N 💎 on the next K buys of the day's goods
function priceOf(st, it) { return seasonOn(st, 'gems') ? Math.max(1, Math.round(it.price * (100 - SEASON_BOOST) / 100)) : it.price; }
// 🌅 season: +1 💎 for a harvest before cfg.earlyHour
function earlyBonus(st, id, now) {
  if (!seasonOn(st, 'early') || hourOf(now) >= st.cfg.earlyHour) return 0;
  const x = sp(st, String(id)); x.early++; x.days[dayKey(now, st.cfg)] = 1;
  inv(st, id).gems += 1;
  return 1;
}
// 🏡 season: +3 💎 for the first pledge of the day; taken back if the pledge is withdrawn before the purchase
function investBonus(st, id) {
  if (!seasonOn(st, 'invest')) return 0;
  const x = sp(st, String(id)), day = dayKey(Date.now(), st.cfg);
  if (x.inv[day]) return 0;
  x.inv[day] = 1; x.invGems += SEASON_INV_GEMS; inv(st, id).gems += SEASON_INV_GEMS;
  return SEASON_INV_GEMS;
}
function investBonusBack(st, id) {
  if (!seasonOn(st, 'invest')) return 0;
  const x = sp(st, String(id)), g = x.invGems, w = inv(st, id);
  w.gems = Math.max(0, w.gems - g); x.invGems = 0; x.inv = {};
  return g;
}
function dayDots(st, x) {
  const today = dayKey(Date.now(), st.cfg), fin = st.season.final;
  return seasonDays(st.season).map(function (d) { return d > today ? '⬜' : x.days[d] || x.inv[d] ? '✅' : d < today || fin ? '❌' : '⏳'; }).join('');
}
function seasonPct(st) { // progress of the season's shared target, for milestones; null when there is none
  const s = st.season;
  if (s.type === 'team') { const g = goalById(st, s.goalId); if (!g) return s.won ? 1 : null; return Math.min(1, (g.price ? g.fund : g.n) / (g.price || g.count)); }
  if (s.type === 'invest' && st.offers.length) { const t = st.offers.reduce(function (a, o) { return [a[0] + Math.min(offerSum(o), o.price), a[1] + o.price]; }, [0, 0]); return Math.min(1, t[0] / t[1]); }
  return null;
}
function seasonCard(st) {
  const s = st.season, S = SEASONS[s.type], ids = Object.keys(st.people);
  let body = '';
  if (s.type === 'race') {
    const R = st.race && st.race.active ? standings(st) : s.board || [], top = R.length ? Math.max(1, R[0].n) : 1;
    body = R.map(function (x, i) { return (['🥇', '🥈', '🥉'][i] || '▫️') + ' ' + esc(nameOf(st, x.id)) + ' ' + new Array(Math.max(x.n ? 1 : 0, Math.round(x.n / top * 10)) + 1).join(colorOf(st, x.id)) + ' ' + b(x.n); }).join('\n') || 'Ще ніхто не збирав — будь першим! 🚜';
  } else if (s.type === 'team') {
    const g = goalById(st, s.goalId);
    body = g ? goalCard(st, g) : s.won ? '🎉 Ціль досягнуто!' : 'Ціль скасовано.';
  } else if (s.type === 'invest') {
    body = (st.offers.length ? st.offers.map(function (o) { return '«' + esc(o.name) + '»: ' + offerBar(st, o) + ' ' + b(pct(Math.min(1, offerSum(o) / o.price))); }).join('\n') : '🎉 Ділянку куплено!') +
      '\n' + ids.map(function (id) { const x = sp(st, id); return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' ' + dayDots(st, x) + (x.invGems ? ' · +' + x.invGems + ' ' + GEM : ''); }).join('\n');
  } else {
    body = ids.map(function (id) {
      const x = sp(st, id);
      return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' ' + dayDots(st, x) + ' · ' + (s.type === 'gems' ? b(x.gems + ' ' + GEM) + ' за сезон' : b(x.early) + ' ' + plural(x.early, ['ранній збір', 'ранні збори', 'ранніх зборів']));
    }).join('\n');
  }
  return '🎪 ' + b('СЕЗОН: ' + S.icon + ' ' + S.name) + ' · день ' + seasonDayN(st) + ' з ' + s.days +
    '\n📅 ' + shortDate(s.start) + ' – ' + shortDate(s.end) + ', фініш о 24:00\n' + seasonWhat(st, s.type) + '\n\n' + body;
}
function seasonLine(st) {
  const s = st.season; if (!s) return '';
  const S = SEASONS[s.type], p = seasonPct(st);
  if (s.type === 'race') return ''; // raceLine already says it
  return '\n🎪 ' + S.icon + ' ' + S.name + ', день ' + seasonDayN(st) + ' з ' + s.days + (p !== null ? ': ' + pct(p) : '');
}
function refreshSeason(st) {
  const s = st.season; if (!s) return;
  if (s.mid) tg('editMessageText', { chat_id: st.group, message_id: s.mid, text: seasonCard(st), parse_mode: 'HTML' });
  const p = seasonPct(st); if (p === null) return;
  s.ms = s.ms || {};
  const hit = [25, 50, 75, 100].filter(function (m) { return p * 100 + 1e-9 >= m && !s.ms[m]; });
  hit.forEach(function (m) { s.ms[m] = 1; });
  hit.slice(-1).forEach(function (m) { // a big jump celebrates only the highest milestone
    {
      const r = sayKS(st, 'season-ms', (m === 100 ? '🎉🎉🎉 ' : '🎉 ') + SEASONS[s.type].icon + ' ' + b(m + '%!') + ' ' +
        ({ 25: MSG.refreshSeason.chvert_shliakhu_pozadu, 50: MSG.refreshSeason.polovyna_my_vzhe, 75: MSG.refreshSeason.try_chverti_zovsim, 100: MSG.refreshSeason.my_tse_zrobyly })[m]);
      react(st.group, r && r.result && r.result.message_id, '🎉');
    }
  });
}
function startSeason(st, type, days, goalId, start) {
  const end = addDays(start, days - 1);
  st.season = { type: type, start: start, end: end, days: days, goalId: goalId || null, p: {}, ms: {} };
  if (type === 'race') st.race = { active: true, start: start, end: end, scores: {} };
  delete st.seasonNext;
  if (!st.group) return;
  const S = SEASONS[type];
  const r = sayKS(st, 'season', '🎪🎪🎪 ' + b(MSG.startSeason.novyi_sezon + S.icon + ' ' + S.name.toUpperCase() + '!') + '\n\n' + seasonCard(st).split('\n').slice(1).join('\n') +
    MSG.startSeason.n_n_khto);
  st.season.mid = r && r.result ? r.result.message_id : null;
  if (st.season.mid) tg('pinChatMessage', { chat_id: st.group, message_id: st.season.mid, disable_notification: true });
  react(st.group, st.season.mid, '🔥');
  sendMenu(st);
}
function finishSeason(st) {
  const s = st.season; if (!s) return;
  const today = dayKey(Date.now(), st.cfg), ids = Object.keys(st.people), days = seasonDays(s).filter(function (d) { return d <= today; });
  let win = [];
  if (s.type === 'race') win = s.winners || [];
  else if (s.type === 'team') win = s.won ? s.team || [] : [];
  else if (s.type === 'invest') { const last = s.bought || today; win = ids.filter(function (id) { const x = sp(st, id); return days.filter(function (d) { return d <= last; }).every(function (d) { return x.inv[d]; }); }); }
  else win = ids.filter(function (id) { const x = sp(st, id); return days.every(function (d) { return x.days[d]; }); });
  st.sach = st.sach || {};
  win.forEach(function (id) { const m = st.sach[id] = st.sach[id] || {}; m[s.type] = (m[s.type] || 0) + 1; });
  const S = SEASONS[s.type], g = s.type === 'team' && !s.won ? goalById(st, s.goalId) : null;
  s.final = true;
  if (s.mid) tg('unpinChatMessage', { chat_id: st.group, message_id: s.mid });
  sayK(st, 'season', '🏁🎪 ' + b(MSG.finishSeason.sezon + S.icon + ' ' + S.name.toUpperCase() + MSG.finishSeason.zaversheno) + '\n\n' + seasonCard(st).split('\n').slice(3).join('\n') +
    '\n\n' + (win.length ? MSG.finishSeason.sezonnyi_znachok + win.map(function (id) { return b(esc(nameOf(st, id))) + ' (' + S.icon + ' ×' + sach(st, id, s.type) + ')'; }).join(', ') + ' 🎉'
      : MSG.finishSeason.tsoho_razu_bez) +
    (g ? MSG.finishSeason.n_tsil + esc(g.name) + MSG.finishSeason.ne_vstyhly_ale : '') +
    MSG.finishSeason.n_n_zavtra);
  st.seasonHist = (st.seasonHist || []).concat([{ type: s.type, start: s.start, end: today, win: win }]).slice(-40);
  st.seasonLastEnd = today;
  delete st.season;
  win.forEach(function (id) { checkAch(st, id); });
  sendMenu(st);
}
// Morning: start a planned season. Evening: finish the season on its last day, or ask the owner about tomorrow.
function seasonMorning(st) {
  const n = st.seasonNext, today = dayKey(Date.now(), st.cfg);
  if (!st.season && n && n.start <= today) startSeason(st, n.type, n.days, n.goalId, today);
  else if (st.season) { refreshSeason(st); if (st.menuMsg) tg('editMessageReplyMarkup', { chat_id: st.group, message_id: st.menuMsg, reply_markup: menuKeyboard(st) }); }
}
function seasonEvening(st) {
  const today = dayKey(Date.now(), st.cfg), s = st.season;
  if (s && today >= s.end) { finishSeason(st); return; }
  if (s) { refreshSeason(st); return; }
  if (st.seasonLastEnd === today || st.seasonNext || !st.owner) return;
  st.sPick = {};
  say(st.owner, '🎪 ' + b(MSG.seasonEvening.zavtra_novyi_sezon) + MSG.seasonEvening.noberit_shcho_bude, seasonPickKeyboard(st));
}
function seasonPickKeyboard(st) {
  return { inline_keyboard: Object.keys(SEASONS).map(function (t) {
    const S = SEASONS[t];
    if (TRUST_ON(st) && (t === 'invest' || t === 'team')) return null;
    if (t === 'invest' && !st.offers.length) return [lockedButton(S.icon + ' ' + S.name + ' — спершу /newplot')];
    if (t === 'team' && !goalList(st).length) return [lockedButton(S.icon + ' ' + S.name + ' — спершу створіть ціль у групі')];
    return [button(S.icon + ' ' + S.name, 'sn:t:' + t)];
  }).filter(Boolean).concat([[button('😌 Пропустити (відпочинок)', 'sn:skip')]]) };
}
function seasonFitText(st) {
  const k = st.sPick, g = goalById(st, k.goalId);
  if (!g) return '';
  const e = goalEta(st, g, true), fits = goalDone(g) || e.d <= k.days;
  return '\n\n' + goalCard(st, g, true) + pctTable(st, g, true) + '\n\n' + (fits ? MSG.seasonFitText.vstyhaiemo_za + k.days + ' ' + plural(k.days, [MSG.seasonFitText.den, MSG.seasonFitText.dni, MSG.seasonFitText.dniv]) + '!'
    : MSG.seasonFitText.potribno + etaShort(st, g, true) + MSG.seasonFitText.a_sezon + k.days + ' ' + plural(k.days, [MSG.seasonFitText.den, MSG.seasonFitText.dni, MSG.seasonFitText.dniv]) + MSG.seasonFitText.pidnimit_abo_zminit);
}
function onSeasonButton(st, parts, q, edit) {
  const what = parts[1], k = st.sPick = st.sPick || {};
  const go = [[button('▶️ Почати зараз', 'sn:ok:now'), button('📅 З завтра', 'sn:ok:tom')]];
  if (what === 'menu') { st.sPick = {}; toast(q, ''); edit('🎪 ' + b(MSG.onSeasonButton.iakyi_sezon), seasonPickKeyboard(st)); return; }
  if (what === 'skip') { st.sPick = {}; toast(q, '😌'); edit(MSG.onSeasonButton.zavtra_den_vidpochynku); return; }
  if (what === 'kill') { // cancel without results: no prizes, no badges (bonuses already paid stay)
    const s = st.season, R = st.race;
    if (R && R.active && (!s || s.type === 'race')) { st.race = { active: false, lastEnd: dayKey(Date.now(), st.cfg) }; }
    if (s) {
      if (s.mid) tg('unpinChatMessage', { chat_id: st.group, message_id: s.mid });
      st.seasonHist = (st.seasonHist || []).concat([{ type: s.type, start: s.start, end: dayKey(Date.now(), st.cfg), win: [], cancelled: true }]).slice(-40);
      st.seasonLastEnd = dayKey(Date.now(), st.cfg); delete st.season;
      sayK(st, 'season', MSG.onSeasonButton.sezon + SEASONS[s.type].icon + ' ' + SEASONS[s.type].name + MSG.onSeasonButton.skasovano_vidpochyvaiemo + (s.type === 'team' ? MSG.onSeasonButton.n_tsil_prodovzhuietsia : ''));
    } else if (R && R.active) sayK(st, 'raceEnd', MSG.onSeasonButton.perehony_skasovano_vidpochyvaiemo);
    sendMenu(st); toast(q, MSG.onSeasonButton.skasovano); edit(settingsText(st, 'season'), settingsKeyboard(st, 'season')); return;
  }
  if (what === 'racefin') {
    if (st.race && st.race.active) { st.race.end = dayKey(Date.now(), st.cfg); maybeFinishRace(st); }
    toast(q, '🏁'); edit(settingsText(st, 'season'), settingsKeyboard(st, 'season')); return;
  }
  if (what === 'unplan') { delete st.seasonNext; toast(q, MSG.onSeasonButton.skasovano); edit(settingsText(st, 'season'), settingsKeyboard(st, 'season')); return; }
  if (what === 'stop') {
    if (!st.season) { toast(q, MSG.onSeasonButton.sezonu_nemaie); return; }
    if (st.season.type === 'race' && st.race && st.race.active) { st.race.end = dayKey(Date.now(), st.cfg); maybeFinishRace(st); }
    finishSeason(st); toast(q, MSG.onSeasonButton.sezon_zaversheno); edit(settingsText(st, 'season'), settingsKeyboard(st, 'season')); return;
  }
  if (what === 'h') { st.cfg.earlyHour = Math.max(st.cfg.dayStart + 1, Math.min(st.cfg.dayEnd, st.cfg.earlyHour + +parts[2])); parts = ['sn', 't', 'early']; }
  if (what === 't' || what === 'h') {
    st.sPick = { type: parts[2] }; toast(q, '');
    if (parts[2] === 'early') { edit('🌅 ' + b(MSG.onSeasonButton.rannia_ptashka) + '\n' + seasonWhat(st, 'early') + MSG.onSeasonButton.n_ndo_kotroi + b(st.cfg.earlyHour + ':00') + MSG.onSeasonButton.nskilky_dniv,
      { inline_keyboard: [[button('➖ раніше', 'sn:h:-1'), button('🌅 ' + st.cfg.earlyHour + ':00', 'noop'), button('➕ пізніше', 'sn:h:1')], [button('3 дні', 'sn:d:3'), button('4 дні', 'sn:d:4')], [button('⬅️ Інший сезон', 'sn:menu')]] }); return; }
  }
  if (what === 't') { st.sPick = { type: parts[2] }; toast(q, ''); edit(SEASONS[parts[2]].icon + ' ' + b(SEASONS[parts[2]].name) + '\n' + seasonWhat(st, parts[2]) + MSG.onSeasonButton.n_nskilky_dniv, { inline_keyboard: [[button('3 дні', 'sn:d:3'), button('4 дні', 'sn:d:4')], [button('⬅️ Інший сезон', 'sn:menu')]] }); return; }
  if (what === 'd') {
    k.days = +parts[2];
    if (k.type === 'team') {
      toast(q, ''); edit(MSG.onSeasonButton.iaka_tsil_bude, { inline_keyboard: goalList(st).map(function (g) { return [button('🤝 ' + g.name, 'sn:g:' + g.id)]; }).concat([[button('⬅️ Інший сезон', 'sn:menu')]]) }); return;
    }
    toast(q, ''); edit(SEASONS[k.type].icon + ' ' + b(SEASONS[k.type].name) + ', ' + k.days + MSG.onSeasonButton.dni_nkoly_pochynaiemo, { inline_keyboard: go.concat([[button('⬅️ Інший сезон', 'sn:menu')]]) }); return;
  }
  if (what === 'g' || what === 'p') {
    if (what === 'g') k.goalId = parts[2];
    const g = goalById(st, k.goalId);
    if (!g) { toast(q, MSG.onSeasonButton.tsiiei_tsili_vzhe); return; }
    if (what === 'p') {
      const n = Math.max(1, Math.min(GOAL_MAX_CUT, g.pct + +parts[2]));
      if (Object.keys(g.parts).some(function (id) { return gIn(g, id) && cutOf(st, id, g) + n > GOAL_MAX_CUT; })) { toast(q, MSG.onSeasonButton.khtos_uzhe_vidkladaie); return; }
      g.pct = n; refreshGoal(st, g); toast(q, n + '% → ' + etaShort(st, g, true));
    } else toast(q, '');
    edit('🤝 ' + b(MSG.onSeasonButton.komandnyi_sezon) + ', ' + k.days + MSG.onSeasonButton.dni + seasonFitText(st),
      { inline_keyboard: (g.price ? [[button('➖5%', 'sn:p:-5'), button('➖1%', 'sn:p:-1'), button('➕1%', 'sn:p:1'), button('➕5%', 'sn:p:5')]] : []).concat(go).concat([[button('⬅️ Інший сезон', 'sn:menu')]]) });
    return;
  }
  if (what === 'ok') {
    if (!k.type || !k.days) { toast(q, MSG.onSeasonButton.oberit_sezon); return; }
    if (st.season || (st.race && st.race.active)) { toast(q, MSG.onSeasonButton.zaraz_uzhe_idut + (st.season ? MSG.onSeasonButton.sezon_2 : MSG.onSeasonButton.perehony) + MSG.onSeasonButton.spershu_zavershit_u); return; }
    const today = dayKey(Date.now(), st.cfg);
    if (parts[2] === 'now') { startSeason(st, k.type, k.days, k.goalId, today); toast(q, MSG.onSeasonButton.pochaly); edit(MSG.onSeasonButton.sezon + SEASONS[k.type].icon + ' ' + SEASONS[k.type].name + MSG.onSeasonButton.pochavsia_v_simeinomu); }
    else { st.seasonNext = { type: k.type, days: k.days, goalId: k.goalId || null, start: addDays(today, 1) }; toast(q, '📅'); edit(MSG.onSeasonButton.zavtra_zranku_pochnetsia + SEASONS[k.type].icon + ' ' + b(SEASONS[k.type].name) + ' (' + k.days + MSG.onSeasonButton.dni_2); }
    st.sPick = {}; return;
  }
}
function seasonSettingsText(st) {
  const s = st.season, n = st.seasonNext;
  const oldRace = st.race && st.race.active && !s;
  return '🎪 ' + b(MSG.seasonSettingsText.sezony) + '\n' + (oldRace ? MSG.seasonSettingsText.zaraz_idut_perehony + shortDate(st.race.end) + '.' : s ? MSG.seasonSettingsText.zaraz + SEASONS[s.type].icon + ' ' + SEASONS[s.type].name + MSG.seasonSettingsText.den + seasonDayN(st) + MSG.seasonSettingsText.z + s.days : n ? MSG.seasonSettingsText.zaplanovano_na + shortDate(n.start) + ': ' + SEASONS[n.type].icon + ' ' + SEASONS[n.type].name : MSG.seasonSettingsText.zaraz_vidpochynok) +
    MSG.seasonSettingsText.n_nsezon_3 +
    (seasonOn(st, 'early') ? MSG.seasonSettingsText.n_bonus_za + b(st.cfg.earlyHour + ':00') : '') +
    MSG.seasonSettingsText.n_nmynuli + ((st.seasonHist || []).slice(-6).map(function (h) { return SEASONS[h.type].icon; }).join(' ') || '—');
}

// ---------------------------------------------------------------- 💼 investments: land bought with the family's money
// Founder land (cfg.plots8/16/24/28, neutral) stays as it was: 85% to whoever harvests, 15% to the piggy bank.
// Investor plots (cfg.iplots) are bought with UAH from the bot balances: each harvest of such a plot pays
// invWage% to whoever harvests, the rest goes to its owners by their shares (the owner's share too), no piggy bank.
// cfg.iplots = [{ id, name, type: 'plots16', price (UAH), since: 'YYYY-MM-DD', shares: { uid: UAH }, got: { uid: UAH },
//                 days: { 'YYYY-MM-DD': { uid: UAH } } }];  st.offers = open fundraisings for new plots (several at once)
const TAX_CERTS = { plots8: 0, plots16: 90, plots24: 0 }; // tax certificates per week
const CERT_GOLD = 1.1594;                                   // NA price of a tax certificate (scan 02.12.2026)
const INV_MIN = 20, SELL_AFTER = 14;                      // minimum stake (UAH), days before a stake can be sold back
function iplotGold(c, p) { // gold one harvest of this plot gives: { beds, plots }
  const P = PLOTS[p.type], ratio = REF.bundleShare; // investor plots: bundles and composters as in the reference day
  const spot = (1 - ratio) * composterHarvest().gold + ratio * bundleHarvest(c).gold;
  return { beds: P.beds * bedHarvest(c).gold, plots: P.comps * spot };
}
function investFull(c, kind) { // UAH value of one harvest on all investor plots
  return (c.iplots || []).reduce(function (a, p) { return a + iplotGold(c, p)[kind]; }, 0) * c.uahPer1000 / 1000;
}
// 💼 the day's gold of one investor plot: the seedbeds from what was really harvested (cnt.bg, per bed), harvests from before 3.12 at the set crop
function iplotDayGold(c, p, cnt) { const g = iplotGold(c, p), P = PLOTS[p.type];
  return P.beds * (cnt.bg || 0) + Math.max(0, (cnt.beds || 0) - (cnt.bn || 0)) * g.beds + (cnt.plots || 0) * g.plots; }
function iplotTaxDay(c, p) { return (TAX_CERTS[p.type] || 0) * CERT_GOLD / 7 * c.uahPer1000 / 1000; }
function shareOf(p, id) { return p.shares[id] ? p.shares[id] / p.price : 0; }
function pct(x) { return Math.round(x * 100) + '%'; }
function plotLabel(p) { return '«' + esc(p.name) + '» ' + typeLabel(p.type).replace(' з будинком', ''); }

// Evening: pay the owners for today's harvests; returns lines for the summary.
// What a plot has already earned its owners today (the same sum the evening will pay): to watch it grow during the day.
function divSoFar(st, p, now) {
  const c = st.cfg, day = dayKey(now, c), cnt = st.count[day] || {};
  const gross = iplotDayGold(c, p, cnt) * c.uahPer1000 / 1000 * (100 - c.invWage) / 100;
  return { beds: cnt.beds || 0, plots: cnt.plots || 0, gross: money(gross), net: Math.max(0, gross - iplotTaxDay(c, p)), tax: iplotTaxDay(c, p) };
}
// 💼 A harvest on an investor plot counts for its owners' norms at once, whoever harvested ("it was my land").
// Their share of what the evening will pay for this harvest (after the plot's daily tax); the money itself still comes in the evening.
// ---- 🏦 «Фонд Ферми» (beta, 3.12): all the farm's land is one fund. 1 share = 1 ₴, always; the income is only dividends.
// The fund gets the bank share of every harvest + the investor plots' income; fundKeep% stays in the treasury (st.bank), the rest goes
// to shareholders by their shares, at once (the dividend wallet, st.invWallet). Shares are bought for ₴ (+1 💎 each — crystals come only
// this way now) and sold back to the fund for ₴ from the treasury after fundLock days.
const FUND_GEM_BUY = 0.5, FUND_GEM_RE = 0.75; // 💎 for every UAH put into shares: buying / reinvesting the dividends
function FUND_ON(st) { return SANDBOX || !!st.cfg.fundLive; }
const FUND_GOLD = { 8: 6900, 16: 35000, 24: 80000 }; // 🪙 a plot's price in gold (3.12, Сашко): 8×8 = 600 crystals (1000 = 6.5k gold) + 3k upgrades. 28×28 and one 24×24 are not ours (used like neutral land): in the income, worth 0
const FUND_OWN = { 24: 1, 28: 0 }; // how many plots of a size the farm owns; a size not listed = all
const FUND_8 = { owner: 5, '1874903268': 3, '144872974': 3 }; // by Telegram id: owner, Марія, Таня
function fund8Id(st, who) { return st.people[who] ? who : null; } // whose 8×8 plots are (each character's own): their shares from the start
function fundPlotGold(n) { return FUND_GOLD[n] || 0; }
function fundLand(st) { return Math.round(fundLandValue(st.cfg) + ((st.fund || {}).adj || 0)); } // + what the owner really paid for new plots (over the usual price)
function fundLandValue(c) { return Math.round([8, 16, 24, 28].reduce(function (a, n) { const k = c['plots' + n] || 0; return a + (n in FUND_OWN ? Math.min(k, FUND_OWN[n]) : k) * fundPlotGold(n); }, 0) * c.uahPer1000 / 1000); }
function fundOf(st) {
  if (st.fund && st.fund.v === 4 && !st.fund.fix8) { // 7.12: Таня's 8×8 plots went to the founder (matched by name, she is «Tatyana» in the bot); move them
    const F = st.fund, p8 = Math.round(FUND_GOLD[8] * st.cfg.uahPer1000 / 1000); F.fix8 = 1;
    ['1874903268', '144872974'].forEach(function (who) { const id = fund8Id(st, who), O = F.lots[String(st.owner)] || []; if (!id || (F.lots[id] || []).some(function (l) { return l.at === 0; })) return;
      const n = FUND_8[who] * p8, src = O.filter(function (l) { return l.at === 0 && l.n >= n; }).sort(function (a, b) { return b.n - a.n; })[0]; if (!src) return;
      src.n -= n; (F.lots[id] = F.lots[id] || []).push({ n: n, at: 0 }); }); }
  if (st.fund && st.fund.v === 4) { const F = st.fund, own = String(st.owner), now = fundLand(st), sum = function () { return Object.keys(F.lots).reduce(function (a, u) { return a + F.lots[u].reduce(function (b, l) { return b + l.n; }, 0); }, 0); };
    if (!F.gap) { F.gap = 1; const g = money(now - sum()); if (g > 0) (F.lots[own] = F.lots[own] || []).push({ n: g, at: 0 }); F.land = now; } // 8.12: the 4 old investor plots were in the land at 35k 🪙 but in the lots at their old price — the rest of them is the owner's
    if (now > (F.land || 0)) { (F.lots[own] = F.lots[own] || []).push({ n: money(now - (F.land || 0)), at: 0 }); F.land = now; } // new land added in the settings → the owner's
    const gap = money(now - sum()), day = dayKey(Date.now(), st.cfg); if (Math.abs(gap) > 1 && F.warn !== day && st.owner) { F.warn = day; say(st.owner, MSG.fundOf.zemlia_fermy_koshtuie + grn(now) + MSG.fundOf.a_nerukhomist_liudei + grn(money(now - gap)) + MSG.fundOf.riznytsia + grn(gap) + MSG.fundOf.treba_rozibratysia); } }
  if (st.fund && st.fund.v === 4) return st.fund; // v4: only our own land is valued — the beta fund is built again
  const c = st.cfg, lots = {}, add = function (id, n, at) { if (n > 0) (lots[id] = lots[id] || []).push({ n: Math.round(n), at: at }); };
  let inv = 0; (c.iplots || []).forEach(function (p) { const at = new Date(p.since + 'T12:00:00').getTime(); Object.keys(p.shares || {}).forEach(function (id) { add(id, p.shares[id], at); inv += p.shares[id]; }); });
  const land = fundLandValue(c), p8 = Math.round(FUND_GOLD[8] * c.uahPer1000 / 1000); let own8 = 0;
  Object.keys(FUND_8).forEach(function (who) { const id = who === 'owner' ? String(st.owner) : fund8Id(st, who);
    if (id) { add(id, FUND_8[who] * p8, 0); own8 += FUND_8[who] * p8; } });
  add(String(st.owner), Math.max(0, land - inv - own8), 0); // the rest of the land: the founder's
  return st.fund = { v: 4, lots: lots, land: land, days: {} };
}
function fundShares(st, id) { return ((fundOf(st).lots[id]) || []).reduce(function (a, l) { return a + l.n; }, 0); }
function fundTotal(st) { const L = fundOf(st).lots; return Object.keys(L).reduce(function (a, id) { return a + fundShares(st, id); }, 0); }
function landOwn(st, id) { if (!FUND_ON(st)) return 0; const t = fundTotal(st); return t ? Math.min(1, fundShares(st, id) / t) : 0; } // 🏡 the part of the land that is mine
function persUah(st, id, uah) { const t = (st.cfg.bankPct || 0) / 100; if (TRUST_ON(st)) return money(uah / (1 - t) * (1 - trTax(st))); if (!t || t >= 1) return uah; return money(uah * (1 - t * (1 - landOwn(st, id))) / (1 - t)); } // a harvest's pay for this person (rent only for others' land)
function landGold(st, uah) { return Math.round(uah * 1000 / st.cfg.uahPer1000 / 100) * 100; }
function fundSave(st, id, n, q) { // 🏠 the owner puts money aside for a new plot: +FUND_GEM_BUY 💎 per ₴; it can only be spent on plots
  const own = String(st.owner); if (String(id) !== own) return; n = Math.floor(+n || 0); const bal = st.balance[own] || 0;
  if (n < 1) { q.out.push('Скільки гривень відкласти?'); return; } if (bal < n) { q.out.push('Не вистачає грошей: є ' + grn(bal)); return; }
  st.balance[own] = money(bal - n); st.landSave = money((st.landSave || 0) + n); led(st, 'bal:' + own, 'save', n, 'buy');
  const g = money(n * FUND_GEM_BUY), x = inv(st, own); x.gems = money(x.gems + g);
  q.out.push('🏠 +' + n + ' ₴ на нову ділянку = +' + fmtG(landGold(st, n)) + ' відклади · 💎 +' + g);
}
function fundPlot(st, id, a, q) { // 🏠 the owner bought a new plot in the game: its gold → land → his нерухомість; paid from his balance as far as it goes
  const own = String(st.owner); if (String(id) !== own) return; const F = fundOf(st), c = st.cfg;
  if (a.del) { const B = (F.buys || []).filter(function (x) { return x.id === a.del; })[0]; if (!B) return; if (fundShares(st, own) < B.uah) { q.out.push('Цю землю вже хтось купив — прибрати не можна'); return; }
    const O = F.lots[own], k = O.findIndex(function (l) { return l.buy === B.id && l.n >= B.uah; }); if (k >= 0) { O[k].n = money(O[k].n - B.uah); if (O[k].n <= 0) O.splice(k, 1); } else { fundMove(st, own, '__', B.uah, 0); delete F.lots.__; } c['plots' + B.size] = Math.max(0, (c['plots' + B.size] || 0) - 1); F.adj = money((F.adj || 0) - B.adj); F.buys = F.buys.filter(function (x) { return x !== B; }); F.land = fundLand(st);
    if (B.paid) { if (B.save) { st.landSave = money((st.landSave || 0) + B.paid); led(st, 'dad', 'save', B.paid, 'plot'); } else { st.balance[own] = money((st.balance[own] || 0) + B.paid); led(st, 'dad', 'bal:' + own, B.paid, 'plot'); } } q.out.push('🗑 Ділянку ' + B.size + '×' + B.size + ' прибрано' + (B.save ? ' · ' + B.paid + ' ₴ повернуто на рахунок ділянки' : '')); return; }
  const size = +a.size, gold = Math.round(+a.gold); if ([8, 16, 24, 28].indexOf(size) < 0 || !(gold > 0) || gold > 10000000) { q.out.push('Вкажи розмір і ціну в золоті'); return; }
  const uah = money(gold * c.uahPer1000 / 1000), sv = money(st.landSave || 0); if (sv < uah) { q.out.push('На рахунку ділянки ' + fmtG(landGold(st, sv)) + ' (' + grn(sv) + '), бракує ' + fmtG(landGold(st, uah - sv)) + ' (' + grn(money(uah - sv)) + ')'); return; }
  const was = fundLandValue(c); c['plots' + size] = (c['plots' + size] || 0) + 1; const adj = money(uah - (fundLandValue(c) - was));
  const paid = uah; st.landSave = money(sv - uah); led(st, 'save', 'dad', paid, 'plot');
  const bid = 'b' + Date.now().toString(36); F.buys = (F.buys || []).concat([{ id: bid, size: size, gold: gold, uah: uah, adj: adj, paid: paid, save: 1, at: Date.now() }]); F.adj = money((F.adj || 0) + adj);
  (F.lots[own] = F.lots[own] || []).push({ n: uah, at: Date.now(), plot: size, gold: gold, buy: bid }); F.land = fundLand(st);
  q.out.push('🏠 Ділянка ' + size + '×' + size + ' · +' + uah + ' ₴ нерухомості · з рахунку ділянки −' + fmtG(gold));
}
function fundIn(st, amt, now, src, payer) { // 🏡 8.12: the rent of one harvest goes to the OTHER owners of the land, by their паї (no treasury)
  amt = money(amt); if (amt <= 0) return; const F = fundOf(st), day = dayKey(now, st.cfg), d = F.days[day] = F.days[day] || { in: 0, keep: 0, div: 0, by: {} };
  const others = Object.keys(F.lots).filter(function (id) { return id !== String(payer || ''); }), tot = others.reduce(function (a, id) { return a + fundShares(st, id); }, 0); if (!tot) return;
  d.in = money(d.in + amt); d.div = money(d.div + amt); st.invWallet = st.invWallet || {}; if (payer) { d.pay = d.pay || {}; d.pay[payer] = money((d.pay[payer] || 0) + amt); } // what each one paid today
  others.forEach(function (id) { const sh = fundShares(st, id), raw = amt * sh / tot, a = money(raw); if (a <= 0) return;
    F.lots[id].forEach(function (l) { l.e = Math.round(((l.e || 0) + raw * l.n / sh) * 10000) / 10000; }); // what this lot earned
    st.invWallet[id] = money((st.invWallet[id] || 0) + a); led(st, src || 'tax', 'wal:' + id, a, 'div'); d.by[id] = money((d.by[id] || 0) + a); if (st.people[id]) credit(st, { id: id }, 'invest', a, now, false); });
  Object.keys(F.days).sort().slice(0, -31).forEach(function (k) { delete F.days[k]; });
}
// паї change hands with the owner (Сашко): buying takes them from his, selling gives them back; the money goes between the balances
function fundMove(st, from, to, n, at) { const F = fundOf(st), L = F.lots[from] || []; let left = n;
  L.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (l) { const t = Math.min(l.n, left); l.n -= t; left -= t; });
  F.lots[from] = L.filter(function (l) { return l.n > 0; }); if (n - left > 0) (F.lots[to] = F.lots[to] || []).push({ n: n - left, at: at }); return n - left; }
function fundBuy(st, id, n, q) {
  n = Math.floor(+n || 0); const bal = st.balance[id] || 0;
  if (n < 1) { q.out.push('Скільки гривень вкласти?'); return; } if (bal < n) { q.out.push('Не вистачає грошей: є ' + grn(bal)); return; }
  const own = String(st.owner); if (id === own) { q.out.push('Уся інша земля й так твоя 🙂'); return; } if (fundShares(st, own) < n) { q.out.push('Стільки землі зараз немає'); return; }
  const x = inv(st, id); st.balance[id] = money(bal - n); st.balance[own] = money((st.balance[own] || 0) + n); led(st, 'bal:' + id, 'bal:' + own, n, 'buy'); fundMove(st, own, id, n, Date.now());
  const g = money(n * FUND_GEM_BUY); x.gems = money(x.gems + g); q.out.push('🏠 Вкладено ' + n + ' ₴ у нерухомість · 💎 +' + g);
  sayK(st, 'fundbuy:' + id, '🏠 ' + esc(nameOf(st, id)) + ' ' + verb(person(st, { id: id }), MSG.fundBuy.vklav, MSG.fundBuy.vklala) + ' ' + n + MSG.fundBuy.u_nerukhomist_fermy);
}
function fundSell(st, id, n, q) {
  n = Math.floor(+n || 0); const F = fundOf(st), L = F.lots[id] || [], lock = (st.cfg.fundLock || 30) * 86400000, now = Date.now();
  const free = L.filter(function (l) { return now - l.at >= lock; }).reduce(function (a, l) { return a + l.n; }, 0);
  if (n < 1) { q.out.push('Скільки гривень?'); return; } if (n > free) { q.out.push('Продати можна ' + free + ' — решта ще працює своє коло'); return; }
  const own = String(st.owner); if (id === own) return;
  let left = n; L.filter(function (l) { return now - l.at >= lock; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (l) { const t = Math.min(l.n, left); l.n -= t; left -= t; });
  F.lots[id] = L.filter(function (l) { return l.n > 0; }); (F.lots[own] = F.lots[own] || []).push({ n: n, at: 0 }); // тато викуповує
  st.balance[own] = money((st.balance[own] || 0) - n); st.balance[id] = money((st.balance[id] || 0) + n); led(st, 'bal:' + own, 'bal:' + id, n, 'sell');
  q.out.push('💰 Продано нерухомість на ' + n + ' ₴ · +' + grn(n));
}
// 🔁 auto-reinvest: at the evening the day's dividends buy shares (one lot a week, from Monday; the lock counts from Monday)
// and the player gets FUND_GEM_RE 💎 for every UAH (to take from the dividend card)
function fundMonday(now, c) { const d = new Date(dayKey(now, c) + 'T00:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return d; }
function fundReinto(st, id, amt, now) { // amt UAH of dividends → shares in this week's lot (from Monday) + FUND_GEM_RE 💎 at once
  const F = fundOf(st), mon = fundMonday(now, st.cfg), wk = dayKey(mon.getTime(), st.cfg); amt = money(Math.min(amt, (st.invWallet || {})[id] || 0)); if (amt <= 0) return 0;
  const own = String(st.owner); if (id === own) { st.invWallet[id] = money(st.invWallet[id] - amt); st.landSave = money((st.landSave || 0) + amt); led(st, 'wal:' + id, 'save', amt, 're'); // the owner's rent → savings for a new plot
    const g0 = money(amt * FUND_GEM_RE), x0 = inv(st, id); x0.gems = money(x0.gems + g0); F.last = F.last || {}; F.last[id] = { day: dayKey(now, st.cfg), amt: amt, g: g0 }; return g0; }
  amt = Math.min(amt, fundShares(st, own)); if (amt <= 0) return 0;
  st.invWallet[id] = money(st.invWallet[id] - amt); st.balance[own] = money((st.balance[own] || 0) + amt); led(st, 'wal:' + id, 'bal:' + own, amt, 're');
  fundMove(st, own, '__', amt, 0); delete F.lots.__; // the owner's паї go to this week's lot
  const L = F.lots[id] = F.lots[id] || []; let lot = L.filter(function (l) { return l.wk === wk; })[0];
  if (!lot) { lot = { n: 0, at: mon.getTime(), wk: wk, re: 1 }; L.push(lot); } lot.n = money(lot.n + amt);
  const g = money(amt * FUND_GEM_RE), x = inv(st, id); x.gems = money(x.gems + g);
  F.last = F.last || {}; F.last[id] = { day: dayKey(now, st.cfg), amt: amt, g: g }; return g;
}
function fundReinvest(st, now) {
  const F = fundOf(st), day = dayKey(now, st.cfg); if (F.riDay === day) return; F.riDay = day; F.re = F.re || {}; F.gw = F.gw || {};
  const d = F.days[day] || { by: {} }, mon = fundMonday(now, st.cfg), wk = dayKey(mon.getTime(), st.cfg);
  Object.keys(F.re).forEach(function (id) { if (F.re[id]) fundReinto(st, id, d.by[id] || 0, now); }); // the day's dividends
}
function fundView(st, id, now) {
  const F = fundOf(st), tot = fundTotal(st), lock = (st.cfg.fundLock || 30) * 86400000, day = dayKey(now, st.cfg), d = F.days[day] || { in: 0, keep: 0, div: 0, by: {} };
  const hist = []; for (let i = 9; i >= 0; i--) { const k = addDays(day, -i), x = F.days[k] || { by: {} }; hist.push({ day: k, mine: money(x.by[id] || 0), all: money(x.in || 0) }); }
  let ds = 0, dn = 0; for (let i = 1; i <= 10; i++) { const x = F.days[addDays(day, -i)]; if (x) { ds += x.div || 0; dn++; } }
  const per = dn && tot ? ds / dn / tot : 0; // ₴ a share earns a day (the last 10 finished days)
  return { total: tot, mine: fundShares(st, id), land: F.land, bank: money(st.bank), fee: st.cfg.bankPct, keep: st.cfg.fundKeep, lockDays: st.cfg.fundLock || 30, per: Math.round(per * 100000) / 100000,
    re: !!(F.re || {})[id], last: (F.last || {})[id] || null, gw: money((F.gw || {})[id] || 0), gemBuy: FUND_GEM_BUY, gemRe: FUND_GEM_RE, gemUah: st.cfg.gemPerUah || 1, owner: String(id) === String(st.owner), live: !!st.cfg.fundLive, beta: SANDBOX,
    lots: (F.lots[id] || []).map(function (l) { const own = String(id) === String(st.owner), left = own ? 0 : Math.max(0, l.at + lock - now); return { n: l.n, at: l.at, left: left, days: Math.ceil(left / 86400000), e: money(l.e || 0), re: !!l.re, plot: l.plot || 0, gold: l.gold || 0, buy: l.buy || '' }; }).sort(function (a, b) { return a.left - b.left; }),
    today: { in: money(d.in), keep: money(d.keep), div: money(d.div), mine: money(d.by[id] || 0), paid: money((d.pay || {})[id] || 0) }, hist: hist, wallet: money((st.invWallet || {})[id] || 0),
    rate: st.cfg.uahPer1000, plotGold: FUND_GOLD, save: String(id) === String(st.owner) ? money(st.landSave || 0) : 0, saveGold: String(id) === String(st.owner) ? landGold(st, st.landSave || 0) : 0,
    holders: Object.keys(F.lots).map(function (u) { return { id: u, name: nameOf(st, u), n: fundShares(st, u) }; }).filter(function (h) { return h.n > 0; }).sort(function (a, b) { return b.n - a.n; }) };
}
function investNorm(st, kind, now) {
  if (TRUST_ON(st)) return; // 🏦 14.12: the family fund replaced land income (it still leaked in through the fund pot)
  const c = st.cfg, day = dayKey(now, c), cnt = st.count[day] || {};
  (c.iplots || []).forEach(function (p) {
    if (p.since > day) return;
    const g = iplotGold(c, p), k = c.uahPer1000 / 1000 * (100 - c.invWage) / 100, tax = iplotTaxDay(c, p);
    const after = iplotDayGold(c, p, cnt) * k, before = after - (kind === 'beds' && cnt.bn ? PLOTS[p.type].beds * cnt.lastBg : g[kind]) * k;
    const add = Math.max(0, after - tax) - Math.max(0, before - tax);
    if (add <= 0) return;
    if (FUND_ON(st)) { fundIn(st, add, now, 'farm'); return; } // 🏦 the fund: all land income in one pot
    Object.keys(p.shares).forEach(function (id) { const amt = money(add * shareOf(p, id)); if (amt > 0 && st.people[id]) credit(st, { id: id }, 'invest', amt, now, false); });
  });
}
function payDividends(st, now) {
  if (TRUST_ON(st)) return []; // 🏦 14.12: the family fund replaced rent and shares
  if (FUND_ON(st)) { fundReinvest(st, now); return []; } // 🏦 the fund pays shareholders at every harvest; the evening: auto-reinvest
  const c = st.cfg, day = dayKey(now, c), cnt = st.count[day] || {}, out = [];
  (c.iplots || []).forEach(function (p) {
    if (p.since > day || (p.days && p.days[day])) return; // bought later today's evening, or already paid
    const gross = iplotDayGold(c, p, cnt) * c.uahPer1000 / 1000 * (100 - c.invWage) / 100;
    const net = Math.max(0, gross - iplotTaxDay(c, p));
    p.days = p.days || {}; p.got = p.got || {};
    const today = p.days[day] = {};
    Object.keys(p.shares).forEach(function (id) {
      const amt = money(net * shareOf(p, id));
      today[id] = amt; p.got[id] = money((p.got[id] || 0) + amt);
      st.invWallet = st.invWallet || {}; // land income piles up in 💼 Мої інвестиції until the person takes it (👤 Мій портфель)
      st.invWallet[id] = money((st.invWallet[id] || 0) + amt); led(st, 'farm', 'wal:' + id, amt, 'land');
    });
    ledGold(st, 'land', 'am', uahGold(c, net));
    Object.keys(p.days).sort().slice(0, -14).forEach(function (k) { delete p.days[k]; });
    out.push('🏡 ' + plotLabel(p) + ': сьогодні ' + (cnt.plots || 0) + ' ' + plural(cnt.plots || 0, ['збір', 'збори', 'зборів']) + ' компостерів і бандлів, ' +
      (cnt.beds || 0) + ' ' + plural(cnt.beds || 0, ['збір', 'збори', 'зборів']) + ' грядок' +
      (gross > 0 && net === 0 ? '\n   Податок ділянки з\'їв увесь дохід 😕' : ''));
    Object.keys(p.shares).forEach(function (id) {
      out.push('   ' + (String(id) === String(st.owner) ? '🏡 ' : '🌱 ') + esc(nameOf(st, id)) + ': ' + b('+' + today[id] + ' грн') + ' (' + pct(shareOf(p, id)) + ')' +
        ' · у 💼 накопичено ' + money((st.invWallet || {})[id] || 0) + ' грн');
    });
  });
  return out;
}

// ---- 🤝 shared goals. Anyone creates one from the menu (🤝 Спільні цілі): a name, a budget (or free: a number of
// harvests), the % to set aside, who it is for, who joins. Invited people confirm first. While a money goal is open,
// pct % of every harvest reward of each confirmed participant goes into its fund, so at 100% the money really exists
// (it was earned and set aside; it never reached the balances). Cancelling gives everyone back what they put in.
const GOAL_IDEAS = ['🍦 Морозиво всім', '🍕 Піца', '🧱 LEGO', '🎬 Кіно вдома', '🎲 Вечір настолок', '🏕 Похід', '🎁 Подарунок мамі', '🍰 Тортик'];
const GOAL_PRICES = [20, 50, 100, 200, 300, 500, 1000], GOAL_PCTS = [5, 10, 15, 20, 25, 30], GOAL_COUNTS = [10, 20, 40, 60, 100], GOAL_MAX_CUT = 100;
function goalList(st) {
  if (st.goal) { // the first version had one owner goal: carry it over
    const g = st.goal, parts = {};
    Object.keys(st.people).forEach(function (id) { const x = (g.by || {})[id] || { n: 0, uah: 0 }; parts[id] = { s: 'ok', n: x.n, uah: x.uah }; });
    st.goals2 = [{ id: 1, name: g.name, price: g.price, count: g.count, pct: st.cfg.goalCutNow || 10, by: String(st.owner), for: 'all', parts: parts, fund: g.fund, n: g.n, mid: g.mid, at: g.at }];
    st.goalSeq = 1; delete st.goal; delete st.cfg.goalCutNow;
  }
  return st.goals2 = st.goals2 || [];
}
function goalById(st, id) { return goalList(st).filter(function (g) { return String(g.id) === String(id); })[0]; }
function gIn(g, id) { return !!g.parts[id] && g.parts[id].s === 'ok'; }
function goalLeft(g) { return g.price ? Math.max(0, money(g.price - g.fund)) : Math.max(0, g.count - g.n); }
function goalDone(g) { return g.price ? g.fund >= g.price - 0.005 : g.n >= g.count; }
function goalForText(st, g) {
  if (g.for === 'all') return MSG.goalForText.dlia_vsiiei_sim;
  if (g.for.indexOf('p:') === 0) return g.for.slice(2) === String(g.by) ? MSG.goalForText.dlia_sebe : MSG.goalForText.dlia + esc(nameOf(st, g.for.slice(2))) + ' 🎁';
  return MSG.goalForText.dlia + esc(g.for.slice(2)) + ' 🎁';
}
function cutOf(st, id, except) { // % a person already sets aside in money goals
  return goalList(st).reduce(function (a, g) { return a + (g !== except && g.price && gIn(g, id) ? g.pct : 0); }, 0);
}
function goalAvg(st) { const c = st.cfg; return (KINDS.beds.reward(c) + KINDS.plots.reward(c)) / 2; }
// { h: harvests together, d: days if everyone in it does the full norm }
function goalEta(st, g, withWaiting) {
  const ids = Object.keys(g.parts).filter(function (id) { return g.parts[id].s === 'ok' || (withWaiting && g.parts[id].s === 'wait'); });
  const norms = ids.reduce(function (a, id) { return a + (st.people[id] ? st.people[id].norm : st.cfg.norm); }, 0);
  const per = g.price ? goalAvg(st) * g.pct / 100 : 1;
  if (per <= 0 || !norms) return { h: 0, d: 0 };
  const h = Math.ceil(goalLeft(g) / per - 1e-9);
  return { h: h, d: Math.ceil(h / Math.max(1, norms / goalAvg(st))) }; // norms are UAH a day -> harvests a day
}
function etaText(st, g, withWaiting) {
  const e = goalEta(st, g, withWaiting);
  return '≈ ' + b(e.h + ' ' + plural(e.h, [MSG.etaText.zbir, MSG.etaText.zbory, MSG.etaText.zboriv])) + ' · ≈ ' + b(e.d + ' ' + plural(e.d, [MSG.etaText.den, MSG.etaText.dni, MSG.etaText.dniv])) + MSG.etaText.iakshcho_vsi_v;
}
// How long it takes at different % — shown when choosing or changing the %
function pctTable(st, g, withWaiting) {
  if (!g.price) return '';
  const opts = [5, 10, 15, 20, 25, 30]; if (opts.indexOf(g.pct) < 0) opts.push(g.pct);
  return '\n\n⏱ ' + b('Скільки чекати:') + '\n' + opts.sort(function (a, c) { return a - c; }).map(function (p) {
    const e = goalEta(st, Object.assign({}, g, { pct: p }), withWaiting);
    const t = p + '% — ' + e.d + ' ' + plural(e.d, ['день', 'дні', 'днів']) + ' (' + e.h + ' ' + plural(e.h, ['збір', 'збори', 'зборів']) + ')';
    return p === g.pct ? '👉 ' + b(t) : '      ' + t;
  }).join('\n');
}
function etaShort(st, g, withWaiting) { const e = goalEta(st, g, withWaiting); return '≈ ' + e.d + ' ' + plural(e.d, ['день', 'дні', 'днів']) + ' (' + e.h + ' ' + plural(e.h, ['збір', 'збори', 'зборів']) + ')'; }
function goalCard(st, g, withWaiting) {
  const ok = Object.keys(g.parts).filter(function (id) { return gIn(g, id); });
  const wait = Object.keys(g.parts).filter(function (id) { return g.parts[id].s === 'wait'; });
  const vals = {}; ok.forEach(function (id) { vals[id] = g.price ? g.parts[id].uah : g.parts[id].n; });
  const total = g.price || g.count, sum = g.price ? g.fund : g.n;
  return '🤝 ' + b(esc(g.name)) + '\n👤 ' + verb(st.people[g.by], 'Придумав', 'Придумала') + ': ' + esc(nameOf(st, g.by)) + ' · ' + goalForText(st, g) +
    (g.price ? '\n💰 Бюджет: ' + b(g.price + ' грн') + ' · відкладаємо ' + b(g.pct + '%') + ' з кожного збору' : '\n🆓 Безкоштовна: ' + b(g.count + ' ' + plural(g.count, ['збір', 'збори', 'зборів'])) + ' разом') +
    '\n\n' + shareBar(st, vals, total) + ' ' + b(pct(Math.min(1, sum / total))) +
    (ok.length ? '\n' + ok.map(function (id) { const x = g.parts[id]; return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' — ' + x.n + ' ' + plural(x.n, ['збір', 'збори', 'зборів']) + (g.price ? ' · ' + money(x.uah) + ' грн' : ''); }).join('\n') : '') +
    (wait.length ? (g.id ? '\n⏳ Чекаємо відповіді: ' : '\n👥 Покличемо після створення: ') + wait.map(function (id) { return esc(nameOf(st, id)); }).join(', ') : '') +
    (g.price ? '\n\n🐷 Вже відкладено: ' + b(money(g.fund) + ' / ' + g.price + ' грн') : '\n\n🚜 Разом зібрали: ' + b(g.n + ' з ' + g.count)) +
    (goalDone(g) ? '' : '\n⬜ Ще ' + etaText(st, g, withWaiting));
}
function goalKeyboard(st, g) {
  const wait = Object.keys(g.parts).some(function (id) { return g.parts[id].s === 'wait'; });
  return wait ? { inline_keyboard: [[button('✅ Беру участь', 'gj:' + g.id + ':1'), button('🙅 Не цього разу', 'gj:' + g.id + ':0')]] } : null;
}
function refreshGoal(st, g) {
  if (g.mid) tg('editMessageText', { chat_id: st.group, message_id: g.mid, text: goalCard(st, g), parse_mode: 'HTML', reply_markup: goalKeyboard(st, g) || { inline_keyboard: [] } });
}
function goalLine(st) {
  return goalList(st).map(function (g) {
    const total = g.price || g.count, sum = g.price ? g.fund : g.n, h = goalEta(st, g).h;
    return '\n🤝 ' + esc(g.name) + ': ' + pct(Math.min(1, sum / total)) + ' · ще ≈ ' + h + ' ' + plural(h, ['збір', 'збори', 'зборів']);
  }).join('');
}
function gstat(st, id) { st.gstat = st.gstat || {}; return st.gstat[id] = st.gstat[id] || { done: 0, saved: 0, dreams: 0, gifts: 0 }; }
// A harvest of a participant: money goals take their % of the reward, free goals count it. Returns what was set aside.
function goalsTake(st, id, wage) {
  let total = 0; if (TRUST_ON(st)) return 0; // 🏦 14.12: shared goals are gone, the money goes to the fund
  goalList(st).slice().forEach(function (g) {
    if (!gIn(g, id) || goalDone(g)) return;
    const x = g.parts[id];
    if (g.price) { const cut = money(wage * g.pct / 100); g.fund = money(g.fund + cut); x.uah = money(x.uah + cut); total += cut; gstat(st, id).saved = money(gstat(st, id).saved + cut); }
    g.n++; x.n++;
    if (goalDone(g)) finishGoal(st, g); else refreshGoal(st, g);
  });
  return money(total);
}
function finishGoal(st, g) {
  const ok = Object.keys(g.parts).filter(function (id) { return gIn(g, id); });
  if (seasonOn(st, 'team') && String(st.season.goalId) === String(g.id)) { st.season.won = true; st.season.team = ok; }
  const vals = {}; ok.forEach(function (id) { vals[id] = g.price ? g.parts[id].uah : g.parts[id].n; });
  if (g.mid) tg('editMessageReplyMarkup', { chat_id: st.group, message_id: g.mid, reply_markup: { inline_keyboard: [] } });
  sayK(st, 'goal:' + g.id, '🎉🎉🎉 ' + b(MSG.finishGoal.tsil_dosiahnuto) + '\n\n🤝 ' + b(esc(g.name)) + ' — ' + goalForText(st, g) + '\n' + shareBar(st, vals, g.price || g.count) + ' 100%' +
    (g.price ? MSG.finishGoal.n_my_razom + b(g.price + MSG.finishGoal.hrn) : '\n🚜 ' + g.n + ' ' + plural(g.n, [MSG.finishGoal.zbir, MSG.finishGoal.zbory, MSG.finishGoal.zboriv]) + MSG.finishGoal.razom) +
    MSG.finishGoal.n_ndiakuiemo_n + ok.sort(function (a, c) { return g.parts[c].n - g.parts[a].n; }).map(function (id) { return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' — ' + g.parts[id].n + ' ' + plural(g.parts[id].n, [MSG.finishGoal.zbir, MSG.finishGoal.zbory, MSG.finishGoal.zboriv]); }).join('\n') +
    MSG.finishGoal.n_ntse_zrobyly);
  if (st.owner) say(st.owner, MSG.finishGoal.tsil + esc(g.name) + '» (' + goalForText(st, g) + MSG.finishGoal.dosiahnuto + (g.price ? MSG.finishGoal.vidkladeno + money(g.fund) + MSG.finishGoal.hrn_z_nahorod : '.'));
  ok.forEach(function (id) { gstat(st, id).done++; }); if (g.price) Object.keys(g.parts).forEach(function (id) { led(st, 'goal:' + id, 'dad', (g.parts[id] || {}).uah, 'goal'); });
  gstat(st, g.by).dreams++;
  if (g.for !== 'all' && g.for !== 'p:' + g.by) gstat(st, g.by).gifts++;
  st.goalHist = (st.goalHist || []).concat([{ name: g.name, price: g.price, count: g.count, n: g.n, by: g.by, for: g.for, at: Date.now() }]).slice(-30);
  st.goals2 = goalList(st).filter(function (x) { return x !== g; });
  ok.concat([String(g.by)]).forEach(function (id) { checkAch(st, id); });
}
function cancelGoal(st, g, who) {
  Object.keys(g.parts).forEach(function (id) {
    const x = g.parts[id]; if (!x.uah) return;
    st.balance[id] = money((st.balance[id] || 0) + x.uah); led(st, 'goal:' + id, 'bal:' + id, x.uah, 'back'); gstat(st, id).saved = Math.max(0, money(gstat(st, id).saved - x.uah));
  });
  st.goals2 = goalList(st).filter(function (x) { return x !== g; });
  if (g.mid) tg('editMessageReplyMarkup', { chat_id: st.group, message_id: g.mid, reply_markup: { inline_keyboard: [] } });
  sayK(st, 'goal:' + g.id, MSG.cancelGoal.tsil + esc(g.name) + MSG.cancelGoal.skasovano + esc(nameOf(st, who)) + ').' + (g.fund ? MSG.cancelGoal.vidkladene_povernulos_kozhnomu : ''));
}
// --- the menu view and the creation wizard (personal messages)
function goalsView(st, id) {
  const list = goalList(st);
  const t = '🤝 ' + b('Спільні цілі') + '\n\n' + (list.length ? list.map(function (g) {
    const total = g.price || g.count, sum = g.price ? g.fund : g.n, me = g.parts[id];
    return '• ' + b(esc(g.name)) + ' ' + pct(Math.min(1, sum / total)) + (me ? ' · ' + (me.s === 'ok' ? 'ти в цілі ✅' : me.s === 'wait' ? 'тебе запросили ⏳' : 'без тебе') : '');
  }).join('\n') : 'Поки цілей немає. Придумай першу! ✨') +
    '\n\nЦіль — це мрія, на яку збираємо разом: піца, LEGO, подарунок мамі. Якщо вона коштує гроші, частинка з кожного збору відкладається на неї, і коли смужка заповниться — гроші вже є 🎉';
  const rows = list.map(function (g) {
    const me = g.parts[id];
    return me && me.s === 'wait' ? [button('✅ Беру участь: ' + g.name, 'gj:' + g.id + ':1'), button('🙅', 'gj:' + g.id + ':0')] : [button('👀 ' + g.name, 'gv:' + g.id)];
  });
  rows.push([button('➕ Нова ціль', 'gw:new')]);
  return { text: t, kb: withBack({ inline_keyboard: rows }, 'goals') };
}
function goalView(st, g, id) {
  const boss = String(id) === String(g.by) || String(id) === String(st.owner), rows = [];
  if (boss && g.price) rows.push([button('➖5%', 'gp:' + g.id + ':-5'), button('➖1%', 'gp:' + g.id + ':-1'), button('➕1%', 'gp:' + g.id + ':1'), button('➕5%', 'gp:' + g.id + ':5')]);
  if (boss) rows.push([button('❌ Скасувати ціль', 'gx:' + g.id)]);
  if (gIn(g, id) && String(id) !== String(g.by)) rows.push([button('🚪 Вийти з цілі', 'gq:' + g.id)]);
  rows.push([button('⬅️ Усі цілі', 'menu:goals')]);
  return { text: goalCard(st, g, true) + (boss ? pctTable(st, g, true) : ''), kb: { inline_keyboard: rows } };
}
function wizGoal(st, id) { // the wizard state as a goal, for the summary and the estimate
  const w = st.wiz[id], parts = {};
  parts[id] = { s: 'ok', n: 0, uah: 0 };
  Object.keys(w.inv || {}).forEach(function (k) { if (w.inv[k]) parts[k] = { s: 'wait', n: 0, uah: 0 }; });
  return { id: 0, name: w.name, price: w.price, count: w.count || 0, pct: w.pct || 0, by: String(id), for: w.for, parts: parts, fund: 0, n: 0 };
}
function wizView(st, id) {
  const w = st.wiz[id], others = Object.keys(st.people).filter(function (k) { return String(k) !== String(id); });
  const cancel = [button('❌ Скасувати', 'gw:cancel')];
  const head = '✨ ' + b('Нова ціль') + (w.name ? ': ' + b(esc(w.name)) : '') + '\n\n';
  if (!w.name) return { text: head + '✏️ Як назвемо ціль? Обери готову або напиши свою в чат так:\n' + b('/n Морозиво всій родині'),
    kb: { inline_keyboard: [0, 3, 6].map(function (i) { return GOAL_IDEAS.slice(i, i + 3).map(function (x, j) { return button(x, 'gw:idea:' + (i + j)); }); }).concat([cancel]) } };
  if (w.price === undefined) return { text: head + '💰 Скільки вона коштує? Обери або напиши точну суму: ' + b('/n 75') + '\nЯкщо це не річ, а подія (похід, вечір настолок) — обери «Безкоштовна».',
    kb: { inline_keyboard: [[button('🆓 Безкоштовна', 'gw:price:0')]].concat([GOAL_PRICES.slice(0, 3), GOAL_PRICES.slice(3, 6), GOAL_PRICES.slice(6)].map(function (r) { return r.map(function (x) { return button(x + ' грн', 'gw:price:' + x); }); })).concat([cancel]) } };
  if (!w.price && !w.count) return { text: head + '🚜 Скільки зборів зробимо разом, щоб її досягти? Або напиши: ' + b('/n 35'), kb: { inline_keyboard: [GOAL_COUNTS.map(function (x) { return button(String(x), 'gw:count:' + x); }), cancel] } };
  if (w.price && !w.pct) return { text: head + '🐷 Яку частину з кожного збору відкладати на ціль?\n10% — це 10 копійок з кожної гривні. Більше відкладаєш — швидше досягнеш, але менше лишається на балансі.',
    kb: { inline_keyboard: [GOAL_PCTS.slice(0, 3).map(function (x) { return button(x + '%', 'gw:pct:' + x); }), GOAL_PCTS.slice(3).map(function (x) { return button(x + '%', 'gw:pct:' + x); }), cancel] } };
  if (!w.for) return { text: head + '🎁 Для кого ця ціль?',
    kb: { inline_keyboard: [[button('🙋 Для себе', 'gw:for:me'), button('👨‍👩‍👧 Для всієї сім\'ї', 'gw:for:all')]]
      .concat(others.map(function (k) { return [button('🎁 Для ' + nameOf(st, k), 'gw:for:' + k)]; }))
      .concat([[button('✏️ Для когось іншого', 'gw:for:other')], cancel]) } };
  if (others.length && !w.invDone) return { text: head + '👥 Кого покличемо в ціль? Вони мають погодитись — і тоді з їхніх зборів теж відкладатиметься.' + (w.price ? '' : '\n(Ціль безкоштовна — нічого не відніматиметься.)'),
    kb: { inline_keyboard: others.map(function (k) { return [button(((w.inv || {})[k] ? '✅ ' : '⬜ ') + nameOf(st, k), 'gw:inv:' + k)]; }).concat([[button('Далі ▶️', 'gw:invdone')], cancel]) } };
  const g = wizGoal(st, id), rows = [];
  if (w.price) {
    rows.push([button('➖5%', 'gw:adj:pct:-5'), button('➖1%', 'gw:adj:pct:-1'), button('➕1%', 'gw:adj:pct:1'), button('➕5%', 'gw:adj:pct:5')]);
    rows.push([button('-100', 'gw:adj:price:-100'), button('-10', 'gw:adj:price:-10'), button('-1', 'gw:adj:price:-1'), button('+1', 'gw:adj:price:1'), button('+10', 'gw:adj:price:10'), button('+100', 'gw:adj:price:100')]);
  } else rows.push([button('-10', 'gw:adj:count:-10'), button('-1', 'gw:adj:count:-1'), button('+1', 'gw:adj:count:1'), button('+10', 'gw:adj:count:10')]);
  rows.push([button('✅ Створити ціль', 'gw:ok')], cancel);
  return { text: head + '📋 Перевір:\n' + goalCard(st, g, true).split('\n').slice(1).join('\n') +
    (Object.keys(g.parts).length > 1 ? '\n(рахуємо так, ніби всі запрошені погодяться)' : '') + pctTable(st, g, true) +
    '\n\n' + (w.price ? '💡 Кнопки міняють % і бюджет у гривнях. Точну суму можна написати: ' + b('/n 137') : '💡 Точну кількість зборів можна написати: ' + b('/n 35')), kb: { inline_keyboard: rows } };
}
function onGoalButton(st, user, parts, q, edit, eph) {
  const id = String(user.id), a = parts[0];
  st.wiz = st.wiz || {}; st.wait = st.wait || {};
  const show = function (v) { edit(v.text, v.kb); };
  if (a === 'gw') {
    const w = st.wiz[id] = st.wiz[id] || {};
    const what = parts[1], v = parts[2];
    if (what === 'new') { st.wiz[id] = {}; st.wait[id] = 'gname'; toast(q, ''); const x = wizView(st, id); if (eph) show(x); else sayTo(st, id, x.text, x.kb, q); return; }
    if (what === 'cancel') { delete st.wiz[id]; delete st.wait[id]; toast(q, MSG.onGoalButton.skasovano); show(goalsView(st, id)); return; }
    if (what === 'idea') { w.name = GOAL_IDEAS[+v] || 'Ціль'; delete st.wait[id]; }
    else if (what === 'price') w.price = +v;
    else if (what === 'count') w.count = +v;
    else if (what === 'pct') {
      if (cutOf(st, id) + +v > GOAL_MAX_CUT) { toast(q, MSG.onGoalButton.zabahato_ty_vzhe + cutOf(st, id) + MSG.onGoalButton.v_inshykh_tsiliakh + GOAL_MAX_CUT + '%)'); return; }
      w.pct = +v;
    } else if (what === 'for') {
      if (v === 'other') { st.wait[id] = 'gfor'; toast(q, ''); edit(MSG.onGoalButton.dlia_koho_napyshy + b(MSG.onGoalButton.n_mama), { inline_keyboard: [[button('❌ Скасувати', 'gw:cancel')]] }); return; }
      w.for = v === 'all' ? 'all' : 'p:' + (v === 'me' ? id : v);
    } else if (what === 'inv') { w.inv = w.inv || {}; w.inv[v] = !w.inv[v]; }
    else if (what === 'invdone') w.invDone = true;
    else if (what === 'adj') {
      const d = +parts[3];
      if (v === 'pct') { const n = Math.max(1, Math.min(GOAL_MAX_CUT, w.pct + d)); if (cutOf(st, id) + n > GOAL_MAX_CUT) { toast(q, MSG.onGoalButton.maksymum + GOAL_MAX_CUT + MSG.onGoalButton.na_vsi_tsili); return; } w.pct = n; }
      if (v === 'price') w.price = Math.max(1, w.price + d);
      if (v === 'count') w.count = Math.max(1, w.count + d);
      const g0 = wizGoal(st, id);
      toast(q, (w.price ? w.pct + '% · ' + w.price + MSG.onGoalButton.hrn : w.count + MSG.onGoalButton.zboriv) + ' → ' + etaShort(st, g0, true)); show(wizView(st, id)); return;
    } else if (what === 'ok') {
      if (!w.name || !w.for) { toast(q, MSG.onGoalButton.shche_ne_vse); return; }
      const g = wizGoal(st, id); g.id = st.goalSeq = (st.goalSeq || 0) + 1; g.at = Date.now();
      goalList(st).push(g); delete st.wiz[id];
      const p = st.people[id];
      const r = sayKS(st, 'goal:' + g.id, '🎯 ' + esc(nameOf(st, id)) + ' ' + verb(p, MSG.onGoalButton.prydumav, MSG.onGoalButton.prydumala) + MSG.onGoalButton.novu_tsil_n + goalCard(st, g, true) +
        (Object.keys(g.parts).length > 1 ? '\n\n' + Object.keys(g.parts).filter(function (k) { return k !== id; }).map(function (k) { return mention(st, k); }).join(', ') + MSG.onGoalButton.vy_z_namy : ''), goalKeyboard(st, g));
      g.mid = r && r.result ? r.result.message_id : null;
      toast(q, MSG.onGoalButton.tsil_stvoreno); show(goalsView(st, id));
      Object.keys(g.parts).filter(function (k) { return k !== id; }).forEach(function (k) { // a personal invitation too
        sayTo(st, k, '💌 ' + esc(nameOf(st, id)) + ' ' + verb(p, MSG.onGoalButton.klyche, MSG.onGoalButton.klyche) + MSG.onGoalButton.tebe_v_tsil + goalCard(st, g, true) +
          (g.price ? MSG.onGoalButton.n_niakshcho_pohodyshsia + g.pct + MSG.onGoalButton.vidkladatymetsia_na_tsiu : MSG.onGoalButton.n_ntsil_bezkoshtovna),
          { inline_keyboard: [[button('✅ Беру участь', 'gj:' + g.id + ':1'), button('🙅 Не цього разу', 'gj:' + g.id + ':0')]] });
      });
      return;
    }
    toast(q, ''); show(wizView(st, id)); return;
  }
  const g = goalById(st, parts[1]);
  if (!g) { toast(q, MSG.onGoalButton.tsiiei_tsili_vzhe); show(goalsView(st, id)); return; }
  if (a === 'gv') { toast(q, ''); show(goalView(st, g, id)); return; }
  if (a === 'gj') {
    const x = g.parts[id];
    if (!x) { toast(q, MSG.onGoalButton.tebe_ne_klykaly); return; }
    if (x.s !== 'wait') { toast(q, x.s === 'ok' ? MSG.onGoalButton.ty_vzhe_v : MSG.onGoalButton.ty_vzhe + verb(st.people[id] || {}, MSG.onGoalButton.vidpoviv, MSG.onGoalButton.vidpovila)); return; }
    if (parts[2] === '1' && g.price && cutOf(st, id) + g.pct > GOAL_MAX_CUT) { toast(q, MSG.onGoalButton.ne_mozhna_razom + GOAL_MAX_CUT + MSG.onGoalButton.vidkladan); return; }
    x.s = parts[2] === '1' ? 'ok' : 'no';
    toast(q, x.s === 'ok' ? MSG.onGoalButton.ty_v_tsili + (g.price ? MSG.onGoalButton.z_tvoikh_zboriv + g.pct + '%' : '') : MSG.onGoalButton.dobre_bez_tebe);
    refreshGoal(st, g);
    if (eph) show(goalsView(st, id));
    return;
  }
  const boss = id === String(g.by) || id === String(st.owner);
  if (!boss) { toast(q, MSG.onGoalButton.tse_mozhe_lyshe); return; }
  if (a === 'gp') {
    const n = Math.max(1, Math.min(GOAL_MAX_CUT, g.pct + +parts[2]));
    const over = Object.keys(g.parts).filter(function (k) { return gIn(g, k) && cutOf(st, k, g) + n > GOAL_MAX_CUT; });
    if (over.length) { toast(q, esc(nameOf(st, over[0])) + MSG.onGoalButton.vzhe_vidkladaie_bahato); return; }
    g.pct = n; refreshGoal(st, g);
    const e = goalEta(st, g);
    toast(q, n + MSG.onGoalButton.teper + etaShort(st, g) + MSG.onGoalButton.pry_povnykh_normakh); show(goalView(st, g, id)); return;
  }
  if (a === 'gq') { // 🚪 a participant leaves: nothing more is set aside; what they put in stays or comes back
    const x = g.parts[id];
    if (!gIn(g, id)) { toast(q, MSG.onGoalButton.tebe_v_tsii); return; }
    if (String(id) === String(g.by)) { toast(q, MSG.onGoalButton.ty_avtor_mozhna); return; }
    if (!parts[2]) { toast(q, ''); const put = g.price ? money(x.uah || 0) : 0;
      edit(MSG.onGoalButton.vyity_z + esc(g.name) + MSG.onGoalButton.nbilshe_nichoho_ne + (put ? MSG.onGoalButton.n_nty_vzhe + verb(st.people[id] || {}, MSG.onGoalButton.vklav, MSG.onGoalButton.vklala) + ' ' + put + MSG.onGoalButton.hrn_shcho_z : ''),
        { inline_keyboard: (put ? [[button('🎁 Лишити в цілі', 'gq:' + g.id + ':keep')], [button('💰 Повернути ' + put + ' грн собі', 'gq:' + g.id + ':back')]] : [[button('Так, вийти', 'gq:' + g.id + ':keep')]]).concat([[button('⬅️ Назад', 'gv:' + g.id)]]) }); return; }
    let back = 0;
    if (parts[2] === 'back' && g.price && x.uah) { back = money(x.uah); g.fund = Math.max(0, money(g.fund - back)); st.balance[id] = money((st.balance[id] || 0) + back); led(st, 'goal:' + id, 'bal:' + id, back, 'back'); gstat(st, id).saved = Math.max(0, money(gstat(st, id).saved - back)); x.uah = 0; }
    x.s = 'no'; refreshGoal(st, g);
    sayK(st, 'goal:' + g.id, '🚪 ' + esc(nameOf(st, id)) + ' ' + verb(st.people[id] || {}, MSG.onGoalButton.vyishov, MSG.onGoalButton.vyishla) + MSG.onGoalButton.z_tsili + esc(g.name) + '»' + (back ? MSG.onGoalButton.i + verb(st.people[id] || {}, MSG.onGoalButton.zabrav, MSG.onGoalButton.zabrala) + MSG.onGoalButton.svoi + back + MSG.onGoalButton.hrn : '') + '.');
    toast(q, back ? '💰 ' + back + MSG.onGoalButton.hrn_povernulos_na : MSG.onGoalButton.ty + verb(st.people[id] || {}, MSG.onGoalButton.vyishov, MSG.onGoalButton.vyishla) + MSG.onGoalButton.z_tsili_2); show(goalsView(st, id)); return;
  }
  if (a === 'gx') {
    if (parts[2] !== 'ok') { toast(q, ''); edit(MSG.onGoalButton.tochno_skasuvaty + esc(g.name) + '»?' + (g.fund ? MSG.onGoalButton.nvidkladeni + money(g.fund) + MSG.onGoalButton.hrn_povernutsia_kozhnomu : ''), { inline_keyboard: [[button('Так, скасувати', 'gx:' + g.id + ':ok'), button('Ні', 'gv:' + g.id)]] }); return; }
    cancelGoal(st, g, id); toast(q, MSG.onGoalButton.skasovano); show(goalsView(st, id)); return;
  }
}
// Text typed in the group while the wizard waits for a name
// "/n LEGO" works always (commands reach the bot even in privacy mode); plain text only if the bot sees all messages.
function onGoalText(st, msg, given) {
  const id = String(msg.from.id); let w = (st.wait || {})[id];
  const wz = st.wiz && st.wiz[id], num = String(given !== undefined ? given : msg.text).trim().replace(',', '.');
  if (!w && wz && wz.name && /^\d+(\.\d+)?$/.test(num)) w = 'gnum'; // an exact budget or number of harvests
  if (!w || !wz) { if (given !== undefined) sayTo(st, id, MSG.onGoalText.spershu_natysny_spilni); return given !== undefined; }
  const t = String(given !== undefined ? given : msg.text).trim().slice(0, 40);
  if (!t) return given !== undefined;
  tg('deleteMessage', { chat_id: st.group, message_id: msg.message_id });
  if (w === 'gnum') {
    const x = parseFloat(t.replace(',', '.'));
    if (!(x > 0)) { sayTo(st, id, MSG.onGoalText.napyshy_chyslo_napryklad); return true; }
    if (wz.price === undefined || wz.price > 0) wz.price = money(x); else wz.count = Math.round(x);
  } else if (w === 'gname') st.wiz[id].name = t; else st.wiz[id].for = 't:' + t;
  delete st.wait[id];
  const v = wizView(st, id), e = ((st.eph || {})[id] || {}).view;
  const r = e && e.e ? tg('editEphemeralMessageText', { chat_id: st.group, receiver_user_id: Number(id), ephemeral_message_id: e.e, text: v.text, parse_mode: 'HTML', reply_markup: v.kb }) : null;
  if (!r || !r.ok) sayTo(st, id, v.text, v.kb);
  return true;
}

// ---- fundraising for a new plot: the owner opens it with /newplot 16 575 Сонячна
function offerSum(o) { return Object.keys(o.pledges).reduce(function (a, k) { return a + o.pledges[k]; }, 0); }
function offerInfo(st, o) { // a day of the whole plot if everything is harvested: gold, UAH, who gets what
  const c = st.cfg, r = refCfg(c), g = iplotGold(r, o), P = PLOTS[o.type], f = { nBeds: REF.bedRuns, nPlots: REF.plotRuns };
  const gold = f.nBeds * g.beds + f.nPlots * g.plots, uah = gold * c.uahPer1000 / 1000, tax = iplotTaxDay(c, o);
  return { gold: gold, uah: uah, wage: uah * c.invWage / 100, owners: Math.max(0, uah * (100 - c.invWage) / 100 - tax), tax: tax,
    runs: f.nPlots, perRun: g.plots, spots: P.comps, beds: P.beds, bedRuns: f.nBeds };
}
function offerDaily(st, o) { return offerInfo(st, o).owners; }
function mon(d) { return Math.round(d * 30); } // investments speak in money a month (×30 days); a day only in the details // what the plot pays its owners a day
function offerIncomeText(st, o) {
  const x = offerInfo(st, o), c = st.cfg, d = x.owners;
  return MSG.offerIncomeText.vlasnykam + grn(mon(d)) + MSG.offerIncomeText.na_misiats + (d > 0 ? MSG.offerIncomeText.okupytsia_za + b(Math.round(o.price / d) + MSG.offerIncomeText.dniv) : '') +
    MSG.offerIncomeText.n_n_i + fmtGold(x.gold) + ' = ' + money(x.uah) + MSG.offerIncomeText.hrn +
    '\n   (' + x.spots + MSG.offerIncomeText.mists_bandly_clover + x.runs + ' ' + plural(x.runs, [MSG.offerIncomeText.zbir, MSG.offerIncomeText.zbory, MSG.offerIncomeText.zboriv]) + MSG.offerIncomeText.po + fmtGold(x.perRun) + (x.beds ? '; ' + x.beds + MSG.offerIncomeText.hriadky_cactus_turmeric + x.bedRuns : '') + ')' +
    '\n   ' + c.invWage + MSG.offerIncomeText.tomu_khto_zbyraie + money(x.wage) + MSG.offerIncomeText.hrn +
    '\n   ' + (100 - c.invWage) + MSG.offerIncomeText.vlasnykam_2 + money(d) + MSG.offerIncomeText.hrn + (x.tax > 0 ? MSG.offerIncomeText.minus_podatok + money(x.tax) + MSG.offerIncomeText.hrn_2 : '');
}
// 10 squares: each person's part in their colour, what is still missing in white. Everyone who put money in
// gets at least one square, so a small part is still visible.
const BAR = 10;
function offerBar(st, o) { return shareBar(st, o.pledges, o.price); }
function shareBar(st, parts, goal) {
  const o = { pledges: parts, price: goal };
  const ids = Object.keys(o.pledges).filter(function (id) { return o.pledges[id] > 0; }), sum = offerSum(o);
  const full = sum >= o.price - 0.005;
  const target = full ? BAR : Math.min(BAR - 1, Math.max(ids.length, Math.round(sum / o.price * BAR)));
  const exact = ids.map(function (id) { return o.pledges[id] / o.price * BAR; });
  const cells = exact.map(function (x) { return Math.max(1, Math.floor(x)); });
  const total = function () { return cells.reduce(function (a, x) { return a + x; }, 0); };
  while (total() < target) { let k = 0; exact.forEach(function (x, i) { if (x - cells[i] > exact[k] - cells[k]) k = i; }); cells[k]++; }
  while (total() > target) { let k = 0; cells.forEach(function (x, i) { if (x - exact[i] > cells[k] - exact[k] && x > 1) k = i; }); if (cells[k] <= 1) break; cells[k]--; }
  return ids.map(function (id, i) { return new Array(cells[i] + 1).join(colorOf(st, id)); }).join('') + new Array(BAR - total() + 1).join('⬜');
}
function offerById(st, oid) { return st.offers.filter(function (o) { return o.id === oid; })[0] || (oid ? null : st.offers[0]) || null; }
function typeLabel(t) { return PLOTS[t].label.replace(' гільдії', ''); }
function offerText(st, o) {
  const sum = offerSum(o), d = offerDaily(st, o), left = money(Math.max(0, o.price - sum));
  const ids = Object.keys(o.pledges).filter(function (id) { return o.pledges[id] > 0; });
  return '🏗 ' + b(MSG.offerText.ferma_kupuie_novu) + '\n\n🏡 ' + typeLabel(o.type) + ' ' + b('«' + o.name + '»') +
    MSG.offerText.n_tsina + grn(o.price) +
    '\n' + offerIncomeText(st, o) +
    '\n\n' + offerBar(st, o) + ' ' + b(pct(Math.min(1, sum / o.price))) +
    (ids.length ? '\n' + ids.map(function (id) { return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' — ' + b(o.pledges[id] + MSG.offerText.hrn) + ' (' + pct(o.pledges[id] / o.price) + ') → ≈ ' + mon(d * o.pledges[id] / o.price) + MSG.offerText.hrn_mis; }).join('\n') : '') +
    (left > 0 ? MSG.offerText.n_shche_treba + b(left + MSG.offerText.hrn) +
      MSG.offerText.n_nkupymo_koly + INV_MIN + MSG.offerText.hrn_2
      : '\n\n🎉 ' + b(MSG.offerText.zibrano_100) + ' ' + esc(ownerName(st)) + MSG.offerText.kupuie_dilianku_v);
}
function offerKeyboard(st, o) {
  const k = 'iv:' + o.id + ':';
  if (offerSum(o) >= o.price - 0.005) return { inline_keyboard: [[button('↩️ Забрати мій внесок', k + 'back')]] };
  return { inline_keyboard: [
    [button('💼 Вкласти 20 грн', k + '20'), button('💼 Вкласти 50 грн', k + '50')],
    [button('💼 Вкласти 100 грн', k + '100'), button('💼 Вкласти все', k + 'all')],
    [button('↩️ Забрати мій внесок', k + 'back')]] };
}
// The owner sets plot prices in gold; the family chat shows UAH (cfg.uahPer1000). o.gold is the deal, o.price its UAH.
function gold2uah(st, g) { return money(g * st.cfg.uahPer1000 / 1000); }
function parseGold(s) { // "36000", "36 000", "36k", "36к", "36000g"
  const m = String(s || '').replace(/\s+/g, '').replace(',', '.').match(/^(\d+(?:\.\d+)?)(k|к)?g?$/i);
  return m ? Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1)) : 0;
}
function fmtGold(g) { return String(Math.round(g)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + 'g'; }
// A new price for the open fundraising (a discount). If the money already in covers it, the fundraising is complete;
// what is over the price goes back to the owner first, so the children's shares are not cut.
function repriceOffer(st, o, gold) {
  const old = o.price;
  o.gold = gold; o.price = gold2uah(st, gold);
  let over = money(offerSum(o) - o.price);
  const back = {};
  const giveBack = function (id, amt) { amt = money(Math.min(amt, o.pledges[id] || 0)); if (amt <= 0) return 0;
    o.pledges[id] = money(o.pledges[id] - amt); if (o.pledges[id] <= 0.005) delete o.pledges[id];
    st.balance[id] = money((st.balance[id] || 0) + amt); led(st, 'pl:' + id, 'bal:' + id, amt, 'back'); back[id] = money((back[id] || 0) + amt); return amt; };
  if (over > 0.005 && st.owner) over = money(over - giveBack(String(st.owner), over)); // the owner's extra first
  if (over > 0.005) { // still over (the owner put in less than the extra): everyone else gives back in proportion
    const total = offerSum(o);
    Object.keys(o.pledges).forEach(function (id) { giveBack(id, money(over * (o.pledges[id] || 0) / total)); });
  }
  return { old: old, back: back };
}
function openOffer(st, type, price, name, gold) {
  st.offerSeq = (st.offerSeq || 0) + 1;
  const o = { id: 'o' + st.offerSeq, type: type, price: price, name: name, pledges: {}, gold: gold || null };
  st.offers.push(o); showOffer(st, o); return o;
}
function showOffer(st, o) { const r = sayKS(st, 'offer:' + o.id, offerText(st, o), offerKeyboard(st, o)); o.mid = r && r.result ? r.result.message_id : null; }
function refreshOffer(st, o) { // one fundraising, or all of them
  (o ? [o] : st.offers).forEach(function (o) {
    if (o.mid) tg('editMessageText', { chat_id: st.group, message_id: o.mid, text: offerText(st, o), parse_mode: 'HTML', reply_markup: offerKeyboard(st, o) });
  });
}
function pledge(st, user, oid, what, q) {
  const o = offerById(st, oid), p = person(st, user);
  if (!o) { toast(q, MSG.pledge.tsei_zbir_uzhe); return; }
  const id = String(user.id), mine = o.pledges[id] || 0, bal = st.balance[id] || 0;
  if (what === 'back') {
    if (!mine) { toast(q, MSG.pledge.ty_shche_nichoho); return; }
    st.balance[id] = money(bal + mine); delete o.pledges[id]; led(st, 'pl:' + id, 'bal:' + id, mine, 'back');
    const lost = investBonusBack(st, id);
    toast(q, '↩️ ' + mine + MSG.pledge.hrn_povernuto_na);
    sayK(st, 'pledge', '↩️ ' + esc(p.name) + ' ' + verb(p, MSG.pledge.zabrav, MSG.pledge.zabrala) + MSG.pledge.svii_vnesok + mine + MSG.pledge.hrn_z_dilianky + esc(o.name) + '».' +
      (lost ? MSG.pledge.n_sezonni_krystaly + lost + ' ' + GEM : ''));
    refreshOffer(st, o); refreshSeason(st); return;
  }
  const left = money(o.price - offerSum(o));
  let amt = what === 'all' ? Math.min(bal, left) : +what;
  amt = money(Math.min(amt, left));
  if (left <= 0) { toast(q, MSG.pledge.dilianku_vzhe_povnistiu); return; }
  if (amt < Math.min(INV_MIN, left)) { toast(q, MSG.pledge.minimum + Math.min(INV_MIN, left) + MSG.pledge.hrn); return; }
  if (bal < amt) { toast(q, MSG.pledge.na_balansi_lyshe + money(bal) + MSG.pledge.hrn); return; }
  st.balance[id] = money(bal - amt); o.pledges[id] = money(mine + amt); led(st, 'bal:' + id, 'pl:' + id, amt, 'plot');
  toast(q, '💼 +' + amt + MSG.pledge.hrn);
  if (offerSum(o) >= o.price - 0.005 && st.owner) say(st.owner, MSG.pledge.na + esc(o.name) + MSG.pledge.zibrano_100 + o.price + MSG.pledge.hrn_kupuite_dilianku, settingsKeyboard(st, 'invest'));
  const bonus = investBonus(st, id);
  sayK(st, 'pledge', '💼 ' + esc(p.name) + ' ' + verb(p, MSG.pledge.vklav, MSG.pledge.vklala) + ' ' + b(amt + MSG.pledge.hrn) + MSG.pledge.u_dilianku + esc(o.name) + MSG.pledge.teper_tse + pct(o.pledges[id] / o.price) +
    MSG.pledge.dilianky_nna_balansi + money(st.balance[id]) + MSG.pledge.hrn_2 + (bonus ? MSG.pledge.n_sezonnyi_bonus + bonus + ' ' + GEM + '!' : '') + seasonLine(st));
  refreshOffer(st, o); refreshSeason(st);
}
function closeOffer(st, o, bought) {
  if (!o) return;
  if (o.mid) tg('editMessageReplyMarkup', { chat_id: st.group, message_id: o.mid, reply_markup: { inline_keyboard: [] } });
  st.offers = st.offers.filter(function (x) { return x !== o; });
  if (st.msgs) delete st.msgs['offer:' + o.id]; // the finished card stays in the chat as a record
  if (!bought) {
    Object.keys(o.pledges).forEach(function (id) { st.balance[id] = money((st.balance[id] || 0) + o.pledges[id]); led(st, 'pl:' + id, 'bal:' + id, o.pledges[id], 'back'); });
    sayK(st, 'offerEnd', MSG.closeOffer.zbir_na + esc(o.name) + MSG.closeOffer.skasovano_usi_vnesky);
    return;
  }
  if (seasonOn(st, 'invest')) st.season.bought = dayKey(Date.now(), st.cfg);
  Object.keys(o.pledges).forEach(function (id) { led(st, 'pl:' + id, 'land', o.pledges[id], 'plot'); });
  const shares = Object.assign({}, o.pledges); // bought only at 100%: the shares are exactly what people put in
  const plot = { id: 'p' + Date.now().toString(36), name: o.name, type: o.type, price: o.price, gold: o.gold || null, since: dayKey(Date.now(), st.cfg), shares: shares, got: {}, days: {} };
  st.cfg.iplots = (st.cfg.iplots || []).concat([plot]);
  dropK(st, 'pledge'); sayK(st, 'offerEnd', '🎉 ' + b('«' + plot.name + MSG.closeOffer.kuplena) + '\n🏡 ' + typeLabel(plot.type) + MSG.closeOffer.n_nvlasnyky_n +
    Object.keys(shares).map(function (id) { return colorOf(st, id) + ' ' + esc(nameOf(st, id)) + ' — ' + pct(shareOf(plot, id)) + ' (' + shares[id] + MSG.closeOffer.hrn; }).join('\n') +
    MSG.closeOffer.n_nz_sohodnishnoho);
  checkAchAll(st);
}

// ---- 💼 Інвестиції (Ферма → 💼): a short family view, then a personal portfolio and a page per plot or fundraising.
// The numbers are the reference day (REF): what a plot gives its owners a day if every harvest is done.
const LAND_GOALS = [1, 10, 25, 50, 100, 200, 500, 1000, 2000];
// monospace lines without Telegram's "copy" header that <pre> gets: each line its own <code>
function mono(t) { return String(t).split('\n').map(function (l) { return '<code>' + esc(l.replace(/ /g, '\u00a0')) + '</code>'; }).join('\n'); }
function padR(t, n) { t = String(t); return t + ' '.repeat(Math.max(1, n - t.length)); }
function padL(t, n) { t = String(t); return ' '.repeat(Math.max(0, n - t.length)) + t; }
function kpi(rows) { // an aligned table in a monospace block: [label, value]
  const w = rows.reduce(function (a, r) { return Math.max(a, r[0].length); }, 0) + 2, v = rows.reduce(function (a, r) { return Math.max(a, r[1].length); }, 0);
  return '\n' + mono(rows.map(function (r) { return padR(r[0], w) + padL(r[1], v); }).join('\n')) + '\n';
}
function sbar(x) { const n = Math.max(x > 0 ? 1 : 0, Math.min(10, Math.round(x * 10))); return '▰'.repeat(n) + '▱'.repeat(10 - n); }
function num(x) { const v = money(x); return v >= 100 ? String(Math.round(v)) : String(v); }
function plotGold(st, p) { return p.gold || p.price * 1000 / st.cfg.uahPer1000; }
function myShares(st, id) { return (st.cfg.iplots || []).filter(function (p) { return p.shares[id]; }); }
function plotToday(st, p, id) { // { amt, paid } what the share has earned today
  const day = dayKey(Date.now(), st.cfg);
  if ((p.days || {})[day]) return { amt: money(p.days[day][id] || 0), paid: true };
  return { amt: money(divSoFar(st, p, Date.now()).net * shareOf(p, id)), paid: false };
}
function famInvText(st) {
  const list = st.cfg.iplots || [];
  const value = list.reduce(function (a, p) { return a + p.price; }, 0), day = list.reduce(function (a, p) { return a + offerDaily(st, p); }, 0);
  let t = '💼 ' + b(MSG.famInvText.investytsii_rodyny);
  if (list.length) t += '\n' + kpi([[MSG.famInvText.zemlia_v_investytsiiakh, num(value) + MSG.famInvText.hrn], [MSG.famInvText.prynosyt_misiats, '+' + mon(day) + MSG.famInvText.hrn]]);
  else t += MSG.famInvText.n_npoky_nemaie + (st.offers.length ? MSG.famInvText.persha_vzhe_zbyraietsia : MSG.famInvText.skoro_bude);
  list.forEach(function (p) {
    t += '\n🏡 ' + b(p.name) + ' · ' + typeLabel(p.type).replace(MSG.famInvText.z_budynkom, '') + ' · +' + mon(offerDaily(st, p)) + MSG.famInvText.hrn_mis +
      '\n   ' + shareBar(st, p.shares, p.price) +
      '\n   ' + Object.keys(p.shares).map(function (id) { return esc(nameOf(st, id)) + ' ' + pct(shareOf(p, id)); }).join(' · ') + '\n';
  });
  st.offers.forEach(function (o) {
    t += '\n🏗 ' + b(o.name) + ' · ' + typeLabel(o.type).replace(MSG.famInvText.z_budynkom, '') + MSG.famInvText.zbir + pct(Math.min(1, offerSum(o) / o.price)) +
      '\n   ' + offerBar(st, o) +
      '\n   ' + (offerSum(o) >= o.price - 0.005 ? MSG.famInvText.zibrano_skoro_kupymo : MSG.famInvText.shche_treba + num(o.price - offerSum(o)) + MSG.famInvText.hrn) + ' → +' + mon(offerDaily(st, o)) + MSG.famInvText.hrn_mis_n;
  });
  return t.replace(/\n+$/, '');
}
function famInvKeyboard(st) {
  const items = (st.cfg.iplots || []).map(function (p) { return button('🏡 ' + p.name + ' ›', 'ivp:' + p.id); })
    .concat(st.offers.map(function (o) { return button('🏗 ' + o.name + ' ›', 'ivo:' + o.id); })), rows = [[button('👤 Мій портфель ›', 'menu:myinv')]];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return withBack({ inline_keyboard: rows }, 'invest');
}
function myInvText(st, id) {
  const mine = myShares(st, id), w = money((st.invWallet || {})[id] || 0);
  const value = mine.reduce(function (a, p) { return a + p.shares[id]; }, 0);
  const day = mine.reduce(function (a, p) { return a + offerDaily(st, p) * shareOf(p, id); }, 0);
  const pl = money(st.offers.reduce(function (a, o) { return a + (o.pledges[id] || 0); }, 0));
  let t = '💼 ' + b(MSG.myInvText.portfel + nameOf(st, id));
  if (mine.length) {
    const rows = [[MSG.myInvText.vartist_chastok, num(value) + MSG.myInvText.hrn], [MSG.myInvText.dokhid_misiats, '+' + mon(day) + MSG.myInvText.hrn]];
    if (value > 0 && day > 0) rows.push([MSG.myInvText.dokhidnist, Math.round(day * 30 / value * 100) + MSG.myInvText.mis], [MSG.myInvText.okupnist, '≈' + Math.round(value / day) + ' ' + plural(Math.round(value / day), [MSG.myInvText.den, MSG.myInvText.dni, MSG.myInvText.dniv])]);
    if (pl) rows.push([MSG.myInvText.vkladeno_v_zbory, num(pl) + MSG.myInvText.hrn]);
    t += '\n' + kpi(rows) + MSG.myInvText.do_vyplaty + grn(w);
  } else {
    t += MSG.myInvText.n_na_balansi + grn(st.balance[id] || 0) + (pl ? MSG.myInvText.u_zborakh + grn(pl) : '') + (w ? MSG.myInvText.n_do_vyplaty + grn(w) : '') +
      MSG.myInvText.n_npoky_v + (st.offers.length ? MSG.myInvText.zaraz_ide_zbir : MSG.myInvText.koly_ferma_vidkryie);
  }
  mine.forEach(function (p) {
    const d = offerDaily(st, p) * shareOf(p, id), td = plotToday(st, p, id), x = divSoFar(st, p, Date.now());
    t += '\n\n🏡 ' + b(p.name) + ' · ' + typeLabel(p.type).replace(MSG.myInvText.z_budynkom, '') +
      '\n   ' + sbar(shareOf(p, id)) + '  ' + pct(shareOf(p, id)) +
      '\n   +' + mon(d) + MSG.myInvText.hrn_mis + num(d) + MSG.myInvText.na_den +
      MSG.myInvText.n_sohodni + b('+' + td.amt + MSG.myInvText.hrn) + (td.paid ? MSG.myInvText.uzhe_v : MSG.myInvText.hriadky + x.beds + MSG.myInvText.z + REF.bedRuns + MSG.myInvText.bandly + x.plots + MSG.myInvText.z + REF.plotRuns + ')');
  });
  st.offers.filter(function (o) { return o.pledges[id]; }).forEach(function (o) {
    const my = o.pledges[id] || 0;
    t += '\n\n🏗 ' + b(o.name) + ' · ' + typeLabel(o.type).replace(MSG.myInvText.z_budynkom, '') + MSG.myInvText.ide_zbir +
      '\n   ' + sbar(Math.min(1, offerSum(o) / o.price)) + '  ' + pct(Math.min(1, offerSum(o) / o.price)) + MSG.myInvText.zibrano +
      '\n   ' + (my ? MSG.myInvText.tvii_vnesok + my + MSG.myInvText.hrn_2 + mon(offerDaily(st, o) * my / o.price) + MSG.myInvText.hrn_mis_2 : MSG.myInvText.t100_hrn + mon(offerDaily(st, o) * 100 / o.price) + MSG.myInvText.hrn_mis_2);
  });
  return t;
}
function myInvKeyboard(st, id) {
  const w = money((st.invWallet || {})[id] || 0), rows = [];
  const items = myShares(st, id).map(function (p) { return button('🏡 ' + p.name + ' ›', 'ivp:' + p.id); })
    .concat(st.offers.filter(function (o) { return o.pledges[id]; }).map(function (o) { return button('🏗 ' + o.name + ' ›', 'ivo:' + o.id); }));
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  if (w > 0) rows.push([button('💰 Забрати ' + w + ' грн', 'ivtake:' + id)]);
  rows.push([button('🏡 Усі інвестиції ферми ›', 'menu:invest')]);
  rows.push([button('⬅️ 👤 Я', 'menu:my')]);
  return { inline_keyboard: rows };
}
function plotDetailText(st, p) {
  const c = st.cfg, x = offerInfo(st, p), r = refCfg(c), g = iplotGold(r, p), d = x.owners;
  const ids = Object.keys(p.shares), w = Math.max(5, ids.reduce(function (a, id) { return Math.max(a, nameOf(st, id).length); }, 0) + 1);
  const bedsG = g.beds * REF.bedRuns, plotsG = g.plots * REF.plotRuns;
  const gu = function (gold) { return gold * c.uahPer1000 / 1000; }, gt = (TAX_CERTS[p.type] || 0) * CERT_GOLD / 7;
  const L = function (l, v) { return padR(l, 24) + padL(v, 9); }, line = '─'.repeat(33);
  const day = dayKey(Date.now(), c), week = Object.keys(p.days || {}).sort().slice(-7).reduce(function (a, k) { return a + Object.keys(p.days[k]).reduce(function (s, id) { return s + p.days[k][id]; }, 0); }, 0);
  const got = Object.keys(p.got || {}).reduce(function (a, id) { return a + p.got[id]; }, 0);
  const todayAll = (p.days || {})[day] ? Object.keys(p.days[day]).reduce(function (a, id) { return a + p.days[day][id]; }, 0) : divSoFar(st, p, Date.now()).net;
  return '🏡 ' + b(p.name) + ' · ' + esc(typeLabel(p.type)) +
    MSG.plotDetailText.nkuplena + shortDate(p.since) + ' · ' + fmtGold(plotGold(st, p)) + ' = ' + grn(p.price) +
    '\n\n👥 ' + b(MSG.plotDetailText.vlasnyky) + '\n' + shareBar(st, p.shares, p.price) +
    '\n' + mono(padR('', w) + padL(MSG.plotDetailText.chastka, 7) + padL(MSG.plotDetailText.vartist, 9) + padL(MSG.plotDetailText.den, 6) + padL(MSG.plotDetailText.mis, 5) + '\n' +
      ids.map(function (id) { const s = shareOf(p, id); return padR(nameOf(st, id), w) + padL(pct(s), 7) + padL(num(p.shares[id]), 9) + padL(num(d * s), 6) + padL(Math.round(d * s * 30), 5); }).join('\n')) +
    '\n\n📊 ' + b(MSG.plotDetailText.iak_rakhuietsia) + MSG.plotDetailText.etalonnyi_den_n + mono(
      MSG.plotDetailText.za_den_hriadky + REF.bedRuns + MSG.plotDetailText.khrobaky + REF.plotRuns + ' ' + plural(REF.plotRuns, [MSG.plotDetailText.zbir, MSG.plotDetailText.zbory, MSG.plotDetailText.zboriv]) + MSG.plotDetailText.u_hryvniakh_n +
      (x.beds ? L(x.beds + MSG.plotDetailText.hriadky_cact_turm, money(gu(bedsG))) + '\n' : '') +
      L(x.spots + MSG.plotDetailText.mists_bandl_komp, money(gu(plotsG))) + '\n' + line + '\n' +
      L(MSG.plotDetailText.dilianka_za_den, money(x.uah)) + '\n' +
      L('− ' + c.invWage + MSG.plotDetailText.tomu_khto_zbyraie, '−' + money(x.wage)) + '\n' +
      (x.tax > 0 ? L(MSG.plotDetailText.podatok_za_den, '−' + money(x.tax)) + '\n' : '') + line + '\n' +
      L(MSG.plotDetailText.vlasnykam_za_den, money(d)) +
      (x.tax > 0 ? MSG.plotDetailText.n_npodatok + (TAX_CERTS[p.type] || 0) + MSG.plotDetailText.sert_tyzh + CERT_GOLD + 'g = ' + fmtGold(gt * 7) + MSG.plotDetailText.tyzh_7 + fmtGold(gt) + MSG.plotDetailText.den_2 : '')) +
    '\n\n📆 ' + b(MSG.plotDetailText.fakt) + MSG.plotDetailText.nsohodni + money(todayAll) + MSG.plotDetailText.t7_dniv + money(week) + MSG.plotDetailText.nvsoho_zarobyla_vlasnykam + grn(got);
}
function plotDetailKeyboard(st, p, id) {
  const rows = [];
  if (p.shares[id] && String(id) !== String(st.owner)) {
    const from = addDays(p.since, SELL_AFTER), ok = dayKey(Date.now(), st.cfg) >= from;
    rows.push([button(ok ? '💸 Продати частку' : '💸 Продати частку (з ' + shortDate(from) + ')', 'ivsell:' + p.id + ':' + id)]);
  }
  rows.push([button('👤 Мій портфель', 'menu:myinv'), button('⬅️ 💼 Інвестиції', 'menu:invest')]);
  return { inline_keyboard: rows };
}
function offerDetailKeyboard(st, o) {
  return { inline_keyboard: offerKeyboard(st, o).inline_keyboard.concat([[button('👤 Мій портфель', 'menu:myinv'), button('⬅️ 💼 Інвестиції', 'menu:invest')]]) };
}
function sellShare(st, user, plotId, owner, confirm, q, edit) {
  if (String(owner) !== String(user.id)) { toast(q, MSG.sellShare.tse_ne_tvoia); return; }
  const p = (st.cfg.iplots || []).filter(function (x) { return x.id === plotId; })[0], id = String(user.id), pe = person(st, user);
  if (!p || !p.shares[id]) { toast(q, MSG.sellShare.tsiiei_chastky_vzhe); return; }
  const from = addDays(p.since, SELL_AFTER);
  if (dayKey(Date.now(), st.cfg) < from) { toast(q, MSG.sellShare.prodaty_mozhna_z + shortDate(from) + MSG.sellShare.zemlia_liubyt_terpinnia); return; }
  const amt = p.shares[id];
  if (!confirm) {
    toast(q, '');
    edit(MSG.sellShare.prodaty_svoiu_chastku + pct(shareOf(p, id)) + MSG.sellShare.dilianky + esc(p.name) + '»?\n' + esc(nameOf(st, st.owner)) + MSG.sellShare.vykupyt_ii_za + grn(amt) + MSG.sellShare.ntodi_shchodennyi_dokhid + money((p.got || {})[id] || 0) + MSG.sellShare.hrn_vony_lyshaiutsia,
      { inline_keyboard: [[button('✅ Так, продати', 'ivsellok:' + p.id + ':' + id), button('❌ Ні, хай працює', 'ivinv:' + id)]] });
    return;
  }
  delete p.shares[id]; p.shares[st.owner] = money((p.shares[st.owner] || 0) + amt);
  st.balance[id] = money((st.balance[id] || 0) + amt); led(st, 'dad', 'bal:' + id, amt, 'sell');
  toast(q, '+' + amt + MSG.sellShare.hrn);
  sayK(st, 'sell', '↩️ ' + esc(pe.name) + ' ' + verb(pe, MSG.sellShare.prodav, MSG.sellShare.prodala) + MSG.sellShare.svoiu_chastku_dilianky + esc(p.name) + MSG.sellShare.za + grn(amt) + MSG.sellShare.hroshi_vzhe_na);
  edit(myInvText(st, id), myInvKeyboard(st, id));
}
function landText(st) {
  const c = st.cfg, list = c.iplots || [];
  const founder = Object.keys(PLOTS).filter(function (k) { return c[k] > 0; }).map(function (k) { return c[k] + ' × ' + PLOTS[k].label.replace(MSG.landText.z_budynkom, ''); });
  if (c.neutral) founder.push(MSG.landText.neitralna);
  return '🗺 ' + b(MSG.landText.nasha_zemlia) + '\n\n🏡 ' + b(MSG.landText.zasnovnytska) + MSG.landText.vlasnyk + esc(nameOf(st, st.owner)) + ')\n' + founder.join(' · ') +
    MSG.landText.nz_nei + (100 - c.bankPct) + MSG.landText.tomu_khto_zibrav + c.bankPct + MSG.landText.u_skarbnychku +
    '\n\n🌱 ' + b(MSG.landText.investorska) + (list.length ? '\n' + list.map(function (p) { return plotLabel(p); }).join(' · ') + MSG.landText.ndetali_i_chastky + c.invWage + MSG.landText.tomu_khto_zibrav + (100 - c.invWage) + MSG.landText.vlasnykam : MSG.landText.npoky_nemaie_skoro) +
    MSG.landText.n_n_u + grn(st.bank);
}
function investSettingsText(st) {
  const c = st.cfg, list = st.offers;
  return PAGES.invest + MSG.investSettingsText.ninvestorski_dilianky + b(c.invWage + '%') + MSG.investSettingsText.tomu_khto_zibrav + b((100 - c.invWage) + '%') + MSG.investSettingsText.vlasnykam_bez_skarbnychky +
    MSG.investSettingsText.npodatok_16_16 + TAX_CERTS.plots16 + MSG.investSettingsText.sertyfikativ_tyzh_vidnimaietsia +
    MSG.investSettingsText.nminimalnyi_vnesok + INV_MIN + MSG.investSettingsText.hrn_prodaty_chastku + SELL_AFTER + MSG.investSettingsText.dniv_za_tsinoiu +
    '\n\n' + list.map(function (o, i) {
      return '🏗 ' + (list.length > 1 ? (i + 1) + '. ' : '') + MSG.investSettingsText.zbir + esc(o.name) + '», ' + typeLabel(o.type) + ', ' + b(fmtGold(o.gold || o.price * 1000 / c.uahPer1000)) + ' = ' + o.price + MSG.investSettingsText.hrn_n + offerBar(st, o) + MSG.investSettingsText.zibrano + money(offerSum(o)) + MSG.investSettingsText.hrn_vlasnykam + mon(offerDaily(st, o)) + MSG.investSettingsText.hrn_mis +
        Object.keys(o.pledges).map(function (id) { return '\n   ' + esc(nameOf(st, id)) + ' ' + pct(o.pledges[id] / o.price) + ' → ≈ ' + mon(offerDaily(st, o) * o.pledges[id] / o.price) + MSG.investSettingsText.hrn_mis; }).join('') +
        (offerSum(o) >= o.price - 0.005 ? MSG.investSettingsText.n_100_mozhna : MSG.investSettingsText.nkupuiemo_lyshe_koly);
    }).join('\n\n') + (list.length ? MSG.investSettingsText.n_n_insha + (list.length > 1 ? MSG.investSettingsText.dlia_kilkokh_zboriv : '') + MSG.investSettingsText.u_zoloti_iakshcho : '') +
    MSG.investSettingsText.vidkryty + (list.length ? MSG.investSettingsText.shche_odyn_zbir : MSG.investSettingsText.zbir_na_novu) + MSG.investSettingsText.napyshit_meni_tut +
    ((c.iplots || []).length ? '\n\n' + (c.iplots || []).map(function (p) { const d = offerDaily(st, p); return '• ' + plotLabel(p) + MSG.investSettingsText.z + shortDate(p.since) + ', ' + p.price + MSG.investSettingsText.hrn_vlasnykam + mon(d) + MSG.investSettingsText.hrn_mis_2 +
      Object.keys(p.shares).map(function (id) { return esc(nameOf(st, id)) + ' ' + pct(shareOf(p, id)) + ' → ' + mon(d * shareOf(p, id)); }).join(', '); }).join('\n') : '');
}


// ---------------------------------------------------------------- 🏅 achievements
// Unlocked once and kept forever: st.ach[uid] = { id: 'YYYY-MM-DD' }. No crystals or money for them: just a badge
// and a cheer in the group. Checked in the evening and right after harvests, investments, purchases and races.
// Achievements count from the day they appeared (st.achStart): what was done before is honoured by one badge,
// "З першого дня", not by a pile of badges at once. Totals subtract the values at the start (st.achBase).
function harvestsRaw(st, id) { return Object.keys(st.stats).reduce(function (a, k) { return a + (k[0] === 'm' && st.stats[k][id] ? st.stats[k][id].n : 0); }, 0); }
function earnedRaw(st, id) { return Object.keys(st.stats).reduce(function (a, k) { return a + (k[0] === 'm' && st.stats[k][id] ? st.stats[k][id].uah : 0); }, 0); }
function base(st, id) { return (st.achBase || {})[id] || { n: 0, uah: 0 }; }
// Totals before achievements started = everything minus the days from achStart on (those count for badges).
// The first version took the totals at the first check, which already held the harvest that triggered it.
function setBases(st) {
  st.achBase = {};
  Object.keys(st.people).forEach(function (id) {
    let n = harvestsRaw(st, id), uah = earnedRaw(st, id);
    Object.keys(st.stats).forEach(function (k) {
      if (k[0] === 'd' && k.slice(2) >= st.achStart && st.stats[k][id]) { n -= st.stats[k][id].n; uah -= st.stats[k][id].uah; }
    });
    st.achBase[id] = { n: Math.max(0, n), uah: Math.max(0, uah) };
  });
  st.achBaseFix = true;
}
function harvestsTotal(st, id) { return Math.max(0, harvestsRaw(st, id) - base(st, id).n); }
function earnedTotal(st, id) { return Math.max(0, earnedRaw(st, id) - base(st, id).uah); }
function bestDay(st, id) {
  return Object.keys(st.stats).reduce(function (a, k) { return Math.max(a, k[0] === 'd' && k.slice(2) >= st.achStart && st.stats[k][id] ? st.stats[k][id].n : 0); }, 0);
}
// Once, when achievements first run: remember where everyone starts and give the "from day one" badge.
function startAch(st) {
  if (st.achStart) return;
  st.achStart = dayKey(Date.now(), st.cfg);
  setBases(st);
  Object.keys(st.people).forEach(function (id) { (st.ach[id] = st.ach[id] || {}).first = st.achStart; });
  if (st.group && Object.keys(st.people).length) say(st.group, '🌅 ' + b(MSG.startAch.nove_dosiahnennia) + MSG.startAch.n_nkozhen_khto + b(MSG.startAch.z_pershoho_dnia) +
    MSG.startAch.nbilshe_ioho_ne + Object.keys(st.people).map(function (id) { return '🌅 ' + esc(nameOf(st, id)); }).join('\n') +
    MSG.startAch.n_nreshta_znachkiv);
}
function landEarned(st, id) { return (st.cfg.iplots || []).reduce(function (a, p) { return a + ((p.got || {})[id] || 0); }, 0); }
function ownsLand(st, id) { return (st.cfg.iplots || []).some(function (p) { return p.shares[id]; }) ? 1 : 0; }
function bestStreak(st, id) { return (st.streak[id] || {}).best || 0; }
const ACH_GROUPS = [
  { title: '🚜 Збори', color: '🟩', of: harvestsTotal, unit: ['збір', 'збори', 'зборів'], steps: [
    [1, '🌱', 'Перший урожай'], [10, '🧺', 'Десять кошиків'], [50, '🚜', 'Справжня фермерка', 'Справжній фермер'], [100, '🌾', 'Сотня зборів'], [500, '👑', 'Королева ферми', 'Король ферми'] ] },
  { title: '⚡ Рекорд за день', color: '🟩', of: bestDay, unit: ['збір', 'збори', 'зборів'], steps: [
    [6, '⚡', 'Робочий день'], [8, '💪', 'Невтомна', 'Невтомний'], [10, '🚀', 'Ракета'] ] },
  { title: '🔥 Стрік', color: '🟧', of: bestStreak, unit: ['день', 'дні', 'днів'], steps: [
    [3, '🔥', 'Три дні поспіль'], [7, '📅', 'Тиждень без пропусків'], [14, '🌟', 'Два тижні'], [30, '🏆', 'Місяць поспіль'] ] },
  { title: '💰 Заробіток', color: '🟨', of: earnedTotal, unit: ['грн', 'грн', 'грн'], steps: [
    [100, '💵', 'Перша сотня'], [500, '💰', 'П\'ятсот гривень'], [1000, '🤑', 'Тисячниця', 'Тисячник'], [5000, '💎', 'Магнатка', 'Магнат'] ] },
  { gone: 1, title: '🏡 Власність', color: '🟦', of: ownsLand, unit: ['ділянка', 'ділянки', 'ділянок'], steps: [[1, '🏡', 'Власниця землі', 'Власник землі']] },
  { gone: 1, title: '🌱 Заробила земля', color: '🟦', of: landEarned, unit: ['грн', 'грн', 'грн'], steps: [
    [1, '🌱', 'Перша гривня від землі'], [10, '🪙', 'Десять гривень від землі'], [25, '🌳', 'Земля працює'], [50, '🏅', 'П\'ятдесят від землі'], [100, '👑', 'Справжня власниця', 'Справжній власник'], [200, '🏰', 'Землевласниця', 'Землевласник'] ] },
  { title: '🏁 Перегони', color: '🟪', of: function (st, id) { return (st.raceWins || {})[id] || 0; }, unit: ['перемога', 'перемоги', 'перемог'], steps: [
    [1, '🥇', 'Перша перемога'], [3, '🏁', 'Чемпіонка', 'Чемпіон'] ] },
  { gone: 1, title: '🤝 Спільні цілі', color: '🟦', of: function (st, id) { return gstat(st, id).done; }, unit: ['ціль', 'цілі', 'цілей'], steps: [
    [1, '🤝', 'Командна гравчиня', 'Командний гравець'], [3, '🎯', 'Три мрії разом'], [10, '🌈', 'Сила родини'] ] },
  { gone: 1, title: '✨ Мої мрії', color: '🟦', of: function (st, id) { return gstat(st, id).dreams; }, unit: ['ціль', 'цілі', 'цілей'], steps: [
    [1, '✨', 'Мрійниця', 'Мрійник'], [5, '🌠', 'Мрія за мрією'] ] },
  { gone: 1, title: '🎁 Для інших', color: '🟦', of: function (st, id) { return gstat(st, id).gifts; }, unit: ['подарунок', 'подарунки', 'подарунків'], steps: [
    [1, '🎁', 'Подарунок від серця'], [3, '💝', 'Щедре серце'] ] },
  { gone: 1, title: '🐷 Відкладено на цілі', color: '🟦', of: function (st, id) { return gstat(st, id).saved; }, unit: ['грн', 'грн', 'грн'], steps: [
    [10, '🪙', 'Перші 10 грн на мрію'], [50, '🐷', 'Ощадлива', 'Ощадливий'], [200, '💰', 'Справжня скарбничка'], [1000, '🏦', 'Банкірка', 'Банкір'] ] },
  { title: '🏁 Сезони перегонів', color: '🟪', of: function (st, id) { return sach(st, id, 'race'); }, unit: ['сезон', 'сезони', 'сезонів'], steps: [
    [1, '🏁', 'Переможниця сезону', 'Переможець сезону'], [3, '🏆', 'Чемпіонка сезонів', 'Чемпіон сезонів'], [10, '👑', 'Легенда перегонів'] ] },
  { gone: 1, title: '🤝 Командні сезони', color: '🟪', of: function (st, id) { return sach(st, id, 'team'); }, unit: ['сезон', 'сезони', 'сезонів'], steps: [
    [1, '🤝', 'Командний сезон'], [3, '💪', 'Душа команди'], [10, '❤️', 'Серце родини'] ] },
  { title: '💎 Кристальні сезони', color: '🟪', of: function (st, id) { return sach(st, id, 'gems'); }, unit: ['сезон', 'сезони', 'сезонів'], steps: [
    [1, '💎', 'Кристальний сезон'], [3, '💠', 'Кристальна майстриня', 'Кристальний майстер'], [10, '👑', 'Кристальна королева', 'Кристальний король'] ] },
  { title: '🌅 Ранні пташки', color: '🟪', of: function (st, id) { return sach(st, id, 'early'); }, unit: ['сезон', 'сезони', 'сезонів'], steps: [
    [1, '🌅', 'Рання пташка'], [3, '🐓', 'Жайворонок'], [10, '☀️', 'Сонечко ферми'] ] },
  { gone: 1, title: '🏡 Інвестиційні сезони', color: '🟪', of: function (st, id) { return sach(st, id, 'invest'); }, unit: ['сезон', 'сезони', 'сезонів'], steps: [
    [1, '🏡', 'Інвесторка сезону', 'Інвестор сезону'], [3, '📈', 'Справжня інвесторка', 'Справжній інвестор'], [10, '🏰', 'Магнатка землі', 'Магнат землі'] ] },
  { title: '🛒 Магазин', color: '🟪', of: function (st, id) { return inv(st, id).bought || 0; }, unit: ['покупка', 'покупки', 'покупок'], steps: [
    [1, '🛍', 'Перша покупка'], [5, '🛒', 'Постійна клієнтка', 'Постійний клієнт'] ] },
  { title: '🐾 Улюбленець', color: '🟫', of: function (st, id) { return petOk(petOf(st, id)) ? 1 : 0; }, unit: ['друг', 'друзі', 'друзів'], steps: [[1, '🤝', 'Друг тварин']] },
  { title: '🎓 Рівень улюбленця', color: '🟫', of: function (st, id) { const pet = petOf(st, id); return petOk(pet) ? petLevel(pet) : 0; }, unit: ['рівень', 'рівні', 'рівнів'], steps: [
    [3, '🐾', 'Перший помічник'], [5, '📚', 'Вихователька', 'Вихователь'], [10, '🎓', 'Найкращий друг'] ] },
  { title: '🍖 Годування', color: '🟫', of: function (st, id) { const pet = petOf(st, id); return pet && pet.meals || 0; }, unit: ['раз', 'рази', 'разів'], steps: [
    [30, '🍖', 'Дбайлива господиня', 'Дбайливий господар'], [100, '🦴', 'Ситий друг'] ] },
  { title: '🔎 Знахідки', color: '🟫', of: function (st, id) { const pet = petOf(st, id); return pet && pet.finds || 0; }, unit: ['знахідка', 'знахідки', 'знахідок'], steps: [
    [1, '🔎', 'Перша знахідка'], [10, '🐾', 'Нюх як у детектива'], [100, '🏆', 'Сто знахідок'] ] },
  { title: '👗 Одяг улюбленця', color: '🟫', of: function (st, id) { const pet = petOf(st, id); return pet ? PET_SLOTS.filter(function (s) { return ((pet.own || {})[s.id] || []).length; }).length : 0; }, unit: ['вид', 'види', 'видів'], steps: [
    [3, '👗', 'Модниця', 'Модник'] ] },
];
function achName(st, id, s) { const p = st.people[id]; return p && !p.female && s[3] ? s[3] : s[2]; }
// Progress bars. The squares must agree with the numbers next to them, an 8-year-old counts them:
// • goal of up to 10 whole steps (3 days, 6 harvests, 1 plot): one square per step, 2 / 6 -> 🟩🟩⬜⬜⬜⬜
// • bigger goals (50 harvests, 100 грн): 10 squares, a square = a tenth, rounded down;
//   anything above zero shows at least one square, and the bar is full only when the goal is really reached.
// • shares of one sum (a plot being bought): see offerBar, the same 10 squares split by colour.
function ebar(fill, color, cells) { cells = cells || 10; fill = Math.max(0, Math.min(cells, fill)); return new Array(fill + 1).join(color) + new Array(cells - fill + 1).join('⬜'); }
// • the colour shows how far along it is (not the topic): < 25% 🟥, 25–49% 🟧, 50–74% 🟨, 75%+ 🟩
function levelColor(v, goal) { const p = goal > 0 ? v / goal : 0; return p >= 0.75 ? '🟩' : p >= 0.5 ? '🟨' : p >= 0.25 ? '🟧' : '🟥'; }
function pbar(v, goal, color) {
  color = levelColor(v, goal);
  if (goal <= 10 && goal === Math.round(goal)) return ebar(Math.floor(v + 1e-9), color, goal);
  let fill = Math.floor(v / goal * 10 + 1e-9);
  if (v > 0 && fill === 0) fill = 1;
  if (v < goal && fill >= 10) fill = 9;
  return ebar(fill, color, 10);
}
function achId(g, i) { return ACH_GROUPS.indexOf(g) + '.' + i; }
function checkAch(st, id) {
  if (!st.people[id]) return;
  if (!st.achStart) startAch(st); // the first run also hands out "З першого дня"
  if (!st.achBaseFix) setBases(st);
  const mine = st.ach[id] = st.ach[id] || {}, day = dayKey(Date.now(), st.cfg), fresh = [];
  ACH_GROUPS.forEach(function (g) {
    const v = g.of(st, id);
    g.steps.forEach(function (s, i) { const k = achId(g, i); if (!mine[k] && v >= s[0]) { mine[k] = day; fresh.push(s); } });
  });
  if (fresh.length && st.group) {
    const p = st.people[id];
    const m = sayKS(st, 'ach:' + id, fresh.map(function (s) { return '🏅 ' + esc(p.name) + ': ' + s[1] + ' «' + achName(st, id, s) + '»'; }).join('\n'));
    react(st.group, m && m.result && m.result.message_id, '🎉');
  }
}
// A tag under the name in the group (Bot API 9.5; the bot needs the admin right to manage tags):
// the streak, or the latest badge. Up to 16 characters, no emoji.
function updateTags(st) {
  st.tags = st.tags || {};
  Object.keys(st.people).forEach(function (id) {
    const n = streakOf(st, id, Date.now()), mine = st.ach[id] || {};
    let tag = '';
    if (n > 0) tag = 'Стрік ' + n + ' ' + plural(n, ['день', 'дні', 'днів']);
    else {
      let last = null;
      ACH_GROUPS.forEach(function (g) { g.steps.forEach(function (st2, i) { const k = achId(g, i); if (mine[k] && (!last || mine[k] >= last.d)) last = { d: mine[k], s: st2 }; }); });
      if (last) tag = achName(st, id, last.s);
    }
    tag = tag.slice(0, 16);
    if (st.tags[id] === tag) return;
    const r = tg('setChatMemberTag', { chat_id: st.group, user_id: Number(id), tag: tag });
    if (r && r.ok) st.tags[id] = tag;
  });
}
function react(chat, mid, emoji) { if (mid) tg('setMessageReaction', { chat_id: chat, message_id: mid, reaction: [{ type: 'emoji', emoji: emoji }] }); }
function checkAchAll(st) { Object.keys(st.people).forEach(function (id) { checkAch(st, id); }); }
function achText(st, id) {
  const mine = st.ach[id] || {}, p = st.people[id];
  const total = ACH_GROUPS.reduce(function (a, g) { return a + g.steps.length; }, 0) + 1, got = Object.keys(mine).length; // +1: "З першого дня"
  return '🏅 ' + b(MSG.achText.dosiahnennia + nameOf(st, id)) + ' · ' + got + MSG.achText.z + total +
    (mine.first ? '\n🌅 ' + b(MSG.achText.z_pershoho_dnia) + ' · ' + shortDate(mine.first) + MSG.achText.osoblyvyi_znachok_bilshe : '') + '\n' + ACH_GROUPS.map(function (g) {
    const v = g.of(st, id), shown = Math.round(v * 100) / 100;
    const next = g.steps.filter(function (s, i) { return !mine[achId(g, i)]; })[0]; // only the next locked one: the rest is a surprise
    const lines = g.steps.filter(function (s, i) { return mine[achId(g, i)]; }).map(function (s) { return s[1] + ' ' + b(achName(st, id, s)) + ' · ' + shortDate(mine[achId(g, g.steps.indexOf(s))]); });
    if (next) {
      lines.push('🔒 ' + esc(achName(st, id, next)) + ' — ' + next[0] + ' ' + plural(next[0], g.unit) + '\n' + pbar(v, next[0], g.color) + ' ' + shown + ' / ' + next[0]);
    }
    return '\n' + b(g.title) + '\n' + lines.join('\n');
  }).join('\n');
}

// ---------------------------------------------------------------- ❓ Питання (questions for kids)
// Sections of questions; an answer is a function of (st, id) so the numbers come from the current settings.
// Numbers that never change are written in the text.
const FAQ = [
  { title: '💰 Гроші', items: [
    { q: '💰 Як хробаки в грі приносять справжні гроші?', a: function (st) {
      return 'Чудове запитання! 🤩 Гроші не з\'являються з повітря, хтось має їх заплатити.\n\nНаша ферма вирощує квіти, овочі й хробаків 🌼🌽🪱. Ми продаємо це іншим гравцям за золото 🪙. А потім ' + esc(ownerName(st)) + ' пропонує гравцям купити в нас це золото за справжні гроші 💵.\n\nЗолото допомагає їм ставати сильнішими в грі. Не в усіх є час його заробляти, тому багато хто радо купує готове.';
    } },
    { q: '🪙 Скільки я отримую за один збір?', a: function (st) {
      const c = st.cfg;
      return 'Бот рахує, на скільки золота ти зібрала врожаю 🪙, і перераховує, скільки це в гривнях 🧮.\n\nЗараз за один збір: грядки — ' + grn(KINDS.beds.reward(c)) + ', ' + plotType(c).label.toLowerCase() + ' — ' + grn(KINDS.plots.reward(c)) +
        '. Сума завжди видна в нагадуванні: «Нагорода за збір».\n\nЩо більше в нас землі, то більша нагорода! 🏡⬆️';
    } },
    { q: '🎪 Що таке сезон?', a: function (st) {
      return 'Сезон — це особлива подія на 3–4 дні, як у великих іграх! 🎮 Потім день відпочинку і новий сезон.\n\n' +
        Object.keys(SEASONS).map(function (t) { return SEASONS[t].icon + ' ' + b(SEASONS[t].name) + ' — ' + seasonWhat(st, t); }).join('\n') +
        '\n\nКартка сезону закріплена вгорі чату 📌 Хто виконає умову — отримає сезонний значок у 🏅 Досягненнях!' +
        (st.season ? '\n\nЗараз: ' + SEASONS[st.season.type].icon + ' ' + SEASONS[st.season.type].name + ', день ' + seasonDayN(st) + ' з ' + st.season.days : '');
    } },
    { q: '🤝 Що таке спільна ціль?', a: function (st) {
      return 'Це мрія, на яку збираємо разом: піца 🍕, LEGO 🧱, подарунок мамі 💐 або вечір настолок 🎲\n\n' +
        'Створити ціль може кожен: «🤝 Спільні цілі» → «➕ Нова ціль». Обираєш назву, скільки коштує, яку частину з кожного збору відкладати, для кого вона і кого покликати. Покликані мають погодитись.\n\n' +
        'Якщо ціль коштує гроші, то з кожного збору учасників відкладається обраний відсоток: 10% — це 10 копійок з гривні. Коли смужка заповниться — гроші вже є, ми їх справді заробили! 🎉\n\n' +
        'Передумали? Ціль можна скасувати, і все відкладене повернеться кожному на баланс.' + goalLine(st);
    } },
    { q: '💸 Як забрати свої гроші?', a: function (st) {
      return 'Натисни «💸 Отримати мої гроші», і ' + esc(ownerName(st)) + ' одразу отримає повідомлення та перекаже тобі 📲\n\nПоки не забереш, гроші лежать на балансі й нікуди не зникають 🔒';
    } },
    { q: '🐷 Що таке скарбничка ферми?', a: function (st) {
      const k = st.cfg.bankPct;
      return 'Коли ми збираємо врожай, ферма з кожної гривні відкладає трохи, ' + k + ' ' + plural(k, ['копійку', 'копійки', 'копійок']) + ', у скарбничку 🐷. ' + esc(ownerName(st)) + ' теж відкладає зі своїх!\n\nЗ неї купуються призи за перегони: морозиво 🍦, відпустки 🏖.\nТобто приз — це наші спільні гроші, які отримує найстаранніший 🏆';
    } },
  ] },
  { title: '🌾 Робота на фермі', items: [
    { q: '⏰ Чому бот мені нагадує?', a: function () {
      return 'Рослини й хробаки ростуть певний час ⏳. Бот рахує хвилини і кличе, коли все готово 🔔\n\nХто перший натисне «✅ Зібрано!», той і отримає нагороду 🏃‍♀️💨';
    } },
    { q: '🎯 Що таке норма?', a: function (st, id) {
      const p = st.people[id], n = p ? p.norm : st.cfg.norm;
      return 'Це скільки гривень треба заробити за день. У тебе зараз — ' + b(n + ' грн') + (p ? ': це ' + p.share + '% від звичайного дня нашої ферми (' + farmMax(st.cfg) + ' грн). Більше землі — більша норма і більший заробіток 🏡' : '') + '.\n\nНеважливо, що росте: нарциси кожні 30 хвилин чи бандли раз на півтори години — рахуються гроші 💰\nВиконала норму — день вдався! 🎉 Бот ставить тобі 🔥, і стрік росте.\n\nЗаробила більше — +1 ' + GEM + ' за кожні ' + overStep(st.cfg) + ' грн понад норму (до ' + st.cfg.overMax + ' на день).';
    } },
    { q: '☀️ Що за щоденні справи вранці?', a: function (st) {
      return 'Маленькі справи на кожному персонажі:\n' + DAILY.join('\n') +
        '\n\nЗробила все на одному персонажі — +' + st.cfg.taskGems.daily + ' ' + GEM + '. А за автоферму — до +' + autoMaxUah(st.cfg) + ' грн за кожного персонажа (Завдання → 🐃). ' + esc(ownerName(st)) + ' підтвердить 👍';
    } },
    { q: '📣 Чому бот пише смішні повідомлення?', a: function (st) {
      return 'Якщо врожай готовий, а його ніхто не збирає ' + st.cfg.nagAfter + ' ' + plural(st.cfg.nagAfter, ['хвилину', 'хвилини', 'хвилин']) + ', бот починає кликати 📢😄\n\nНатисни «🙋 Я ТУТ! ЗАРАЗ ЗРОБЛЮ!», і він заспокоїться.';
    } },
    { q: '🧺 Чому іноді «Зібрати все»?', a: function () {
      return 'Коли грядки і компостери готові майже одночасно, бот чекає і кличе один раз 🧺\n\nТакий збір рахується як 2 у норму! ✌️';
    } },
    { q: '😴 Що робить «Пауза до завтра»?', a: function () {
      return 'Бот не кличе до ранку 🌙\n\nАле стрік від паузи не рятує: якщо норму не зроблено, допоможе лише ❄️ заморозка.';
    } },
  ] },
  { title: '📈 Статистика і досягнення', items: [
    { q: '🏅 Що таке досягнення?', a: function () {
      return 'Це значки за твої успіхи 🏅: перший урожай, стрік, перша сотня гривень, своя земля, перемога в перегонах…\n\nКоли отримуєш нове, бот хвалить тебе в чаті 🎉 Усі значки й скільки лишилось до наступного — у «🏅 Досягнення».\n\nЦе просто гордість, вони нічого не коштують і назавжди твої 😊';
    } },
    { q: '📈 Що показує статистика?', a: function () {
      return 'Таблицю, скільки кожен заробив у кожен день 📊\n\n🔥 — норму виконано\n💔 — пропущено\n❄️ — день врятувала заморозка\n🏆 — найкращий день';
    } },
  ] },
  { title: '🔥 Стрік і кристали', items: [
    { q: '🔥 Що таке стрік?', a: function () {
      return 'Це скільки днів поспіль ти виконуєш норму 🔥🔥🔥\n\nЩо довший стрік, то більше кристалів і то більше відкривається в магазині 🛒✨';
    } },
    { q: '💎 Як заробити кристали?', a: function (st) {
      const t = st.cfg.taskGems;
      return 'Є три способи:\n\n🔥 Норма щодня: 5 кристалів за перший день, потім 6, 7, 8, а з п\'ятого дня поспіль по 10!\n🚜 Заробіток понад норму: +1 за кожні ' + overStep(st.cfg) + ' грн (до ' + st.cfg.overMax + ' на день)\n📜 Завдання: ' +
        TASKS.map(function (x) { return x.label.charAt(0).toLowerCase() + x.label.slice(1) + ' (+' + t[x.id] + ')'; }).join(', ') +
        '.\nЗавдання можна робити скільки завгодно разів, хоч на кожному персонажі! Натисни кнопку, ' + esc(ownerName(st)) + ' підтвердить 👍';
    } },
    { q: '💎 Кристали — це гроші?', a: function () {
      return 'Ні! 🙅‍♀️ Гривні — це гроші, їх можна забрати.\n\nА кристали — це ферма-валюта для послуг: наприклад, щоб хтось помив за тебе посуд 🍽😄';
    } },
    { q: '💔 Що буде, якщо я пропущу день?', a: function () {
      return 'Стрік почнеться з нуля 😢\n\nАле не засмучуйся: завтра можна почати новий! 💪 А щоб не втрачати стрік, купи ❄️ заморозку.';
    } },
    { q: '❄️ Що таке заморозка?', a: function () {
      return 'Це рятувальний круг для стріку 🛟\n\nЯкщо день без норми, заморозка спрацює сама: стрік не зламається. Тільки кристалів за цей день не буде.';
    } },
    { q: '🛒 Чому в магазині деякі товари закриті?', a: function () {
      return 'Кожен новий день стріку відкриває щось круте 🔓\n\nЦифра зліва показує, з якого дня товар відкриється. Що там сховано, дізнаєшся, коли доростеш 😉';
    } },
    { q: '🎟 Як використати купон?', a: function (st) {
      return 'Відкрий 🎒 Інвентар і натисни «🎟 Використати».\n\nБот напише всім, і ' + esc(ownerName(st)) + ' вже не відкрутиться! 😄';
    } },
  ] },
  { title: '🏡 Наша земля', items: [
    { q: '🏡 Чия це земля?', a: function (st) {
      return 'Ту землю, яка вже є, ' + ownerVerb(st, 'купив', 'купила') + ' ' + esc(ownerName(st)) + ', і ферма почалась з неї 🏡\n\nКоли ти на ній збираєш, отримуєш зарплату за роботу 💪 А трохи (' + st.cfg.bankPct + ' копійок з гривні) іде в 🐷 скарбничку на призи.';
    } },
    { q: '🌱 Як стати власницею ділянки?', a: function () {
      return 'Коли ферма купує нову ділянку, бот пише «🏗 Ферма купує нову ділянку!» 📢\n\nТам можна вкласти свої гривні з балансу 💼 Наприклад, вклала 100 грн — частинка ділянки твоя! 🌱\n\nКупуємо, коли всі разом зберуть 100% ціни 🎯 Бот показує смужку: хто скільки вклав і скільки ще треба.';
    } },
    { q: '💸 Що таке пасивний дохід?', a: function (st) {
      const w = st.cfg.invWage;
      return 'Це гроші, які приходять, навіть коли ти відпочиваєш! ✨\n\nНаприклад: ' + esc(ownerName(st)) + ' ' + ownerVerb(st, 'зібрав', 'зібрала') + ' урожай з твоєї ділянки — і ти отримаєш ' + (w === 50 ? 'половину грошей' : (100 - w) + '% грошей') + '! 🤑\nА якщо збираєш сама, отримуєш усе: і зарплату за роботу, і частину як власниця 💪🌱\n\nЩовечора дохід з землі складається в 🏦 твого портфеля (🏡 Ферма → 💼 Інвестиції → 👤 Мій портфель) — дивись, як він росте! 🏦 Коли захочеш, натисни «💰 Забрати», і гроші підуть на баланс.';
    } },
    { q: '↩️ Чи можна забрати вкладені гроші назад?', a: function (st) {
      return 'Можна, але не одразу: через ' + SELL_AFTER + ' днів ' + esc(ownerName(st)) + ' викупить твою частку за ту саму ціну 🤝\n\nА все, що ділянка вже принесла, лишиться твоїм. Кнопка — на сторінці ділянки: 🏡 Ферма → 💼 Інвестиції.';
    } },
    { q: '😕 Чому сьогодні дохід менший?', a: function () {
      return 'Дохід залежить від того, скільки разів ми зібрали врожай і почім його купують у грі 📉📈\n\nЯкщо ніхто не збирав — ділянка нічого не принесла. А податок за землю (сертифікати) платити треба завжди 🧾\n\nТак і в справжньому бізнесі: бувають кращі й гірші дні.';
    } },
  ] },
  { title: '🏁 Перегони', items: [
    { q: '🏁 Що таке перегони?', a: function () {
      return 'Іноді бот несподівано оголошує змагання на кілька днів 🏁\n\nХто більше разів збере врожай, той переможе! 🥇';
    } },
    { q: '🎁 Що можна виграти?', a: function () {
      return 'Приз таємний до самого кінця 🤫\n\nЦе може бути морозиво 🍦, оплачувана відпустка 🏖 або гроші 💰 зі скарбнички.';
    } },
    { q: '🏖 Що таке оплачувана відпустка?', a: function () {
      return 'Один день, коли можна не працювати, а гроші все одно отримати, ніби виконала норму 😎\n\nНатисни в інвентарі «Хочу у відпустку», і бот тебе сьогодні не кличе.';
    } },
    { q: '🎒 Що лежить в інвентарі?', a: function () {
      return 'Усе твоє: кристали 💎, стрік 🔥, призи з перегонів 🎁, заморозки ❄️ і купони 🎟';
    } },
  ] },
  { title: '🐾 Улюбленець', items: [
    { q: '🐾 Як завести улюбленця?', a: function (st) {
      return 'У кущах біля ферми ховається хтось маленький 👀 Він довіряє лише дару!\n\n«👤 Я» → «🐾 Улюбленець»: дай відповідь на 3 питання про догляд за тваринками, потім перетворись у грі на дару — ' + esc(ownerName(st)) + ' підтвердить. І тоді побачиш, хто це, і дасиш ім\'я 🐕🐈';
    } },
    { q: '🍖 Навіщо годувати?', a: function (st) {
      const P = st.cfg.pet;
      return 'Тваринка голодніє: кожні ' + P.tickH + ' год ситість −' + P.decay + '%. Після кожного збору в дару вона набігається: −' + P.run + '%. Корм коштує ' + P.food + ' ' + GEM + ' (у 🛒 Магазині, у кристальний сезон — набір ' + P.packN + ' за ' + P.pack + ' ' + GEM + ') і дає +' + P.feed + '% ситості та +5 ⭐.\n\nГолодна тваринка не допомагає збирати (треба щонайменше ' + P.min + '%) і повільніше росте. Вона ніколи не втече — просто сумує 🥺';
    } },
    { q: '⭐ Як росте рівень?', a: function () {
      return 'Тваринка росте лише тоді, коли ти поруч у формі дару 🐾\n\nДосвід ⭐ дають:\n• збір хробаків/бандлів у дару, коли тваринка сита: +10\n• 🎓 навчання — перший такий збір за день: ще +10\n• корм: +5\n• прийнята знахідка: +5\n\nГрядки і збори без дару досвіду не дають. Перші рівні швидко, далі довше. 10-й рівень — приблизно за 2 тижні 🎓';
    } },
    { q: '🐾 Що таке Помічник?', a: function (st) {
      return 'З 3 рівня тваринка допомагає збирати! Коли збираєш хробаків чи бандли в дару, вона бігає поруч і знаходить те, що ти не помітила: це ' + b('справжні гроші') + ' на баланс.\n\n' +
        'Скільки: від 1% на 3 рівні до 7% на 9-му, і ще +1% за кожен вид одягу (голова, тіло, ніжки). Найбільше — ' + st.cfg.pet.cap + '%.\n\n' +
        'На грядках тваринці нецікаво 🌱 — вона любить бігати лише там, де хробаки. На персонажі без костюма дару вона вчиться й росте, але знахідок не приносить (там немає костюма дару).';
    } },
  ] },
];
// 🧠 Quiz (Telegram quiz poll in the group): a random question about how the farm works.
const QUIZ = [
  ['Звідки беруться справжні гроші за нашу ферму?', ['Їх друкує бот', 'Гравці купують у нас золото', 'Їх дарує гра'], 1, 'Ми продаємо врожай за золото, а {O} продає золото гравцям за гривні 💵'],
  ['Що таке стрік?', ['Скільки днів поспіль виконана норма', 'Скільки грошей на балансі', 'Назва ділянки'], 0, 'Стрік росте щодня, коли норма виконана 🔥'],
  ['Що врятує стрік, якщо день без норми?', ['Морозиво', 'Заморозка ❄️', 'Пауза до завтра'], 1, 'Заморозка спрацьовує сама. Пауза стрік не рятує!'],
  ['Кристали — це гроші?', ['Так, їх можна вивести', 'Ні, вони для послуг у магазині', 'Так, 1 кристал = 1 грн'], 1, 'Гроші — це гривні. Кристали купують послуги, наприклад помити посуд 🍽'],
  ['{O} {зібрав} урожай з твоєї ділянки. Що отримаєш ти?', ['Нічого', 'Свою частку грошей', 'Тільки кристали'], 1, 'Це пасивний дохід: земля працює на тебе, навіть коли ти відпочиваєш ✨'],
  ['Звідки беруться призи за перегони?', ['Зі скарбнички ферми 🐷', 'З нізвідки', 'Їх купує бот'], 0, 'З кожного збору трохи відкладається у скарбничку. {O} теж відкладає!'],
  ['Скільки кристалів за 5-й день стріку поспіль?', ['5', '8', '10'], 2, '1-й день 5, потім 6, 7, 8, а з 5-го дня по 10 💎'],
  ['Чи можна забрати вкладені в ділянку гроші?', ['Ніколи', 'Так, через 14 днів за ту саму ціну', 'Тільки половину'], 1, 'Через 14 днів {O} викупить частку за ту саму ціну, а зароблене лишиться твоїм 🤝'],
  ['Чому сьогодні ділянка могла принести менше?', ['Мало зборів або дешевший врожай', 'Бот зламався', 'Так буває тільки в іграх'], 0, 'Дохід залежить від роботи і цін. Так і в справжньому бізнесі 📉📈'],
  ['Що дає заробіток понад норму?', ['Нічого', 'Кристал за кожні 10 грн понад норму', 'Мінус гроші'], 1, 'Норма 50 грн, заробила 72 — це 22 грн понад норму: +2 💎 🚜'],
];
function sendQuiz(st) {
  const x = QUIZ[Math.floor(Math.random() * QUIZ.length)];
  const fill = function (t) { return t.replace(/\{O\}/g, ownerName(st)).replace(/\{зібрав\}/g, ownerVerb(st, 'зібрав', 'зібрала')); };
  dropK(st, 'quiz');
  keepK(st, 'quiz', tg('sendPoll', { chat_id: st.group, question: fill('🧠 ' + x[0]), options: x[1].map(function (t) { return { text: fill(t) }; }), type: 'quiz',
    correct_option_id: x[2], explanation: fill(x[3]), is_anonymous: false }));
}
function faqText() { return '❓ ' + b(MSG.faqText.pytannia) + MSG.faqText.nobery_temu; }
function faqKeyboard() {
  return { inline_keyboard: FAQ.map(function (sec, i) { return [button(sec.title, 'faq:s:' + i)]; }).concat([[button('🧠 Перевір себе: вікторина', 'quiz')]]) };
}
function faqSectionKeyboard(i) {
  return { inline_keyboard: FAQ[i].items.map(function (it, j) { return [button(it.q, 'faq:q:' + i + ':' + j)]; })
    .concat([[button('⬅️ Усі теми', 'faq:home')]]) };
}
function onFaq(st, user, parts, q, edit) {
  toast(q, '');
  if (parts[1] === 's' && FAQ[+parts[2]]) { edit('❓ ' + b(FAQ[+parts[2]].title), faqSectionKeyboard(+parts[2])); return; }
  const sec = FAQ[+parts[2]], it = sec && sec.items[+parts[3]];
  if (parts[1] === 'q' && it) {
    edit(b(it.q) + '\n\n' + it.a(st, String(user.id)), { inline_keyboard: [[button('⬅️ Інші питання', 'faq:s:' + parts[2]), button('🏠 Усі теми', 'faq:home')]] });
    return;
  }
  edit(faqText(), faqKeyboard());
}

// ================================================================ 🐾 PETS
// Each person can befriend a pet. The game link: the pet "helps" only when the person really harvests in Daru form on
// a character whose Daru costume gives Farming Gain (cfg.chars[].pct). A shy animal becomes yours after a quest:
// three questions about animal care, then turning into Daru in the game (the owner confirms in private).
// Satiety drops by cfg.pet.decay % every 3 hours; food costs crystals (a crystal sink: ~4 meals a day keep it ≥ min).
// Levels come from harvests with a fed pet, the daily norm, training (a harvest in Daru, once a day), meals, finds.
// From level 3 the 🐾 Helper skill works: after a composter/bundle harvest in Daru the pet "finds" pct % of that
// harvest's pay; pct = min(level % + clothes %, the character's costume %, cap). Seedbeds: no bonus (as in the game:
// the costume does not work on fields). Clothes: head / body / legs, +1 % each, unlocked at levels 4 / 5 / 7.
const PET_KINDS = { dog: { icon: '🐕', baby: 'цуценя', who: 'Цуценя' }, cat: { icon: '🐈', baby: 'кошеня', who: 'Кошеня' } };
const PET_XP = [0, 30, 70, 130, 210, 320, 460, 620, 800, 1000]; // total XP for levels 1..10
const PET_SLOTS = [
  { id: 'head', title: '🎩 Голова', lvl: 4, items: [['bow', '🎀', 'Бантик'], ['hat', '🎩', 'Капелюшок'], ['cap', '🧢', 'Кепка'], ['crown', '👑', 'Корона']] },
  { id: 'body', title: '🦺 Тіло', lvl: 5, items: [['sweater', '🧥', 'Светрик'], ['cape', '🦸', 'Плащ супергероя'], ['vest', '🦺', 'Жилетка']] },
  { id: 'legs', title: '🧦 Ніжки', lvl: 7, items: [['socks', '🧦', 'Шкарпетки'], ['boots', '👢', 'Чобітки'], ['sneakers', '👟', 'Кросівки']] },
];
const PET_QUIZ = [
  ['Що можна давати тваринці їсти?', ['🍫 Шоколад', '🍖 Її спеціальний корм', '🍬 Цукерки'], 1,
    'Шоколад і солодощі для собачок і котиків отруйні! Тільки їхній корм або м\'ясо 🍖'],
  ['Що тваринці потрібно щодня?', ['🧸 Нова іграшка', '🛁 Ванна', '💧 Свіжа вода й корм'], 2,
    'Вода й їжа — кожного дня. Іграшки й ванна — не обов\'язково щодня 🙂'],
  ['Тваринка злякалась. Що робити?', ['🤫 Говорити тихо й почекати', '📢 Голосно кликати', '🏃 Швиденько її впіймати'], 0,
    'Налякана тваринка тікає від шуму й погоні. Будь спокійною — і вона сама підійде 🐾'],
];
function petTickMs(st) { return (st.cfg.pet.tickH || 3) * 3600 * 1000; }
function petOf(st, id) { return (st.pets || {})[id]; }
function petOk(pet) { return pet && pet.stage === 'ok'; }
function pv(pet, m, f) { return pet && pet.female ? f : m; }
function petLevel(pet) { return pet.lvl || 1; } // levels come only from walks (paws), see PET2
function petLvlPct(l) { return l >= 3 ? Math.min(7, l - 2) : 0; }
function petSlotItem(slot, itemId) { return slot.items.filter(function (x) { return x[0] === itemId; })[0]; }
function petClothes(pet) { // slots with something bought and unlocked: +1 % each
  const l = petLevel(pet);
  return PET_SLOTS.filter(function (s) { return l >= s.lvl && ((pet.own || {})[s.id] || []).length; }).length;
}
function petPct(st, pet) { return Math.min(st.cfg.pet.cap, petLvlPct(petLevel(pet)) + petClothes(pet)); }
function charPct(st, ci) {
  if (st.cfg.pet.anyChar) return st.cfg.pet.cap; // for now: only Oleksa has a costume (14 %), pets give 1–10 %, so any harvest is covered
  const c = st.cfg.chars[ci]; return c ? Math.min(c.pct, st.cfg.pet.cap) : 0;
}
function petFace(pet) { // 🐕🎀🧥 Бусінка
  return PET_KINDS[pet.kind].icon + PET_SLOTS.map(function (s) { const it = petSlotItem(s, (pet.wear || {})[s.id]); return it ? it[1] : ''; }).join('');
}
function petName(pet) { return petFace(pet) + ' ' + b(pet.name); }
function petTick(st, pet, now) { // satiety goes down all the time: 30 a day on level 1, +2 a day per level (a bigger dog eats more)
  if (!petOk(pet)) return;
  const dt = now - (pet.fedAt || now); if (dt <= 0) return;
  pet.fed = Math.max(0, pet.fed - dt / 864e5 * petHungerDay(pet)); pet.fedAt = now;
  const id = Object.keys(st.pets || {}).filter(function (k) { return st.pets[k] === pet; })[0]; if (id) feederEat(st, id, pet, now); // 🥣 the auto-feeder
}
function petChar(st, id) { // the character a person usually harvests on: the first button
  const p = st.people[id], cs = st.cfg.chars;
  if (p && p.char !== undefined && cs[p.char]) return p.char;
  const own = cs.findIndex(function (c) { return p && c.name.toLowerCase().slice(0, 3) === String(p.name).toLowerCase().replace('марія', 'maria').slice(0, 3); });
  return own >= 0 ? own : 0;
}
// XP; a level-up is announced in the group (one message per person, the new one replaces the old)
function petXp(st, id, n) { return ''; } // old XP is gone: levels come from walks (PET2)
function petXpOld(st, id, n) {
  const pet = petOf(st, id);
  if (!petOk(pet) || !n) return '';
  const pb = ((st.boosts || {})[id] || {}).petxp; if (pb && pb.until > Date.now()) n = Math.round(n * 1.3); // 🐾 boost: +30%
  const before = petLevel(pet); pet.xp += n;
  const after = petLevel(pet);
  if (after > before && st.group) {
    const p = st.people[id], news = [];
    if (after >= 3 && before < 3) news.push('🐾 Відкрито навичку ' + b('Помічник') + ': тепер ' + pv(pet, 'він', 'вона') + ' допомагає збирати хробаків і бандли, коли ти в дару!');
    PET_SLOTS.forEach(function (s) { if (after >= s.lvl && before < s.lvl) news.push('👕 Відкрито одяг: ' + s.title + ' (+1% до Помічника)'); });
    if (after >= 3) news.push('🐾 Помічник тепер: +' + petPct(st, pet) + '%');
    sayK(st, 'petlvl:' + id, '🎉 ' + petName(pet) + ' (' + esc(p ? p.name : '') + '): ' + after + MSG.petXpOld.riven + (news.length ? '\n' + news.join('\n') : ''));
  }
  return ' +' + n + ' ⭐';
}
function petBar(v) { return ebar(Math.round(v / 10), levelColor(v, 100), 10); }
function petCard(st, id) {
  const pet = petOf(st, id), now = Date.now(), c = st.cfg;
  if (!pet || !petOk(pet)) return petQuestText(st, id);
  const v = petView(st, id, houseOf(st, id), now);
  return petName(pet) + ' · ' + b(v.lvl + ' рівень') +
    '\n🐾 ' + (v.need ? 'Лапки: ' + pbar(v.laps, v.need) + ' ' + v.laps + '/' + v.need + ' (до ' + (v.lvl + 1) + ' рівня)' : 'Найвищий рівень!') +
    '\n🚶 Прогулянки сьогодні: ' + v.walks + ' з ' + v.walksMax + ' · кожна +' + v.walkGems + ' ' + GEM + ' і +' + v.walkCare + ' 💛' +
    '\n🍖 Ситість: ' + petBar(v.fed) + ' ' + v.fed + '%' + (v.fed < v.min ? ' 🥺 нагодуй, щоб гуляти' : '') +
    '\n\nПрогулянка = зупинка 🗺️ маршруту дня: збери культуру з нього. Маршрут, одяг, годування — у 🧸 Домі застосунку.'
    + '';
}
function petKeyboard(st, id) {
  const pet = petOf(st, id);
  if (!petOk(pet)) return withBack(petQuestKeyboard(st, id), 'pet');
  return withBack({ inline_keyboard: [[button('🥫 Нагодувати · ' + (inv(st, id).food ? 'корм з інвентаря (' + inv(st, id).food + ')' : FOOD_GEMS + ' ' + GEM), 'pet:feed')],
    ] }, 'pet');
}
// ---- the quest «Довіра»
function petQuestText(st, id) {
  const pet = petOf(st, id) || { stage: 'new' }, p = st.people[id];
  if (pet.stage === 'new') return '🌿 ' + b(MSG.petQuestText.kvest_dovira) + MSG.petQuestText.n_nbilia_fermy +
    MSG.petQuestText.khtos_malenkyi_i;
  if (pet.stage === 'quiz') { const x = PET_QUIZ[pet.q]; return '🌿 ' + b(MSG.petQuestText.dohliad_za_tvarynkoiu) + MSG.petQuestText.pytannia + (pet.q + 1) + MSG.petQuestText.z + PET_QUIZ.length + '\n\n' + x[0]; }
  if (pet.stage === 'wait') return MSG.petQuestText.ocheniatka_trokhy_nablyzylys +
    MSG.petQuestText.ostannii_krok + b(MSG.petQuestText.peretvorys_u_hri) + MSG.petQuestText.peretvory + verb(p, MSG.petQuestText.vsia, MSG.petQuestText.las) + MSG.petQuestText.natysny_knopku_i + esc(ownerName(st)) + MSG.petQuestText.pidtverdyt;
  if (pet.stage === 'asked') return MSG.petQuestText.chekaiemo_poky + esc(ownerName(st)) + MSG.petQuestText.pidtverdyt_shcho_ty + verb(p, MSG.petQuestText.stav, MSG.petQuestText.stala) + MSG.petQuestText.daru;
  if (pet.stage === 'pick') return MSG.petQuestText.ty_teper_daru;
  if (pet.stage === 'sex') return MSG.petQuestText.malenke + PET_KINDS[pet.kind].baby + '! ' + PET_KINDS[pet.kind].icon + MSG.petQuestText.vono_obniukhalo_tvoiu;
  if (pet.stage === 'name') return PET_KINDS[pet.kind].icon + MSG.petQuestText.iak_nazvesh + pv(pet, MSG.petQuestText.ioho, MSG.petQuestText.ii) + MSG.petQuestText.nnapyshy_v_chat + b(MSG.petQuestText.n_im_ia) + MSG.petQuestText.napryklad_n_businka;
  return '';
}
function petQuestKeyboard(st, id) {
  const pet = petOf(st, id) || { stage: 'new' };
  if (pet.stage === 'new') return { inline_keyboard: [[button('👀 Підійти ближче', 'pet:start')]] };
  if (pet.stage === 'quiz') return { inline_keyboard: PET_QUIZ[pet.q][1].map(function (t, i) { return [button(t, 'pet:ans:' + i)]; }) };
  if (pet.stage === 'wait') return { inline_keyboard: [[button('🐾 Я ' + verb(st.people[id], 'став', 'стала') + ' дару!', 'pet:daru')]] };
  if (pet.stage === 'pick') return { inline_keyboard: [Object.keys(PET_KINDS).map(function (k) { return button(PET_KINDS[k].icon + ' ' + PET_KINDS[k].who, 'pet:kind:' + k); })] };
  if (pet.stage === 'sex') return { inline_keyboard: [[button('♂ Хлопчик', 'pet:sex:m'), button('♀ Дівчинка', 'pet:sex:f')]] };
  return { inline_keyboard: [] };
}
function petApprove(st, uid, yes) {
  const pet = petOf(st, uid);
  if (!pet || pet.stage !== 'asked') return false;
  pet.stage = yes ? 'pick' : 'wait';
  if (yes) sayTo(st, uid, petQuestText(st, uid), petQuestKeyboard(st, uid));
  else sayTo(st, uid, '🌿 ' + esc(ownerName(st)) + MSG.petApprove.shche_ne_bachyt, petQuestKeyboard(st, uid));
  return true;
}
// ---- 🗺️ «Маршрут дня» (3.12): every family member has their own random route of crops for the day.
// Each stop harvested (a Today card or the seedbed timer with that crop) = a walk with the pet: 🐾 +1, 🍖 −hunger,
// 💛 +3 (a rare stop also 💎 +1–2). The whole route = a chest: 🧩 + 💎 by level.
// 🦮 a leash (and the boots / the Christmas set) = one more walk from any crop off the route.
const ROUTE_TIERS = { s: ['azalea', 'narcissus', 'clover'], m: ['corn', 'mint', 'rosemary'], r: ['cactus', 'turmeric', 'chili'] };
const ROUTE_CHEST = [3, 3, 4, 5, 6, 7, 8, 9, 10, 12]; // 💎 in the chest by level
const ROUTE_ICON = { azalea: '🌺', narcissus: '🌼', clover: '🍀', corn: '🌽', mint: '🌿', rosemary: '🌱', cactus: '🌵', turmeric: '🫚', chili: '🌶️' };
function routeLen(l) { return l >= 7 ? { s: 2, m: 2, r: 1 } : l >= 3 ? { s: 2, m: 1, r: 1 } : { s: 1, m: 1, r: 1 }; }
// 🪱 «любить хробаків»: worms + bundles are the big stop; small/medium crops around it (3.12)
function routeLenW(l) { return l >= 7 ? { sm: 3, big: 2 } : l >= 3 ? { sm: 3, big: 1 } : { sm: 2, big: 1 }; }
const ROUTE_X = { worms: { label: 'Хробаки', min: 90 } }; // route stops that are not seedbed crops
const ROUTE_ICON_X = { worms: '🪱' };
function rcrop(c) { return CROPS[c] || ROUTE_X[c]; }
function ricon(c) { return ROUTE_ICON[c] || ROUTE_ICON_X[c] || ''; }
// what the pet likes: from the last 7 days — worms/bundles ≥ 40% of the harvests → 'plots'
function routePrefAuto(st, id, now) {
  let pl = 0, all = 0; for (let i = 1; i <= 7; i++) { const r = (st.stats['d:' + dayKey(now - i * 86400000, st.cfg)] || {})[id], k = r && r.k || {};
    Object.keys(k).forEach(function (x) { if (x === 'plots') pl += k[x]; if (x === 'plots' || x.indexOf('b_') === 0) all += k[x]; }); }
  return all && pl / all >= 0.4 ? 'plots' : 'beds';
}
function routePref(st, id, now) { return routePrefAuto(st, id, now); } // always automatic
// 🎡 7.12: the route is segments of steps, each ends with a fortune wheel. Steps by length: short (S), medium (M), long (L).
// [L,S] 🎡 [M,S] 🎡 [S|M] 🎡 [M|L] 🎡 [S|M] 🎡. The dog reaches +1 wheel every 2 levels; a 🦮 leash (and boots / the set) = +1 step beyond.
const ROUTE_SEGS = [['L', 'S'], ['M', 'S'], ['SM'], ['ML'], ['SM']];
const STEP_TIER = { S: 's', M: 'm', L: 'r' };
function routeWheelsFor(l) { return Math.min(ROUTE_SEGS.length, Math.ceil((l || 1) / 2)); }
function routeBase(l) { let n = 0; for (let i = 0; i < routeWheelsFor(l); i++) n += ROUTE_SEGS[i].length; return n; } // steps the dog walks by itself
function routeLevelFor(seg) { return seg * 2 + 1; } // the dog level that reaches this segment
function routeOf(st, id, now) {
  const pe = petOf(st, id); if (!petOk(pe)) return null;
  const day = dayKey(now, st.cfg); let r = pe.route;
  if (!r || r.day !== day || r.v !== 2) {
    if (r && r.wheels) r.wheels.forEach(function (w, i) { if (w.st === 'spun') wheelTake(st, id, r, i); }); // a prize left untaken yesterday
    const stops = []; // seeded by person + day: the same route on every read, even unsaved
    let h = 2166136261; String(id + ':' + day).split('').forEach(function (ch) { h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; });
    const rnd = function () { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return h / 4294967296; };
    const pref = routePref(st, id, now), used = {};
    const pick1 = function (tier) { let pool = tier === 'r' && pref === 'plots' ? ['worms'].concat(ROUTE_TIERS.r) : ROUTE_TIERS[tier];
      const free = pool.filter(function (c) { return !used[c]; }); if (free.length) pool = free;
      const c = tier === 'r' && pref === 'plots' && !used.worms ? 'worms' : pool[Math.floor(rnd() * pool.length)]; used[c] = 1; return c; };
    ROUTE_SEGS.forEach(function (seg, si) { seg.forEach(function (k) { const kk = k.length > 1 ? k.charAt(rnd() < 0.5 ? 0 : 1) : k, t = STEP_TIER[kk];
      const c = pick1(t); stops.push({ c: c, t: c === 'worms' ? 'r' : t, seg: si, done: 0, rw: 'care', g: t === 'r' ? 1 + (rnd() < 0.5 ? 1 : 0) : 0 }); }); });
    r = pe.route = { v: 2, day: day, pref: pref, stops: stops, wheels: ROUTE_SEGS.map(function () { return { st: 'lock' }; }), extra: 0 };
  }
  return r;
}
function routeAllow(st, id, pe) { const day = pe.route ? pe.route.day : ''; return routeBase(pe.lvl || 1) + routeExtraMax(pe) + leashN(st, id, day); } // steps open today
function routeMain(r) { return r.stops; }
function routeLeash(st, id, now) { const r = routeOf(st, id, now), pe = petOf(st, id), n = routeAllow(st, id, pe), s0 = r.stops[n - 1]; return s0 || r.stops[r.stops.length - 1]; } // the step a new leash opened
// a Today card's corner: 'todo' (a stop of my route: a walk), 'done' (✓), 'leash' (off the route, an extra walk left), '' (nothing)
function routeMark(st, id, crops, now) {
  const pe = petOf(st, id); if (!petOk(pe) || !pe.meals || !crops.length) return '';
  xSync(st, id); const r = routeOf(st, id, now), lim = routeAllow(st, id, pe), mine = r.stops.filter(function (s, i) { return i < lim && crops.indexOf(s.c) >= 0; });
  const open = mine.filter(function (s) { return !s.done; })[0];
  if (open) return { m: 'todo', rw: open.rw || '', g: open.g || 0, bonus: !!open.bonus };
  return mine.length ? 'done' : '';
}
function routeExtraMax(pe) { return petGear(pe).walk + ((pe.x || {}).set ? 1 : 0); } // 👟 boots / 🧣 the Christmas set: extra stops after the chest, every day
// which route crops a harvest covers: a Today card = that crop; the seedbeds = the crop(s) growing there; bundles = their crop
function routeCrops(st, kinds, crop, now) {
  if (crop) return [crop];
  let out = [];
  kinds.forEach(function (k) {
    if (k === 'beds') { const c = hcfg(st, 'beds', now).bedCrop; out = out.concat(c === 'mr' ? ['mint', 'rosemary'] : c === 'tc' ? ['cactus', 'turmeric'] : [c]); }
    if (k === 'plots') { out.push('worms'); if (farmCalc(st.cfg).bundles > 0) out.push(st.cfg.bundleCrop); }
  });
  return out;
}
// a harvest → a walk, if a crop is on today's route (or there is a 🦮 extra walk). Returns { ok, text } or null.
function routeWalk(st, id, crops, now) {
  const pe = petOf(st, id); if (!petOk(pe) || !pe.meals || !crops.length) return null;
  xSync(st, id); petTick(st, pe, now); const r = routeOf(st, id, now);
  const lim = routeAllow(st, id, pe), stop = r.stops.filter(function (s, i) { return i < lim && !s.done && crops.indexOf(s.c) >= 0; })[0];
  if (!stop) return null; // every walk is an open step of the route
  if (pe.fed < WALK_MIN) return { ok: false, text: '🥺 ' + esc(pe.name) + ' голодн' + pv(pe, 'ий', 'а') + ' (' + Math.round(pe.fed) + '%) і не ' + pv(pe, 'пішов', 'пішла') + ' гуляти — треба ' + WALK_MIN + '%. Нагодуй у 🧸 Домі, і наступний збір з маршруту буде прогулянкою' };
  stop.done = now;
  return petWalk(st, id, now, stop);
}
function petAfterHarvest(st, uid, crops, now) { const w = routeWalk(st, uid, crops, now); return w ? { text: w.text, kb: null, ok: w.ok } : null; }
// running around with you in Daru form makes the pet hungry
function petRun(st, pet) {
  const before = pet.fed; pet.fed = Math.max(0, pet.fed - st.cfg.pet.run);
  return before > pet.fed ? '🍖 ' + esc(pet.name) + ' ' + pv(pet, 'набігався', 'набігалась') + ': ситість −' + (before - pet.fed) + '% → ' + pet.fed + '%' + (pet.fed < st.cfg.pet.min ? ' 🥺 нагодуй!' : '') : '';
}
function petFeed(st, id, now) { return petFeedKind(st, id, 'food', now); } // 🥫 the Telegram button: food (inventory / 2 💎)
function petTake(st, user, treat, now) {
  const id = String(user.id), pet = petOf(st, id);
  if (!petOk(pet) || !pet.find) return { err: 'Знахідку вже забрано' };
  if (treat) { const why = petFeed(st, id, now); if (why && !/не голодн/.test(why)) return { err: why }; if (why) treat = false; } // full: no treat needed
  const f = pet.find; delete pet.find;
  const fg = TRUST_ON(st) ? money(f.uah * (st.cfg.gemPerUah || 1)) : 0; // 🏦 14.12: no more UAH balance — the find pays crystals (still counts for the norm)
  if (fg) { credit(st, user, 'pet', f.uah, now, false); inv(st, id).gems = money(inv(st, id).gems + fg); } else credit(st, user, 'pet', f.uah, now);
  pet.finds = (pet.finds || 0) + 1; pet.found = money((pet.found || 0) + f.uah);
  petXp(st, id, 5);
  const p = st.people[id];
  sayK(st, 'petfind', '🐾 ' + petName(pet) + ' (' + esc(p.name) + '): +' + (fg ? fg + ' ' + GEM : grn(f.uah)) + (treat ? ' 🍖' : ''));
  checkAch(st, id);
  return { text: '✅ +' + (fg ? fg + ' ' + GEM : grn(f.uah) + ' на баланс') + (treat ? '\n🍖 ' + esc(pet.name) + ' ' + pv(pet, 'задоволений', 'задоволена') + '! Ситість ' + pet.fed + '%' : '') + '\n⭐ +5 досвіду' };
}
function petWardrobe(st, id) {
  const pet = petOf(st, id), l = petLevel(pet), price = priceOf(st, { price: st.cfg.pet.cloth });
  const text = '👕 ' + b('Гардероб') + ': ' + petName(pet) + '\nКожен вид одягу (голова, тіло, ніжки) додає +1% до Помічника. Інші речі того ж виду — для краси й колекції 👗\n' +
    GEM + ' У тебе: ' + b(inv(st, id).gems) + ' · річ ' + price + ' ' + GEM + '\n\n' +
    PET_SLOTS.filter(function (s) { return l >= s.lvl; }).map(function (s) { return s.title + ': ' + s.items.map(function (it) { return it[1] + ' ' + it[2]; }).join(' · '); }).join('\n');
  const rows = [];
  PET_SLOTS.forEach(function (s) {
    if (l < s.lvl) { rows.push([lockedButton('🔒 ' + s.title + ' — з ' + s.lvl + ' рівня')]); return; }
    const own = (pet.own || {})[s.id] || [];
    rows.push(s.items.map(function (it) {
      const has = own.indexOf(it[0]) >= 0, on = (pet.wear || {})[s.id] === it[0];
      return button((on ? '✅ ' : '') + it[1] + (has ? '' : ' ' + price + GEM), 'pet:cl:' + s.id + ':' + it[0]);
    }));
  });
  rows.push([button('⬅️ ' + esc(pet.name), 'menu:pet')]);
  return { text: text, kb: { inline_keyboard: rows } };
}
function petCloth(st, id, slotId, itemId) {
  const pet = petOf(st, id), s = PET_SLOTS.filter(function (x) { return x.id === slotId; })[0], it = s && petSlotItem(s, itemId);
  if (!it) return 'Такої речі немає';
  if (petLevel(pet) < s.lvl) return '🔒 З ' + s.lvl + ' рівня';
  pet.own = pet.own || {}; pet.wear = pet.wear || {};
  const own = pet.own[s.id] = pet.own[s.id] || [];
  if (own.indexOf(itemId) < 0) {
    const x = inv(st, id), price = priceOf(st, { price: st.cfg.pet.cloth });
    if (x.gems < price) return 'Не вистачає ' + (price - x.gems) + ' ' + GEM;
    x.gems -= price; own.push(itemId);
    sayK(st, 'petcloth:' + id, MSG.petCloth.obnovka + petFace(pet) + ' ' + b(pet.name) + ' (' + esc(nameOf(st, id)) + MSG.petCloth.teper_maie + it[1] + ' ' + b(it[2]) + '!');
  }
  pet.wear[s.id] = itemId; // a bought or tapped item goes on
  checkAch(st, id);
  return '';
}
// ---- buttons: pet:<what>[:...]
function onPetButton(st, user, parts, q, edit, eph) {
  const id = String(user.id), now = Date.now(), what = parts[1], p = person(st, user);
  st.pets = st.pets || {};
  let pet = st.pets[id];
  const show = function (text, kb) { if (eph) edit(text, kb); else sayTo(st, id, text, kb, q); };
  const card = function () { show(petCard(st, id), petKeyboard(st, id)); };
  if (what === 'start') {
    if (pet && pet.stage !== 'new') { toast(q, ''); card(); return; }
    pet = st.pets[id] = { stage: 'quiz', q: 0 }; toast(q, '👀'); show(petQuestText(st, id), petQuestKeyboard(st, id)); return;
  }
  if (what === 'ans' && pet && pet.stage === 'quiz') {
    const x = PET_QUIZ[pet.q];
    if (+parts[2] !== x[2]) { toast(q, MSG.onPetButton.ne_zovsim); show('🤔 Не зовсім! ' + x[3] + '\n\n' + petQuestText(st, id), petQuestKeyboard(st, id)); return; }
    toast(q, MSG.onPetButton.pravylno);
    pet.q += 1;
    if (pet.q >= PET_QUIZ.length) { pet.stage = 'wait'; delete pet.q; }
    show('✅ ' + x[3] + '\n\n' + petQuestText(st, id), petQuestKeyboard(st, id)); return;
  }
  if (what === 'daru' && pet && pet.stage === 'wait') {
    pet.stage = 'asked';
    if (String(id) === String(st.owner)) { toast(q, '🐾'); pet.stage = 'pick'; show(petQuestText(st, id), petQuestKeyboard(st, id)); return; }
    toast(q, '⏳ ' + ownerName(st) + MSG.onPetButton.pidtverdyt);
    say(st.owner, '🐾 ' + esc(p.name) + ' ' + verb(p, MSG.onPetButton.kazhe_shcho_stav, MSG.onPetButton.kazhe_shcho_stala) + MSG.onPetButton.daru_kvest_dovira,
      { inline_keyboard: [[button('✅ Так, в дару', 'petok:' + id), button('❌ Ще ні', 'petno:' + id)]] });
    show(petQuestText(st, id), null); return;
  }
  if (what === 'kind' && pet && pet.stage === 'pick' && PET_KINDS[parts[2]]) { pet.kind = parts[2]; pet.stage = 'sex'; toast(q, PET_KINDS[pet.kind].icon); show(petQuestText(st, id), petQuestKeyboard(st, id)); return; }
  if (what === 'sex' && pet && pet.stage === 'sex') { pet.female = parts[2] === 'f'; pet.stage = 'name'; toast(q, ''); show(petQuestText(st, id), null); return; }
  if (!petOk(pet)) { toast(q, ''); show(petQuestText(st, id), petQuestKeyboard(st, id)); return; }
  if (what === 'rescue' || what === 'norescue') {
    const m = pet.miss; delete pet.miss;
    if (!m || now - m.at > 2 * 3600 * 1000) { toast(q, MSG.onPetButton.tse_vzhe_stare); card(); return; }
    if (what === 'norescue') { toast(q, ''); const r = petRun(st, pet); show('🐾 Добре, наступного разу 🙂' + (r ? '\n' + r : ''), withBack({ inline_keyboard: [[button('🐾 До улюбленця', 'menu:pet')]] }, 'pet')); return; }
    while (pet.fed < st.cfg.pet.min) { const why = petFeed(st, id, now); if (why) { toast(q, why.replace(/<[^>]+>/g, '')); pet.miss = m; return; } }
    const pct = Math.min(petPct(st, pet), charPct(st, m.ci)), uah = Math.max(0.01, money(m.base * pct / 100));
    pet.find = { uah: uah, pct: pct, base: m.base, at: now };
    toast(q, MSG.onPetButton.niam);
    show(petFace(pet) + ' ' + b(pet.name + ' ' + pv(pet, 'наївся', 'наїлась') + ' (' + pet.fed + '%) і ' + pv(pet, 'приніс', 'принесла') + ' знахідку!') +
      '\nЗнахідка: ' + grn(uah) + ' (' + pct + '% від збору ' + money(m.base) + ' грн)\n' + petRun(st, pet),
      { inline_keyboard: [[button('✅ Прийняти', 'pet:take')]] });
    return;
  }
  if (what === 'feed') { const why = petFeed(st, id, now); toast(q, why ? why.replace(/<[^>]+>/g, '') : MSG.onPetButton.niam_2 + st.cfg.pet.feed + MSG.onPetButton.sytosti_5); checkAch(st, id); card(); return; }
  if (what === 'wardrobe') { toast(q, ''); const v = petWardrobe(st, id); show(v.text, v.kb); return; }
  if (what === 'cl') { const why = petCloth(st, id, parts[2], parts[3]); toast(q, why || '👕'); const v = petWardrobe(st, id); show(v.text, v.kb); return; }
  if (what === 'dar' || what === 'nodar') {
    if (st.petAsk) delete st.petAsk[id]; toast(q, ''); show('Це вже старе питання 🙂 Тепер прогулянки — це 🗺️ Маршрут дня', null); return; // old buttons in the chat
  }
  if (what === 'take' || what === 'treat') { const r = petTake(st, user, what === 'treat', now); if (r.err) { toast(q, r.err.replace(/<[^>]+>/g, '')); return; } toast(q, '✅'); show(r.text, withBack({ inline_keyboard: [[button('🐾 До улюбленця', 'menu:pet')]] }, 'pet')); return; }
  toast(q, ''); card();
}
// /n <name> while the pet waits for a name. Returns true when handled.
function onPetName(st, msg, arg) {
  const id = String(msg.from.id), pet = petOf(st, id);
  if (!pet || pet.stage !== 'name') return false;
  const name = String(arg || '').trim().replace(/[<>]/g, '').slice(0, 20);
  if (!name) { sayTo(st, id, MSG.onPetName.napyshy_im_ia); return true; }
  tg('deleteMessage', { chat_id: st.group, message_id: msg.message_id });
  Object.assign(pet, { name: name, stage: 'ok', xp: 0, fed: 10, fedAt: Date.now(), own: {}, wear: {}, meals: 0, finds: 0, found: 0, since: dayKey(Date.now(), st.cfg) });
  const p = st.people[id];
  sayK(st, 'petnew:' + id, '🎉 ' + esc(p ? p.name : '') + ' ' + verb(p, MSG.onPetName.znaishov, MSG.onPetName.znaishla) + MSG.onPetName.druha + PET_KINDS[pet.kind].icon + ' ' + b(name) + '!\n' +
    MSG.onPetName.hoduvaty_vchyty_v + esc(name) + MSG.onPetName.dopomahatyme_zbyraty);
  sayTo(st, id, petHungryText(st, id), petKeyboard(st, id)); // found in the bushes, hungry: the first meal is the first thing to do
  checkAch(st, id);
  return true;
}
// never fed yet: the bot itself says the pet trusts you, but is hungry
function petHungryText(st, id) {
  const pet = petOf(st, id), p = st.people[id];
  return petName(pet) + MSG.petHungryText.tobi + pv(pet, MSG.petHungryText.doviryvsia, MSG.petHungryText.dovirylas) + '! ' + pv(pet, MSG.petHungryText.vin, MSG.petHungryText.vona) + ' ' + pv(pet, MSG.petHungryText.prytulyvsia, MSG.petHungryText.prytulylas) + MSG.petHungryText.do_tebe_i + (pet.kind === 'cat' ? pv(pet, MSG.petHungryText.niavknuv, MSG.petHungryText.niavknula) : pv(pet, MSG.petHungryText.zaskavchav, MSG.petHungryText.zaskavchala)) + '…\n\n' +
    '🥺 ' + pv(pet, MSG.petHungryText.vin, MSG.petHungryText.vona) + MSG.petHungryText.duzhe + pv(pet, MSG.petHungryText.holodnyi, MSG.petHungryText.holodna) + MSG.petHungryText.sytist + b(pet.fed + '%') + MSG.petHungryText.mabut_davno_nichoho + pv(pet, MSG.petHungryText.iv, MSG.petHungryText.ila) + MSG.petHungryText.v_tykh_kushchakh +
    MSG.petHungryText.nahodui + pv(pet, MSG.petHungryText.ioho, MSG.petHungryText.ii) + MSG.petHungryText.korm + priceOf(st, { price: st.cfg.pet.food }) + ' ' + GEM + ' (+' + st.cfg.pet.feed + MSG.petHungryText.sytosti_vid + st.cfg.pet.min + '% ' + esc(pet.name) + MSG.petHungryText.zmozhe_dopomahaty_tobi;
}
// a hint in the composter/bundle reminder: turn into Daru so the pets learn (or help)
function petRemLine(st) {
  return ''; // 3.12: walks are the route of the day now, no Daru
  if (!st.cfg.chars.some(function (c) { return c.daru; })) return '';
  const day = dayKey(Date.now(), st.cfg), ids = Object.keys(st.pets || {}).filter(function (id) { return petOk(st.pets[id]); });
  const who = function (list) { return list.map(function (id) { return petFace(st.pets[id]) + ' ' + esc(st.pets[id].name); }).join(', '); };
  const learn = ids.filter(function (id) { return st.pets[id].trainDay !== day; });
  // only the pet of whoever harvests learns or helps, so the line speaks to that person
  if (learn.length) return '\n🐾 Збираєш? Перетворись у дару — твій улюбленець повчиться (+10 ⭐). Ще не вчились сьогодні: ' + who(learn);
  const help = ids.filter(function (id) { return petLevel(st.pets[id]) >= 3; });
  if (help.length) return '\n🐾 Збираєш? Перетворись у дару — твій улюбленець допоможе знайти більше (' + who(help) + ')';
  return '';
}
// a short line for the morning: whose pet is hungry
function petMorningLine(st) {
  const now = Date.now(), hungry = Object.keys(st.pets || {}).filter(function (id) { const pet = st.pets[id]; petTick(st, pet, now); return petOk(pet) && pet.fed < st.cfg.pet.min; });
  return hungry.length ? '\n🥺 ' + hungry.map(function (id) { return esc(st.pets[id].name) + ' ' + Math.round(st.pets[id].fed) + '%'; }).join(', ') : '';
}
function petSettingsText(st) {
  const c = st.cfg, P = c.pet;
  return PAGES.pets + '\n' + (P.anyChar ? MSG.petSettingsText.zaraz_personazha_ne + P.cap + '%).\n' : '') + b(MSG.petSettingsText.personazhi) + MSG.petSettingsText.bonus_kostiuma_daru +
    c.chars.map(function (ch) { return '  ' + esc(ch.name) + ': ' + b(ch.pct + '%') + MSG.petSettingsText.vminnia_daru + (ch.daru ? '✅' : '❌'); }).join('\n') +
    '\n' + b(MSG.petSettingsText.khto_de_zazvychai) + MSG.petSettingsText.persha_knopka_v +
    Object.keys(st.people).map(function (id) { return '  ' + esc(st.people[id].name) + ' → ' + esc(c.chars[petChar(st, id)].name); }).join('\n') +
    MSG.petSettingsText.n_n_stelia + b(P.cap + '%') + MSG.petSettingsText.korm + b(P.food + ' ' + GEM) + MSG.petSettingsText.odiah + b(P.cloth + ' ' + GEM) + MSG.petSettingsText.za_rich +
    MSG.petSettingsText.n_korm + b(P.feed + '%') + MSG.petSettingsText.nabir_u_sezon + P.packN + MSG.petSettingsText.za + P.pack + ' ' + GEM + MSG.petSettingsText.n_holod + b(P.decay + '%') + MSG.petSettingsText.kozhni + P.tickH + MSG.petSettingsText.hod + Math.round(P.decay * 24 / P.tickH) + MSG.petSettingsText.na_den_pomichnyk + b(P.min + '%') + MSG.petSettingsText.sytosti_pislia_zboru + b(P.run + '%') +
    MSG.petSettingsText.nuliublentsi + (Object.keys(st.pets || {}).map(function (id) { const pet = st.pets[id]; return esc(nameOf(st, id)) + ' — ' + (petOk(pet) ? PET_KINDS[pet.kind].icon + ' ' + esc(pet.name) + ' ' + petLevel(pet) + MSG.petSettingsText.riv + pet.xp + ' ⭐)' : MSG.petSettingsText.kvest); }).join(', ') || MSG.petSettingsText.shche_nemaie);
}
function petSettingsKeyboard(st) {
  const c = st.cfg;
  return { inline_keyboard: c.chars.map(function (ch, i) {
    return [button('➖ ' + ch.name + ' ' + ch.pct + '%', 'set:charPct:' + i + ':-1'), button('➕', 'set:charPct:' + i + ':1'), button('дару ' + (ch.daru ? '✅' : '❌'), 'set:charDaru:' + i)];
  }).concat(Object.keys(st.people).map(function (id) { return [button('👤 ' + st.people[id].name + ' → ' + c.chars[petChar(st, id)].name, 'set:pchar:' + id)]; }), [
    [button('➖ стеля', 'set:petCap:-1'), button('➕ стеля', 'set:petCap:1')],
    [button('➖ корм', 'set:petFood:-1'), button('➕ корм', 'set:petFood:1')],
    [button('➖ одяг 5', 'set:petCloth:-5'), button('➕ одяг 5', 'set:petCloth:5')],
    [button('➖ голод', 'set:petDecay:-1'), button('➕ голод', 'set:petDecay:1')],
    [button('➖ годин між голодом', 'set:petTickH:-1'), button('➕ годин між голодом', 'set:petTickH:1')],
    [button('➖ ситість від корму 5%', 'set:petFeed:-5'), button('➕ ситість від корму 5%', 'set:petFeed:5')],
    [button('➖ поріг 5%', 'set:petMin:-5'), button('➕ поріг 5%', 'set:petMin:5')],
    [button('➖ біг у дару 5%', 'set:petRun:-5'), button('➕ біг у дару 5%', 'set:petRun:5')],
    [button('Питати персонажа (костюм): ' + (c.pet.anyChar ? '❌' : '✅'), 'set:petAny')]].concat(
    Object.keys(st.pets || {}).filter(function (id) { return petOk(st.pets[id]); }).map(function (id) { const pet = st.pets[id];
      return [button('⭐ ' + pet.name + ' −10', 'set:petXp:' + id + ':-10'), button('−50', 'set:petXp:' + id + ':-50'), button('−1 рівень', 'set:petLvl:' + id), button('+10', 'set:petXp:' + id + ':10')]; }), [
    [button('◂ Назад', 'set:page:main')]])) };
}
function applyPetSetting(st, parts) {
  const c = st.cfg, P = c.pet, what = parts[1], clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  if (what === 'charPct' && c.chars[parts[2]]) { c.chars[parts[2]].pct = clamp(c.chars[parts[2]].pct + +parts[3], 0, 50); return true; }
  if (what === 'charDaru' && c.chars[parts[2]]) { c.chars[parts[2]].daru = !c.chars[parts[2]].daru; return true; }
  if (what === 'pchar' && st.people[parts[2]]) { st.people[parts[2]].char = (petChar(st, parts[2]) + 1) % c.chars.length; return true; }
  if (what === 'petCap') { P.cap = clamp(P.cap + +parts[2], 1, 50); return true; }
  if (what === 'petFood') { P.food = clamp(P.food + +parts[2], 1, 50); return true; }
  if (what === 'petCloth') { P.cloth = clamp(P.cloth + +parts[2], 5, 200); return true; }
  if (what === 'petDecay') { P.decay = clamp(P.decay + +parts[2], 0, 50); return true; }
  if (what === 'petFeed') { P.feed = clamp(P.feed + +parts[2], 5, 100); return true; }
  if (what === 'petTickH') { P.tickH = clamp(P.tickH + +parts[2], 1, 24); return true; }
  if (what === 'petMin') { P.min = clamp(P.min + +parts[2], 0, 100); return true; }
  if (what === 'petXp' && petOk((st.pets || {})[parts[2]])) { const pet = st.pets[parts[2]]; pet.xp = Math.max(0, pet.xp + +parts[3]); return true; }
  if (what === 'petLvl' && petOk((st.pets || {})[parts[2]])) { const pet = st.pets[parts[2]], l = petLevel(pet); pet.xp = l > 1 ? PET_XP[l - 2] : 0; return true; } // to the start of the level below
  if (what === 'petAny') { P.anyChar = !P.anyChar; return true; }
  if (what === 'petRun') { P.run = clamp(P.run + +parts[2], 0, 100); return true; }
  return false;
}

// ---- the announcement: the owner sends the poster as a photo to the bot (private) or writes /news, then confirms
function petNewsText(st) {
  return '🐾 ' + b(MSG.petNewsText.khto_zh_khovaietsia) + MSG.petNewsText.n_nbilia_fermy +
    MSG.petNewsText.podruzhys_i_vin;
}
function newsPrompt(st) {
  return say(st.owner, MSG.newsPrompt.anons_uliublentsiv + (st.newsPhoto ? MSG.newsPrompt.z_kartynkoiu : MSG.newsPrompt.bez_kartynky_nadishlit) + MSG.newsPrompt.nadislaty_v_simeinyi,
    { inline_keyboard: [[button('📣 Надіслати анонс', 'news:pets')]] });
}
function postPetNews(st) {
  if (st.newsPhoto) { tg('sendPhoto', { chat_id: st.group, photo: st.newsPhoto, caption: petNewsText(st), parse_mode: 'HTML', reply_markup: { inline_keyboard: [[button('🐾 Подружитися', 'menu:pet')]] } }); return; }
  say(st.group, petNewsText(st), { inline_keyboard: [[button('🐾 Подружитися', 'menu:pet')]] });
}
// ---------------------------------------------------------------- settings (owner, private chat, buttons only)
// Telegram makes all buttons of a row equally wide, so values live in the message text and the buttons stay short:
// a main page with sections, and one page per section with two or three short buttons a row.
const PAGES = { shop: '🛒 Ціни в магазині', main: '⚙️ Налаштування', crop: '🌱 Що в грядках', norms: '👥 Люди: норми, стать, колір', plots: '🏡 Ділянки',
  timers: '⏰ Як часто нагадувати', nag: '📣 Кличі', other: '💰 Інше', race: '🏁 Перегони і банк', bundles: '📦 Що росте: бандли й компостери', gems: '💎 Завдання за кристали', invest: '💼 Інвестиції', season: '🎪 Сезони', pets: '🐾 Улюбленці й персонажі' };
function settingsText(st, page) {
  const c = st.cfg, t = st.timers, f = farmCalc(c);
  const next = function (k) { return t[k] ? MSG.settingsText.nastupne + whenText(t[k].due) : ''; };
  const every = function (manual, auto) { return dur(manual || auto) + (manual ? MSG.settingsText.vruchnu : MSG.settingsText.iak_roste); };
  const people = Object.keys(st.people);
  page = page || 'main';
  if (page === 'shop') return PAGES.shop + MSG.settingsText.u + GEM + MSG.settingsText.nmahazyn_sam_sortuie +
    SHOP.map(function (it) { const pr = (c.shopPrices || {})[it.id]; return it.icon + ' ' + esc(it.label) + ': ' + b((pr || it.price) + ' ' + GEM) + (pr && pr !== it.price ? MSG.settingsText.bulo + it.price + ')' : '') + (it.kid ? MSG.settingsText.lyshe_marii : ''); }).join('\n') +
    MSG.settingsText.n_korm + b(c.pet.food + ' ' + GEM) + MSG.settingsText.nabir_u_sezon + b(c.pet.packN + MSG.settingsText.za + c.pet.pack + ' ' + GEM);
  if (page === 'crop') return PAGES.crop + MSG.settingsText.nzaraz + bedCrop(c).label + MSG.settingsText.vyberit_kulturu;
  if (page === 'norms') return PAGES.norms + MSG.settingsText.netalonnyi_den_fermy + b(farmMax(c) + MSG.settingsText.hrn) + MSG.settingsText.etalon_hriadky_cactus +
    (people.map(function (id) { const p = st.people[id]; return '  ' + colorOf(st, id) + ' ' + esc(p.name) + ': ' + p.share + '% → ' + b(p.norm + MSG.settingsText.hrn) + MSG.settingsText.na_den + (p.female ? '♀' : '♂'); }).join('\n') || MSG.settingsText.shche_nikoho_nemaie) +
    MSG.settingsText.n_shchob_bot;
  if (page === 'plots') return PAGES.plots + MSG.settingsText.nasha_zasnovnytska_zemlia +
    Object.keys(PLOTS).map(function (k) { return '  ' + PLOTS[k].label + ': ' + b(c[k] + MSG.settingsText.sht); }).join('\n') +
    ((c.iplots || []).length ? MSG.settingsText.n_plius_investorski + Object.keys(PLOTS).map(function (k) {
      const n = c.iplots.filter(function (p) { return p.type === k; });
      return n.length ? '  ' + typeLabel(k) + ': ' + b(n.length + MSG.settingsText.sht) + ' (' + n.map(function (p) { return '«' + esc(p.name) + '»'; }).join(', ') + ')' : '';
    }).filter(Boolean).join('\n') + MSG.settingsText.n_razom_zemli + b(Object.keys(PLOTS).reduce(function (a, k) { return a + c[k]; }, 0) + c.iplots.length + MSG.settingsText.dilianok) : '') +
    MSG.settingsText.nmists_pid_kompostery + farmCalc(c).spots + MSG.settingsText.shcho_na_nykh +
    MSG.settingsText.nnahoroda_za_zbir + grn(KINDS.beds.reward(c)) + ', ' + plotType(c).label.toLowerCase() + ' ' + grn(KINDS.plots.reward(c)) + MSG.settingsText.pislia + c.bankPct + MSG.settingsText.u_bank;
  if (page === 'timers') return PAGES.timers + MSG.settingsText.n_hriadky_kozhni + every(c.bedTimer, bedCrop(c).min) + next('beds') +
    '\n  ' + plotType(c).icon + ' ' + plotType(c).label + MSG.settingsText.kozhni + every(c.plotTimer, plotType(c).min) + next('plots') +
    MSG.settingsText.n_razom_iakshcho + plotType(c).label.toLowerCase() + MSG.settingsText.hotovi_z_riznytseiu + b(c.together ? c.together + MSG.settingsText.khv : MSG.settingsText.t0_vymkneno) + MSG.settingsText.chekaiu_na_piznishe +
    MSG.settingsText.n_iak_roste;
  if (page === 'nag') return PAGES.nag + MSG.settingsText.n_iakshcho_nahaduvannia + (c.nagAfter ? b(c.nagAfter + MSG.settingsText.khv) + MSG.settingsText.klychu_kozhnu_khvylynu : b(MSG.settingsText.vymkneno)) +
    MSG.settingsText.n_hifok_i + (st.gifs || []).length + MSG.settingsText.shchob_dodaty_nadishlit;
  if (page === 'race') return raceSettingsText(st);
  if (page === 'invest') return investSettingsText(st);
  if (page === 'season') return seasonSettingsText(st);
  if (page === 'pets') return petSettingsText(st);
  if (page === 'gems') return PAGES.gems + MSG.settingsText.n_obmin_1 + GEM + ' = ' + b(c.gemUah + MSG.settingsText.hrn) + MSG.settingsText.za_zbir + b('+' + c.harvestGem + ' ' + GEM) + MSG.settingsText.kultura_1_hod + c.harvestGem / 2 + ')' + '\n' + TASKS.map(function (t) { return t.icon + ' ' + t.label + ': ' + b(c.taskGems[t.id] + ' ' + GEM); }).join('\n') +
    MSG.settingsText.n_n_krystaly + (people.map(function (id) { return esc(st.people[id].name) + ' ' + b(inv(st, id).gems); }).join(', ') || '—') + MSG.settingsText.knopky_vnyzu_tochno +
    MSG.settingsText.nzavdannia_mozhna_robyty + GEM + MSG.settingsText.za_kozhni + overStep(c) + MSG.settingsText.hrn_2 + c.overPct + MSG.settingsText.vid_etalonnoho_dnia + c.overMax + MSG.settingsText.na_den_2;
  if (page === 'bundles') {
    const f = farmCalc(c), B = bundleCrop(c);
    return PAGES.bundles +
      '\n🏡 ' + b(MSG.settingsText.na_nashykh_diliankakh) + ' (' + f.spots + MSG.settingsText.mists_bandl_zaimaie +
      MSG.settingsText.n_bandliv + B.label + ': ' + b(f.pbundles) + MSG.settingsText.komposteriv + b(f.comps) +
      '\n🌍 ' + b(MSG.settingsText.na_neitralnii_zemli) + ':' +
      MSG.settingsText.n_bandliv + B.label + ': ' + b(f.nbundles) + MSG.settingsText.komposteriv + b(f.neutral) + MSG.settingsText.u_serednomu_bo +
      MSG.settingsText.nrostut_bandly + B.label + ' ' + dur(B.min) + MSG.settingsText.kompostery + dur(COMPOSTER_MIN) + '.' +
      MSG.settingsText.nzbir_odyn_na + dur(plotType(c).min) + ').' +
      MSG.settingsText.n_1_bandl + bundleHarvest(c).gold.toFixed(2).replace('.', ',') + MSG.settingsText.g_1_komposter + composterHarvest().gold.toFixed(2).replace('.', ',') + 'g' +
      MSG.settingsText.niakyi_bandl_sadzhaiemo;
  }
  if (page === 'other') return PAGES.other + MSG.settingsText.n_kurs_1000g + c.uahPer1000 + MSG.settingsText.hrn_america + (c.uahPer1000Asia || c.uahPer1000) + MSG.settingsText.hrn_asia +
    MSG.settingsText.n_zaraz_ne + dur(c.snooze) + MSG.settingsText.n_nahaduiu_z + c.dayStart + MSG.settingsText.t00_do + c.dayEnd + MSG.settingsText.t00_den_i;
  return PAGES.main +
    MSG.settingsText.n_hriadky + bedCrop(c).label + MSG.settingsText.komposteriv_2 + (farmCalc(c).comps + farmCalc(c).neutral) + MSG.settingsText.bandliv + farmCalc(c).bundles + ' ' + bundleCrop(c).label +
    MSG.settingsText.n_za_zbir + grn(KINDS.beds.reward(c)) + ', ' + plotType(c).label.toLowerCase() + ' ' + grn(KINDS.plots.reward(c)) + MSG.settingsText.z_dilianok_i + c.taskGems.daily + ' ' + GEM + MSG.settingsText.za_personazha +
    MSG.settingsText.n_bank + grn(st.bank) + ', ' + c.bankPct + MSG.settingsText.z_kozhnoho_zboru + (c.races ? MSG.settingsText.uvimkneni : MSG.settingsText.vymkneni) +
    MSG.settingsText.n_normy + (people.map(function (id) { return esc(st.people[id].name) + ' ' + st.people[id].norm + MSG.settingsText.hrn; }).join(', ') || '—') +
    MSG.settingsText.n_dilianky + Object.keys(PLOTS).map(function (k) { return PLOTS[k].label.split(' ')[0] + ' — ' + c[k]; }).join(', ') + MSG.settingsText.neitralna + (c.neutral || 0) + MSG.settingsText.komposteriv_3 +
    MSG.settingsText.n_hriadky_kozhni_2 + every(c.bedTimer, bedCrop(c).min) + ', ' + plotType(c).label.toLowerCase() + MSG.settingsText.kozhni_2 + every(c.plotTimer, plotType(c).min) +
    MSG.settingsText.n_klychi + (c.nagAfter ? MSG.settingsText.cherez + c.nagAfter + MSG.settingsText.khv_movchannia : MSG.settingsText.vymkneno) +
    MSG.settingsText.n_nvyberit_shcho;
}
function settingsKeyboard(st, page) {
  const c = st.cfg, back = [button('◂ Назад', 'set:page:main')];
  const people = Object.keys(st.people);
  page = page || 'main';
  if (page === 'crop') return { inline_keyboard: Object.keys(CROPS).filter(function (k) { return !CROPS[k].one; }).map(function (k) {
    return [button((c.bedCrop === k ? '● ' : '') + CROPS[k].label + ' (' + dur(CROPS[k].min) + ')', 'set:bedCrop:' + k)];
  }).concat([back]) };
  if (page === 'norms') return { inline_keyboard: people.map(function (id) {
    const n = st.people[id].name;
    return [button('➖5% ' + n, 'set:norm:' + id + ':-1'), button('➕5% ' + n, 'set:norm:' + id + ':1'), button(st.people[id].female ? '♀' : '♂', 'set:gender:' + id), button(colorOf(st, id), 'set:color:' + id), button(st.people[id].noNorm ? '🙈' : '👁', 'set:noNorm:' + id)];
  }).concat([back]) };
  if (page === 'plots') return { inline_keyboard: Object.keys(PLOTS).map(function (k) {
    const n = PLOTS[k].label.split(' ')[0];
    return [button('➖ ' + n, 'set:' + k + ':-1'), button('➕ ' + n, 'set:' + k + ':1')];
  }).concat([back]) };
  if (page === 'timers') return { inline_keyboard: [
    [button('➖15 хв грядки', 'set:bedTimer:-15'), button('➕15 хв грядки', 'set:bedTimer:15')],
    [button('🔄 Грядки: як росте', 'set:bedTimer:0')],
    [button('➖15 хв ' + plotType(c).label.toLowerCase(), 'set:plotTimer:-15'), button('➕15 хв ' + plotType(c).label.toLowerCase(), 'set:plotTimer:15')],
    [button('🔄 ' + plotType(c).label + ': як росте', 'set:plotTimer:0')],
    [button('➖5 хв разом', 'set:together:-5'), button('➕5 хв разом', 'set:together:5')], back] };
  if (page === 'nag') return { inline_keyboard: [
    [button('➖1 хв', 'set:nagAfter:-1'), button('➕1 хв', 'set:nagAfter:1')],
    [button(c.nagAfter ? '🔕 Вимкнути кличі' : '🔔 Увімкнути (10 хв)', 'set:nagToggle')],
    (st.gifs || []).length ? [button('🗑 Очистити гіфки (' + st.gifs.length + ')', 'set:gifsClear')] : null, back].filter(Boolean) };
  if (page === 'bundles') return { inline_keyboard: [
    [button('🏡 ➖10 бандлів', 'set:bundles:-10'), button('🏡 ➕10 бандлів', 'set:bundles:10')],
    [button('🏡 ➖1 бандл', 'set:bundles:-1'), button('🏡 ➕1 бандл', 'set:bundles:1')],
    [button('🌍 ➖10 бандлів', 'set:nbundles:-10'), button('🌍 ➕10 бандлів', 'set:nbundles:10')],
    [button('🌍 ➖5 компостерів', 'set:neutral:-5'), button('🌍 ➕5 компостерів', 'set:neutral:5')]].concat(
    Object.keys(BUNDLES).map(function (k) { return [button((c.bundleCrop === k ? '● ' : '') + BUNDLES[k].label + ' (' + dur(BUNDLES[k].min) + ')', 'set:bundleCrop:' + k)]; }), [back]) };
  if (page === 'shop') return { inline_keyboard: SHOP.map(function (it) {
      const v = (c.shopPrices || {})[it.id] || it.price;
      return [button(it.icon + ' ' + v + ' ' + GEM, 'noop'), button('−5', 'set:sp:' + it.id + ':-5'), button('−1', 'set:sp:' + it.id + ':-1'), button('+1', 'set:sp:' + it.id + ':1'), button('+5', 'set:sp:' + it.id + ':5')];
    }).concat([
      [button('🍖 ' + c.pet.food + ' ' + GEM, 'noop'), button('−1', 'set:shopFood:-1'), button('+1', 'set:shopFood:1')],
      [button('🍖×' + c.pet.packN + ' за ' + c.pet.pack + ' ' + GEM, 'noop'), button('−1 ' + GEM, 'set:packPrice:-1'), button('+1 ' + GEM, 'set:packPrice:1'), button('−1 шт', 'set:packN:-1'), button('+1 шт', 'set:packN:1')],
      [button('📈 Повтор за тиждень: +' + c.shopRise + '%', 'noop'), button('−10', 'set:shopRise:-10'), button('+10', 'set:shopRise:10')],
      [button('↺ Ціни як були', 'set:spReset')], back]) };
  if (page === 'gems') return { inline_keyboard: [
    [button('💱 1 ' + GEM + ' = ' + c.gemUah + ' грн', 'noop'), button('−0.1', 'set:gemUah:-1'), button('+0.1', 'set:gemUah:1')],
    [button('🌾 За збір: ' + c.harvestGem + ' ' + GEM + ' (≤1 год: ' + c.harvestGem / 2 + ')', 'noop'), button('−1', 'set:harvestGem:-1'), button('+1', 'set:harvestGem:1')],
    [button('🏰 WoW 1-й раз: ' + c.wowFirst + ' ' + GEM, 'noop'), button('−5', 'set:wowFirst:-5'), button('+5', 'set:wowFirst:5')],
    [button('🔁 WoW повтор: ' + c.wowRepeat + ' ' + GEM, 'noop'), button('−5', 'set:wowRepeat:-5'), button('+5', 'set:wowRepeat:5')],
    [button('🐉 Данжі до ' + c.wowMaxLvl + ' рівня', 'noop'), button('−5', 'set:wowMaxLvl:-5'), button('+5', 'set:wowMaxLvl:5')]].concat(TASKS.map(function (t) {
    return [button(t.icon + ' ' + c.taskGems[t.id] + ' ' + GEM, 'noop'), button('−1', 'set:task:' + t.id + ':-1'), button('+1', 'set:task:' + t.id + ':1')];
  })).concat(people.map(function (id) { // each person's crystals: the label shows how many there are now
    return [button(st.people[id].name + ' ' + inv(st, id).gems + GEM, 'noop'), button('−10', 'set:gems:' + id + ':-10'), button('−1', 'set:gems:' + id + ':-1'), button('+1', 'set:gems:' + id + ':1'), button('+10', 'set:gems:' + id + ':10')]; }), [back]) };
  if (page === 'pets') return petSettingsKeyboard(st);
  if (page === 'invest') return { inline_keyboard: st.offers.map(function (o) {
      const n = st.offers.length > 1 ? ' «' + o.name + '»' : '';
      return [offerSum(o) >= o.price - 0.005 ? button('✅ Куплено' + n, 'ivdone:' + o.id) : lockedButton('✅ Куплено' + n + ' — після 100%'), button('❌ Скасувати' + (n || ' збір'), 'ivcancel:' + o.id)]; })
    .concat([[button('➖ 5% тому, хто зібрав', 'set:invWage:-5'), button('➕ 5% тому, хто зібрав', 'set:invWage:5')], back]) };
  if (page === 'season') {
    const race = st.race && st.race.active && !st.season;
    return { inline_keyboard: (st.season ? [[button('🏁 Завершити з підсумками', 'sn:stop')], [button('🗑 Скасувати без нагород', 'sn:kill')]]
      : race ? [[button('🗑 Скасувати перегони (без призів)', 'sn:kill')], [button('🏁 Завершити перегони з призами', 'sn:racefin')]]
      : [[button('🎪 Обрати сезон', 'sn:menu')]])
      .concat(seasonOn(st, 'early') ? [[button('➖ 🌅 раніше', 'set:earlyHour:-1'), button('➕ 🌅 пізніше', 'set:earlyHour:1')]] : [])
      .concat(st.seasonNext ? [[button('❌ Скасувати запланований сезон', 'sn:unplan')]] : [])
      .concat([[button('⬅️ Назад', 'set:page:main')]]) };
  }
  if (page === 'race') return { inline_keyboard: [
    [button('➖ банк 1%', 'set:bankPct:-1'), button('➕ банк 1%', 'set:bankPct:1')],
    st.splitAsk && Date.now() - st.splitAsk < 5 * 60000
      ? [button('✅ Так, розділити ' + money(st.bank) + ' грн', 'set:bankSplitOk'), button('✖️ Ні', 'set:bankSplitNo')]
      : [button('🎁 Розділити банк порівну (' + money(st.bank) + ' грн)', 'set:bankSplit')],
    [button('➖ морозиво 5', 'set:icePrice:-5'), button('➕ морозиво 5', 'set:icePrice:5')],
    [button('➖ 50 грн з банку', 'set:bank:-50'), button('➕ 50 грн у банк', 'set:bank:50')],
    [button('➖ перегони від', 'set:raceMin:-1'), button('➕ перегони від', 'set:raceMin:1')],
    [button('➖ перегони до', 'set:raceMax:-1'), button('➕ перегони до', 'set:raceMax:1')],
    [button('➖ відпочинок від', 'set:restMin:-1'), button('➕ відпочинок від', 'set:restMin:1')],
    [button('➖ відпочинок до', 'set:restMax:-1'), button('➕ відпочинок до', 'set:restMax:1')],
    [button(c.races ? '⏸ Вимкнути перегони' : '▶️ Увімкнути перегони', 'set:raceToggle'), button('🏁 Почати зараз', 'set:raceNow')], back] };
  if (page === 'other') return { inline_keyboard: [
    [button('➖ Курс', 'set:uahPer1000:-1'), button('➕ Курс', 'set:uahPer1000:1')],
    [button('➖ Курс Asia', 'set:uahPer1000Asia:-1'), button('➕ Курс Asia', 'set:uahPer1000Asia:1')],
    [button('➖5 хв «не можу»', 'set:snooze:-5'), button('➕5 хв «не можу»', 'set:snooze:5')],
    [button('➖ Початок', 'set:dayStart:-1'), button('➕ Початок', 'set:dayStart:1')],
    [button('➖ Кінець', 'set:dayEnd:-1'), button('➕ Кінець', 'set:dayEnd:1')], back] };
  return { inline_keyboard: [
    [button('🌱 ' + bedCrop(c).label, 'set:page:crop')],
    [button('📦 Що росте: бандли й компостери', 'set:page:bundles')],
    [button('🏡 Ділянки', 'set:page:plots'), button('👥 Люди', 'set:page:norms')],
    [button('⏰ Таймери', 'set:page:timers'), button('📣 Кличі', 'set:page:nag')],
    [button('🎪 Сезони', 'set:page:season'), button('🐾 Улюбленці', 'set:page:pets')],
    [button('🏁 Перегони і банк', 'set:page:race'), button('💎 Завдання', 'set:page:gems')],
    [button('💰 Інше', 'set:page:other')],
    [button('🛒 Ціни в магазині', 'set:page:shop')],
  ] };
}
// "set:<what>[:<id>]:<value>" from a settings page; returns the page to show next
function applySetting(st, parts) {
  const c = st.cfg, what = parts[1], clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  if (what === 'page') return PAGES[parts[2]] ? parts[2] : 'main';
  if (applyPetSetting(st, parts)) return 'pets';
  if (what === 'bedCrop' && CROPS[parts[2]]) { // a running seedbed timer is moved to the new crop's time (from the last harvest)
    const oldMin = (st.grownMin || {}).beds || KINDS.beds.cycle(c); c.bedCrop = parts[2]; const newMin = KINDS.beds.cycle(c);
    const g = (st.grown || {}).beds, t = st.timers.beds;
    if (g && g > Date.now() - newMin * 60000 && oldMin !== newMin) {
      const start = g - oldMin * 60000, ripe = start + newMin * 60000;
      st.grown.beds = ripe; st.grownMin = st.grownMin || {}; st.grownMin.beds = newMin;
      if (t && !(st.open || {}).beds) startTimerAt(st, 'beds', nextActive(Math.max(Date.now() + 60000, ripe), c));
    }
    return 'main';
  }
  if (what === 'bundleCrop' && BUNDLES[parts[2]]) { c.bundleCrop = parts[2]; return 'bundles'; }
  if (what === 'nbundles') { c.nbundles = clamp((c.nbundles || 0) + +parts[2], 0, 1000); return 'bundles'; }
  if (what === 'bundles') { c.bundles = clamp((c.bundles || 0) + +parts[2], 0, farmCalc(c).spots); return 'bundles'; }
  if (what === 'dailyReward') { c.dailyReward = clamp(c.dailyReward + +parts[2], 0, 500); return 'other'; }
  if (what === 'uahPer1000') { c.uahPer1000 = clamp(c.uahPer1000 + +parts[2], 1, 200); return 'other'; }
  if (what === 'uahPer1000Asia') { c.uahPer1000Asia = clamp((c.uahPer1000Asia || c.uahPer1000) + +parts[2], 1, 200); return 'other'; }
  if (what === 'snooze') { c.snooze = clamp(c.snooze + +parts[2], 5, 120); return 'other'; }
  if (what === 'dayStart') { c.dayStart = clamp(c.dayStart + +parts[2], 0, c.dayEnd - 1); if (st.group) scheduleDayEvents(st); return 'other'; }
  if (what === 'dayEnd') { c.dayEnd = clamp(c.dayEnd + +parts[2], c.dayStart + 1, 24); if (st.group) scheduleDayEvents(st); return 'other'; }
  if (what === 'bedTimer' || what === 'plotTimer') {
    const auto = what === 'bedTimer' ? bedCrop(c).min : plotType(c).min;
    c[what] = +parts[2] === 0 ? 0 : clamp((c[what] || auto) + +parts[2], 15, 24 * 60);
    return 'timers';
  }
  if (what === 'neutral') { c.neutral = clamp((c.neutral || 0) + +parts[2], 0, 500); return 'bundles'; }
  if (PLOTS[what]) { c[what] = clamp(c[what] + +parts[2], 0, 200); return 'plots'; }
  if (what === 'together') { c.together = clamp(c.together + +parts[2], 0, 120); return 'timers'; }
  if (what === 'nagAfter') { c.nagAfter = clamp(c.nagAfter + +parts[2], 0, 60); return 'nag'; }
  if (what === 'nagToggle') { c.nagAfter = c.nagAfter ? 0 : 10; return 'nag'; }
  if (what === 'gifsClear') { st.gifs = []; return 'nag'; }
  if (what === 'task' && c.taskGems[parts[2]] !== undefined) { c.taskGems[parts[2]] = clamp(c.taskGems[parts[2]] + +parts[3], 0, 100); return 'gems'; }
  if (what === 'earlyHour') { c.earlyHour = clamp(c.earlyHour + +parts[2], c.dayStart + 1, c.dayEnd); return 'season'; }
  if (what === 'invWage') { c.invWage = clamp(c.invWage + +parts[2], 0, 100); return 'invest'; }
  if (what === 'bankPct') { c.bankPct = clamp(c.bankPct + +parts[2], 0, 40); return 'race'; }
  if (what === 'sp') { const it = shopItem(parts[2]); if (!it) return 'shop'; c.shopPrices = c.shopPrices || {}; c.shopPrices[it.id] = clamp((c.shopPrices[it.id] || it.price) + +parts[3], 1, 999); if (c.shopPrices[it.id] === it.price) delete c.shopPrices[it.id]; return 'shop'; }
  if (what === 'shopDaily') { c.shopDaily = clamp(c.shopDaily + +parts[2], 1, 20); return 'shop'; }
  if (what === 'shopRise') { c.shopRise = clamp(c.shopRise + +parts[2], 0, 200); return 'shop'; }
  if (what === 'spReset') { c.shopPrices = {}; return 'shop'; }
  if (what === 'shopFood') { c.pet.food = clamp(c.pet.food + +parts[2], 1, 50); return 'shop'; }
  if (what === 'packPrice') { c.pet.pack = clamp(c.pet.pack + +parts[2], 1, 999); return 'shop'; }
  if (what === 'packN') { c.pet.packN = clamp(c.pet.packN + +parts[2], 1, 99); return 'shop'; }
  if (what === 'bankSplit') { st.splitAsk = Date.now(); return 'race'; }
  if (what === 'bankSplitNo') { delete st.splitAsk; return 'race'; }
  if (what === 'bankSplitOk') { delete st.splitAsk; splitBank(st); return 'race'; }
  if (what === 'gemUah') { c.gemUah = Math.round(clamp(c.gemUah * 10 + +parts[2], 1, 50)) / 10; return 'gems'; }
  if (what === 'wowMaxLvl') { c.wowMaxLvl = clamp(c.wowMaxLvl + +parts[2], 15, 60); return 'gems'; }
  if (what === 'wowFirst' || what === 'wowRepeat') { c[what] = clamp(c[what] + +parts[2], 0, 500); return 'gems'; }
  if (what === 'harvestGem') { c.harvestGem = clamp(c.harvestGem + +parts[2], 0, 10); return 'gems'; }
  if (what === 'icePrice') { c.icePrice = clamp(c.icePrice + +parts[2], 5, 200); return 'race'; }
  if (what === 'bank') { const was = st.bank; st.bank = money(Math.max(0, st.bank + +parts[2])); led(st, 'adm', 'bank', st.bank - was, 'adm'); return 'race'; }
  if (what === 'raceToggle') { c.races = !c.races; if (c.races && !st.raceNext) st.raceNext = addDays(dayKey(Date.now(), c), Math.max(1, rnd(c.restMin, c.restMax))); return 'race'; }
  if (what === 'raceMin') { c.raceMin = clamp(c.raceMin + +parts[2], 1, c.raceMax); return 'race'; }
  if (what === 'raceMax') { c.raceMax = clamp(c.raceMax + +parts[2], c.raceMin, 14); return 'race'; }
  if (what === 'restMin') { c.restMin = clamp(c.restMin + +parts[2], 0, c.restMax); return 'race'; }
  if (what === 'restMax') { c.restMax = clamp(c.restMax + +parts[2], c.restMin, 14); return 'race'; }
  if (what === 'raceNow') { if (st.group && !(st.race && st.race.active)) startRace(st, Date.now()); return 'race'; }
  if (what === 'norm' && st.people[parts[2]]) { const p = st.people[parts[2]]; p.share = clamp(p.share + 5 * +parts[3], 0, 100); p.norm = normFor(c, p.share); return 'norms'; }
  if (what === 'gems' && st.people[parts[2]]) { const x = inv(st, parts[2]); x.gems = Math.max(0, x.gems + +parts[3]); return 'gems'; }
  if (what === 'noNorm' && st.people[parts[2]]) { st.people[parts[2]].noNorm = !st.people[parts[2]].noNorm; return 'norms'; } // 👁 shown in the reminders' norm lines or not
  if (what === 'gender' && st.people[parts[2]]) { st.people[parts[2]].female = !st.people[parts[2]].female; return 'norms'; }
  if (what === 'color' && st.people[parts[2]]) { const cur = colorOf(st, parts[2]); st.people[parts[2]].color = COLORS[(COLORS.indexOf(cur) + 1) % COLORS.length]; refreshOffer(st); return 'norms'; }
  return 'main';
}

// 💱 Crystals -> UAH at cfg.gemUah (part of the crystal tasks is real gold in the game)
// 💱 3.12: no direct exchange with the bot. People trade 💎 among themselves; the hint: the recommended rate
// = the farm's real income in UAH ÷ all crystals that appeared, over the last 14 days.
function gemRec(st) {
  const day = dayKey(Date.now(), st.cfg); let uah = 0, gems = 0;
  for (let i = 1; i <= 14; i++) { const d = addDays(day, -i), b = st.stats['d:' + d] || {}, L = (st.dayLog || {})[d]; if (!L) continue; // only days where crystals were counted
    Object.keys(b).forEach(function (u) { const r = b[u] || {}; uah += r.g !== undefined ? r.g : r.uah || 0; });
    Object.keys(L).forEach(function (u) { gems += L[u].gin || 0; }); }
  return gems > 0 && uah > 0 ? { uah: money(uah / gems), per: money(gems / uah), days: 14 } : null;
}
function gxView(st, id) {
  const r = gemRec(st);
  return { text: '💱 ' + b('Обміну з ботом більше немає') + '\nКристали міняй з іншими в 🔁 Торгівлі — ви самі домовляєтесь про ціну.' + (r ? '\n\n💡 Рекомендована ціна: ' + b('1 ' + GEM + ' ≈ ' + r.uah + ' грн') + '\n(заробіток ферми ÷ усі нові ' + GEM + ' за ' + r.days + ' днів)' : ''),
    kb: { inline_keyboard: [[button('⬅️ 🎒 Інвентар', 'menu:inv')]] } };
}
function gemExchange(st, user, what, q, edit, eph) {
  const id = String(user.id), x = inv(st, id), p = person(st, user);
  const show = function (v) { if (eph) edit(v.text, v.kb); else sayTo(st, id, v.text, v.kb, q, 'inv'); };
  if (eph === true) { q.out.push('Обміну з ботом немає — міняйся в 🔁 Торгівлі'); return; }
  toast(q, ''); show(gxView(st, id)); return;
  const n = what === 'all' ? x.gems : Math.floor(+what);
  if (!(n > 0) || n > x.gems) { toast(q, MSG.gemExchange.stilky_krystaliv_nemaie); show(gxView(st, id)); return; }
  const uah = money(n * st.cfg.gemUah);
  x.gems -= n; st.balance[id] = money((st.balance[id] || 0) + uah);
  toast(q, '💱 ' + n + ' ' + GEM + ' → +' + uah + MSG.gemExchange.hrn);
  sayK(st, 'gx', '💱 ' + esc(p.name) + ' ' + verb(p, MSG.gemExchange.obminiav, MSG.gemExchange.obminiala) + ' ' + n + ' ' + GEM + MSG.gemExchange.na + grn(uah));
  show(gxView(st, id));
}
// 🎁 The whole bank, split equally between everyone, onto their balances
function splitBank(st) {
  const ids = Object.keys(st.people), each = ids.length ? Math.floor(st.bank / ids.length * 100) / 100 : 0;
  if (!(each > 0)) return;
  ids.forEach(function (id) { st.balance[id] = money((st.balance[id] || 0) + each); led(st, 'bank', 'bal:' + id, each, 'split'); });
  st.bank = money(st.bank - each * ids.length);
  sayK(st, 'banksplit', '🎁 ' + b(MSG.splitBank.bank_fermy_rozdileno) + MSG.splitBank.nkozhnomu_na_balans + grn(each) + '\n' + ids.map(function (id) { return colorOf(st, id) + ' ' + esc(nameOf(st, id)); }).join(' · ') + ' 💰');
}

// ================================================================ 📱 MINI APP
// A web page (GitHub Pages) that opens inside Telegram. It POSTs {initData, action, args} to this web app with ?app=1;
// initData is signed by Telegram with the bot token, so a person can only see and spend their own things.
function appUser(initData) {
  const kv = {};
  String(initData || '').split('&').forEach(function (pair) {
    const i = pair.indexOf('='); if (i < 0) return;
    kv[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, '%20'));
  });
  if (!kv.hash || !kv.user) return null;
  const check = Object.keys(kv).filter(function (k) { return k !== 'hash'; }).sort().map(function (k) { return k + '=' + kv[k]; }).join('\n');
  const bytes = function (t) { return Utilities.newBlob(t).getBytes(); };
  const secret = Utilities.computeHmacSha256Signature(bytes(props().getProperty('BOT_TOKEN')), bytes('WebAppData'));
  const sig = Utilities.computeHmacSha256Signature(bytes(check), secret).map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
  if (sig !== kv.hash) return null;
  if (Date.now() / 1000 - (+kv.auth_date || 0) > 7 * 86400) return null; // an old link: reopen the app
  try { return JSON.parse(kv.user); } catch (err) { return null; }
}
function appJson(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function appApi(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}'); let user = appUser(body.initData);
    if (!user) return appJson({ error: 'auth', msg: 'Не вдалося перевірити вхід. Відкрий застосунок ще раз з Telegram.' });
    SANDBOX = false;
    if (body.beta) { const real = JSON.parse(readState() || '{}'); if (String(user.id) !== String(real.owner)) return appJson({ error: 'beta', msg: 'Бета поки лише для власника ферми' }); SANDBOX = true; if (body.as && /^\d+$/.test(String(body.as))) user = Object.assign({}, user, { id: +body.as }); } // 🧪 the owner tries the beta as Марія or Таня
    return appJson(withLock(function () { TG_Q = []; try { return appRun(); } finally { try { tgFlush(); } catch (e) { console.error(e); } TG_Q = null; }
      function appRun() {
      const st = loadState(), id = String(user.id);
      if (!st.people[id]) return { error: 'member', msg: 'Тебе ще немає на фермі. Натисни ▶️ Почати день у групі.' };
      const q = { app: true, out: [] }, noop = function () {}, a = body.args || {}, now = Date.now();
      // 🔁 a repeated request (the app did not get the answer and sent the same one again) is not done twice
      const rid = body.rid && body.action !== 'state' ? 'rid:' + id + ':' + String(body.rid).slice(0, 40) : null, RC = rid ? CacheService.getScriptCache() : null;
      if (rid) { const done = RC.get(rid); if (done !== null) return { ok: true, toast: done, again: true, state: appState(st, id) }; }
      st.seen = st.seen || {}; if (now - (st.seen[id] || 0) > 600000) { st.seen[id] = now; if (body.action === 'state') saveState(st); } // 👀 last time in the app (saved at most every 10 min)
      HSNAP = histPick(st); ACT = /^(state|history|undo|game)$/.test(body.action) ? null : { uid: id, req: now + ':' + id, label: actLabel(st, body.action, a) }; LED_GL = gemLabel(body.action, a);
      if (body.action === 'money') { if (String(id) !== String(st.owner)) return { error: 'owner', msg: 'Лише для власника ферми' };
        const L = ledOf(st), days = Object.keys(L.days).sort().reverse(), day = days.indexOf(String(a.day)) >= 0 ? String(a.day) : days[0] || dayKey(Date.now(), st.cfg), PR = ledPlanRows(st);
        return { ok: true, res: { days: days, r: ledReport(st, day), plan: PR.rows.map(function (r) { return { k: r[0], name: r[1], gold: r[2], d: Math.round(r[3] / 100) * 100, nw: !!r[4] }; }), first: PR.first, at: PR.at, T: PR.T,
          names: Object.keys(st.people).reduce(function (o, u) { o[u] = nameOf(st, u); return o; }, {}) } }; }
      if (body.action === 'history') return String(id) === String(st.owner) ? { ok: true, res: appHistory(st) } : { error: 'owner', msg: 'Лише для власника ферми' };
      if (body.action === 'undo') { LED_WHY = '↩️ Скасування';
        if (String(id) !== String(st.owner)) return { error: 'owner', msg: 'Лише для власника ферми' };
        const e = histUndo(st, a.id); saveState(st);
        return { ok: true, toast: e ? '↩️ Скасовано: ' + e.label : 'Уже скасовано', res: appHistory(st), state: appState(st, id) };
      }
      if (body.action === 'harvCur') { st.people[id].harvGem = !!(a.gem === true || a.gem === 'true'); saveState(st); return { ok: true, toast: st.people[id].harvGem ? '💎 Збір тепер платить кристалами' : '₴ Збір тепер платить гривнями', state: appState(st, id) }; }
      if (body.action === 'houseLive') { const hu = a && a.uid ? String(a.uid) : id; if (!houseOn() || !st.people[hu]) return { ok: true, res: { guests: [] } }; const r = houseLive(st, hu); if (hu !== id) { r.guests = r.guests.filter(function (g) { return g.id !== id; }); delete r.chg; } return { ok: true, res: r }; } // at my place, or the other guests where I am visiting
      if (body.action === 'buyPreview') return { ok: true, res: appBuyPreview(st, id, String(a.oid)) };
      if (body.action === 'refPreview') return { ok: true, res: appRef(st, id, a && Object.keys(a).length ? a : null) }; // nothing saved, no full state
      let changed = true;
      if (body.action === 'buy') buy(st, user, String(a.item), id, q, noop);
      else if (body.action === 'goodsAdd' || body.action === 'goodsBuy') goodsOp(st, id, body.action, a, q);
      else if (body.action === 'goodsSet') { if (String(id) !== String(st.owner)) q.out.push('Лише для тата'); else { st.goods = st.goods || {}; let c = 0; // 🧺 the owner's stock, saved in one go
        Object.keys(a.set || {}).forEach(function (k) { if (!goodsItem(st, k)) return; const v = Math.max(0, Math.round(+a.set[k] || 0)); if (v) st.goods[k] = v; else delete st.goods[k]; c++; }); q.out.push('💾 Запаси збережено (' + c + ')'); } }
      else if (body.action === 'candyImg') { q.res = { img: candyImg(st, String(a.id)) }; }
      else if (body.action === 'treats') treatBuy(st, user, a.cart, q);
      else if (body.action === 'treatStock') { if (String(id) === String(st.owner)) { st.treatStock = st.treatStock || {}; const k = String(a.id); if (st.treatStock[k]) delete st.treatStock[k]; else st.treatStock[k] = 1; q.out.push(st.treatStock[k] ? '✅ В наявності' : '🕐 Немає вдома'); } } // 🍬 what is really at home (7.12)
      else if (body.action === 'food') buyFood(st, user, a.pack ? 'pack' : 'one', q, noop);
      else if (body.action === 'gemx' && TRUST_ON(st)) q.out.push('💎 Кристали тепер не міняються на гривні');
      else if (body.action === 'gemx') gemExchange(st, user, String(a.n), q, noop, true);
      else if (body.action === 'refund') refundCoupon(st, user, String(a.item), q);
      else if (body.action === 'use') { const cr = useCoupon(st, user, String(a.item), q); if (cr === 'burn') q.out.push('🛡 Фух, не сьогодні… Купон згорів 🔥'); else if (cr) q.out.push('🎟 Купон використано! Дивись у групі'); }
      else if (body.action === 'feed') { const pet = petOf(st, id); if (!petOk(pet)) q.out.push('Улюбленця ще немає'); else { const why = petFeed(st, id, now); q.out.push(why ? why.replace(/<[^>]+>/g, '') : '🍖 Ням! +' + st.cfg.pet.feed + '% ситості'); } }
      else if (body.action === 'harvest') appHarvest(st, user, String(a.kind), a.crop ? String(a.crop) : '', q, now, !!a.daru);
      else if (body.action === 'task') { const t = taskDef(String(a.id)); if (!t) q.out.push('Такого завдання немає'); else doTask(st, user, String(a.id), id, q, noop, a); }
      else if (body.action === 'item') { // 🎒 use something from the inventory
        const w = String(a.what || '');
        if (w === 'prize') { q.message = { text: '' }; openPrizes(st, user, q, '', noop); }
        else if (/^(ice|vac|cash|cpn_[\w-]+)$/.test(w)) useItem(st, user, w, id, q, noop);
        else q.out.push('Такого предмета немає');
      }
      else if (body.action === 'look') appLook(st, id, a, q);
      else if (body.action === 'chars') appChars(st, id, a, q);
      else if (body.action === 'ctask') appCtask(st, id, a, q);
      else if (body.action === 'trust') { if (TRUST_ON(st)) appTrust(st, id, a, q); else q.out.push('Фонд ще в беті'); }
      else if (body.action === 'tr') appTrade(st, user, a, q);
      else if (body.action === 'game') appGame(st, id, a, q);
      else if (body.action === 'refSave') {
        if (String(id) !== String(st.owner)) q.out.push('Змінювати може лише власник ферми');
        else { st.cfg.ref = Object.assign({}, REF_DEF, st.cfg.ref || {}, { bedRuns: REF.bedRuns, plotRuns: REF.plotRuns }, refPick(a)); REF_OVR = st.cfg.ref;
          Object.keys(st.people).forEach(function (u) { const p = st.people[u]; p.norm = normFor(st.cfg, p.share || 0); });
          q.out.push('📐 Еталон збережено · норми перераховано'); q.res = appRef(st, id); }
      }
      else if (body.action === 'offerBought') {
        const o = offerById(st, String(a.oid));
        if (String(id) !== String(st.owner)) q.out.push('Підтверджує лише власник ферми');
        else if (!o) q.out.push('Цей збір уже закрито');
        else if (offerSum(o) < o.price - 0.005) q.out.push('Ще не зібрано 100%');
        else { closeOffer(st, o, true); q.out.push('🎉 «' + o.name + '» куплена! Норми й заробіток перераховано'); }
      }
      else if (body.action === 'tree') appTree(st, user, a, q);
      else if (body.action === 'house') appHouse(st, user, a, q);
      else if (body.action === 'betaReset') { if (SANDBOX) { stClear('BETA'); return { ok: true, toast: '🧪 Бету скинуто — відкрий ще раз' }; } }
      else if (body.action === 'grow') appSetGrow(st, user, a, q);
      else if (body.action === 'pet') appPet(st, user, String(a.data || 'pet:card'), q);
      else if (body.action === 'boost') buyBoost(st, user, String(a.key), q);
      else if (body.action === 'prize') claimPrize(st, id, String(a.id || 'all'), q);
      else if (body.action === 'excl') buyExcl(st, id, String(a.key), q);
      else if (body.action === 'claim') appClaim(st, id, String(a.key || 'all'), q);
      else if (body.action === 'pledge') pledge(st, user, String(a.oid), String(a.amt), q);
      else if (body.action === 'fundBuy') { if (FUND_ON(st)) fundBuy(st, id, a.n, q); }
      else if (body.action === 'fundSave') { if (FUND_ON(st)) fundSave(st, id, a.n, q); }
      else if (body.action === 'fundPlot') { if (FUND_ON(st)) fundPlot(st, id, a, q); }
      else if (body.action === 'fundSell') { if (FUND_ON(st)) fundSell(st, id, a.n, q); }
      else if (body.action === 'fundRe') { if (FUND_ON(st)) { const F = fundOf(st); F.re = F.re || {}; F.re[id] = !F.re[id]; q.out.push(F.re[id] ? '🔁 Оренда щовечора реінвестуватиметься в нерухомість · 💎 ×' + FUND_GEM_RE : 'Автореінвест вимкнено'); } }
      else if (body.action === 'fundReNow') { if (FUND_ON(st)) { const w = money((st.invWallet || {})[id] || 0), g = fundReinto(st, id, w, Date.now()); q.out.push(g ? (String(id) === String(st.owner) ? '🔁 +' + w + ' ₴ на нову ділянку = +' + fmtG(landGold(st, w)) + ' відклади' : '🔁 +' + w + ' ₴ нерухомості') + ' · 💎 +' + g : 'Поки нічого реінвестувати'); } }
      else if (body.action === 'fundGems') { if (FUND_ON(st)) { const F = fundOf(st), g = money((F.gw || {})[id] || 0); if (g > 0) { F.gw[id] = 0; const x = inv(st, id); x.gems = money(x.gems + g); q.out.push('💎 +' + g); } } }
      else if (body.action === 'fundCfg') { if (String(id) === String(st.owner)) { const k = String(a.k), v = Math.round(+a.v);
          if (k === 'fee') st.cfg.bankPct = Math.max(0, Math.min(40, v)); if (k === 'keep') st.cfg.fundKeep = Math.max(0, Math.min(100, v)); if (k === 'live' && !SANDBOX) st.cfg.fundLive = !!a.v; q.out.push('✅ Збережено'); } }
      else if (body.action === 'ivtake') {
        const w = money((st.invWallet || {})[id] || 0);
        if (w <= 0) q.out.push('Поки нічого забирати');
        else if (a.cur === 'gem') { const g = money(w * (st.cfg.gemPerUah || 1)); st.invWallet[id] = 0; ledGem(st, 'wal:' + id, id, w, 'wallet'); const x = inv(st, id); x.gems = money(x.gems + g); q.out.push('💎 +' + g + ' кристалів');
          sayK(st, 'ivtake', '🏦 ' + esc(person(st, user).name) + ' ' + verb(person(st, user), MSG.appApi.zabrav, MSG.appApi.zabrala) + MSG.appApi.dokhid_iz_zemli + g + ' 💎! 🌱'); checkAch(st, id); }
        else { st.invWallet[id] = 0; st.balance[id] = money((st.balance[id] || 0) + w); led(st, 'wal:' + id, 'bal:' + id, w, 'wallet'); q.out.push('💰 +' + w + ' грн на баланс');
          sayK(st, 'ivtake', '🏦 ' + esc(person(st, user).name) + ' ' + verb(person(st, user), MSG.appApi.zabrav, MSG.appApi.zabrala) + MSG.appApi.dokhid_iz_zemli + grn(w) + '! 🌱'); checkAch(st, id); }
      }
      else if (body.action === 'sell') sellShare(st, user, String(a.pid), id, true, q, noop);
      else if (body.action === 'decide') { if (String(id) !== String(st.owner)) q.out.push('Підтверджує лише власник'); else { decideTasks(st, !!a.ok, String(a.which), q, noop); postPending(st); } }
      else if (body.action === 'wear') { const pet = petOf(st, id); const why = petOk(pet) ? petCloth(st, id, String(a.slot), String(a.item)) : 'Улюбленця ще немає'; q.out.push(why ? why.replace(/<[^>]+>/g, '') : '👕 Обновка!'); }
      else changed = false; // 'state': just look
      catchUpStreaks(st, now);
      const pet = petOf(st, id); if (petOk(pet)) petTick(st, pet, now);
      if (hourOf(now) >= 8) schedLoad(st); // ⏰ the day's quest timetable, once, from 08:00
      saveState(st);
      if (rid) try { RC.put(rid, q.out.join(' · ').slice(0, 2000), 900); } catch (e) {}
      return { ok: true, toast: q.out.join(' · '), changed: changed, res: q.res || null, state: appState(st, id) };
      }
    }));
  } catch (err) {
    console.error(err); reportError(err);
    return appJson({ error: 'server', msg: 'Щось пішло не так. Спробуй ще раз.' });
  }
}
// 📱 a harvest from the app: the same as "✅ Я вже зібрав(ла)…" in the menu. crop: a one-off seedbed crop
// (Narcissus / Clover / Mint) that is paid by its own price; the seedbed timer still restarts for the usual crop.
const ONCE_CROPS = ROUTE_ICON; // Today: one harvest of any route crop
const DARU_PAY = 1.14; // 🪱 a worms harvest done in Daru form pays +14%
function appHarvest(st, user, k, crop, q, now, daru) {
  if (!KINDS[k] || (crop && (k !== 'beds' || !ONCE_CROPS[crop]))) { q.out.push('Невідомий збір'); return; }
  const p = person(st, user), before = doneToday(st, user.id, now);
  st._cut = 0; st._early = 0; st._hgem = 0; st._own = 0;
  if (crop) st._crop = crop;
  const rc = routeCrops(st, [k], crop, now); // before the credit: the first seedbed harvest of the day is the night crop
  let r = 0, gems = 0;
  try { r = KINDS[k].reward(hcfg(st, k, now)); if (daru && k === 'plots') r = money(r * DARU_PAY); gems = credit(st, user, k, r, now); } finally { delete st._crop; } // 🐾 worms on Oleksa in Daru form: +14%
  startTimer(st, k, KINDS[k].cycle(st.cfg));
  const saved = st._cut || 0, early = st._early || 0, hgem = st._hgem || 0; r = money(r + (st._own || 0)); delete st._cut; delete st._early; delete st._hgem; delete st._own;
  const reward = money(r - saved); // 7.12: no group messages about app harvests (each one cost ~1 s of waiting)
  const n = doneToday(st, user.id, now), normHit = before < p.norm && n >= p.norm;
  stopNag(st);
  const shared = st.open && st.open[k] && st.open[k] === st.open[k === 'beds' ? 'plots' : 'beds'];
  closeReminder(st, k);
  if (shared) { const o = k === 'beds' ? 'plots' : 'beds'; delete st.open[o]; postReminder(st, o); }
  armNag(st, st.cfg.nagAfter);
  const what = crop ? 'грядки (' + CROPS[crop].label + ')' : k === 'beds' ? 'грядки' : KINDS.plots.title(st.cfg).replace(/^\S+ /, '').toLowerCase() + (daru && k === 'plots' ? ' у дару 🐾 (+14%)' : '');
  checkAch(st, String(user.id));
  const w = petAfterHarvest(st, String(user.id), rc, now); if (w) { q.walk = w.text; if (w.ok) q.out.push('🐾 прогулянка'); }
  const hpay = st._hpay || 0; delete st._hpay;
  const hfund = st._fund || 0; delete st._fund;
  if (hpay && hfund) q.out.push('+' + hpay + ' 💎 · +' + hfund + ' ₴ у фонд');
  else if (hpay) q.out.push('+' + hpay + ' 💎 за збір (замість ' + money(r) + ' грн)');
  else q.out.push('+' + reward + ' грн' + (gems + hgem + early ? ' · +' + money(gems + hgem + early) + ' 💎' : '') + (normHit ? ' · 🎯 норму виконано!' : ''));
  q.res = { walk: q.walk || null, uah: hpay ? 0 : reward, gems: money(gems + hgem + early + hpay), norm: normHit, view: null };
}
// 🐾 a bot screen for the app: text + the buttons it has (the app sends pet:* buttons back as action 'pet')
function appView(v) {
  return { text: v.text, buttons: v.kb && v.kb.inline_keyboard ? v.kb.inline_keyboard.map(function (row) { return row.map(function (bt) { return { label: bt.text, data: bt.callback_data }; }); }) : [] };
}
function appPet(st, user, data, q) {
  const parts = String(data).split(':');
  if (parts[0] !== 'pet') { q.out.push('?'); return; }
  let view = null;
  onPetButton(st, user, parts, q, function (text, kb) { view = { text: text, kb: kb }; }, true);
  if (view) q.res = { view: appView(view) };
}
function appFarm(st, id, now) {
  const g = st.cfg.harvestGem || 0, p = st.people[id], day = dayKey(now, st.cfg), week = [];
  for (let i = 6; i >= 0; i--) { // the last 7 days: was the norm done?
    const d = dayKey(now - i * 86400000, st.cfg), r = (st.stats['d:' + d] || {})[id], got = r ? (r.g !== undefined ? r.g : r.uah) : 0;
    week.push({ day: d, ok: i === 0 ? doneToday(st, id, now) >= (p.norm || 0) && p.norm > 0 : got >= (p.norm || 0) && p.norm > 0 || onVacation(st, id, now - i * 86400000) });
  }
  return {
    now: now, week: week,
    crops: ['beds', 'plots'].map(function (k) { const t = st.timers[k];
      return { id: k, name: k === 'beds' ? 'Грядки' : 'Хробаки', icon: k === 'beds' ? ({ narcissus: '🌼', clover: '🍀', corn: '🌽', mr: '🌿', tc: '🌵', azalea: '🌺', chili: '🌶️' }[st.cfg.bedCrop] || '🌱') : '🪱', crop: k === 'beds' ? bedCrop(st.cfg).label : plotType(st.cfg).label,
        uah: persUah(st, id, rewardNow(st, k)), gem: harvestGemFor(st, k, now), route: routeMark(st, id, routeCrops(st, [k], '', now), now), cycle: KINDS[k].cycle(st.cfg), due: t ? t.due : 0, ripe: (st.grown || {})[k] || 0 }; }),
    bonus: { early: seasonOn(st, 'early') && hourOf(now) < st.cfg.earlyHour ? st.cfg.earlyHour : 0, boost: seasonOn(st, 'gems') ? SEASON_BOOST : 0 }, // 🌅 / 💎 seasons on the harvest cards
    once: Object.keys(ONCE_CROPS).sort(function (a, b) { return CROPS[a].min - CROPS[b].min; }).map(function (c) { const cf = Object.assign({}, st.cfg, { bedCrop: c });
      return { id: c, icon: ONCE_CROPS[c], name: CROPS[c].label, min: CROPS[c].min, rare: !!CROPS[c].rare, uah: persUah(st, id, KINDS.beds.reward(cf)), gem: KINDS.beds.cycle(cf) <= 60 ? g / 2 : g, route: routeMark(st, id, [c], now) }; }),
  };
}
const TASK_ORDER = ['daily', 'gift', 'nui', 'quest', 'dog', 'restock', 'flower', 'neutral', 'event', 'alt']; // the usual frequency, until there is history
function appTasks(st, id) {
  const used = {}; // how often each task was done in the last days (gemLog keeps 7): the most used go first
  Object.keys(st.gemLog || {}).forEach(function (d) { const n = ((st.gemLog[d] || {})[id] || {}).n || {}; Object.keys(n).forEach(function (k) { used[k] = (used[k] || 0) + n[k]; }); });
  (st.pend || []).forEach(function (x) { if (String(x.uid) === String(id)) used[x.task] = (used[x.task] || 0) + 1; });
  const day = dayKey(Date.now(), st.cfg), lg = (st.gemLog[day] || {})[id] || { tasks: {}, n: {} }, n = lg.n || {}, pend = (st.pend || []).filter(function (x) { return String(x.uid) === String(id); });
  const waitOf = function (tid) { return pend.filter(function (x) { return x.task === tid; }).length; };
  return {
    ar: TASKS.filter(function (t) { return gameOf(t) === 'ar'; }).sort(function (a, b) { return (used[b.id] || 0) - (used[a.id] || 0) || TASK_ORDER.indexOf(a.id) - TASK_ORDER.indexOf(b.id); })
      .map(function (t) { return { id: t.id, icon: t.icon, label: t.label, per: t.per, note: t.note || '', list: t.list ? DAILY : null, gems: st.cfg.taskGems[t.id], today: n[t.id] || 0, wait: waitOf(t.id), inc: !!INCOME_TASKS[t.id] }; }),
    inc: (function () { // ⚔️ what quests and autofarms pay; what each character did today (with the presses still waiting)
      const c = st.cfg, D = (st.qlog || {})[day] || {}, done = {};
      charNames(c).forEach(function (ch) { done[ch] = Object.assign({}, (D[ch] || {}).n || {}); });
      (st.pend || []).filter(function (x) { return INCOME_TASKS[x.task] && x.day === day; }).forEach(function (x) { (x.chars || []).forEach(function (ch) { if (done[ch]) { const k = x.quest || 'auto'; done[ch][k] = (done[ch][k] || 0) + 1; } }); });
      return { rate: c.gemPerUah, chars: charNames(c), mine: myChar(st, id), done: done, auto: autoMaxUah(c), autoBy: (c.chars || []).reduce(function (o, ch) { o[ch.name] = { narc: money(goldUah(c, autoGoldOf(c, ch.name, 'narc'), ch.srv)), buff: money(goldUah(c, autoGoldOf(c, ch.name, 'buff'), ch.srv)) }; return o; }, {}), kAsia: (c.uahPer1000Asia || c.uahPer1000) / c.uahPer1000,
        info: (c.chars || []).map(function (ch) { const A = autoCalc(c, ch.name); return { name: ch.name, srv: ch.srv || 'am', gs: +ch.gs || 0, auto: ch.auto !== false, uid: ch.uid || '', fcap: +ch.fcap || 1200, fbon: +ch.fbon || 0, fdisc: +ch.fdisc || 0, fload: A.load, fgold: A.gold, flabor: A.labor, fuah: money(goldUah(c, A.gold, ch.srv)) }; }),
        dailyDone: dailyDone(st, day), sched: questWindows(st, Date.now()), schedAt: (st.sched || {}).at || 0, now: Date.now(),
        quests: QUESTS.map(function (q) { return { id: q.id, label: q.label, uah: goldUah(c, questGold(c, q, false)), first: q.first ? goldUah(c, questGold(c, q, true)) : null, max: q.max || 1, gold: q.gold || 0, honor: q.honor, chest: q.first || 0, gs: q.gs || 0, sch: !!q.sch }; }) };
    })(),
    ct: (st.cfg.ctasks || []).map(function (t) { const now = Date.now(); return { id: 'c_' + t.id, icon: t.icon, label: t.name, game: t.game, per: t.per, norm: ctInNorm(t), chars: t.chars, gs: t.gs, uah: t.uah, amt: t.amt, price: t.price,
      next: t.chars.length ? t.chars.reduce(function (o, ch) { o[ch] = ctNext(st, t, ch, now); return o; }, {}) : { _: ctNext(st, t, ctOne(t, id), now) }, wait: waitOf('c_' + t.id) }; }),
    wow: wowList(st).map(function (d) { return { id: 'wd_' + d[0], icon: '🏰', label: d[1], lvl: d[2], gems: wowGems(st, id, d[0]), done: wowDone(st, id, d[0]), wait: waitOf('wd_' + d[0]) }; }),
    waitGems: pend.reduce(function (a, x) { return a + x.gems; }, 0), waitN: pend.length,
    approve: String(id) === String(st.owner) ? (st.pend || []).map(function (x) { const t = taskDef(x.task) || { icon: '?', label: x.task }; return { id: x.id, uid: String(x.uid), who: nameOf(st, x.uid), icon: t.icon, label: t.label, gems: x.gems, at: hhmm(x.at) }; }) : null,
    todayGems: Object.keys(lg.tasks || {}).reduce(function (a, k) { return a + lg.tasks[k]; }, 0), game: (st.earnGame || {})[id] || 'ar', maxLvl: st.cfg.wowMaxLvl,
  };
}
function appInvest(st, id) {
  const mine = function (p) { return shareOf(p, id); };
  const today = dayKey(Date.now(), st.cfg);
  const plots = (st.cfg.iplots || []).map(function (p) { const d = offerDaily(st, p), k = mine(p);
    return { owners: Object.keys(p.shares).filter(function (u) { return p.shares[u] > 0; }).map(function (u) { return { id: u, share: shareOf(p, u), uah: money(p.shares[u]) }; }).sort(function (x, y) { return y.share - x.share; }), sellFrom: addDays(p.since, SELL_AFTER), canSell: !!p.shares[id] && String(id) !== String(st.owner) && today >= addDays(p.since, SELL_AFTER), got: money((p.got || {})[id] || 0), id: p.id, name: p.name, type: typeLabel(p.type), share: k, my: money(p.shares[id] || 0), price: p.price, dayAll: money(d), day: d * k }; });
  const offers = (st.offers || []).map(function (o) { return { who: Object.keys(o.pledges).filter(function (u) { return o.pledges[u] > 0; }).map(function (u) { return { id: u, uah: money(o.pledges[u]) }; }).sort(function (x, y) { return y.uah - x.uah; }), id: o.id, name: o.name, type: typeLabel(o.type), price: o.price, raised: money(offerSum(o)), my: money(o.pledges[id] || 0), dayAll: money(offerDaily(st, o)) }; });
  const hist = []; // my monthly land income on each of the last 30 days (plots count from the day they were bought)
  for (let i = 29; i >= 0; i--) { const d = addDays(today, -i);
    hist.push({ day: d, mon: money((st.cfg.iplots || []).filter(function (p) { return p.since <= d; }).reduce(function (a, p) { return a + offerDaily(st, p) * shareOf(p, id) * 30; }, 0)) }); }
  const split = { beds: money(KINDS.beds.reward(st.cfg)), plots: money(KINDS.plots.reward(st.cfg)) };
  const real = []; // what really came in at each evening (dividends), the last 10 finished days
  for (let i = 10; i >= 1; i--) { const d = addDays(today, -i);
    real.push({ day: d, uah: money((st.cfg.iplots || []).reduce(function (a, p) { return a + (((p.days || {})[d] || {})[id] || 0); }, 0)),
      mon: money((st.cfg.iplots || []).filter(function (p) { return p.since <= d; }).reduce(function (a, p) { return a + offerDaily(st, p) * shareOf(p, id) * 30; }, 0)) }); }
  const nm = (st.people[id] || {}).norm || 0, landNorm = []; // what share of the norm investments earned each of the last 30 days
  for (let i = 29; i >= 0; i--) { const d = addDays(today, -i), r = ((st.stats['d:' + d] || {})[id]) || {}; landNorm.push({ day: d, uah: money(r.i || 0), pct: nm ? Math.round((r.i || 0) / nm * 100) : 0 }); }
  return { landNorm: landNorm, real: real, hist: hist, split: split, min: INV_MIN, balance: money(st.balance[id] || 0), daily: plots.reduce(function (a, p) { return a + p.day; }, 0), wallet: money((st.invWallet || {})[id] || 0), plots: plots, offers: offers };
}
// 🏅 +1 💎 for every achievement, taken by hand in the app (old ones too): st.achPaid[uid] = { achKey: day }
function achLabel(st, id, key) {
  if (key === 'first') return { icon: '🌅', name: 'З першого дня' };
  const g = ACH_GROUPS[+key.split('.')[0]], s = g && g.steps[+key.split('.')[1]];
  return s ? { icon: s[1], name: achName(st, id, s) } : null;
}
function achUnpaid(st, id) {
  const mine = st.ach[id] || {}, paid = (st.achPaid || {})[id] || {};
  return Object.keys(mine).filter(function (k) { return !paid[k] && achLabel(st, id, k); });
}
function appClaim(st, id, key, q) {
  const list = achUnpaid(st, id).filter(function (k) { return key === 'all' || k === key; });
  if (!list.length) { q.out.push('Уже забрано'); return; }
  const per = st.cfg.achGem || 1, day = dayKey(Date.now(), st.cfg);
  st.achPaid = st.achPaid || {}; st.achPaid[id] = st.achPaid[id] || {};
  list.forEach(function (k) { st.achPaid[id][k] = day; });
  const gn = freeGems(st, id, list.length * per);
  q.out.push('🏅 +' + list.length * per + ' 💎 за ' + list.length + ' ' + plural(list.length, ['досягнення', 'досягнення', 'досягнень']) + (gn ? '' : ' (🐷 у скарбничку дня — відкриється з нормою)'));
  q.res = { gems: list.length * per };
}
// ---------------------------------------------------------------- 🎨 looks: avatar, colour, frame, title (for crystals)
// st.look[uid] = { av, bg, fr, ti } what is worn; st.lookOwn[uid] = { 'av:🦄': day } what is bought. price 0 = free for everyone.
const LOOKS = { // free: only the plain start; everything else is for crystals
  av: [['🙂', 0], ['🐱', 5], ['🐶', 5], ['🐰', 5], ['🐥', 5], ['🐹', 5], ['🦊', 5], ['🐻', 5], ['🐼', 5], ['🐸', 5],
    ['🦋', 8], ['🦄', 8], ['🌸', 8], ['🧚', 10], ['🌈', 10], ['🐲', 12], ['🦖', 12], ['🐙', 12], ['🧜‍♀️', 15], ['👸', 15], ['🤴', 15], ['🐉', 17], ['🦁', 17], ['👑', 18], ['🪐', 20], ['🔮', 22],
    ['❄️', 10], ['🐧', 12], ['☃️', 15], ['🦌', 17], ['🎅', 18], ['🤶', 18], ['🎄', 20],
    ['🍪', 10], ['🎁', 12], ['🔔', 12], ['🕯️', 12], ['🛷', 14], ['🌟', 15], ['🐻‍❄️', 15], ['🧑‍🎄', 18]],
  bg: [['sand', 0, 'Пісок'], ['sky', 5, 'Небо'], ['mint', 6, 'М’ята'], ['peach', 6, 'Персик'], ['lavender', 9, 'Лаванда'], ['rose', 9, 'Троянда'],
    ['ocean', 15, 'Океан'], ['sunset', 18, 'Захід сонця'], ['galaxy', 25, 'Галактика'], ['gold', 32, 'Золото'],
    ['snow', 12, 'Сніжок'], ['xmas', 20, 'Різдво'], ['aurora', 25, 'Північне сяйво'],
    ['candy', 15, 'Льодяник'], ['ginger', 15, 'Пряник'], ['night', 22, 'Різдвяна ніч'], ['lights', 25, 'Гірлянди']],
  fr: [['none', 0, 'Без рамки'], ['silver', 15, 'Срібна'], ['gold', 25, 'Золота'], ['rainbow', 45, 'Веселка ✨'], ['fire', 55, 'Вогняна 🔥'], ['stars', 72, 'Зоряна ⭐'],
    ['frost', 32, 'Іній ❄️'], ['garland', 45, 'Гірлянда 🎄'], ['candy', 35, 'Льодяник 🍭'], ['holly', 38, 'Омела 🌿'], ['snowfl', 45, 'Сніжинки ❄️']],
  ti: [['', 0, 'Без титулу'], ['farmer', 5, 'Фермерка', 'Фермер'], ['worm', 18, 'Майстриня хробаків', 'Майстер хробаків'], ['queen', 22, 'Королева грядок', 'Король грядок'],
    ['gem', 32, 'Кристальна принцеса', 'Кристальний принц'], ['tycoon', 38, 'Магнатка землі', 'Магнат землі'], ['legend', 55, 'Легенда ферми', 'Легенда ферми'],
    ['elf', 22, 'Ельфійка Миколая', 'Ельф Миколая'], ['snowq', 32, 'Снігова королева', 'Сніговий король'],
    ['ginger', 25, 'Пряникова принцеса', 'Пряниковий принц'], ['santa', 30, 'Помічниця Санти', 'Помічник Санти'], ['xstar', 45, 'Різдвяна зірка', 'Різдвяна зірка']],
  bar: [['green', 0, 'Зелена'], ['sky', 8, 'Небесна'], ['berry', 10, 'Ягідна'], ['lilac', 10, 'Бузкова'], ['sunny', 10, 'Сонячна'], ['gold', 22, 'Золота'], ['fire', 30, 'Вогняна 🔥'], ['rainbow', 38, 'Веселка 🌈'],
    ['frost', 15, 'Морозна ❄️'], ['candy', 15, 'Льодяник 🍭'], ['tree', 18, 'Ялинкова 🎄'], ['xlights', 25, 'Гірлянда ✨']], // 9.12: the colour of my bar, everyone sees it
};
function lookOf(st, id) {
  const l = (st.look || {})[id] || {}, p = st.people[id] || {}, t = LOOKS.ti.filter(function (x) { return x[0] === (l.ti || ''); })[0];
  const mine = function (k) { return exclLeft(st, id, k) > 0; }, tmp = (st.temp || {})[id] || {};
  return { av: l.av || '🙂', bg: l.bg || 'sand', fr: l.fr || 'none', bar: l.bar || 'green', ti: t && t[0] ? (p.female === false && t[3] ? t[3] : t[2]) : '',
    crown: mine('crown'), sparkle: mine('sparkle'), rainbow: mine('rainbow'), aura: (tmp.aura || 0) > Date.now(), shield: !!(shieldOf(st) && String(shieldOf(st).uid) === String(id)), bst: boostIcons(st, id) };
}
function lookOwns(st, id, kind, key) { const L = LOOKS[kind].filter(function (x) { return x[0] === key; })[0]; return !!L && (L[1] === 0 || !!(((st.lookOwn || {})[id] || {})[kind + ':' + key])); }
function appLook(st, id, a, q) {
  const kind = String(a.kind), key = String(a.key === undefined ? '' : a.key), L = LOOKS[kind] && LOOKS[kind].filter(function (x) { return x[0] === key; })[0];
  if (!L) { q.out.push('Такого немає'); return; }
  st.look = st.look || {}; st.look[id] = st.look[id] || {};
  if (!lookOwns(st, id, kind, key)) {
    if (isWinterLook(kind, key) && !xmasOn(st)) { q.out.push('🎄 Різдвяні стилі вже не продаються'); return; }
    const x = inv(st, id);
    if (a.cur === 'snow' && isWinterLook(kind, key)) { // winter styles: also for snowflakes
      const need = L[1] * SNOW.rate; st.snow = st.snow || {};
      if ((st.snow[id] || 0) < need) { q.out.push('Не вистачає ' + Math.ceil(need - (st.snow[id] || 0)) + ' ❄️'); return; }
      st.snow[id] -= need;
      st.lookOwn = st.lookOwn || {}; st.lookOwn[id] = st.lookOwn[id] || {}; st.lookOwn[id][kind + ':' + key] = dayKey(Date.now(), st.cfg);
      q.out.push('✨ Куплено за ' + need + ' ❄️ і вдягнуто!'); st.look[id][kind] = key; return;
    }
    if (x.gems < L[1]) { q.out.push('Не вистачає ' + money(L[1] - x.gems) + ' 💎'); return; }
    x.gems = money(x.gems - L[1]); dayAdd(st, id, 'style', L[1]);
    st.lookOwn = st.lookOwn || {}; st.lookOwn[id] = st.lookOwn[id] || {}; st.lookOwn[id][kind + ':' + key] = dayKey(Date.now(), st.cfg);
    q.out.push('✨ Куплено за ' + L[1] + ' 💎 і вдягнуто!');
    const pe = st.people[id]; if (false && pe && L[1] >= 30) sayK(st, 'look:' + id, '✨ ' + esc(pe.name) + ' ' + verb(pe, MSG.appLook.onovyv, MSG.appLook.onovyla) + MSG.appLook.svii_styl + (kind === 'av' ? key : (L[2] || '')) + ' 💅');
  } else q.out.push('👌 Вдягнуто');
  st.look[id][kind] = key;
}
// ---------------------------------------------------------------- 🧸 THE HOUSE: a puzzle piece for each closed norm, a puzzle opens an item
// Each slot of a room needs a puzzle (the first one 3 pieces, the rest 7). A full puzzle opens the slot: pick one of its free looks;
// premium looks cost 💎. For now only in the beta (HOUSE_ON); the art comes from Gemini (img/house/<room>_<slot>_<look>.png).
// free looks: the calm, natural colours (up to 3); 💎15: the fairy-tale ones (pink, lilac, bright coats); 💎30: rare
const HOUSE = [{"id": "pet", "name": "Будка улюбленця", "icon": "🏠", "slots": [{"id": "walls", "name": "Стіни", "icon": "🎨", "pieces": 0, "looks": [{"id": "v1", "c": "#f3e6cf", "name": "Вершкові", "free": true}, {"id": "v3", "c": "#f3cdd7", "name": "Рожеві", "price": 8}, {"id": "v8", "c": "#f4c4c2", "name": "Червоні", "price": 8}, {"id": "v7", "c": "#f9d4b4", "name": "Помаранчеві", "free": true}, {"id": "v6", "c": "#f3edcd", "name": "Жовті", "price": 8}, {"id": "v9", "c": "#dbc9bd", "name": "Коричневі", "price": 8}, {"id": "v4", "c": "#cde0f3", "name": "Сині", "price": 8}, {"id": "v5", "c": "#ddcdf3", "name": "Фіолетові", "price": 8}, {"id": "v2", "c": "#cdf3e0", "name": "Зелені", "price": 8}, {"id": "v10", "c": "#4a4744", "name": "Чорні", "price": 10}, {"id": "v11", "c": "#f7f7f6", "name": "Білі", "price": 10}]}, {"id": "roof", "name": "Дах", "icon": "🏠", "pieces": 0, "looks": [{"id": "v1", "c": "#d9935a", "name": "Дерев'яний", "free": true}, {"id": "v3", "c": "#d47d93", "name": "Рожевий", "price": 8}, {"id": "v8", "c": "#ce403b", "name": "Червоний", "price": 8}, {"id": "v7", "c": "#e48f44", "name": "Помаранчевий", "free": true}, {"id": "v6", "c": "#d4c57d", "name": "Жовтий", "price": 8}, {"id": "v9", "c": "#7f5539", "name": "Коричневий", "price": 8}, {"id": "v4", "c": "#7da8d4", "name": "Синій", "price": 8}, {"id": "v5", "c": "#a17dd4", "name": "Фіолетовий", "price": 8}, {"id": "v2", "c": "#7dd4a8", "name": "Зелений", "price": 8}, {"id": "v10", "c": "#2d2b29", "name": "Чорний", "price": 10}, {"id": "v11", "c": "#ebeae9", "name": "Білий", "price": 10}]}, {"id": "bone", "name": "Кісточка на даху", "icon": "🦴", "pieces": 0, "looks": [{"id": "v1", "c": "#e8c07a", "name": "Золота", "free": true}, {"id": "v3", "c": "#e28da2", "name": "Рожева", "price": 8}, {"id": "v8", "c": "#dd635f", "name": "Червона", "price": 8}, {"id": "v7", "c": "#f2a35f", "name": "Помаранчева", "free": true}, {"id": "v6", "c": "#e2d48d", "name": "Жовта", "price": 8}, {"id": "v9", "c": "#a16a45", "name": "Коричнева", "price": 8}, {"id": "v4", "c": "#8db8e2", "name": "Синя", "price": 8}, {"id": "v5", "c": "#b08de2", "name": "Фіолетова", "price": 8}, {"id": "v2", "c": "#8de2b8", "name": "Зелена", "price": 8}, {"id": "v10", "c": "#3d3b39", "name": "Чорна", "price": 10}, {"id": "v11", "c": "#f4f2ef", "name": "Біла", "price": 10}]}, {"id": "floor", "name": "Підлога", "icon": "🪵", "pieces": 0, "looks": [{"id": "v1", "c": "#f2b97c", "name": "Світле дерево", "free": true}, {"id": "v3", "c": "#e8b0be", "name": "Рожева", "price": 8}, {"id": "v8", "c": "#e49895", "name": "Червона", "price": 8}, {"id": "v7", "c": "#edb482", "name": "Помаранчева", "free": true}, {"id": "v6", "c": "#e8dfb0", "name": "Жовта", "price": 8}, {"id": "v9", "c": "#b18568", "name": "Коричнева", "price": 8}, {"id": "v4", "c": "#b0cce8", "name": "Синя", "price": 8}, {"id": "v5", "c": "#c7b0e8", "name": "Фіолетова", "price": 8}, {"id": "v2", "c": "#b0e8cc", "name": "Зелена", "price": 8}, {"id": "v10", "c": "#3a3835", "name": "Чорна", "price": 10}, {"id": "v11", "c": "#eeedec", "name": "Біла", "price": 10}]}, {"id": "frames", "name": "Рамки й плінтуси", "icon": "🪟", "pieces": 0, "looks": [{"id": "v1", "c": "#d58c50", "name": "Дерев'яні", "free": true}, {"id": "v3", "c": "#d78ea0", "name": "Рожеві", "price": 8}, {"id": "v8", "c": "#d2504b", "name": "Червоні", "price": 8}, {"id": "v7", "c": "#e09452", "name": "Помаранчеві", "free": true}, {"id": "v6", "c": "#d7cb8e", "name": "Жовті", "price": 8}, {"id": "v9", "c": "#8b5f41", "name": "Коричневі", "price": 8}, {"id": "v4", "c": "#8eb2d7", "name": "Сині", "price": 8}, {"id": "v5", "c": "#ac8ed7", "name": "Фіолетові", "price": 8}, {"id": "v2", "c": "#8ed7b2", "name": "Зелені", "price": 8}, {"id": "v10", "c": "#252322", "name": "Чорні", "price": 10}, {"id": "v11", "c": "#f2f2f1", "name": "Білі", "price": 10}]}, {"id": "dog", "name": "Цуценя", "icon": "🐶", "pieces": 0, "looks": [{"id": "v1", "c": "linear-gradient(135deg,#fbe9d6 50%,#d9a87e 50%)", "name": "Бежеве", "free": true}, {"id": "v2", "c": "linear-gradient(135deg,#fcf0e0 50%,#784b30 50%)", "name": "Шоколадне", "free": true}, {"id": "v3", "c": "linear-gradient(135deg,#fcfbf8 50%,#403a3e 50%)", "name": "Чорно-біле", "free": true}, {"id": "v4", "c": "linear-gradient(135deg,#e8e8ee 50%,#8c8e98 50%)", "name": "Сіре", "price": 8}, {"id": "v5", "c": "linear-gradient(135deg,#ffeed7 50%,#e2803a 50%)", "name": "Руде", "price": 8}, {"id": "v6", "c": "linear-gradient(135deg,#f3d096 50%,#e2aa5c 50%)", "name": "Золоте", "price": 8}, {"id": "v7", "c": "linear-gradient(135deg,#ffeaf0 50%,#ee96b4 50%)", "name": "Рожеве", "price": 15}]}, {"id": "bowl", "name": "Миска", "icon": "🥣", "pieces": 5, "looks": [{"id": "v1", "c": "#f2c56b", "name": "Золота", "free": true}, {"id": "v2", "c": "#eeeeea", "name": "Срібна", "free": true}, {"id": "v4", "c": "#9fe8c2", "name": "М'ятна", "free": true}, {"id": "v3", "c": "#f0a3c0", "name": "Рожева", "price": 8}, {"id": "v5", "c": "#cdb2f2", "name": "Бузкова", "price": 8}, {"id": "v6", "c": "#a6cdf5", "name": "Блакитна", "price": 8}, {"id": "w1", "c": "#dceefc", "name": "Зимова", "xmas": 1}]}, {"id": "bed", "name": "Ліжко", "icon": "🛏️", "pieces": 6, "looks": [{"id": "v1", "c": "#8c2a3a", "name": "Бордове", "free": true}, {"id": "v2", "c": "#2e4382", "name": "Синє", "free": true}, {"id": "v3", "c": "#7fcfae", "name": "М'ятне", "free": true}, {"id": "v4", "c": "#f2a2bd", "name": "Рожеве", "price": 8}, {"id": "v5", "c": "#a98fd6", "name": "Бузкове", "price": 8}, {"id": "v6", "c": "#f7d26a", "name": "Сонячне", "price": 8}, {"id": "v7", "c": "#4fb3b0", "name": "Бірюзове", "price": 8}, {"id": "w1", "c": "#d9ecfb", "name": "Зимове", "xmas": 1}]}, {"id": "rug", "name": "Килимок", "icon": "🟢", "pieces": 7, "looks": [{"id": "v1", "c": "#a8dcc4", "name": "М'ятний", "free": true}, {"id": "v3", "c": "#a9c3e6", "name": "Блакитний", "free": true}, {"id": "v2", "c": "#e8a7b5", "name": "Рожевий", "price": 8}, {"id": "v4", "c": "#c7b3e6", "name": "Бузковий", "price": 8}, {"id": "v5", "c": "#f4f0a8", "name": "Лимонний", "price": 8}, {"id": "v6", "c": "#f6c6b6", "name": "Персиковий", "price": 8}, {"id": "w1", "c": "#e3f1fb", "name": "Зимовий", "xmas": 1}]}, {"id": "lamp", "name": "Лампа", "icon": "💡", "pieces": 7, "looks": [{"id": "v1", "c": "#fbe6a0", "name": "Вершкова", "free": true}, {"id": "v3", "c": "#9ff0c8", "name": "М'ятна", "free": true}, {"id": "v4", "c": "#a8cdf8", "name": "Блакитна", "free": true}, {"id": "v2", "c": "#f9a8c8", "name": "Рожева", "price": 8}, {"id": "v5", "c": "#d4a8f8", "name": "Бузкова", "price": 8}, {"id": "v6", "c": "#fbc3a2", "name": "Персикова", "price": 8}, {"id": "w1", "c": "#fff3c9", "name": "Зимова", "xmas": 1}]}, {"id": "toys", "name": "Кошик з іграшками", "icon": "🧸", "pieces": 8, "looks": [{"id": "v1", "c": "#e8b878", "name": "Плетений", "free": true}, {"id": "v3", "c": "#8a5a30", "name": "Горіховий", "free": true}, {"id": "v2", "c": "#f3ece0", "name": "Білий", "free": true}, {"id": "v4", "c": "#f2a8c8", "name": "Рожевий", "price": 8}, {"id": "v5", "c": "#d6c0f2", "name": "Бузковий", "price": 8}, {"id": "v6", "c": "#b9f0d2", "name": "М'ятний", "price": 8}, {"id": "w1", "c": "#e6f2fb", "name": "Зимові", "xmas": 1}]}, {"id": "mail", "name": "Поштова скринька", "icon": "📮", "pieces": 0, "bones": 2, "looks": [{"id": "v1", "c": "#c98a52", "name": "Дерев'яна", "free": true}]}, {"id": "tree", "name": "Ялинка", "icon": "🎄", "pieces": 0, "xmas": 1, "looks": [{"id": "v1", "c": "#5f9e4f", "name": "Ялинка", "free": true}]}, {"id": "gifts", "name": "Подарунки", "icon": "🎁", "pieces": 0, "xmas": 1, "looks": [{"id": "v1", "c": "#e05a5a", "name": "Подарунки", "free": true}]}, {"id": "sock", "name": "Шкарпетка", "icon": "🧦", "pieces": 0, "xmas": 1, "looks": [{"id": "v1", "c": "#d9443f", "name": "Шкарпетка", "free": true}]}, {"id": "fire", "name": "Камін", "icon": "🔥", "pieces": 0, "xmas": 1, "looks": [{"id": "v1", "c": "#b5653c", "name": "Камін", "free": true}]}, {"id": "snowman", "name": "Сніговик", "icon": "⛄", "pieces": 0, "xmas": 1, "looks": [{"id": "v1", "c": "#eef6fb", "name": "Сніговик", "free": true}]}]}]; // pieces 0: open from the start (walls: a free choice of colours)
(function () { // ❄️ 7.12: more Christmas looks and two new wall items (bought for ❄️ in the Christmas shop)
  const R = HOUSE[0], S = function (id) { return R.slots.filter(function (x) { return x.id === id; })[0]; };
  S('bowl').looks.push({ id: 'w2', c: '#2f7d4f', name: 'Зелена святкова', xmas: 1 }); S('bed').looks.push({ id: 'w2', c: '#3c8a4f', name: 'Кошик у клітинку', xmas: 1 });
  S('rug').looks.push({ id: 'w2', c: '#f3ead6', name: 'Скандинавський', xmas: 1 }); S('mail').looks.push({ id: 'w1', c: '#9db8d8', name: 'Святкова', xmas: 1 });
  S('sock').looks.push({ id: 'v2', c: '#3f8f4c', name: 'Зелена', xmas: 1 });
  S('bone').looks.push({ id: 'w1', c: '#e0b35a', name: 'Святкова з вінком', xmas: 1 }); // 20.12: the festive bone is a look of the roof bone, not a wall item
  R.slots.push({ id: 'snowman2', name: 'Сніговик у шапці', icon: '⛄', pieces: 0, xmas: 1, looks: [{ id: 'v1', c: '#f5f5f5', name: 'У шапці', xmas: 1 }] }); // 15.12: the snowman family stands together (gifts of the advent calendar)
  R.slots.push({ id: 'snowman3', name: 'Сніговичка з бантиком', icon: '⛄', pieces: 0, xmas: 1, looks: [{ id: 'v1', c: '#f7e3ea', name: 'Сніговичка', xmas: 1 }] });
})();
HOUSE[0].slots.push.apply(HOUSE[0].slots, [{"id": "curtain", "feat": "pzdrag", "name": "Штори", "icon": "🪟", "pieces": 8, "looks": [{"id": "v1", "c": "#fcf3e2", "name": "Кремові", "free": true}, {"id": "v2", "c": "#f7d5df", "name": "Рожеві", "free": true}, {"id": "v3", "c": "#d4efe0", "name": "М'ятні", "free": true}, {"id": "v4", "c": "#d6e4f7", "name": "Блакитні", "price": 8}, {"id": "v5", "c": "#efe0f7", "name": "Бузкові", "price": 8}]}, {"id": "picture", "feat": "pzdrag", "name": "Картина", "icon": "🖼", "pieces": 9, "looks": [{"id": "v1", "c": "#d9a06b", "name": "Дерев'яна рамка", "free": true}, {"id": "v2", "c": "#f4eee4", "name": "Біла рамка", "free": true}, {"id": "v3", "c": "#e9b3c4", "name": "Рожева рамка", "free": true}, {"id": "v4", "c": "#a9d8c0", "name": "М'ятна рамка", "price": 8}, {"id": "v5", "c": "#b9cdea", "name": "Блакитна рамка", "price": 8}]}, {"id": "wshelf", "feat": "pzdrag", "name": "Поличка з іграшками", "icon": "📚", "pieces": 10, "looks": [{"id": "v1", "c": "#f0d2a8", "name": "Дерев'яна", "free": true}, {"id": "v2", "c": "#f4eee4", "name": "Біла", "free": true}, {"id": "v3", "c": "#e9b3c4", "name": "Рожева", "free": true}, {"id": "v4", "c": "#a9d8c0", "name": "М'ятна", "price": 8}, {"id": "v5", "c": "#b9cdea", "name": "Блакитна", "price": 8}]}]); // 15.12: year-round wall items for 🧩 after the five pieced ones
HOUSE[0].slots.filter(function (x) { return x.id === 'wshelf'; })[0].looks.push({ id: 'w1', c: '#d7b48a', name: 'Сніжинка й ялинка', xmas: 1 }, { id: 'w2', c: '#c9a27a', name: 'Олень і пінгвін', xmas: 1 }); // 21.12: the festive shelves are looks of the toy shelf, not a separate item
HOUSE[0].slots.filter(function (x) { return x.id === 'curtain'; })[0].looks.push({ id: 'w1', c: '#d23b3b', name: 'Різдвяні', xmas: 1 }); // 21.12: Christmas curtains (❄️ shop)
const HOUSE_LIVE = true; // kill-switch: false = the doghouse only in the beta
function houseOn() { return HOUSE_LIVE || SANDBOX; }
function houseOf(st, u) {
  const H = st.house = st.house || {}, h = H[u] = H[u] || { pc: 0, n: 0, open: {}, own: {}, last: '' };
  HOUSE.forEach(function (r) { r.slots.forEach(function (x) { const k = r.id + ':' + x.id; if (!x.pieces && !x.bones && !x.xmas && !(k in h.open)) h.open[k] = x.looks[0].id; }); });
  return h;
}
function houseNext(h) { // the slot the puzzle is for: the first one not opened yet
  for (let i = 0; i < HOUSE.length; i++) for (let j = 0; j < HOUSE[i].slots.length; j++) { const k = HOUSE[i].id + ':' + HOUSE[i].slots[j].id; if (!HOUSE[i].slots[j].bones && !HOUSE[i].slots[j].xmas && !(HOUSE[i].slots[j].feat && !featOn(HOUSE[i].slots[j].feat)) && !(k in h.open)) return { room: HOUSE[i], slot: HOUSE[i].slots[j], key: k }; }
  return null;
}
// 💛 CARE: daily rituals and family help fill a 100-point bar; a full bar = care level +1 and a puzzle piece
const CARE_NEED = 100, CARE_PET = 5, CARE_GIVE = 10, CARE_VISIT = 10, CARE_HOSTED = 5, BONES_DAY = 2;
const CARE_ACTS = { // an activity is unlocked by its key item; boosters (+5 each) make it worth more (7.12: base 10, no set bonus yet)
  feed: { key: 'pet:bowl', base: 10, boost: ['pet:treats', 'pet:stand'] },
  rest: { key: 'pet:bed', base: 10, boost: ['pet:rug', 'pet:lamp'] },
  play: { key: 'pet:toys', base: 10, boost: [] },
};
function careOf(h, day) { const c = h.care = h.care || { xp: 0, lvl: 0, day: '', done: {}, gave: 0, visited: 0, hosted: 0 }; if (c.day !== day) { c.day = day; c.pts = 0; c.done = {}; c.gave = 0; c.gaveTo = {}; c.visited = 0; c.hosted = 0; c.got = 0; } return c; }
function careVal(h, a) {
  const A = CARE_ACTS[a]; if (!A || !h.open[A.key]) return 0;
  const has = A.boost.filter(function (k) { return h.open[k]; }).length;
  return A.base + 5 * has + xmasCare(h, a);
}
// 💛 where an activity's points come from, for the care panel: [[text, pts], …]; pts 0 = not owned yet (a hint)
const CARE_NAMES = { 'pet:rug': '🟢 Килимок', 'pet:lamp': '💡 Лампа', 'pet:treats': '🍪 Смаколики', 'pet:stand': '🪵 Підставка' };
function careParts(h, a, base) {
  const out = [['база', base]], A = CARE_ACTS[a];
  if (A) { const real = A.boost.filter(houseHas), has = A.boost.filter(function (k) { return h.open[k]; });
    real.forEach(function (k) { out.push([CARE_NAMES[k] || k, h.open[k] ? 5 : 0]); }); // 0 = not bought yet
  }
  const o = (h.xmas || {}).own || {}; XMAS.forEach(function (x) { if (x.kind === 'look' && x.act === a && (o[x.id] || XMAS_ON())) out.push(o[x.id] ? [x.icon + ' ' + x.name, 3] : [x.icon + ' ' + x.name, 0, 3]); }); // ❄️ a winter look: +3 (locked = can buy for ❄️)
  return out;
}
function houseHas(k) { return HOUSE.some(function (r) { return (r.slots || []).some(function (sl) { return 'pet:' + sl.id === k; }); }); } // the item exists in the catalog
function careAdd(h, pts, q) { // returns pieces gained
  const c = h.care; c.xp += pts; c.all = (c.all || 0) + pts; c.pts = (c.pts || 0) + pts; let up = 0;
  while (c.xp >= CARE_NEED) { c.xp -= CARE_NEED; c.lvl++; h.pc++; h.n++; up++; }
  if (q) q.out.push('+' + pts + ' 💛' + (up ? ' · 🎉 Рівень турботи ' + c.lvl + '! +1 🧩' : ''));
  return up;
}
function careView(h, day) {
  const c = careOf(h, day), acts = {};
  Object.keys(CARE_ACTS).forEach(function (a) { const v = careVal(h, a); if (v) acts[a] = { pts: v, done: !!c.done[a], parts: careParts(h, a, CARE_ACTS[a].base) }; });
  if (h.open['pet:tree'] && XMAS_ON()) acts.mood = { pts: XM_MOOD + xmasCare(h, 'mood'), done: !!c.done.mood, parts: careParts(h, 'mood', XM_MOOD) };
  return { xp: c.xp, lvl: c.lvl, need: CARE_NEED, pet: { pts: CARE_PET, done: !!c.done.pet, parts: [['база', CARE_PET]] }, giveParts: [['за кісточку', CARE_GIVE]], visitParts: [['база', CARE_VISIT], ['🏠 тобі, коли гості приходять до тебе (до 2×)', CARE_HOSTED]], acts: acts, gave: c.gave, gaveTo: c.gaveTo || {}, giveMax: BONES_DAY, givePts: CARE_GIVE, visited: c.visited, visitPts: CARE_VISIT, bones: h.bones || 0 };
}
// 📮 MAILBOX: only for bones from the family; every MAIL_H hours a parcel: 🧩 20% · paid colour 30% · 💎 45% · a real treat 5% (paid from the piggy bank)
const MAIL_H = 72;
// 📮 mailbox levels (7.12): level L costs 🦴 L+1 (+🧩 L−2 from level 3); every level −4 h of waiting down to 24 h (level 13);
// after that each level +5% to the wished prize (🧩 / 🎨 / 💎), up to 50%, the others shrink in proportion.
const MAIL_ODDS = { piece: 0, look: 50, gems: 45, treat: 5 }, MAIL_LVL24 = 13, MAIL_MAX = 19; // 15.12: 🧩 only for the norm
function mailLvl(h) { return h.open['pet:mail'] ? h.mailLvl || 1 : 0; }
function mailEvery(h) { return Math.max(24, MAIL_H - 4 * (mailLvl(h) - 1)); }
function mailUpCost(l) { return { bones: l + 1, pc: Math.max(0, l - 2) }; } // to reach level l
function mailOdds(h) { const w = h.mailWant, o = Object.assign({}, MAIL_ODDS), add = Math.max(0, mailLvl(h) - MAIL_LVL24) * 5;
  if (!w || !(w in o) || !o[w] || !add) return o; const want = Math.min(50, Math.max(o[w], o[w] + add)), rest = 100 - o[w];
  Object.keys(o).forEach(function (k) { o[k] = k === w ? want : o[k] * (100 - want) / rest; }); return o; }
function mailRoll(st, id, h, q) {
  const O = mailOdds(h), r0 = Math.random() * 100, x = inv(st, id); let acc = 0, pick = 'gems';
  ['piece', 'look', 'treat', 'gems'].some(function (k) { acc += O[k]; if (r0 < acc) { pick = k; return true; } return false; });
  const r = pick === 'piece' ? 0 : pick === 'look' ? 0.3 : pick === 'treat' ? 0.99 : 0.7; // the old thresholds below
  if (r < 0.20) { h.pc++; h.n++; return { kind: 'piece', icon: '🧩', text: 'Шматочок пазла!' }; }
  if (r < 0.50) {
    const pool = []; HOUSE.forEach(function (rm) { rm.slots.forEach(function (sl) { sl.looks.forEach(function (l) { const k = rm.id + ':' + sl.id; if (!l.free && !l.xmas && !sl.xmas && !h.own[k + ':' + l.id]) pool.push({ k: k, sl: sl, l: l }); }); }); });
    if (pool.length) { const p2 = pool[Math.floor(Math.random() * pool.length)]; h.own[p2.k + ':' + p2.l.id] = 1; return { kind: 'look', icon: '🎨', text: p2.sl.name + ': ' + p2.l.name + ' — тепер твій колір! Постав у Ремонті', key: p2.k, look: p2.l.id }; }
  }
  if (r >= 0.95) {
    const t = TREATS[Math.floor(Math.random() * TREATS.length)];
    const o = { id: (st.treatSeq = (st.treatSeq || 0) + 1), uid: id, items: [{ id: t.id, name: t.name, w: t.w, n: 1, price: t.price }], total: 0, at: Date.now(), done: false, gift: 'mail' }; st.appBank = money((st.appBank || 0) - (+t.price || 0)); led(st, 'app', 'dad', +t.price || 0, 'mail');
    st.treatOrders = (st.treatOrders || []).concat([o]).slice(-50);
    if (st.owner) { const rr = say(st.owner, '📮 ' + b(esc(nameOf(st, id))) + MSG.mailRoll.distaie_z_poshtovoi + esc(t.name) + ' (' + t.w + ')', { inline_keyboard: [[button('✅ ' + verb(st.people[st.owner] || {}, 'Видав', 'Видала'), 'trt:' + o.id)]] }); o.msg = rr && rr.result ? rr.result.message_id : null; }
    return { kind: 'treat', icon: '🍬', text: t.name + '! ' + ownerName(st) + ' скоро видасть 🙂', img: t.img };
  }
  const g = 5 + Math.floor(Math.random() * 11), gn = freeGems(st, id, g); return { kind: 'gems', icon: '💎', text: '+' + g + ' кристалів!' + (gn ? '' : ' (🐷 у скарбничку дня — відкриється з нормою)') };
}
// 🎄 «Підготовка до Різдва» (Dec 1 – Jan 7): a tree for 100 💎 in the doghouse. A care act «святковий настрій» starts a
// 10-minute timer: every family member who comes and taps the tree («charges» it) gets ❄️, 💛 and 💎; the host gets ❄️
// per guest. ❄️ buy decor in the Christmas shop; every item's bonus is forever (even when its look isn't worn).
const XM_TREE = 1, XM_MOOD = 10, XM_MIN = 10, XM_CHARGE = { snow: 10, care: 10, gem: [1, 1], host: 5 }, XM_CLICKS = 10, XM_CLICK_MAX = 5, XM_EX = { gems: 5, snow: 10, max: 3 };
const XMAS = [ // kind: orn — on the tree (+1 💎 to the route chest); look — a winter look of an item (+3 💛 to its act); hung — −5% hunger; dbl — +5% double finds
  { id: 'garland', icon: '✨', name: 'Гірлянда', snow: 15, kind: 'orn' },
  { id: 'balls', icon: '🔴', name: 'Кульки', snow: 25, kind: 'orn' },
  { id: 'gifts', icon: '🎁', name: 'Подарунки під ялинкою', snow: 30, kind: 'dbl', slot: 'gifts' },
  { id: 'sock', icon: '🧦', name: 'Шкарпетка на стіні', snow: 40, kind: 'dbl', slot: 'sock' },
  { id: 'canes', icon: '🍬', name: 'Цукерки-тростинки', snow: 50, kind: 'orn' },
  { id: 'wbowl', icon: '🥣', name: 'Зимова миска', snow: 50, kind: 'look', slot: 'bowl', act: 'feed' },
  { id: 'wbed', icon: '🛏️', name: 'Зимова лежанка', snow: 55, kind: 'look', slot: 'bed', act: 'rest' },
  { id: 'wrug', icon: '🟢', name: 'Зимовий килимок', snow: 55, kind: 'look', slot: 'rug', act: 'walk' },
  { id: 'star', icon: '⭐', name: 'Зірка на верхівку', snow: 65, kind: 'orn' },
  { id: 'wlamp', icon: '💡', name: 'Зимова лампа', snow: 65, kind: 'look', slot: 'lamp', act: 'mood' },
  { id: 'wtoys', icon: '🧸', name: 'Зимові іграшки', snow: 65, kind: 'look', slot: 'toys', act: 'play' },
  { id: 'icicles', icon: '🧊', name: 'Бурульки', snow: 70, kind: 'orn' },
  { id: 'fire', icon: '🔥', name: 'Камін', snow: 80, kind: 'hung', slot: 'fire' },
  { id: 'snowman', icon: '⛄', name: 'Сніговик', snow: 90, kind: 'hung', slot: 'snowman', gift: 1 }, // gift: a holiday window of the advent calendar (no key)
  { id: 'roof', icon: '❄️', name: 'Сніг на даху', snow: 95, kind: 'hung' },
  // 7.12: the second wave — dearer, 2–3 🧩 each, +1 ❄️ to every tree charge; not part of the scarf set (ext)
  { id: 'sock2', icon: '🧦', name: 'Зелена шкарпетка', snow: 100, kind: 'deco', slot: 'sock', look: 'v2', pc: 2, ext: 1 },
  { id: 'wbowl2', icon: '🥣', name: 'Зелена святкова миска', snow: 110, kind: 'deco', slot: 'bowl', look: 'w2', pc: 2, ext: 1 },
  { id: 'wbed2', icon: '🧺', name: 'Кошик-лежанка', snow: 120, kind: 'deco', slot: 'bed', look: 'w2', pc: 2, ext: 1 },
  { id: 'wrug2', icon: '🟢', name: 'Скандинавський килимок', snow: 120, kind: 'deco', slot: 'rug', look: 'w2', pc: 2, ext: 1 },
  { id: 'wcurt', icon: '🪟', name: 'Різдвяні штори', snow: 120, kind: 'deco', slot: 'curtain', look: 'w1', pc: 2, ext: 1 },
  { id: 'wmail', icon: '📮', name: 'Святкова пошта', snow: 130, kind: 'deco', slot: 'mail', look: 'w1', pc: 2, ext: 1 },
  { id: 'xbone', icon: '🦴', name: 'Святкова кісточка', snow: 140, kind: 'deco', slot: 'bone', look: 'w1', pc: 3, ext: 1 },
  { id: 'snowman2', icon: '⛄', name: 'Сніговик у шапці', snow: 150, kind: 'deco', slot: 'snowman2', look: 'v1', pc: 3, ext: 1, gift: 1 },
  { id: 'snowman3', icon: '⛄', name: 'Сніговичка з бантиком', snow: 150, kind: 'deco', slot: 'snowman3', look: 'v1', pc: 3, ext: 1, gift: 1 },
  { id: 'shelf', icon: '🖼', name: 'Святкова поличка', snow: 160, kind: 'deco', slot: 'wshelf', look: 'w1', pc: 3, ext: 1 },
  { id: 'shelf2', icon: '🖼', name: 'Поличка з оленем', snow: 180, kind: 'deco', slot: 'wshelf', look: 'w2', pc: 3, ext: 1 },
];
const XM_PC_SNOW = 50; // 🧩 one a day for 50 ❄️
const XM_PC = 1; // 🧩 a puzzle piece for every Christmas step (7.12)
const XM_FX = { orn: '+1 💎 до скрині маршруту', look: '+3 💛', hung: '−5% голоду', dbl: '+10% шанс подвоїти 💎 скрині', deco: '+1 ❄️ щоразу, коли заряджаєш ялинку' }; // 3.12: once a day (the chest), not every walk
function xmFx(i) { return i.kind === 'look' && i.act === 'walk' ? '+1 💛 за кожну зупинку маршруту' : XM_FX[i.kind]; }
function XMAS_ON() { if (SANDBOX) return true; const md = Utilities.formatDate(new Date(), 'Europe/Kiev', 'MM-dd'); return md >= '12-01' || md <= '01-07'; }
function xmAvail(h, i) { if (i.gift) return true; return i.kind === 'look' || i.kind === 'deco' && !i.wall && i.slot !== 'wshelf' ? !!h.open['pet:' + i.slot] : true; } // a look of an item needs the item itself // a winter look needs the item itself (puzzles first)
function xmOf(h) { return h.xmas = h.xmas || { snow: 0, own: {} }; }
function xmasCare(h, act) { const o = (h.xmas || {}).own || {}; return XMAS.filter(function (x) { return x.kind === 'look' && x.act === act && o[x.id]; }).length * (act === 'walk' ? 1 : 3); } // the winter rug: +1 a stop (walks are many)
function xmasFx(h) { const o = (h.xmas || {}).own || {}, n = function (k) { return XMAS.filter(function (x) { return x.kind === k && o[x.id]; }).length; };
  return { gem: n('orn'), dbl: 10 * n('dbl'), hung: n('hung'), set: XMAS.every(function (x) { return x.ext || o[x.id]; }),
    chSnow: 2 * n('orn') + n('look') + n('deco'), chGem: n('dbl') + n('hung') }; } // while charging (the event only): ornaments +2 ❄️, winter looks +1 ❄️, furniture +1 💎
function xSync(st, id) { const pe = petOf(st, id), h = (st.house || {})[id]; if (petOk(pe)) pe.leash = leashN(st, String(id), dayKey(Date.now(), st.cfg)); if (!petOk(pe) || !h) return; const f = xmasFx(h); pe.x = { gem: f.gem, dbl: f.dbl, hung: f.hung, set: f.set }; }
function scarfRoll() { const r = Math.random(); return r < 0.7 ? 1 : r < 0.9 ? 2 : 3; } // 🧣 +1–3 💎 to the chest (70/20/10, not shown)
function xmMoodLeft(h) { const t = (h.xmas || {}).moodAt || 0; return Math.max(0, t + XM_MIN * 60000 - Date.now()); }
function xmasMood(st, id, h) { // the pet sings by the tree: 10 minutes for the family to come and charge it
  const x = xmOf(h); x.moodAt = Date.now(); x.chargedBy = {};
  const dn = (h.dog || {}).name || 'Цуценя', who = nameOf(st, id);
  Object.keys(st.people || {}).forEach(function (u) { if (u === String(id)) return; try { say(Number(u), '🎄 ' + esc(dn) + ' (' + esc(who) + MSG.xmasMood.spivaie_koliadky_bilia + XM_MIN + MSG.xmasMood.khv_shchob_pryity + XM_CHARGE.snow + ', 💛 +' + XM_CHARGE.care + ', 💎 +' + XM_CHARGE.gem[0] + '–' + XM_CHARGE.gem[1] + MSG.xmasMood.vidkryi_dim_u); } catch (e) {} });
}
function xmasGuest(st, me, h2) { const x = h2.xmas || {}, o = x.own || {}; return { orn: XMAS.filter(function (i) { return i.kind === 'orn' && o[i.id]; }).map(function (i) { return i.id; }), roof: !!o.roof, mood: xmMoodLeft(h2), charged: !!((x.chargedBy || {})[me]), on: XMAS_ON() }; }
function xmasView(st, id, h) {
  const on = XMAS_ON(); if (!on && !h.xmas) return null;
  const x = xmOf(h), day = dayKey(Date.now(), st.cfg), f = xmasFx(h), o = x.own;
  return { on: on, tree: !!h.open['pet:tree'], treePrice: XM_TREE, snow: Math.round(x.snow || 0), mood: xmMoodLeft(h), moodMin: XM_MIN, moodDone: !!(careOf(h, day).done || {}).mood,
    clicks: x.cday === day ? x.cn || 0 : 0, clickMax: XM_CLICK_MAX * XM_CLICKS, perClick: XM_CLICKS,
    charge: { snow: XM_CHARGE.snow + f.chSnow, care: XM_CHARGE.care, gem: [XM_CHARGE.gem[0] + f.chGem, XM_CHARGE.gem[1] + f.chGem], host: XM_CHARGE.host },
    chargedToday: x.chDay === day, ex: { gems: XM_EX.gems, snow: XM_EX.snow, n: x.exDay === day ? x.exN || 1 : 0, max: XM_EX.max, done: x.exDay === day && (x.exN || 1) >= XM_EX.max }, choco: chocoOn(st, id),
    orn: XMAS.filter(function (i) { return i.kind === 'orn' && o[i.id]; }).map(function (i) { return i.id; }), roof: !!o.roof,
    fx: f, set: f.set, guests: Object.keys(x.chargedBy || {}).length,
    pc: XM_PC, pcSnow: XM_PC_SNOW, pcToday: x.pcDay === day, setN: XMAS.filter(function (i) { return !i.ext; }).length, setOwn: XMAS.filter(function (i) { return !i.ext && o[i.id]; }).length,
    shop: XMAS.map(function (i) { return { id: i.id, icon: i.icon, name: i.name, snow: i.snow, kind: i.kind, fx: xmFx(i), own: !!o[i.id], slot: i.slot || '', look: i.look || '', pc: i.pc || XM_PC, avail: xmAvail(h, i), gift: !!i.gift && advLive(st, Date.now()), win: advWin(i.id), wopen: advIsOpen(h, advWin(i.id) || 1) || !advLive(st, Date.now()) || !advWin(i.id) }; }), adv: advView(st, id, h, Date.now()) };
}
// 🗓 ADVENT CALENDAR (15.12): 31 windows of December. A done norm (also a vacation and the holidays) gives a 🔑 once a day;
// the key opens the oldest closed window up to today. A window lets you BUY its Christmas item (❄️ + 🧩 as before) — a closed one
// can't be bought at all — and some windows also hold a bonus. A window whose item is already bought is open; its bonus waits for a tap.
const ADV_TO = '2026-12-31', ADV_REST = ['12-25', '12-27', '12-31']; // holidays: the norm counts by itself, for everyone
const ADV_KEY_SNOW = 50; // 15.12: the decor is no longer sold — keys are (a norm gives one a day for free)
const ADV_DISC = { n: 5, k: 3 }, ADV_BDAY = 100, ADV_STYLE_GEMS = 10;
const ADV = [ // index = window − 1 · it: the item it lets you buy · gift: a free item (on its date, no key) · b: bonus (gem, disc, style, bday)
  { it: 'garland' }, { it: 'balls' }, { it: 'gifts' }, { it: 'sock', b: { gem: 10 } }, { it: 'canes' }, { it: 'wbowl' }, { it: 'wbed' }, { it: 'wrug' },
  { it: 'star', b: { disc: 1 } }, { it: 'wlamp' }, { it: 'wtoys' }, { it: 'icicles' }, { it: 'fire', b: { style: 1 } }, { it: 'roof' }, { it: 'sock2' },
  { it: 'wbowl2' }, { it: 'wbed2', b: { gem: 10 } }, { it: 'wrug2' }, { it: 'wmail' }, { it: 'xbone' }, { it: 'shelf', b: { disc: 1 } }, { it: 'wcurt', b: { gem: 10 } },
  { it: 'shelf2' }, { b: { style: 1, gem: 10 } }, { gift: 'snowman', b: { gem: 50 } }, { b: { disc: 1 } }, { gift: 'snowman3', b: { bday: 1 } },
  { b: { gem: 10 } }, { b: { style: 1 } }, { b: { disc: 1 } }, { gift: 'snowman2', b: { gem: 50 } }];
function advLive(st, now) { return featOn('advent'); } // the calendar is shown and the shop is locked by it
function advOn(st, now) { return advLive(st, now) && dayKey(now, st.cfg) <= ADV_TO; } // keys are given
function advRest(st, now) { return advOn(st, now) && ADV_REST.indexOf(dayKey(now, st.cfg).slice(5)) >= 0; }
function advToday(st, now) { const d = dayKey(now, st.cfg); return d.slice(5, 7) === '12' ? Number(d.slice(8)) : d.slice(5, 7) === '01' ? 31 : 0; }
function advOf(h) { h.adv = h.adv || {}; h.adv.o = h.adv.o || {}; h.adv.got = h.adv.got || {}; return h.adv; }
function advIsOpen(h, n) { const w = ADV[n - 1], o = (h.xmas || {}).own || {}; return !!((h.adv || {}).o || {})[n] || !!(w.it && o[w.it]) || !!(w.gift && o[w.gift]); }
function advWin(id) { for (let i = 0; i < ADV.length; i++) if (ADV[i].it === id || ADV[i].gift === id) return i + 1; return 0; }
function advNext(h, today) { for (let n = 1; n <= Math.min(today, ADV.length); n++) if (!ADV[n - 1].gift && !advIsOpen(h, n)) return n; return 0; } // the oldest closed window
function advKey(st, id, now) { // 🔑 one a day, when the norm is done
  id = String(id); const h = (st.house || {})[id]; if (!h || !h.open['pet:tree'] || !advOn(st, now) || !dwNormOk(st, id, now)) return;
  const v = advOf(h), day = dayKey(now, st.cfg); if (v.kd === day) return; v.kd = day; v.keys = (v.keys || 0) + 1;
  if (advRest(st, now)) housePiece(st, id, day); // the holiday's norm brings its 🧩 too
}
function advStyle(st, id) { // 🎨 a random winter style the person doesn't have yet
  const L = []; Object.keys(WINTER_LOOKS).forEach(function (k) { WINTER_LOOKS[k].forEach(function (key) { const e = (LOOKS[k] || []).filter(function (z) { return z[0] === key; })[0];
    if (e && !lookOwns(st, id, k, key)) L.push([k, key, k === 'av' ? 'аватар ' + key : (k === 'ti' && (st.people[id] || {}).female === false && e[3] ? e[3] : e[2])]); }); });
  if (!L.length) return ''; const p = L[Math.floor(Math.random() * L.length)];
  st.lookOwn = st.lookOwn || {}; st.lookOwn[id] = st.lookOwn[id] || {}; st.lookOwn[id][p[0] + ':' + p[1]] = dayKey(Date.now(), st.cfg); return p[2];
}
function advGive(st, id, h, n) { // what is inside window n, once: cards for the app to show one by one
  const v = advOf(h), w = ADV[n - 1], b = w.b || {}, x = inv(st, id), C = [];
  if (v.got[n]) return C; v.got[n] = 1;
  const it = XMAS.filter(function (i) { return i.id === (w.it || w.gift); })[0];
  if (it && !xmOf(h).own[it.id]) { const q2 = { out: [] }; xmGive(st, id, h, it, q2); C.push({ img: 'img/advent/w' + n + '.png', t: it.name, s: xmFx(it) });
    if (q2.out.join().indexOf('🧣') >= 0) C.push({ ic: '🧣', t: 'Уся колекція!', s: 'Шарф: +1 зупинка на маршруті щодня і +1–3 💎. І 🧩 у подарунок' }); }
  if (b.gem) { x.gems = money(x.gems + b.gem); C.push({ ic: '💎', t: '+' + b.gem + ' 💎' }); }
  if (b.disc) { x.disc = { n: ADV_DISC.n, left: ((x.disc && x.disc.n === ADV_DISC.n ? x.disc.left : 0) || 0) + ADV_DISC.k }; C.push({ ic: '🏷', t: 'Купон −' + ADV_DISC.n + ' 💎', s: 'на ' + ADV_DISC.k + ' покупки в Крамниці' }); }
  if (b.style) { const s = advStyle(st, id); if (s) C.push({ ic: '🎨', t: s, s: 'Зимовий стиль — уже твій' }); else { x.gems = money(x.gems + ADV_STYLE_GEMS); C.push({ ic: '💎', t: '+' + ADV_STYLE_GEMS + ' 💎' }); } }
  if (b.bday && (st.people[id] || {}).bday === '12-' + n) { x.gems = money(x.gems + ADV_BDAY); Object.keys(EXCL).forEach(function (k) { giveExcl(st, id, k, 7); });
    C.push({ ic: '🎂', t: 'З днем народження!', s: '+' + ADV_BDAY + ' 💎' }, { ic: '👑', t: 'Корона, сяйво й веселка', s: 'усі ексклюзиви на 7 днів' }); }
  return C;
}
function advClosed(h, today) { let k = 0; for (let n = 1; n <= Math.min(today, ADV.length); n++) if (!ADV[n - 1].gift && !advIsOpen(h, n)) k++; return k; }
function advOp(st, id, h, a, q) { // a tap on window n · 'advbuy': a key for ❄️
  const now = Date.now(), v = advOf(h), today = advToday(st, now);
  if (!h.open['pet:tree']) { q.out.push('Спершу постав ялинку 🎄'); return; }
  if (a.op === 'advbuy') { const x = xmOf(h);
    if (!advOn(st, now) && !SANDBOX) { q.out.push('Календар зачинено'); return; }
    if ((v.keys || 0) >= advClosed(h, SANDBOX ? 31 : today)) { q.out.push('Ключів вистачає на всі віконця до сьогодні ✨'); return; }
    if ((x.snow || 0) < ADV_KEY_SNOW) { q.out.push('Не вистачає ' + (ADV_KEY_SNOW - Math.round(x.snow || 0)) + ' ❄️'); return; }
    x.snow -= ADV_KEY_SNOW; v.keys = (v.keys || 0) + 1; q.out.push('🔑 +1 ключ'); return; }
  const n = Math.floor(Number(a.n)) || 0, w = ADV[n - 1]; if (!w) return;
  advKey(st, id, now);
  if (advIsOpen(h, n)) { if (v.got[n] || !w.b) { q.out.push('Це віконце вже відкрите'); return; } } // a window whose item was bought before: its bonus is still inside
  else {
    if (!advLive(st, now) || !XMAS_ON()) { q.out.push('Календар зачинено'); return; }
    if (n > today && !SANDBOX) { q.out.push('Віконце ' + n + ' відкриється ' + n + ' грудня'); return; }
    if (!w.gift) { const nx = advNext(h, SANDBOX ? 31 : today); if (nx !== n && !SANDBOX) { q.out.push('Спершу — віконце ' + nx); return; }
      if (!(v.keys > 0) && !SANDBOX) { q.out.push('🔑 Потрібен ключ: закрий норму або купи за ' + ADV_KEY_SNOW + ' ❄️'); return; } if (v.keys > 0) v.keys--; } // the beta: no key needed
    v.o[n] = 1;
  }
  q.res = { n: n, cards: advGive(st, id, h, n) };
}
function advView(st, id, h, now) {
  if (!advLive(st, now)) return null; const v = advOf(h), o = xmOf(h).own;
  return { test: SANDBOX, today: advToday(st, now), keys: advOn(st, now) || SANDBOX ? v.keys || 0 : 0, keySnow: ADV_KEY_SNOW, closed: advClosed(h, SANDBOX ? 31 : advToday(st, now)), next: advNext(h, advToday(st, now)), rest: advRest(st, now),
    w: ADV.map(function (w, i) { const n = i + 1, it = XMAS.filter(function (z) { return z.id === (w.it || w.gift); })[0], b = w.b || {};
      return { n: n, it: it ? it.id : '', name: it ? it.name : '', icon: it ? it.icon : '', gift: !!w.gift, open: advIsOpen(h, n), own: !!(it && o[it.id]), got: !!v.got[n],
        b: b.gem ? '💎 ' + b.gem : b.disc ? '🏷 −' + ADV_DISC.n + ' 💎' : b.style ? '🎨' : b.bday ? '🎂' : '', bi: b.disc ? '🏷' : b.style ? '🎨' : b.gem ? '💎' : b.bday ? '🎂' : '' }; }) };
}
function xmGive(st, id, h, it, q) { // the item becomes the person's: from a purchase or a gift
  const x = xmOf(h); x.own[it.id] = 1;
  if (it.kind === 'look') h.own['pet:' + it.slot + ':w1'] = 1;
  else if (it.look) { const k = 'pet:' + it.slot; h.own[k + ':' + it.look] = 1; if (!h.open[k]) { h.newKey = k; h.newAt = Date.now(); } h.open[k] = it.look; } // a new look goes on at once
  else if (it.slot) { h.open['pet:' + it.slot] = 'v1'; h.newKey = 'pet:' + it.slot; h.newAt = Date.now(); }
  xSync(st, id); q.out.push('🎉 ' + it.icon + ' ' + it.name + '! ' + xmFx(it));
  if (!it.ext && xmasFx(h).set) { h.pc++; h.n++; /* the scarf: once, when the first set is complete */ q.out.push('🧣 Уся колекція! Шарф: +1 зупинка на маршруті щодня і +1–3 💎 до скрині. І 🧩 у подарунок'); if (st.group) sayK(st, 'xmset:' + id, '🧣 ' + esc(nameOf(st, id)) + MSG.xmasOp.prykras + ((st.people[id] || {}).female ? MSG.xmasOp.yla : MSG.xmasOp.yv) + MSG.xmasOp.budku_do_rizdva); }
}
function xmasOp(st, id, h, op, a, q) {
  const x = xmOf(h), day = dayKey(Date.now(), st.cfg), inv0 = inv(st, id);
  if (!XMAS_ON() && op !== 'xbuy') { q.out.push('Свято вже минуло 🎄'); return; }
  if (op === 'xpc') { // 🧩 one puzzle piece a day for ❄️
    if (x.pcDay === day) { q.out.push('Сьогодні вже купував — завтра ще 🧩'); return; }
    if ((x.snow || 0) < XM_PC_SNOW) { q.out.push('Не вистачає ' + (XM_PC_SNOW - Math.round(x.snow || 0)) + ' ❄️'); return; }
    x.snow -= XM_PC_SNOW; x.pcDay = day; h.pc = (h.pc || 0) + 1; h.n = (h.n || 0) + 1; q.out.push('🧩 +1 пазл'); return;
  }
  if (op === 'buyTree') {
    if (h.open['pet:tree']) { q.out.push('Ялинка вже стоїть 🎄'); return; }
    if (inv0.gems < XM_TREE) { q.out.push('Не вистачає ' + money(XM_TREE - inv0.gems) + ' 💎'); return; }
    inv0.gems = money(inv0.gems - XM_TREE); dayAdd(st, id, 'home', XM_TREE); h.open['pet:tree'] = 'v1'; h.newKey = 'pet:tree'; h.newAt = Date.now();
    q.out.push('🎄 Ялинка в будці! Починається підготовка до Різдва'); return;
  }
  if (op === 'tclick') { // the client sends one call per 10 taps
    if (!h.open['pet:tree']) return; if (x.cday !== day) { x.cday = day; x.cn = 0; }
    if (x.cn >= XM_CLICK_MAX * XM_CLICKS) { q.out.push('Ялинка втомилась від обіймів — завтра ще ❄️'); return; }
    x.cn += XM_CLICKS; x.snow = (x.snow || 0) + 1; q.out.push('❄️ +1'); return;
  }
  if (op === 'charge') { // ⚡ a guest charges the host's tree while it sings
    const u = String(a.uid || ''), h2 = (st.house || {})[u]; if (!h2 || u === id || !h2.open['pet:tree']) { q.out.push('Тут немає ялинки'); return; }
    const x2 = xmOf(h2); if (!xmMoodLeft(h2)) { q.out.push('Ялинка спить 😴 Заряджати можна, коли улюбленець співає біля неї (10 хв)'); return; }
    x2.chargedBy = x2.chargedBy || {}; if (x2.chargedBy[id]) { q.out.push('Ти вже ' + verb(st.people[id] || {}, 'зарядив', 'зарядила') + ' цю ялинку ✨'); return; }
    x2.chargedBy[id] = Date.now(); const f = xmasFx(h), sn = (XM_CHARGE.snow + f.chSnow) * (chocoOn(st, id) ? 2 : 1), gm = XM_CHARGE.gem[0] + Math.floor(Math.random() * (XM_CHARGE.gem[1] - XM_CHARGE.gem[0] + 1)) + f.chGem;
    x.snow = (x.snow || 0) + sn; const gNow = freeGems(st, id, gm); x.chDay = day; x.chTo = x.chDay === day && x.chToDay === day ? x.chTo || {} : {}; x.chToDay = day; x.chTo[u] = 1; careOf(h, day); careAdd(h, XM_CHARGE.care);
    firstMark(st, id, 'trees', Object.keys(st.house || {}).filter(function (k) { return k !== String(id) && (st.house[k].open || {})['pet:tree']; }).every(function (k) { return x.chTo[k]; }));
    const hs = XM_CHARGE.host * (chocoOn(st, u) ? 2 : 1); inboxAdd(st, u, '✨', esc(nameOf(st, id)) + ' ' + ((st.people[id] || {}).female ? 'зарядила' : 'зарядив') + ' твою ялинку', { snow: hs });
    q.res = { snow: sn, gems: gm, care: XM_CHARGE.care }; q.out.push('✨ Ялинку заряджено! ❄️ +' + sn + ' · 💎 +' + gm + (gNow ? '' : ' 🐷') + ' · 💛 +' + XM_CHARGE.care);
    return;
  }
  if (op === 'xchg') {
    const en = x.exDay === day ? x.exN || 1 : 0;
    if (en >= XM_EX.max) { q.out.push('Сьогодні вже ' + XM_EX.max + ' обміни — завтра ще'); return; }
    if (inv0.gems < XM_EX.gems) { q.out.push('Не вистачає 💎'); return; }
    inv0.gems = money(inv0.gems - XM_EX.gems); dayAdd(st, id, 'home', XM_EX.gems); x.snow = (x.snow || 0) + XM_EX.snow; x.exDay = day; x.exN = en + 1; q.out.push('❄️ +' + XM_EX.snow + ' (' + (en + 1) + '/' + XM_EX.max + ')'); return;
  }
  if (op === 'xbuy') {
    const it = XMAS.filter(function (i) { return i.id === String(a.id); })[0]; if (!it) return;
    if (!h.open['pet:tree']) { q.out.push('Спершу постав ялинку 🎄'); return; }
    if (x.own[it.id]) { q.out.push('Вже є'); return; }
    if (!xmAvail(h, it)) { q.out.push('Спершу збери пазл для цієї речі 🧩'); return; }
    if (advLive(st, Date.now())) { q.out.push('🗓 Святкові речі тепер у віконцях адвент-календаря'); return; }
    const nx = XMAS.filter(function (i) { return !x.own[i.id] && !(i.gift && advLive(st, Date.now())) && xmAvail(h, i); })[0]; if (nx && nx.id !== it.id) { q.out.push('Спершу — ' + nx.icon + ' ' + nx.name); return; } // one by one: the next item opens after the previous
    if ((x.snow || 0) < it.snow) { q.out.push('Не вистачає ' + (it.snow - Math.round(x.snow || 0)) + ' ❄️'); return; }
    const npc = it.pc || XM_PC; if ((h.pc || 0) < npc) { q.out.push('Потрібно ' + npc + ' 🧩 (є ' + (h.pc || 0) + ')'); return; }
    x.snow -= it.snow; h.pc -= npc; xmGive(st, id, h, it, q); // 7.12: every step of the event takes 🧩 too
    return;
  }
}
// 📬 Пошта: everything that happened while the player was away (a guest, a joint walk, a charged tree, a bone…) lands
// as a letter in the mailbox. Currencies wait in the letter (💎 ❄️ 💛 🦴 🍖) until «Забрати все»; walks and levels
// are credited at once (the letter only tells). Letters older than 7 days are credited automatically.
const INBOX_DAYS = 7, INBOX_MAX = 60;
function inboxAdd(st, uid, ic, text, rw) {
  uid = String(uid); if (!st.people[uid]) return; const h = houseOf(st, uid), L = h.inbox = h.inbox || [];
  L.push({ id: (h.inboxN = (h.inboxN || 0) + 1), at: Date.now(), ic: ic, t: text, rw: rw || null });
  while (L.length > INBOX_MAX) inboxApply(st, uid, h, [L.shift()]);
}
function inboxApply(st, uid, h, list) { // credit the rewards of these letters → totals
  const T = { gems: 0, snow: 0, care: 0, bones: 0, meat: 0, pc: 0 }, day = dayKey(Date.now(), st.cfg);
  list.forEach(function (l) { const r = l.rw || {}; ['gems', 'snow', 'care', 'bones', 'meat'].forEach(function (k) { T[k] += r[k] || 0; }); });
  if (T.gems) inv(st, uid).gems = money(inv(st, uid).gems + T.gems);
  if (T.snow) { const x = xmOf(h); x.snow = (x.snow || 0) + T.snow; }
  if (T.bones) h.bones = (h.bones || 0) + T.bones;
  if (T.meat) h.meat = (h.meat || 0) + T.meat;
  if (T.care) { careOf(h, day); T.pc = careAdd(h, T.care); }
  return T;
}
function inboxView(st, uid, h) {
  const L = h.inbox = h.inbox || [], old = L.filter(function (l) { return Date.now() - l.at > INBOX_DAYS * 86400000; });
  if (old.length) { inboxApply(st, uid, h, old); h.inbox = L.filter(function (l) { return old.indexOf(l) < 0; }); }
  return h.inbox.map(function (l) { return { id: l.id, at: l.at, ic: l.ic, t: l.t, rw: l.rw }; });
}
const HOUSE_PIECE_GEMS = 15; // one extra puzzle piece a day, only after the norm is closed
function housePiece(st, u, day) { if (!houseOn()) return; const h = houseOf(st, u); if (h.last === day) return; h.last = day; h.pc++; h.n++; }
// 🐾 a walk = a stop of «Маршрут дня» harvested with a fed pet. Walks give paws (levels) and small finds; the full route — a chest.
const WALK_LAPS = [4, 6, 8, 12, 40, 50, 60, 72, 84];         // paws from level N to N+1
const WALK_COST = 8, WALK_MIN = 50, CARE_COST = 10, FOOD_GEMS = 2, FOOD_FED = 10, MEAT_FED = 15;
// 🥣 the feeder (7.12): level 2+ feeds the pet by itself from its stock. Capacity 10 on level 2, +5 a level, up to level 10.
// Level L costs 🦴 (L+2) and 🧩 L (level 2: 4 🦴 + 2 🧩, level 3: 5 🦴 + 3 🧩 …). «Закупити корм» fills it, 1 💎 a portion.
const FEEDER_MAX = 10, FEEDER_GEM = 1;
function feederOf(h) { return h.feeder = h.feeder || { lvl: 1, stock: 0 }; }
function feederCap(l) { return l >= 2 ? 10 + (l - 2) * 5 : 0; }
function feederCost(l) { return { bones: l + 2, pc: l }; } // to reach level l
function feederEat(st, id, pe, now) { // the feeder tops the bowl up: a portion whenever there is room for it
  const h = (st.house || {})[id]; if (!h || !h.feeder || h.feeder.lvl < 2) return; const F = h.feeder, x = inv(st, id); let n = 0;
  while (pe.fed <= 100 - FOOD_FED && (F.stock > 0 || x.food > 0)) { if (F.stock > 0) F.stock--; else x.food--; pe.fed += FOOD_FED; pe.meals = (pe.meals || 0) + 1; n++; }
  if (n) { const c = careOf(h, dayKey(now, st.cfg)); if (!c.done.feed && careVal(h, 'feed')) { c.done.feed = 1; careAdd(h, careVal(h, 'feed')); } }
}
function petHungerDay(pet) { return Math.round((30 + 2 * ((pet.lvl || 1) - 1)) * (1 - 0.05 * ((pet.x || {}).hung || 0)) * 10) / 10; } // 🎄 fireplace, snowman, snow on the roof: −5% each
// the clothes tree: 3 branches, 4 items each; the next one stays a secret until the previous is bought
const PET_TREE = {
  head: { title: 'Голова', what: 'більше 💎', items: [
    { id: 'cap', icon: '🧢', name: 'Кепка', lvl: 2, free: true, gem: 10 },
    { id: 'panama', icon: '👒', name: 'Панамка', laps: 30, price: 40, bones: 1, gem: 20 },
    { id: 'ushanka', icon: '🪖', name: 'Вушанка', care: 300, price: 80, bones: 2, gem: 35 },
    { id: 'helmet', icon: '⛑️', name: 'Шолом шукача', lvl: 8, laps: 150, price: 150, bones: 4, gem: 50 }] },
  body: { title: 'Тіло', what: 'турбота й удача', items: [
    { id: 'sweater', icon: '🧥', name: 'Светр', lvl: 3, free: true, care: 0, plus: 2 },
    { id: 'raincoat', icon: '🧥', name: 'Дощовик', care: 200, price: 50, bones: 1, plus: 5 },
    { id: 'vest', icon: '🦺', name: 'Жилет з кишенями', laps: 60, price: 100, bones: 3, plus: 5, dbl: 10 },
    { id: 'backpack', icon: '🎒', name: 'Рюкзак скарбів', lvl: 9, care: 300, price: 150, bones: 4, plus: 5, dbl: 20 }] },
  legs: { title: 'Ніжки', what: 'менше втоми, більше прогулянок', items: [
    { id: 'socks', icon: '🧦', name: 'Шкарпетки', lvl: 5, free: true, cost: 6 },
    { id: 'shoes', icon: '👞', name: 'Черевики', laps: 40, price: 60, bones: 2, cost: 5 },
    { id: 'striders', icon: '👢', name: 'Чоботи-скороходи', care: 300, price: 120, bones: 3, cost: 5, walk: 1 },
    { id: 'rockets', icon: '🚀', name: 'Ракетні кросівки', lvl: 10, price: 200, bones: 5, cost: 3, walk: 1 }] } };
function petGear(pet) { // what is worn → the effects
  const g = pet.gear || {}, f = { gem: 0, plus: 0, dbl: 0, cost: WALK_COST, walk: 0 };
  Object.keys(PET_TREE).forEach(function (b) { const it = PET_TREE[b].items.filter(function (x) { return x.id === g[b]; })[0]; if (!it) return;
    if (it.gem) f.gem = it.gem; if (it.plus) f.plus = it.plus; if (it.dbl) f.dbl = it.dbl; if (it.cost) f.cost = it.cost; if (it.walk) f.walk = it.walk; });
  return f;
}
function petAutoWear(pet) { // a free item is put on by itself when it opens, if nothing is worn there
  pet.gear = pet.gear || {}; Object.keys(PET_TREE).forEach(function (b) { const it = PET_TREE[b].items[0]; if (!pet.gear[b] && it.free && (pet.lvl || 1) >= it.lvl && !pet['gearOff_' + b]) pet.gear[b] = it.id; });
}
function petWalksMax(pet, st, id) { return Math.min(ROUTE_SEGS.reduce(function (a, s) { return a + s.length; }, 0), routeBase(pet.lvl || 1) + routeExtraMax(pet) + (st ? leashN(st, id, pet.route ? pet.route.day : '') : 0)); } // every stop of the route: the chest ones, bonus, 🦮 leashes, 👟 boots / 🧣 the set
function petWalksToday(st, pet, now) { return pet.walkDay === dayKey(now, st.cfg) ? pet.walks || 0 : 0; }
function treeState(st, id, pet, h) { // per item: 'own' | 'buy' (open, can be bought) | 'lock' (visible: the next one) | 'hidden'
  const care = (h.care || {}).all || 0, own = pet.tree || {};
  const out = {}; Object.keys(PET_TREE).forEach(function (b) {
    let prevOwned = true; out[b] = { title: PET_TREE[b].title, what: PET_TREE[b].what, wear: (pet.gear || {})[b] || '', items: PET_TREE[b].items.map(function (it) {
      const isOwn = !!own[it.id] || (it.free && (pet.lvl || 1) >= it.lvl);
      const need = []; if (it.lvl && (pet.lvl || 1) < it.lvl) need.push({ k: 'lvl', have: pet.lvl || 1, need: it.lvl }); if (it.laps && (pet.lapsAll || 0) < it.laps) need.push({ k: 'laps', have: pet.lapsAll || 0, need: it.laps }); if (it.care && !it.free && care < it.care) need.push({ k: 'care', have: care, need: it.care });
      const state = isOwn ? 'own' : !prevOwned ? 'hidden' : need.length ? 'lock' : 'buy';
      prevOwned = isOwn;
      return state === 'hidden' ? { id: it.id, state: state } : { id: it.id, icon: it.icon, name: it.name, state: state, need: need, price: it.price || 0, bones: it.bones || 0, free: !!it.free, lvl: it.lvl || 0,
        gem: it.gem || 0, plus: it.plus || 0, dbl: it.dbl || 0, cost: it.cost || 0, walk: it.walk || 0 };
    }) }; });
  return out;
}
// 💛 a walk's care for the care panel: [[text, pts, lockPts]] — pts 0 + lockPts = could have it
function walkParts(st, id, pe, h, now) {
  const g = pe.gear || {}, body = PET_TREE.body.items.filter(function (x) { return x.id === g.body; })[0], out = [['база', 3]];
  out.push(body && body.plus ? [body.icon + ' ' + body.name, body.plus] : ['🧥 одяг на тіло', 0, 5]);
  const o = (h.xmas || {}).own || {}; XMAS.forEach(function (x) { if (x.kind === 'look' && x.act === 'walk' && (o[x.id] || XMAS_ON())) out.push(o[x.id] ? [x.icon + ' ' + x.name, 1] : [x.icon + ' ' + x.name, 0, 1]); });
  out.push(huntOn(st, id, now) ? ['🐾 Разом на полювання', HUNT_CARE] : ['🐾 Разом на полювання', 0, HUNT_CARE]);
  return out;
}
// 🍬 the fortune wheel: candies, the chance is the inverse of the price; the fund's safe pays, the owner hands them out
const CANDY_DEF = [['bimbom', 'BIM BOM', 2], ['yummis', 'YUMMIS', 3], ['bee', 'Бджілка', 3], ['mak', 'Мак', 10], ['romashka', 'Ромашка', 6], ['milk', 'Стакан молока', 3], ['tofelini', 'Тофеліні', 4], ['lolli', 'LolliPops', 6]];
const WHEEL_BAN = 3, WHEEL_WANT = 5, WHEEL_RE = 10, WHEEL_RE_STEP = 5, WHEEL_RE_MAX = 3;
function candies(st) { if (!st.candies) st.candies = CANDY_DEF.map(function (c) { return { id: c[0], name: c[1], price: c[2], on: 1 }; }); return st.candies; }
function candyOn(st) { return candies(st).filter(function (c) { return c.on; }); }
function wheelOdds(st, ban, want) { const L = candyOn(st).filter(function (c) { return c.id !== ban; }), w = L.map(function (c) { return (1 / c.price) * (c.id === want ? 2 : 1); }), t = w.reduce(function (a, x) { return a + x; }, 0);
  return L.map(function (c, i) { return { id: c.id, p: t ? w[i] / t : 0 }; }); }
function wheelPick(st, ban, want) { const O = wheelOdds(st, ban, want); let r = Math.random(), acc = 0; for (let i = 0; i < O.length; i++) { acc += O[i].p; if (r < acc) return O[i].id; } return O.length ? O[O.length - 1].id : ''; }
function wheelRes(st, res, ban) { res = String(res || ''); return res && res !== ban && candyOn(st).some(function (c) { return c.id === res; }) ? res : ''; } // 7.12: the phone draws the spin itself (same odds)
function wheelTake(st, id, r, i) { return wheelTakeW(st, id, r.wheels[i]); }
// 🎁 7.12 loyalty: one free spin a day for everyone, right when the app opens (the safe pays, like the route's wheels)
function dWheel(st, id) { const d = dayKey(Date.now(), st.cfg); st.dwheel = st.dwheel || {}; let w = st.dwheel[id];
  if (!w || w.day !== d) { if (w && (w.st === 'spun' || w.st === 'wait')) { if (((st.normLog[w.day] || {})[id]) === 1) { w.st = 'spun'; wheelTakeW(st, id, w); } else w.st = 'lost'; } w = st.dwheel[id] = { day: d, st: 'ready' }; } return w; }
// 🍬 14.12: the daily prize waits for the norm (😴 lazy boost doesn't count); not done by the end of the day → back to Пан Врожайчик
function dwNormOk(st, id, now) { id = String(id); const p = st.people[id]; if (!p) return false; if (onVacation(st, id, now)) return true; const e = ((st.boosts || {})[id] || {}).easy;
  return doneToday(st, id, now) - (e && e.day === dayKey(now, st.cfg) ? e.uah || 0 : 0) >= p.norm; }
// 🐷 14.12: the day's piggy bank — free 💎 (tree, contest prizes, mail, achievements) wait for the norm, like the wheel's candy
function piggyOf(st, id, now) { st.piggy = st.piggy || {}; const d = dayKey(now, st.cfg); let p = st.piggy[id];
  if (!p || p.day !== d) { if (p && p.gems > 0 && ((st.normLog[p.day] || {})[id]) === 1) inv(st, id).gems = money(inv(st, id).gems + p.gems); p = st.piggy[id] = { day: d, gems: 0 }; } return p; }
function freeGems(st, id, n) { id = String(id); n = money(n); if (n <= 0) return true; const now = Date.now(); // true: paid now · false: into the piggy bank
  if (dwNormOk(st, id, now)) { inv(st, id).gems = money(inv(st, id).gems + n); return true; } const p = piggyOf(st, id, now); p.gems = money(p.gems + n); return false; }
function dwRelease(st, id, now) { id = String(id); if (!dwNormOk(st, id, now)) return null; const day = dayKey(now, st.cfg), w = (st.dwheel || {})[id], p = (st.piggy || {})[id], got = []; // the norm is done: the piggy bank opens
  if (p && p.day === day && p.gems > 0) { inv(st, id).gems = money(inv(st, id).gems + p.gems); got.push('💎 +' + p.gems); p.gems = 0; }
  if (w && w.st === 'wait' && w.day === day) { w.st = 'spun'; const c = wheelTakeW(st, id, w); if (c) got.push('🍬 ' + esc(c.name)); }
  if (got.length && st.group) sayK(st, 'wheel:' + id, '🐷 ' + esc(nameOf(st, id)) + ': 🎯 норма є — скарбничка дня відкрилась: ' + got.join(' · '));
  return got.length ? got : null; }
function dwSettle(st, now) { const day = dayKey(now, st.cfg), out = []; // the evening: give or burn today's waiting prizes
  Object.keys(st.piggy || {}).forEach(function (id) { const p = st.piggy[id]; if (!p || p.day !== day || !(p.gems > 0)) return;
    if (dwNormOk(st, id, now)) { inv(st, id).gems = money(inv(st, id).gems + p.gems); p.gems = 0; return; }
    out.push('🐷 ' + esc(nameOf(st, id)) + ': ' + p.gems + ' 💎 зі скарбнички дня повертаються до Пана Врожайчика — норми не було'); p.burnt = p.gems; p.gems = 0; });
  Object.keys(st.dwheel || {}).forEach(function (id) { const w = st.dwheel[id]; if (!w || w.day !== day || (w.st !== 'spun' && w.st !== 'wait')) return;
    if (dwNormOk(st, id, now)) { w.st = 'spun'; wheelTakeW(st, id, w); return; }
    const c = candies(st).filter(function (x) { return x.id === w.res; })[0]; w.st = 'lost';
    out.push('🍬 ' + esc(nameOf(st, id)) + ': ' + (c ? esc(c.name) : 'смаколик') + ' повертається до Пана Врожайчика — норми не було'); });
  return out; }
function wheelData(st) { return { candies: candyOn(st).map(function (c) { return { id: c.id, name: c.name, price: c.price, img: c.img ? 1 : 0, v: c.v || 0 }; }), odds: wheelOdds(st, '', ''),
  cost: { ban: WHEEL_BAN, want: WHEEL_WANT, re: WHEEL_RE, reStep: WHEEL_RE_STEP, reMax: WHEEL_RE_MAX } }; }
function wheelTakeW(st, id, w) { // the prize is final: an order for the owner, the fund's safe pays
  if (!w || w.st !== 'spun') return null; w.st = 'taken'; const c = candies(st).filter(function (x) { return x.id === w.res; })[0]; if (!c) return null;
  st.appBank = money((st.appBank || 0) - c.price); led(st, 'app', 'dad', c.price, 'wheel'); // 8.12: the app's money pays every prize
  const o = { id: (st.treatSeq = (st.treatSeq || 0) + 1), uid: String(id), items: [{ id: 'candy_' + c.id, name: c.name, w: '1 шт', n: 1, price: c.price }], total: 0, at: Date.now(), done: false, gift: 'wheel' };
  st.treatOrders = (st.treatOrders || []).concat([o]).slice(-50);
  if (st.owner) say(st.owner, '🎡 ' + b(esc(nameOf(st, id))) + MSG.wheelTakeW.vyhraie_na_kolesi + b(esc(c.name)) + MSG.wheelTakeW.vydai_bud_laska + c.price + MSG.wheelTakeW.hrn, { inline_keyboard: [[button('✅ ' + verb(st.people[st.owner] || {}, 'Видав', 'Видала'), 'trt:' + o.id)]] });
  return c;
}
function candyText(st) { const L = candies(st), on = candyOn(st), t = on.reduce(function (a, c) { return a + 1 / c.price; }, 0);
  return '🍬 ' + b(MSG.candyText.tsukerky_kolesa_fortuny) + MSG.candyText.nshans_navpaky_do +
    L.map(function (c) { return (c.on ? '✅ ' : '⏸ ') + esc(c.name) + ' — ' + c.price + MSG.candyText.hrn + (c.on ? ' · ' + Math.round(100 / c.price / t) + '%' : '') + (c.img ? ' 🖼' : ''); }).join('\n') +
    '\n\n➕ ' + b(MSG.candyText.dodaty) + MSG.candyText.nadishly_siudy_foto; }
function candyKb(st) { return { inline_keyboard: candies(st).map(function (c) { return [button((c.on ? '⏸ Вимкнути ' : '▶️ Увімкнути ') + c.name, 'cdy:tog:' + c.id), button('🗑', 'cdy:del:' + c.id)]; }) }; }
function candyImg(st, cid) { // the picture for the app, through the bot (the token stays on the server); cached for 6 h
  const c = candies(st).filter(function (x) { return x.id === cid; })[0]; if (!c || !c.img || SANDBOX && !c.img) return '';
  const key = 'cimg:' + cid + ':' + (c.v || 0), cache = CacheService.getScriptCache(), hit = cache.get(key); if (hit) return hit;
  const f = tg('getFile', { file_id: c.img }); if (!f || !f.ok) return '';
  const blob = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + props().getProperty('BOT_TOKEN') + '/' + f.result.file_path).getBlob();
  const url = 'data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes()); if (url.length < 99000) cache.put(key, url, 21600); return url;
}
// 🧺 the owner's stock (7.12): candies and treats he really has at home; the family buys them at once (UAH → the owner's balance)
function goodsItem(st, k) { const p = String(k).split(':');
  if (p[0] === 'c') { const c = candies(st).filter(function (x) { return x.id === p[1]; })[0]; return c ? { k: k, name: c.name, price: c.price, icon: '🍬', cid: c.id, cimg: c.img ? 1 : 0, v: c.v || 0 } : null; }
  if (p[0] === 't') { const t = TREATS.filter(function (x) { return x.id === p[1]; })[0]; return t ? { k: k, name: t.name, price: t.price, icon: '🧁', img: t.img } : null; }
  return null; }
function goodsView(st) { const G = st.goods || {}; return Object.keys(G).filter(function (k) { return G[k] > 0; }).map(function (k) { const it = goodsItem(st, k); return it ? Object.assign(it, { n: G[k] }) : null; }).filter(Boolean); }
function goodsOp(st, id, op, a, q, fromTrust) { // fromTrust: 🏦 paid from the trust's «Можна витратити»
  const k = String(a.k || ''), it = goodsItem(st, k), own = String(id) === String(st.owner); st.goods = st.goods || {}; if (!it) return;
  if (op === 'goodsAdd') { if (!own) return; const n = Math.max(-st.goods[k] || 0, Math.round(+a.n || 1)); st.goods[k] = (st.goods[k] || 0) + n; if (st.goods[k] <= 0) delete st.goods[k]; q.out.push(it.name + ': ' + (st.goods[k] || 0) + ' шт'); return; }
  if (op === 'goodsBuy') { if (own) { q.out.push('Це твої запаси 🙂'); return; } const n = Math.max(1, Math.round(+a.n || 1)); if ((st.goods[k] || 0) < n) { q.out.push('Стільки немає'); return; }
    const sum = money(it.price * n), T = fromTrust ? trustOf(st) : null, have = T ? (T.avail[id] || 0) : (st.balance[id] || 0); if (have < sum) { q.out.push('Не вистачає ' + grn(money(sum - have))); return; }
    if (T) { T.avail[id] = money(have - sum); trLog(T, id, 'shop', -sum); }
    else { st.balance[id] = money(st.balance[id] - sum); st.balance[st.owner] = money((st.balance[st.owner] || 0) + sum); led(st, 'bal:' + id, 'bal:' + st.owner, sum, 'goods'); } st.goods[k] -= n; if (!st.goods[k]) delete st.goods[k];
    const o = { id: (st.treatSeq = (st.treatSeq || 0) + 1), uid: String(id), items: [{ id: k, name: it.name, w: '', n: n, price: it.price }], total: sum, at: Date.now(), done: false, gift: 'stock' };
    st.treatOrders = (st.treatOrders || []).concat([o]).slice(-50);
    if (st.owner) say(st.owner, '🧺 ' + b(esc(nameOf(st, id))) + MSG.goodsOp.kupuie_z_tvoikh + b(esc(it.name)) + (n > 1 ? ' ×' + n : '') + ' — ' + grn(sum) + (T ? MSG.goodsOp.z_vyplat_fondu : MSG.goodsOp.tobi_na_balans) + MSG.goodsOp.vydai_bud_laska, { inline_keyboard: [[button('✅ ' + verb(st.people[st.owner] || {}, 'Видав', 'Видала'), 'trt:' + o.id)]] });
    q.out.push('🧺 ' + it.name + (T ? '! Скоро видадуть' : '! Тато видасть')); return; }
}
function wheelOp(st, id, op, a, q) {
  const x = inv(st, id), daily = a.i === 'd'; let w = null;
  if (daily) { if (!candyOn(st).length) return; w = dWheel(st, id); } else { const pe = petOf(st, id); if (!petOk(pe)) return; const r = routeOf(st, id, Date.now()); w = r.wheels && r.wheels[+a.i]; } if (!w) return;
  if (op === 'wheelSpin') { if (w.st !== 'ready') { q.out.push(w.st === 'lock' ? 'Спершу пройди кроки до колеса' : 'Колесо вже прокручено'); return; }
    const ban = candyOn(st).some(function (c) { return c.id === a.ban; }) ? String(a.ban) : '', want = candyOn(st).some(function (c) { return c.id === a.want && c.id !== ban; }) ? String(a.want) : '';
    const cost = (ban ? WHEEL_BAN : 0) + (want ? WHEEL_WANT : 0); if (x.gems < cost) { q.out.push('Не вистачає ' + money(cost - x.gems) + ' 💎'); return; }
    if (cost) { x.gems = money(x.gems - cost); dayAdd(st, id, 'home', cost); }
    w.ban = ban; w.want = want; w.tries = 0; w.res = wheelRes(st, a.res, ban) || wheelPick(st, ban, want); w.st = 'spun'; q.res = { res: w.res }; return; }
  if (op === 'wheelRe') { if (w.st !== 'spun') return; if ((w.tries || 0) >= WHEEL_RE_MAX) { q.out.push('Більше перекрутів немає'); return; }
    const cost = WHEEL_RE + WHEEL_RE_STEP * (w.tries || 0); if (x.gems < cost) { q.out.push('Не вистачає ' + money(cost - x.gems) + ' 💎'); return; }
    x.gems = money(x.gems - cost); dayAdd(st, id, 'home', cost); w.tries = (w.tries || 0) + 1; w.res = wheelRes(st, a.res, w.ban) || wheelPick(st, w.ban, w.want); q.res = { res: w.res }; return; }
  if (op === 'wheelTake' && daily && w.st === 'spun' && !dwNormOk(st, id, Date.now())) { w.st = 'wait'; q.out.push('🍬 Чекає на тебе! Зроби норму — і смаколик твій'); return; }
  if (op === 'wheelTake') { const c = wheelTakeW(st, id, w); if (c) { q.out.push('🍬 ' + c.name + '! Скоро видадуть'); if (st.group) sayK(st, 'wheel:' + id, '🎡 ' + esc(nameOf(st, id)) + ': 🍬 ' + esc(c.name)); } return; }
}
function routeView(st, id, pe, now) { const r = routeOf(st, id, now), lim = routeAllow(st, id, pe);
  return { v: 2, allow: lim, base: routeBase(pe.lvl || 1), lvl: pe.lvl || 1, leash: leashN(st, id, r.day), wheelsFor: routeWheelsFor(pe.lvl || 1),
    stops: r.stops.map(function (s, i) { return { c: s.c, t: s.t, seg: s.seg, done: !!s.done, open: i < lim, need: routeLevelFor(s.seg), icon: ricon(s.c), label: rcrop(s.c).label, min: rcrop(s.c).min, g: s.g || 0 }; }),
    wheels: r.wheels.map(function (w, i) { return { st: w.st, res: w.res || '', tries: w.tries || 0, ban: w.ban || '', want: w.want || '', need: routeLevelFor(i) }; }),
    candies: candyOn(st).map(function (c) { return { id: c.id, name: c.name, price: c.price, img: c.img ? 1 : 0, v: c.v || 0 }; }), odds: wheelOdds(st, '', ''),
    cost: { ban: WHEEL_BAN, want: WHEEL_WANT, re: WHEEL_RE, reStep: WHEEL_RE_STEP, reMax: WHEEL_RE_MAX }, pref: r.pref || 'beds' }; }
function petView(st, id, h, now) {
  const pe = petOf(st, id); if (!petOk(pe)) return null; xSync(st, id); petTick(st, pe, now); petAutoWear(pe);
  const l = pe.lvl || 1, g = petGear(pe), x = inv(st, id);
  return { name: pe.name, female: !!pe.female, lvl: l, laps: pe.laps || 0, need: WALK_LAPS[l - 1] || 0, lapsAll: pe.lapsAll || 0,
    walks: petWalksToday(st, pe, now), walksMax: petWalksMax(pe, st, id), fed: Math.round(pe.fed), min: WALK_MIN, hunger: petHungerDay(pe),
    route: routeView(st, id, pe, now), walkParts: walkParts(st, id, pe, h, now), xgem: (pe.x || {}).gem || 0, scarf: !!(pe.x || {}).set, walkCare: g.plus + xmasCare(h, 'walk'), walkCost: huntOn(st, id, now) ? g.cost / 2 : g.cost, hunt: huntOn(st, id, now), dbl: g.dbl,
    leashPrice: boostPrice(st, 'leash', now, id), food: x.food || 0, feeder: (function () { const F = feederOf(h), nx = F.lvl < FEEDER_MAX ? feederCost(F.lvl + 1) : null; return { lvl: F.lvl, stock: F.stock, cap: feederCap(F.lvl), next: nx, nextCap: feederCap(F.lvl + 1), max: FEEDER_MAX, gem: FEEDER_GEM, bones: h.bones || 0, pc: h.pc || 0 }; })(), foodGems: FOOD_GEMS, foodFed: FOOD_FED, meat: h.meat || 0, meatFed: MEAT_FED, careCost: CARE_COST, tree: treeState(st, id, pe, h), gems: x.gems };
}
function petWalk(st, id, now, stop) { // stop: the route stop, or null for an extra walk (🦮)
  const pe = petOf(st, id), h = houseOf(st, id), day = dayKey(now, st.cfg), out = [];
  xSync(st, id); petTick(st, pe, now); petAutoWear(pe);
  if (pe.walkDay !== day) { pe.walkDay = day; pe.walks = 0; }
  const g = petGear(pe), l = pe.lvl || 1, xx = pe.x || {}, hunt = huntOn(st, id, now), r = routeOf(st, id, now), x = inv(st, id);
  pe.walks++; pe.laps = (pe.laps || 0) + 1; pe.lapsAll = (pe.lapsAll || 0) + 1; pe.fed = Math.max(0, pe.fed - (hunt ? g.cost / 2 : g.cost)); // 🐾 hunt boost: half the hunger
  let care = g.plus + xmasCare(h, 'walk') + (hunt ? HUNT_CARE : 0), food = 0, gems = 0;
  care += 3; // every walk: 💛 +3 (3.12: no food)
  if (stop && stop.t === 'r') gems += stop.g || 1 + (Math.random() < 0.5 ? 1 : 0); // a rare crop: 💎 +1–2
  const dch = (g.dbl || 0) + (xx.dbl || 0), dbl = gems > 0 && dch && Math.random() * 100 < dch; if (dbl) gems *= 2;
  if (food) x.food = (x.food || 0) + 1; x.gems = money(x.gems + gems);
  careOf(h, day); careAdd(h, care);
  const lim = routeAllow(st, id, pe), n = Math.min(lim, r.stops.length), left = r.stops.filter(function (s, i) { return i < n && !s.done; }).length;
  out.push('🐾 ' + b(esc(pe.name) + ' ' + pv(pe, 'гуляв', 'гуляла') + ' з тобою!') + ' ' + (stop ? ricon(stop.c) + ' ' + rcrop(stop.c).label + ' · маршрут ' + (n - left) + '/' + n : '🦮 позапланова прогулянка'));
  out.push('🐾 +1 лапка · ' + (food ? '🥫 +1 корм' : '') + (food && care ? ' · ' : '') + (care ? '💛 +' + care : '') + (gems ? ' · 💎 +' + gems : '') + (dbl ? ' (подвійна знахідка! 🎒)' : '') + ' · 🍖 ситість ' + Math.round(pe.fed) + '%');
  const opened = stop && r.wheels ? r.wheels.filter(function (w, i) { // 🎡 a wheel opens when every step before it is walked (steps count in any order)
    if (w.st !== 'lock' || !r.stops.every(function (s) { return s.seg > i || s.done; })) return false; w.st = 'ready'; return true; }).length : 0;
  if (opened) { out.push('🎡 ' + b(opened > 1 ? opened + ' колеса фортуни чекають!' : 'Колесо фортуни чекає!') + ' Крути на маршруті в 🧸 Домі');
    if (!r.xmasGot && (xx.gem || xx.set)) { r.xmasGot = 1; const scarf = xx.set ? scarfRoll() : 0, xg = (xx.gem || 0) + scarf; if (xg) { x.gems = money(x.gems + xg); out.push('🎄 Святкові прикраси: 💎 +' + xg); } } // once a day, at the first wheel
  }
  const need = WALK_LAPS[l - 1];
  if (need && pe.laps >= need) { pe.lvl = l + 1; pe.laps = 0;
    out.push('🎉 ' + b(esc(pe.name) + ' ' + pv(pe, 'підріс', 'підросла') + ' — ' + pe.lvl + ' рівень!') + (routeWheelsFor(pe.lvl) > routeWheelsFor(l) ? ' Тепер маршрут доходить до ' + routeWheelsFor(pe.lvl) + '-го колеса 🎡' : ''));
    if (st.group) sayK(st, 'petlvl:' + id, '🎉 ' + petName(pe) + ' (' + esc(nameOf(st, id)) + '): ' + pe.lvl + MSG.petWalk.riven); }
  else if (need) out.push('🐾 До ' + (l + 1) + ' рівня: ' + pe.laps + '/' + need);
  huntAlong(st, id, now, out);
  return { ok: true, text: out.join('\n') };
}
const HUNT_CARE = 5, HUNT_ALONG_CARE = 2; // own walk +5 💛; a pet that joins someone else's walk +2 (less than an own walk)
function huntAlong(st, id, now, out) { // 🐾 «Разом на полювання!»: other pets with the boost join the walk — ½ paw and 💛 +5 each
  const day = dayKey(now, st.cfg);
  Object.keys(st.boosts || {}).forEach(function (u) {
    if (u === String(id) || !huntOn(st, u, now)) return; const pe = petOf(st, u); if (!petOk(pe)) return;
    petTick(st, pe, now); const l = pe.lvl || 1;
    pe.laps = (pe.laps || 0) + 0.5; pe.lapsAll = (pe.lapsAll || 0) + 0.5;
    if (!pe.hunt || pe.hunt.day !== day) pe.hunt = { day: day, n: 0 }; pe.hunt.n++;
    const me = petOf(st, id) || {}; inboxAdd(st, u, '🐾', esc(pe.name) + ' ' + pv(pe, 'ходив', 'ходила') + ' на полювання з ' + esc(me.name || 'цуценям') + ' (' + esc(nameOf(st, id)) + ') · ½ прогулянки', { care: HUNT_ALONG_CARE });
    out.push('🐾 З вами ' + pv(pe, 'пішов', 'пішла') + ' ' + esc(pe.name) + ' (' + esc(nameOf(st, u)) + ') — разом на полювання! 💛 +' + HUNT_ALONG_CARE);
    const need = WALK_LAPS[l - 1];
    if (need && pe.laps >= need) { pe.lvl = l + 1; pe.laps = 0; inboxAdd(st, u, '🎉', esc(pe.name) + ' ' + pv(pe, 'підріс', 'підросла') + ' до ' + pe.lvl + ' рівня на спільній прогулянці!'); if (st.group) sayK(st, 'petlvl:' + u, '🎉 ' + petName(pe) + ' (' + esc(nameOf(st, u)) + '): ' + pe.lvl + MSG.huntAlong.riven); }
  });
}
function petFeedKind(st, id, kind, now) { // 🍖 meat (a friend's gift) or 🥫 food (inventory / 2 💎)
  const pe = petOf(st, id), h = houseOf(st, id), x = inv(st, id); petTick(st, pe, now);
  if (pe.fed >= 100) return esc(pe.name) + ' ' + pv(pe, 'ситий', 'сита') + ' 😊';
  if (kind === 'meat') { if (!h.meat) return 'М\'яса нема — його дарують друзі 🍖'; h.meat--; pe.fed = Math.min(100, pe.fed + MEAT_FED); }
  else { if (x.food > 0) x.food--; else if (x.gems < FOOD_GEMS) return 'Не вистачає ' + money(FOOD_GEMS - x.gems) + ' 💎 на корм'; else { x.gems = money(x.gems - FOOD_GEMS); dayAdd(st, String(id), 'home', FOOD_GEMS); } pe.fed = Math.min(100, pe.fed + FOOD_FED); }
  pe.meals = (pe.meals || 0) + 1; return '';
}
function housePet(st, u) { const pe = petOf(st, u); if (petOk(pe)) petTick(st, pe, Date.now()); return petOk(pe) ? { name: pe.name, kind: pe.kind, female: !!pe.female, fed: Math.round(pe.fed || 0), min: st.cfg.pet.min, lvl: petLevel(pe) } : null; }
function houseLive(st, id) { // who is visiting me right now (pinged in the last 70 s)
  const h = houseOf(st, id), now = Date.now();
  const cb = (h.xmas || {}).chargedBy || {}, chg = Object.keys(cb).filter(function (u) { return cb[u] > 1 && now - cb[u] < 15 * 60000; }).map(function (u) { return { name: nameOf(st, u), at: cb[u], snow: XM_CHARGE.host * (chocoOn(st, id) ? 2 : 1) }; });
  return { chg: chg, snow: Math.round((h.xmas || {}).snow || 0), guests: (h.guests || []).filter(function (e) { return e.id !== id && now - e.at < 70000; }).map(function (e) { const pe = petOf(st, e.id); return { id: e.id, name: e.name, dname: e.dname || e.name, female: !!e.female, coat: e.coat || 'v1', lvl: petOk(pe) ? pe.lvl || 1 : 1 }; }) };
}
// 📅 hidden features (FEATURES): items not released yet stay out of the room unless already opened
function houseRooms(h) { return HOUSE.map(function (r) { return Object.assign({}, r, { slots: r.slots.filter(function (sl) { return !sl.feat || featOn(sl.feat) || (r.id + ':' + sl.id) in h.open; }) }); }); }
// 🧩 the pieces in the picture; until «pzdrag» is on the kid doesn't place them: the ones she has fill the picture by themselves
function pzPut(h, nx) { const P = ((h.put || {})[nx.key] || []).slice(); if (featOn('pzdrag')) return P;
  for (let i = 0, n = Math.min(h.pc || 0, nx.slot.pieces - P.length); i < nx.slot.pieces && n > 0; i++) if (P.indexOf(i) < 0) { P.push(i); n--; }
  return P; }
function houseState(st, id) {
  if (!houseOn()) return null;
  const h = houseOf(st, id), nx = houseNext(h);
  return { rooms: houseRooms(h), pc: h.pc, n: h.n, open: h.open, own: h.own, pos: h.pos || {}, newKey: h.newKey || '', newAt: h.newAt || 0, pet: housePet(st, id), friends: Object.keys(st.people || {}).filter(function (u) { return u !== String(id); }).map(function (u) { const h2 = (st.house || {})[u] || {}; return { id: u, name: nameOf(st, u), dog: h2.dog ? h2.dog.name : '', female: h2.dog ? !!h2.dog.female : false, coat: (h2.open || {})['pet:dog'] || 'v1', hasDog: !!h2.dog }; }), dog: h.dog || null, dogAt: h.dogAt || 0, guests: (h.guests || []).slice(-5).reverse(), guestSeen: h.guestSeen || 0, next: nx ? { key: nx.key, need: nx.slot.pieces, put: pzPut(h, nx) } : null, care: careView(h, dayKey(Date.now(), st.cfg)), pet2: (function () { const v = petView(st, id, h, Date.now()); if (v) v.ask = !!((st.petAsk || {})[id] && Date.now() - st.petAsk[id].at < 6 * 3600000); return v; })(), mail: h.open['pet:mail'] ? { at: h.mailAt || 0, every: mailEvery(h) * 3600000, lvl: mailLvl(h), hours: mailEvery(h), max: MAIL_MAX, lvl24: MAIL_LVL24, next: mailLvl(h) < MAIL_MAX ? mailUpCost(mailLvl(h) + 1) : null, want: h.mailWant || '', odds: mailOdds(h), bones: h.bones || 0, pc: h.pc || 0 } : null, normToday: h.last === dayKey(Date.now(), st.cfg), boughtToday: h.buyDay === dayKey(Date.now(), st.cfg), piecePrice: HOUSE_PIECE_GEMS, beta: SANDBOX, gems: inv(st, id).gems, xmas: xmasView(st, id, h), inbox: inboxView(st, id, h) };
}
function appHouse(st, user, a, q) {
  if (!houseOn()) { q.out.push('Будиночок поки лише в беті'); return; }
  const id = String(user.id), h = houseOf(st, id), op = String(a.op || '');
  if (op === 'test') { h.pc++; h.n++; h.last = dayKey(Date.now(), st.cfg); q.out.push('🧩 +1 шматочок (тест: ніби закрита норма)'); return; }
  if (op === 'buyPiece') {
    const day = dayKey(Date.now(), st.cfg), nx = houseNext(h), x = inv(st, id);
    if (!nx || ((h.put || {})[nx.key] || []).length + h.pc >= nx.slot.pieces) { q.out.push('Пазл уже зібрано'); return; }
    if (h.last !== day) { q.out.push('Спершу закрий сьогоднішню норму'); return; }
    if (h.buyDay === day) { q.out.push('Сьогодні шматочок уже куплено'); return; }
    if (x.gems < HOUSE_PIECE_GEMS) { q.out.push('Не вистачає ' + money(HOUSE_PIECE_GEMS - x.gems) + ' 💎'); return; }
    x.gems = money(x.gems - HOUSE_PIECE_GEMS); dayAdd(st, id, 'home', HOUSE_PIECE_GEMS); h.buyDay = day; h.pc++; h.n++; q.out.push('🧩 +1 шматочок'); return;
  }
  if (op === 'reset') { st.house[id] = { pc: 0, n: 0, open: {}, own: {}, pos: {}, last: '', bones: 0 }; houseOf(st, id); q.out.push('🧪 Будиночок скинуто'); return; }
  if (op === 'visit' || op === 'like' || op === 'ping') { // 🚪 visiting a family member's doghouse (read-only); the host sees who came
    const u = String(a.uid || ''); if (!st.people[u] || u === id) { q.out.push('Нема такої будки'); return; }
    const h2 = houseOf(st, u), g = h2.guests = h2.guests || [], day = dayKey(Date.now(), st.cfg);
    let e = g.filter(function (x) { return x.id === id && x.day === day; })[0];
    if (!e) { e = { id: id, name: nameOf(st, id), day: day, at: 0, like: 0 }; g.push(e); if (g.length > 20) g.splice(0, g.length - 20); }
    const myDog = h.dog || {}; e.dname = myDog.name || ''; e.female = !!myDog.female; e.coat = h.open['pet:dog'] || 'v1';
    e.at = Date.now(); if (op === 'ping') return;
    if (op === 'visit') { const day = dayKey(Date.now(), st.cfg), c = careOf(h, day), c2 = careOf(h2, day);
      if (!c.visited) { c.visited = 1; careAdd(h, CARE_VISIT, q); const pe = petOf(st, id); if (petOk(pe)) { petTick(st, pe, Date.now()); pe.fed = Math.max(0, pe.fed - CARE_COST); } }
      if (!e.lt) { e.lt = 1; const paid = c2.hosted < 2 && !e.paid; if (paid) { e.paid = 1; c2.hosted++; } inboxAdd(st, u, '🚪', esc(nameOf(st, id)) + ' ' + ((st.people[id] || {}).female ? 'заходила' : 'заходив') + ' в гості' + (myDog.name ? ' з ' + esc(myDog.name) : ''), paid ? { care: CARE_HOSTED } : null); } }
    if (op === 'like') { if (!e.like) inboxAdd(st, u, '❤️', esc(nameOf(st, id)) + ' ' + ((st.people[id] || {}).female ? 'вподобала' : 'вподобав') + ' твою будку'); e.like = 1; q.out.push('❤️ Сподобалось!'); return; }
    q.res = { uid: u, name: nameOf(st, u), h: { open: h2.open, pos: h2.pos || {}, pet: housePet(st, u), dog: h2.dog || null, xm: xmasGuest(st, id, h2), bst: boostIcons(st, u) } }; return;
  }
  if (op === 'adopt') { // first visit: boy/girl, a name and one of the free coats
    if (h.dog) { q.out.push('Цуценя вже живе в будці'); return; }
    const dogSlot = HOUSE[0].slots.filter(function (x) { return x.id === 'dog'; })[0], c = dogSlot.looks.filter(function (x) { return x.id === String(a.coat) && x.free; })[0];
    const nm = String(a.name || '').replace(/[<>]/g, '').trim().slice(0, 20); if (!c || !nm) { q.out.push('Обери ім\'я і колір'); return; }
    h.dog = { name: nm, female: !!a.female }; h.dogAt = Date.now(); h.open['pet:dog'] = c.id;
    st.pets = st.pets || {}; if (!petOk(st.pets[id])) { st.pets[id] = { kind: 'dog', female: !!a.female, name: nm, stage: 'ok', xp: 0, lvl: 1, laps: 0, lapsAll: 0, tree: {}, gear: {}, fed: 100, fedAt: Date.now(), own: {}, wear: {}, meals: 1, finds: 0, found: 0, since: dayKey(Date.now(), st.cfg) }; inv(st, id).food = (inv(st, id).food || 0) + 10; } q.out.push('🐶 ' + nm + ' переїжджає!'); return;
  }
  if (op === 'care') { // 🤚 pet / 🍖 feed / 😴 rest / ⚽ play — each once a day
    const day = dayKey(Date.now(), st.cfg), c = careOf(h, day), a2 = String(a.a || '');
    const pe = petOf(st, id);
    if (a2 !== 'feed' && petOk(pe)) { petTick(st, pe, Date.now()); if (pe.fed < CARE_COST) { q.out.push('🥺 ' + esc(pe.name) + ' голодн' + pv(pe, 'ий', 'а') + ' — спершу нагодуй 🥣'); return; } }
    if (c.done[a2]) { if (!q.out.length) q.out.push('Сьогодні вже було 💛'); return; }
    if (a2 === 'mood') { if (!h.open['pet:tree'] || !XMAS_ON()) { q.out.push('Спершу постав ялинку 🎄'); return; } c.done.mood = 1; careAdd(h, XM_MOOD + xmasCare(h, 'mood'), q); if (petOk(pe)) pe.fed = Math.max(0, pe.fed - CARE_COST); xmasMood(st, id, h); return; }
    const pts = a2 === 'pet' ? CARE_PET : careVal(h, a2); if (!pts) { q.out.push('Ще нема чим'); return; }
    c.done[a2] = 1; careAdd(h, pts, q); if (a2 !== 'feed' && petOk(pe)) pe.fed = Math.max(0, pe.fed - CARE_COST); return;
  }
  if (op === 'wheelSpin' || op === 'wheelRe' || op === 'wheelTake') { wheelOp(st, id, op, a, q); return; }
  if (op === 'feederUp') { const F = feederOf(h), l = F.lvl + 1; if (l > FEEDER_MAX) { q.out.push('Годівничка вже найкраща 🏆'); return; }
    const c = feederCost(l); if ((h.bones || 0) < c.bones || (h.pc || 0) < c.pc) { q.out.push('Потрібно ' + c.bones + ' 🦴 і ' + c.pc + ' 🧩'); return; }
    h.bones -= c.bones; h.pc -= c.pc; F.lvl = l; q.out.push(l === 2 ? '🥣 Годівничка-автомат! Тепер корм насипається сам' : '🥣 Годівничка ' + l + ' рівня: місткість ' + feederCap(l)); return; }
  if (op === 'feederBuy') { const F = feederOf(h), x = inv(st, id), n = feederCap(F.lvl) - F.stock; if (F.lvl < 2) return; if (n <= 0) { q.out.push('Годівничка повна'); return; }
    const cost = n * FEEDER_GEM; if (x.gems < cost) { q.out.push('Не вистачає ' + money(cost - x.gems) + ' 💎'); return; }
    x.gems = money(x.gems - cost); dayAdd(st, id, 'home', cost); F.stock += n; const pe = petOf(st, id); if (petOk(pe)) feederEat(st, id, pe, Date.now()); q.out.push('🥣 +' + n + ' корму в годівничку'); return; }
  if (op === 'feed') { // tap on the bowl → meat or food
    const pe = petOf(st, id); if (!petOk(pe)) { q.out.push('Цуценя ще не живе в боті'); return; }
    const why = petFeedKind(st, id, a.kind === 'meat' ? 'meat' : 'food', Date.now()); if (why) { q.out.push(why); return; }
    const day = dayKey(Date.now(), st.cfg), c = careOf(h, day); q.out.push('🍖 Ситість ' + Math.round(pe.fed) + '%');
    if (!c.done.feed && careVal(h, 'feed')) { c.done.feed = 1; careAdd(h, careVal(h, 'feed'), q); }
    return;
  }
  if (op === 'treeBuy' || op === 'wear') {
    const pe = petOf(st, id); if (!petOk(pe)) { q.out.push('Цуценя ще не живе в боті'); return; }
    const br = PET_TREE[a.b]; if (!br) return; const ts = treeState(st, id, pe, h)[a.b].items.filter(function (x) { return x.id === a.id; })[0], it = br.items.filter(function (x) { return x.id === a.id; })[0];
    if (!ts || !it) return;
    if (op === 'wear') { if (ts.state !== 'own') { q.out.push('Ще не твоє'); return; } pe.gear = pe.gear || {}; pe.gear[a.b] = pe.gear[a.b] === it.id ? '' : it.id; pe['gearOff_' + a.b] = !pe.gear[a.b]; q.out.push(pe.gear[a.b] ? it.icon + ' Вдягнуто!' : 'Знято'); return; }
    if (ts.state !== 'buy') { q.out.push(ts.state === 'own' ? 'Вже є' : 'Ще закрито'); return; }
    const x = inv(st, id); if (x.gems < it.price) { q.out.push('Не вистачає ' + money(it.price - x.gems) + ' 💎'); return; }
    if ((h.bones || 0) < it.bones) { q.out.push('Потрібно ' + it.bones + ' 🦴 — кісточки дарують друзі'); return; }
    x.gems = money(x.gems - it.price); h.bones -= it.bones; dayAdd(st, id, 'home', it.price); pe.tree = pe.tree || {}; pe.tree[it.id] = 1; pe.gear = pe.gear || {}; pe.gear[a.b] = it.id;
    q.out.push('🎉 ' + it.icon + ' ' + it.name + ' — твоє! Уже вдягнуто'); return;
  }
  if (op === 'give') { // 🦴 a bone for a family member (they can't be bought anywhere)
    const day = dayKey(Date.now(), st.cfg), c = careOf(h, day), u = String(a.uid || '');
    if (!st.people[u] || u === id) { q.out.push('Нема кому'); return; }
    if (c.gave >= BONES_DAY) { q.out.push('Сьогодні ти вже дав ' + BONES_DAY + ' кісточки 🦴'); return; }
    c.gaveTo = c.gaveTo || {}; if (c.gaveTo[u]) { q.out.push(nameOf(st, u) + ' сьогодні вже має твою кісточку 🦴 — подаруй комусь іншому'); return; }
    const h2 = houseOf(st, u), c2 = careOf(h2, day); if ((c2.got || 0) >= BONES_DAY) { q.out.push(nameOf(st, u) + ' сьогодні вже має ' + BONES_DAY + ' кісточки 🦴'); return; }
    c2.got = (c2.got || 0) + 1; inboxAdd(st, u, '🦴', esc(nameOf(st, id)) + ' ' + ((st.people[id] || {}).female ? 'подарувала' : 'подарував') + ' кісточку з м\'ясом' + ((h2.dog || {}).name ? ' для ' + esc(h2.dog.name) : ''), { bones: 1, meat: 1 }); // 🍖 meat on the bone: food now, the bone stays h2.boneFrom = (h2.boneFrom || []).concat([{ name: nameOf(st, id), at: Date.now() }]).slice(-5);
    c.gave++; c.gaveTo[u] = 1; firstMark(st, id, 'bones', Object.keys(st.people).filter(function (k) { return k !== String(id) && petOk(petOf(st, k)); }).every(function (k) { return c.gaveTo[k]; })); careAdd(h, CARE_GIVE, q); q.out.unshift('🦴 Кісточка для ' + nameOf(st, u) + '!');
    try { say(Number(u), MSG.appHouse.tobi_lyst_u); } catch (e) {}
    return;
  }
  if (op === 'buyMail') {
    const sl = HOUSE[0].slots.filter(function (x) { return x.id === 'mail'; })[0];
    if (h.open['pet:mail']) { q.out.push('Скринька вже висить 📮'); return; }
    if ((h.bones || 0) < sl.bones) { q.out.push('Потрібно ' + sl.bones + ' 🦴 — кісточки дарує лише сім\'я'); return; }
    h.bones -= sl.bones; h.open['pet:mail'] = 'v1'; h.newKey = 'pet:mail'; h.newAt = Date.now(); h.mailAt = Date.now() - MAIL_H * 3600000; // the first parcel is waiting already
    q.out.push('📮 Поштова скринька на місці! Там уже посилка'); return;
  }
  if (op === 'mailUp') { const l = mailLvl(h) + 1; if (l < 2) { q.out.push('Спершу потрібна скринька'); return; } if (l > MAIL_MAX) { q.out.push('Скринька вже найкраща 🏆'); return; }
    const c = mailUpCost(l); if ((h.bones || 0) < c.bones || (h.pc || 0) < c.pc) { q.out.push('Потрібно ' + c.bones + ' 🦴' + (c.pc ? ' і ' + c.pc + ' 🧩' : '')); return; }
    h.bones -= c.bones; h.pc -= c.pc; h.mailLvl = l; q.out.push('📮 Скринька ' + l + ' рівня! ' + (l <= MAIL_LVL24 ? 'Посилка раз на ' + mailEvery(h) + ' год' : 'Бажане +5%')); return; }
  if (op === 'mailWant') { const w = String(a.w || ''); h.mailWant = w in MAIL_ODDS && w !== 'treat' && MAIL_ODDS[w] ? w : ''; q.out.push('📮 Бажання записано'); return; }
  if (op === 'mailOpen') {
    if (!h.open['pet:mail']) { q.out.push('Спершу потрібна скринька'); return; }
    const left = (h.mailAt || 0) + mailEvery(h) * 3600000 - Date.now();
    if (left > 0) { q.out.push('Наступна посилка через ' + Math.ceil(left / 3600000) + ' год'); return; }
    h.mailAt = Date.now(); q.res = mailRoll(st, id, h, q); return;
  }
  if (op === 'seen') { h.guestSeen = Date.now(); return; }
  if (op === 'mailClaim') { const L = h.inbox || []; if (!L.length) { q.out.push('Листів немає'); return; } const T = inboxApply(st, id, h, L); h.inbox = []; q.res = T; return; }
  if (['buyTree', 'tclick', 'charge', 'xbuy', 'xchg', 'xpc'].indexOf(op) >= 0) { xmasOp(st, id, h, op, a, q); return; }
  if (op === 'adv' || op === 'advbuy') { advOp(st, id, h, a, q); return; }
  if (op === 'next') { // beta: hand out the next item at once (as if its puzzle were collected)
    const nx = houseNext(h); if (!nx) { q.out.push('Усе вже відкрито 🎉'); return; }
    h.n += nx.slot.pieces; h.pc = 0; h.open[nx.key] = ''; q.out.push('🎁 Новий декор: ' + nx.slot.name + '!'); return;
  }
  if (op === 'move') { // repair mode: where the items stand, % of the scene
    const P = a.pos || {}; h.pos = h.pos || {};
    Object.keys(P).forEach(function (k) { if (!(k in h.open)) return; const x = Number(P[k].x), y = Number(P[k].y); if (isFinite(x) && isFinite(y)) h.pos[k] = { x: Math.max(-10, Math.min(100, Math.round(x * 10) / 10)), y: Math.max(-10, Math.min(100, Math.round(y * 10) / 10)) }; });
    q.out.push('✨ Переставлено'); return;
  }
  if (op === 'put') { // 🧩 15.12: the kid drags one piece into its place (a.i = which piece of the mosaic)
    if (!featOn('pzdrag')) { q.out.push('Ще не можна 🙂'); return; }
    const nx = houseNext(h), i = Math.floor(+a.i); if (!nx || a.key !== nx.key) { q.out.push('Цей пазл уже зібрано'); return; }
    h.put = h.put || {}; const P = h.put[nx.key] = h.put[nx.key] || [];
    if (!(i >= 0 && i < nx.slot.pieces) || P.indexOf(i) >= 0) { q.out.push('Це місце вже зайняте'); return; }
    if ((h.pc || 0) < 1) { q.out.push('Немає пазлів 🧩'); return; }
    h.pc--; P.push(i); return;
  }
  if (op === 'claim') { // a full puzzle opens the next slot
    const nx = houseNext(h); if (!nx) { q.out.push('Усе вже відкрито 🎉'); return; }
    const put = (h.put || {})[nx.key] || []; if (!featOn('pzdrag') && pzPut(h, nx).length >= nx.slot.pieces) h.pc -= nx.slot.pieces - put.length; // the old way: the pieces she has go in at once
    else if (put.length < nx.slot.pieces) { q.out.push('Ще ' + (nx.slot.pieces - put.length) + ' шматочків'); return; }
    if (h.put) delete h.put[nx.key]; h.open[nx.key] = ''; q.out.push('🧩 Пазл зібрано: ' + nx.slot.name + '! Обери, який саме'); return;
  }
  if (op === 'pick' || op === 'buy') {
    const k = String(a.key || ''), parts = k.split(':'), room = HOUSE.filter(function (r) { return r.id === parts[0]; })[0], slot = room && room.slots.filter(function (x) { return x.id === parts[1]; })[0];
    const look = slot && slot.looks.filter(function (x) { return x.id === String(a.look); })[0];
    if (!look || !(k in h.open)) { q.out.push('Спершу збери пазл для цього місця'); return; }
    const lk = k + ':' + look.id;
    if (look.xmas && !h.own[lk]) { q.out.push('Це святковий вигляд — він у крамниці ❄️'); return; }
    if (!look.free && !h.own[lk]) {
      if (op !== 'buy') { q.out.push('Цей варіант — за кристали'); return; }
      const x = inv(st, id); if (x.gems < look.price) { q.out.push('Не вистачає ' + money(look.price - x.gems) + ' 💎'); return; }
      x.gems = money(x.gems - look.price); h.own[lk] = 1; dayAdd(st, id, 'home', look.price);
    }
    if (!h.open[k]) { h.newKey = k; h.newAt = Date.now(); } // a brand-new item: the pet reacts to it
    h.open[k] = look.id; q.out.push('✨ ' + slot.name + ' на місці!'); return;
  }
  q.out.push('Невідома дія');
}
// ---------------------------------------------------------------- ❄️ WINTER: design, winter styles, the Christmas tree
// Tree and gifts: 1 Dec – 1 Jan. Winter design, styles and decorating: 1 Dec – end of February. The beta (SANDBOX) is always winter.
const WINTER_LOOKS = { av: ['❄️', '🐧', '☃️', '🦌', '🎅', '🤶', '🎄', '🍪', '🎁', '🔔', '🕯️', '🛷', '🌟', '🐻‍❄️', '🧑‍🎄'], bg: ['snow', 'xmas', 'aurora', 'candy', 'ginger', 'night', 'lights'], fr: ['frost', 'garland', 'candy', 'holly', 'snowfl'], ti: ['elf', 'snowq', 'ginger', 'santa', 'xstar'], bar: ['frost', 'candy', 'tree', 'xlights'] };
const XMAS_END = '2026-12-31'; // 🎄 the Christmas styles are sold until this day (for 💎), then only those who bought them keep them
function xmasOn(st) { return dayKey(Date.now(), st.cfg) <= XMAS_END; }
function isWinterLook(kind, key) { return (WINTER_LOOKS[kind] || []).indexOf(key) >= 0; }
function winterOf(st, now) { // 1.12.2026: the winter idea is dropped — no tree, snow, snowflakes, winter styles or music
  if (WINTER_OFF) return { design: false, tree: false, styles: false };
  if (SANDBOX) return { design: true, tree: true, styles: true };
  const md = dayKey(now, st.cfg).slice(5), w = md >= '12-01' || md <= '02-29';
  return { design: w, styles: w, tree: md >= '12-01' || md === '01-01' };
}
const WINTER_OFF = true;
const SNOW = { rate: 10, harvest: 8, norm: 40, perGem: 2, tree: 50 }; // 1 💎 → 10 ❄️; earned: a harvest +8, the norm +40, a task +2 per its 💎
const TREE_UP = [0, 400, 650, 900, 1150, 1400, 1700, 2000, 2300, 2600]; // ❄️ to grow from level i to i+1 (13 100 in all): ≥ half of a day's 💎
const GIFT_HOUR = 9;
const GIFTS = [ // the gift table (to be tuned): [weight, kind, min, max]
  [36, 'snow', 60, 160], [26, 'gem', 3, 9], [14, 'food', 2, 4], [10, 'aura', 1, 1], [8, 'gem', 10, 20], [6, 'look', 0, 0],
];
function snowAdd(st, u, n) { if (!winterOf(st, Date.now()).tree || !n) return; st.snow = st.snow || {}; st.snow[u] = Math.round((st.snow[u] || 0) + n); }
function treeOf(st, u) { return ((st.tree || {})[u]) || null; }
function giftsLeft(st, u, now) {
  const t = treeOf(st, u); if (!t || !winterOf(st, now).tree) return 0;
  const day = dayKey(now, st.cfg); if (hourOf(now) < GIFT_HOUR && !SANDBOX) return 0;
  return Math.max(0, t.lvl - ((t.opened || {})[day] || 0));
}
function appWinter(st, id, now) {
  const W = winterOf(st, now), t = treeOf(st, id);
  const nextGift = nextHour(GIFT_HOUR);
  return { design: W.design, tree: W.tree, styles: W.styles, beta: SANDBOX, snow: Math.round(((st.snow || {})[id]) || 0), rate: SNOW.rate, earn: SNOW, buyTree: SNOW.tree,
    lvl: t ? t.lvl : 0, max: TREE_UP.length, up: t && t.lvl < TREE_UP.length ? TREE_UP[t.lvl] : 0, gifts: giftsLeft(st, id, now), nextGift: nextGift, giftHour: GIFT_HOUR,
    pet: (function () { const pe = petOf(st, id); return petOk(pe) ? { icon: petFace(pe), name: pe.name } : null; })() };
}
function giftRoll(st, id) {
  const tot = GIFTS.reduce(function (a, g) { return a + g[0]; }, 0); let r = Math.random() * tot, g = GIFTS[0];
  for (let i = 0; i < GIFTS.length; i++) { r -= GIFTS[i][0]; if (r <= 0) { g = GIFTS[i]; break; } }
  const n = g[2] + Math.floor(Math.random() * (g[3] - g[2] + 1)), x = inv(st, id);
  if (g[1] === 'snow') { st.snow[id] = (st.snow[id] || 0) + n; return { icon: '❄️', text: '+' + n + ' сніжинок', rare: false }; }
  if (g[1] === 'gem') { x.gems = money(x.gems + n); return { icon: '💎', text: '+' + n + ' кристалів', rare: n >= 10 }; }
  if (g[1] === 'food') { x.food += n; return { icon: '🍖', text: '+' + n + ' корму', rare: false }; }
  if (g[1] === 'aura') { st.temp = st.temp || {}; const tm = st.temp[id] = st.temp[id] || {}; tm.aura = Math.max(Date.now(), tm.aura || 0) + 86400000; return { icon: '✨', text: 'Аура на 1 день', rare: true }; }
  // a winter style the person does not have yet
  const free = []; Object.keys(WINTER_LOOKS).forEach(function (k) { WINTER_LOOKS[k].forEach(function (key) { if (!lookOwns(st, id, k, key)) free.push([k, key]); }); });
  if (!free.length) { x.gems = money(x.gems + 15); return { icon: '💎', text: '+15 кристалів', rare: true }; }
  const f = free[Math.floor(Math.random() * free.length)], L = LOOKS[f[0]].filter(function (y) { return y[0] === f[1]; })[0];
  st.lookOwn = st.lookOwn || {}; st.lookOwn[id] = st.lookOwn[id] || {}; st.lookOwn[id][f[0] + ':' + f[1]] = dayKey(Date.now(), st.cfg);
  return { icon: f[0] === 'av' ? f[1] : '🎁', text: 'Зимовий стиль: ' + ({ av: 'аватар ' + f[1], bg: 'фон «' + L[2] + '»', fr: 'рамка «' + L[2] + '»', ti: 'титул «' + L[2] + '»' }[f[0]]), rare: true, look: { kind: f[0], key: f[1] } };
}
function appTree(st, user, a, q) {
  const id = String(user.id), now = Date.now(), W = winterOf(st, now), x = inv(st, id), op = String(a.op || '');
  st.snow = st.snow || {}; st.tree = st.tree || {};
  if (op === 'betaGems') { if (!SANDBOX) { q.out.push('Лише в беті'); return; } x.gems = money(x.gems + 100); st.snow[id] = (st.snow[id] || 0) + 500; q.out.push('🧪 +100 💎 · +500 ❄️'); return; }
  if (op === 'betaGifts') { if (!SANDBOX) { q.out.push('Лише в беті'); return; } const t = treeOf(st, id); if (t) t.opened = {}; q.out.push('🧪 Подарунки знову під ялинкою'); return; }
  if (!W.tree && op !== 'snowBuy') { q.out.push('🎄 Ялинка працює з 1 грудня до 1 січня'); return; }
  if (op === 'snowBuy') {
    if (!W.tree) { q.out.push('❄️ Сніжинки потрібні лише для ялинки (1 грудня – 1 січня)'); return; }
    const g = Math.floor(+a.gems || 0); if (g < 1) { q.out.push('?'); return; }
    if (x.gems < g) { q.out.push('Не вистачає 💎'); return; }
    x.gems = money(x.gems - g); dayAdd(st, id, 'shop', g); st.snow[id] = (st.snow[id] || 0) + g * SNOW.rate; q.out.push('❄️ +' + g * SNOW.rate + ' сніжинок'); return;
  }
  if (op === 'buy') {
    if (treeOf(st, id)) { q.out.push('Ялинка вже є 🎄'); return; }
    if (x.gems < SNOW.tree) { q.out.push('Не вистачає ' + money(SNOW.tree - x.gems) + ' 💎'); return; }
    x.gems = money(x.gems - SNOW.tree); dayAdd(st, id, 'shop', SNOW.tree); st.tree[id] = { lvl: 1, at: now, opened: {} }; if (hourOf(now) >= GIFT_HOUR && !SANDBOX) st.tree[id].opened[dayKey(now, st.cfg)] = 1; // the first gift: tomorrow morning
    q.out.push('🎄 Ялинка твоя! Завтра о ' + GIFT_HOUR + ':00 під нею буде перший подарунок');
    const pe = st.people[id]; if (false && pe) sayK(st, 'tree:' + id, '🎄 ' + esc(pe.name) + ' ' + verb(pe, MSG.appTree.postavyv, MSG.appTree.postavyla) + MSG.appTree.svoiu_rizdvianu_ialynku);
    return;
  }
  const t = treeOf(st, id); if (!t) { q.out.push('Спершу купи ялинку'); return; }
  if (op === 'up') {
    if (t.lvl >= TREE_UP.length) { q.out.push('Ялинка вже найбільша ✨'); return; }
    const c = TREE_UP[t.lvl]; if ((st.snow[id] || 0) < c) { q.out.push('Не вистачає ' + (c - (st.snow[id] || 0)) + ' ❄️'); return; }
    st.snow[id] -= c; t.lvl++; dayAdd(st, id, 'tree', c);
    q.out.push('🎄 Ялинка ' + t.lvl + ' рівня! Тепер ' + t.lvl + ' ' + plural(t.lvl, ['подарунок', 'подарунки', 'подарунків']) + ' щоранку');
    const pe = st.people[id]; if (false && pe && t.lvl >= 5) sayK(st, 'tree:' + id, MSG.appTree.ialynka + esc(pe.name) + MSG.appTree.vyrosla_do + t.lvl + MSG.appTree.rivnia);
    return;
  }
  if (op === 'gift') {
    if (giftsLeft(st, id, now) <= 0) { q.out.push('Подарунків поки немає — нові о ' + GIFT_HOUR + ':00 🎁'); return; }
    const day = dayKey(now, st.cfg); t.opened = t.opened || {}; t.opened[day] = (t.opened[day] || 0) + 1;
    Object.keys(t.opened).sort().slice(0, -3).forEach(function (k) { delete t.opened[k]; });
    q.res = { gift: giftRoll(st, id) }; return;
  }
  q.out.push('?');
}
function appPeople(st) { const now = Date.now(); return Object.keys(st.people).map(function (u) { return { id: u, seen: (st.seen || {})[u] || 0, female: !!st.people[u].female, name: nameOf(st, u), look: lookOf(st, u), owner: String(u) === String(st.owner), done: money(doneToday(st, u, now)), norm: st.people[u].norm || 0, streak: streakOf(st, u, now), earned: earnedOf(today(st, now)[u]) }; }); }
function appLooks(st, id) {
  const p = st.people[id] || {};
  const w = xmasOn(st);
  return Object.keys(LOOKS).reduce(function (o, k) { o[k] = LOOKS[k].map(function (x) { const win = isWinterLook(k, x[0]), own = lookOwns(st, id, k, x[0]);
    return { key: x[0], price: x[1], label: k === 'ti' && p.female === false && x[3] ? x[3] : x[2] || '', own: own, winter: win }; }).filter(function (x) { return !x.winter || w || x.own; }); return o; }, {});
}
// 🔁 trades for the app: the same deals as in the bot (st.trades)
function trUnit(key) { return key === 'uah' || key === 'cash' ? 'грн' : key === 'gem' ? '💎' : key === 'fund' ? '₴ нерухомості' : key.indexOf('s_') === 0 ? 'грн частки' : 'шт'; }
function trIcon(st, key) { const it = key.indexOf('c_') === 0 ? shopItem(key.slice(2)) : null; return { uah: '💰', gem: '💎', ice: '🍦', vac: '🏖', cash: '💵', frz: '❄️', food: '🍖', fund: '📈', pc: '🧩' }[key] || (it ? it.icon : '🏡'); }
function trItem(st, key, n) { const pl = trPlot(st, key); return { key: key, n: n, icon: trIcon(st, key), label: trName(st, key).replace(/^\S+\s/, ''), unit: trUnit(key), pct: pl ? money(n / pl.price * 100) : null,
  worth: pl ? money(n) : null, month: pl ? Math.round(n / pl.price * offerDaily(st, pl) * 30) : null }; }
function appTrades(st, id) {
  const has = function (u) { return trKeys(st, u).map(function (k) { return Object.assign(trItem(st, k, trHave(st, u, k)), { step: trSteps(st, k).filter(function (x) { return x[0] > 0; })[0][0] }); }); };
  return (st.trades || []).filter(function (t) { return String(t.a) === id || String(t.b) === id; }).map(function (t) {
    const o = trOther(t, id), side = function (u) { const g = t.give[u] || {}; return Object.keys(g).filter(function (k) { return g[k] > 0; }).map(function (k) { return trItem(st, k, g[k]); }); };
    return { id: t.id, other: o, msg: t.msg && t.msg.t ? { mine: String(t.msg.from) === id, t: t.msg.t } : null, sent: !!t.sent, mine: String(t.turn) === id, theyAgreed: !!(t.agreed || {})[o], give: side(id), get: side(o), myHave: has(id), theirHave: has(o) };
  });
}
function appTrade(st, user, a, q) {
  const id = String(user.id), op = String(a.op), noop = function () {};
  if (op === 'new') {
    const to = String(a.to);
    if (!st.people[to] || to === id) { q.out.push('Немає такої людини'); return; }
    if (st.trades.filter(function (t) { return String(t.a) === id; }).length >= TRADE_MAX) { q.out.push('Забагато відкритих угод'); return; }
    st.tradeSeq = (st.tradeSeq || 0) + 1;
    const t = { id: 't' + st.tradeSeq, a: id, b: to, give: {}, turn: id, agreed: {}, sent: false, at: Date.now() };
    t.give[t.a] = {}; t.give[t.b] = {}; st.trades.push(t); q.res = { tid: t.id }; return;
  }
  if (op === 'offer') { // the whole offer at once (edited in the app without the server), then sent
    let t = a.tid ? trById(st, String(a.tid)) : null;
    if (!t) {
      const to = String(a.to || '');
      if (!st.people[to] || to === id) { q.out.push('Немає такої людини'); return; }
      if (st.trades.filter(function (x) { return String(x.a) === id; }).length >= TRADE_MAX) { q.out.push('Забагато відкритих угод'); return; }
      st.tradeSeq = (st.tradeSeq || 0) + 1;
      t = { id: 't' + st.tradeSeq, a: id, b: to, give: {}, turn: id, agreed: {}, sent: false, at: Date.now() }; t.give[t.a] = {}; t.give[t.b] = {}; st.trades.push(t);
    }
    if (String(t.a) !== id && String(t.b) !== id) { q.out.push('Цієї угоди вже немає'); return; }
    if (String(t.turn) !== id) { q.out.push('Зараз черга ' + nameOf(st, trOther(t, id))); return; }
    const o = trOther(t, id), fill = function (u, want) {
      const g = {}; Object.keys(want || {}).forEach(function (k) { if (trKeys(st, u).indexOf(k) < 0) return; const n = money(Math.max(0, Math.min(trHave(st, u, k), +want[k] || 0))); if (n > 0) g[k] = n; }); return g; };
    t.give[id] = fill(id, a.mine); t.give[o] = fill(o, a.theirs); t.agreed = {};
    t.msg = a.msg ? { from: id, t: String(a.msg).replace(/\s+/g, ' ').trim().slice(0, 200) } : null; // 💬 a note to the deal
    if (!Object.keys(t.give[id]).length && !Object.keys(t.give[o]).length) { q.out.push('Додай, що міняєте'); q.res = { tid: t.id }; return; }
    q.message = { text: '' }; onTrade(st, user, ['tr', 'send', t.id], q, noop, true); q.res = { tid: t.id }; return;
  }
  const t = trById(st, String(a.tid));
  if (!t || (String(t.a) !== id && String(t.b) !== id)) { q.out.push('Цієї угоди вже немає'); return; }
  if (op === 'set') {
    if (String(t.turn) !== id) { q.out.push('Зараз черга ' + nameOf(st, trOther(t, id))); return; }
    const u = a.who === 'm' ? id : trOther(t, id), key = String(a.key), h = trHave(st, u, key), n = money(Math.max(0, Math.min(h, +a.n || 0)));
    if (trKeys(st, u).indexOf(key) < 0 && !(t.give[u] || {})[key]) { q.out.push('Цього немає'); return; }
    t.give[u] = t.give[u] || {}; if (n > 0) t.give[u][key] = n; else delete t.give[u][key];
    t.agreed = {}; return;
  }
  if (['send', 'ok', 'no'].indexOf(op) >= 0) { q.message = { text: '' }; onTrade(st, user, ['tr', op, t.id], q, noop, true); return; }
  q.out.push('?');
}
// 📊 the whole farm: everyone side by side (a bit of competition)
function appFarmStats(st, now) {
  const day = dayKey(now, st.cfg), wk = 'w:' + weekKey(day), mo = 'm:' + monthKey(now), yd = addDays(day, -1), lw = addDays(weekKey(day), -7);
  const pick = function (key, u) { const r = (st.stats[key] || {})[u]; const g = r ? (r.g !== undefined ? r.g : r.uah) : 0; return { n: r ? r.n : 0, uah: r ? money(g + (r.x || 0)) : 0, g: money(g) }; }; // uah: all income (with the tasks outside the norm), g: what counted for the norm
  const days = []; for (let i = 13; i >= 0; i--) days.push(dayKey(now - i * 86400000, st.cfg));
  const people = Object.keys(st.people).map(function (u) {
    const p = st.people[u], tasks = Object.keys(st.gemLog || {}).reduce(function (a, d) { const n = ((st.gemLog[d] || {})[u] || {}).n || {}; return a + Object.keys(n).reduce(function (b, k) { return b + n[k]; }, 0); }, 0);
    return { id: u, norm: p.norm || 0, today: pick('d:' + day, u), yday: pick('d:' + yd, u), week: pick(wk, u), lweek: pick('w:' + lw, u), month: pick(mo, u), all: { n: harvestsRaw(st, u), uah: money(earnedRaw(st, u)) },
      streak: streakOf(st, u, now), best: bestStreak(st, u), bestDay: bestDay(st, u), ach: Object.keys(st.ach[u] || {}).length, tasks7: tasks,
      normDays: days.filter(function (d) { const r = (st.stats['d:' + d] || {})[u]; return r && p.norm && (r.g !== undefined ? r.g : r.uah) >= p.norm; }).length,
      land: money((st.cfg.iplots || []).reduce(function (a, pl) { return a + (pl.shares[u] || 0); }, 0)),
      fun: (function () { // the kid-friendly numbers: crystals earned / spent, style items, pet XP, money invested
        const glGin = function (d) { const g = ((st.gemLog || {})[d] || {})[u]; if (!g) return 0; return (g.bonus || 0) + (g.harv || 0) + Object.keys(g.tasks || {}).reduce(function (a, k) { return a + g.tasks[k]; }, 0); };
        const allDays = Object.keys(st.dayLog || {}).concat(Object.keys(st.gemLog || {})).filter(function (d, i, a) { return a.indexOf(d) === i; });
        const sum = function (from, k, to) { return money(allDays.filter(function (d) { return d >= from && (!to || d <= to); }).reduce(function (a, d) {
          const r = ((st.dayLog || {})[d] || {})[u]; return a + (r ? r[k] || 0 : k === 'gin' ? glGin(d) : 0); }, 0)); }; // before the day log existed: crystals from the gem log
        const own = (st.lookOwn || {})[u] || {}, looks = function (from, to) { return Object.keys(own).filter(function (k) { return own[k] >= from && (!to || own[k] <= to); }).length; };
        const rng = function (from, to) { return { gin: sum(from, 'gin', to), gout: sum(from, 'gout', to), xp: sum(from, 'xp', to), inv: sum(from, 'inv', to), looks: looks(from, to) }; };
        const w = weekKey(day), m = monthKey(now) + '-01';
        return { yday: rng(yd, yd), lweek: rng(lw, addDays(lw, 6)), today: { gin: sum(day, 'gin'), gout: sum(day, 'gout'), xp: sum(day, 'xp'), inv: sum(day, 'inv'), looks: looks(day) },
          week: { gin: sum(w, 'gin'), gout: sum(w, 'gout'), xp: sum(w, 'xp'), inv: sum(w, 'inv'), looks: looks(w) },
          month: { gin: sum(m, 'gin'), gout: sum(m, 'gout'), xp: sum(m, 'xp'), inv: sum(m, 'inv'), looks: looks(m) },
          all: { gin: sum('', 'gin'), gout: sum('', 'gout'), xp: sum('', 'xp'), inv: sum('', 'inv'), looks: Object.keys(own).length } };
      })(),
      per: (function () { // per period: the best day by harvests, tasks done, achievements got
        const R = { today: [day, day], yday: [yd, yd], week: [weekKey(day), day], lweek: [lw, addDays(lw, 6)], month: [monthKey(now) + '-01', day], all: ['', day] };
        const ach = st.ach[u] || {};
        return Object.keys(R).reduce(function (o, k) { const a = R[k][0], z = R[k][1];
          const inR = function (d) { return d >= a && d <= z; };
          o[k] = { bestDay: Object.keys(st.stats).filter(function (x) { return x[0] === 'd' && inR(x.slice(2)); }).reduce(function (m, x) { return Math.max(m, (st.stats[x][u] || {}).n || 0); }, 0),
            tasks: Object.keys(st.gemLog || {}).filter(inR).reduce(function (m, d) { const n = ((st.gemLog[d] || {})[u] || {}).n || {}; return m + Object.keys(n).reduce(function (b, q) { return b + n[q]; }, 0); }, 0),
            ach: Object.keys(ach).filter(function (q) { return inR(ach[q]); }).length };
          return o; }, {});
      })(),
      kinds: (function () { // harvests by what was harvested, per period
        const R = { today: ['d:' + day], yday: ['d:' + yd], week: ['w:' + weekKey(day)], lweek: ['w:' + lw], month: ['m:' + monthKey(now)], all: Object.keys(st.stats).filter(function (x) { return x[0] === 'm'; }) };
        return Object.keys(R).reduce(function (o, k) { const acc = {}; R[k].forEach(function (key) { const kk = (((st.stats[key] || {})[u]) || {}).k || {}; Object.keys(kk).forEach(function (w) { acc[w] = (acc[w] || 0) + kk[w]; }); }); o[k] = acc; return o; }, {});
      })(),
      normPct: p.norm ? Math.round(pick('d:' + day, u).uah / p.norm * 100) : 0, normPctY: p.norm ? Math.round(pick('d:' + yd, u).uah / p.norm * 100) : 0,
      days: days.map(function (d) { return pick('d:' + d, u).uah; }) };
  });
  const tot = function (k) { return people.reduce(function (a, p) { return { n: a.n + p[k].n, uah: money(a.uah + p[k].uah) }; }, { n: 0, uah: 0 }); };
  // 🏡 the whole farm: all income summed, split by source; what each character brings with quests and the autofarm
  const SK = { today: ['d:' + day], yday: ['d:' + yd], week: [wk], lweek: ['w:' + lw], month: [mo], all: Object.keys(st.stats).filter(function (x) { return x[0] === 'm'; }) };
  const src = Object.keys(SK).reduce(function (o, k) { const a = { farm: 0, auto: 0, quest: 0, task: 0, extra: 0 };
    SK[k].forEach(function (key) { const b = st.stats[key] || {}; Object.keys(b).forEach(function (u) { const r = b[u] || {}, g = r.g !== undefined ? r.g : r.uah || 0; a.auto += r.a || 0; a.quest += r.q || 0; a.task += r.t || 0; a.extra += r.x || 0; a.farm += g - (r.a || 0) - (r.q || 0) - (r.i || 0) - (r.t || 0); }); }); // land income counted for owners is the same harvest: not twice
    o[k] = { farm: money(a.farm), auto: money(a.auto), quest: money(a.quest), task: money(a.task), extra: money(a.extra), total: money(a.farm + a.auto + a.quest + a.task + a.extra) }; return o; }, {});
  const QR = { today: [day, day], yday: [yd, yd], week: [weekKey(day), day], lweek: [lw, addDays(lw, 6)], month: [monthKey(now) + '-01', day] };
  const span = function (a, z) { return Math.round((new Date(z + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000) + 1; };
  const cmax = goldUah(st.cfg, charQuestMax(st.cfg));
  const chars = charNames(st.cfg).map(function (ch) {
    const o = { name: ch }, co = charOf(st.cfg, ch), mx = co ? goldUah(st.cfg, charQuestMax(st.cfg, co), co.srv) : cmax; // this character's own maximum (its quests by gear score, its server's gold price)
    Object.keys(QR).forEach(function (k) { const a = QR[k][0], z = QR[k][1], n = {}; let q = 0, au = 0;
      Object.keys(st.qlog || {}).filter(function (d) { return d >= a && d <= z; }).forEach(function (d) { const r = st.qlog[d][ch]; if (!r) return; q += r.q || 0; au += r.a || 0; Object.keys(r.n || {}).forEach(function (x) { n[x] = (n[x] || 0) + r.n[x]; }); });
      o[k] = { quest: money(q), auto: money(au), n: n, pct: mx ? Math.round(q / (mx * span(a, z)) * 100) : 0 }; });
    const A = (st.qall || {})[ch] || {}; o.all = { quest: money(A.q || 0), auto: money(A.a || 0), n: A.n || {}, pct: null };
    return o; });
  return { days: days, people: people, src: src, chars: chars, quests: QUESTS.map(function (q) { return { id: q.id, label: q.label }; }),
    farm: { today: tot('today'), week: tot('week'), month: tot('month'), all: tot('all'), bank: money(TRUST_ON(st) ? st.landSave || 0 : st.bank || 0), plots: TRUST_ON(st) ? Object.keys(PLOTS).reduce(function (a, k) { return a + (+st.cfg[k] || 0); }, 0) : (st.cfg.iplots || []).length } };
}
// 🌱 what grows: seedbeds crop, bundles on our plots, neutral land (the owner changes it in the app)
function appGrow(st, id) {
  const c = st.cfg, f = farmCalc(c);
  return { edit: String(id) === String(st.owner), beds: f.beds, spots: f.spots, bedCrop: c.bedCrop, bundleCrop: c.bundleCrop, bundles: f.pbundles, comps: f.comps, nbundles: f.nbundles, neutral: f.neutral,
    crops: Object.keys(CROPS).filter(function (k) { return !CROPS[k].one; }).map(function (k) { const cf = Object.assign({}, c, { bedCrop: k }); return { key: k, label: CROPS[k].label, min: CROPS[k].min, icon: { narcissus: '🌼', clover: '🍀', corn: '🌽', mr: '🌿', tc: '🌵', azalea: '🌺', chili: '🌶️' }[k] || '🌱', uah: money(KINDS.beds.reward(cf)) }; }),
    bcrops: Object.keys(BUNDLES).map(function (k) { return { key: k, label: BUNDLES[k].label, min: BUNDLES[k].min, gold: money(bundleHarvest(Object.assign({}, c, { bundleCrop: k })).gold) }; }),
    compGold: money(composterHarvest().gold), plotMin: plotType(c).min, plotsUah: money(KINDS.plots.reward(c)), bedsUah: money(KINDS.beds.reward(c)) };
}
function appSetGrow(st, user, a, q) {
  if (String(user.id) !== String(st.owner)) { q.out.push('Змінювати може лише власник ферми'); return; }
  const c = st.cfg, f0 = farmCalc(c), clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  if (a.bedCrop && CROPS[a.bedCrop] && a.bedCrop !== c.bedCrop) applySetting(st, ['set', 'bedCrop', String(a.bedCrop)]);
  if (a.bundleCrop && BUNDLES[a.bundleCrop]) c.bundleCrop = String(a.bundleCrop);
  if (a.bundles !== undefined) c.bundles = clamp(Math.round(+a.bundles || 0), 0, f0.spots);
  if (a.nbundles !== undefined) c.nbundles = clamp(Math.round(+a.nbundles || 0), 0, 1000);
  if (a.neutral !== undefined) c.neutral = clamp(Math.round(+a.neutral || 0), 0, 500);
  q.out.push('🌱 Збережено');
}
// 📐 the reference day: what norms and investment incomes are counted from. preview = the same numbers for a draft, nothing saved
function refPick(a) {
  const o = {};
  if (CROPS[a.bedCrop]) o.bedCrop = String(a.bedCrop);
  if (BUNDLES[a.bundleCrop]) o.bundleCrop = String(a.bundleCrop);
  if (a.bundleShare !== undefined) o.bundleShare = Math.max(0, Math.min(1, +a.bundleShare || 0));
  if (a.runs !== undefined) o.runs = Math.max(1, Math.min(20, Math.round(+a.runs || 1)));
  ['bedRuns', 'plotRuns'].forEach(function (k) { if (a[k] !== undefined) o[k] = Math.max(1, Math.min(20, Math.round(+a[k] || 1))); });
  return o;
}
function refNumbers(st, id) {
  const c = st.cfg, r = refCfg(c);
  const e = extraMax(c);
  return { max: farmMax(c), beds: money(KINDS.beds.reward(r)), plots: money(KINDS.plots.reward(r)), over: overStep(c), quest: e.quest, auto: e.auto, questPct: c.questPct, chars: (c.chars || []).length,
    people: Object.keys(st.people).map(function (u) { return { id: u, share: st.people[u].share || 0, norm: normFor(c, st.people[u].share || 0) }; }),
    plotsInv: (c.iplots || []).map(function (p) { const d = offerDaily(st, p); return { id: p.id, name: p.name, all: money(d * 30), mine: money(d * shareOf(p, id) * 30) }; }),
    offers: (st.offers || []).map(function (o) { return { id: o.id, name: o.name, all: money(offerDaily(st, o) * 30) }; }) };
}
// 🏡 "bought in the game": what changes for everyone once the plot joins the farm (nothing saved here)
function buyNumbers(st, id) {
  const c = st.cfg, n = refNumbers(st, id);
  return { max: n.max, beds: money(KINDS.beds.reward(c)), plots: money(KINDS.plots.reward(c)), over: n.over, people: n.people,
    myMonth: money((c.iplots || []).reduce(function (a, p) { return a + offerDaily(st, p) * shareOf(p, id) * 30; }, 0)) };
}
function appBuyPreview(st, id, oid) {
  const o = offerById(st, oid); if (!o) return null;
  const before = buyNumbers(st, id), was = st.cfg.iplots;
  st.cfg.iplots = (was || []).concat([{ id: 'preview', name: o.name, type: o.type, price: o.price, gold: o.gold || null, since: dayKey(Date.now(), st.cfg), shares: Object.assign({}, o.pledges), got: {}, days: {} }]);
  let after; try { after = buyNumbers(st, id); } finally { st.cfg.iplots = was; }
  return { oid: o.id, name: o.name, before: before, after: after, full: offerSum(o) >= o.price - 0.005 };
}
function appRef(st, id, draft) {
  const was = REF_OVR, cur = Object.assign({}, REF_DEF, was || {}, { bedRuns: REF.bedRuns, plotRuns: REF.plotRuns }), now = refNumbers(st, id);
  let next = null;
  if (draft) { REF_OVR = Object.assign({}, cur, refPick(draft)); try { next = refNumbers(st, id); } finally { REF_OVR = was; } }
  return { ref: cur, def: REF_DEF, now: now, next: next, edit: String(id) === String(st.owner),
    crops: Object.keys(CROPS).filter(function (k) { return !CROPS[k].one; }).map(function (k) { return { key: k, label: CROPS[k].label, min: CROPS[k].min }; }),
    bcrops: Object.keys(BUNDLES).map(function (k) { return { key: k, label: BUNDLES[k].label, min: BUNDLES[k].min }; }) };
}
function appMe(st, id, now) { // 👤 stats, records, the family this week, the next achievements, the inventory
  const day = dayKey(now, st.cfg), wk = 'w:' + weekKey(day), mo = 'm:' + monthKey(now);
  const pick = function (key, u) { const r = (st.stats[key] || {})[u || id]; const g = r ? (r.g !== undefined ? r.g : r.uah) : 0; return { n: r ? r.n : 0, uah: r ? money(g + (r.x || 0)) : 0, g: money(g) }; };
  const days = []; for (let i = 6; i >= 0; i--) { const d = dayKey(now - i * 86400000, st.cfg); days.push(Object.assign({ day: d }, pick('d:' + d))); }
  { const e = ((st.boosts || {})[id] || {}).easy, t = days[6]; if (e && e.day === day && e.uah) { t.easy = money(e.uah); t.g = money(t.g + e.uah); t.uah = money(t.uah + e.uah); } } // 9.12: 😴 the easy norm counts today, so the chart shows it too (it said "not done" when the norm was done)
  const mine = st.ach[id] || {}, x = inv(st, id);
  return {
    claim: achUnpaid(st, id).map(function (k) { return Object.assign({ key: k }, achLabel(st, id, k)); }), achGem: st.cfg.achGem || 1, gemUah: st.cfg.gemUah, gemRec: gemRec(st),
    today: pick('d:' + day), week: pick(wk), month: pick(mo), days: days,
    rec: { bestStreak: bestStreak(st, id), bestDay: bestDay(st, id), harvests: harvestsRaw(st, id), earned: money(earnedRaw(st, id)) },
    family: Object.keys(st.people).map(function (u) { const w = pick(wk, u); return { id: u, name: nameOf(st, u), color: colorOf(st, u), uah: w.uah, n: w.n, me: u === String(id) }; })
      .sort(function (a, b) { return b.uah - a.uah; }),
    ach: { got: Object.keys(mine).length, total: ACH_GROUPS.reduce(function (a, g) { return a + g.steps.length; }, 0) + 1,
      next: ACH_GROUPS.filter(function (g) { return !g.gone || !TRUST_ON(st); }).map(function (g) { const v = g.of(st, id), i = g.steps.findIndex(function (s, k) { return !mine[achId(g, k)]; });
        const last = g.steps.filter(function (s, k) { return mine[achId(g, k)]; }).pop(), paid = (st.achPaid || {})[id] || {};
        const ci = g.steps.findIndex(function (s, k) { return mine[achId(g, k)] && !paid[achId(g, k)]; });
        return { title: g.title, v: money(v), unit: g.unit, need: i >= 0 ? g.steps[i][0] : null, icon: i >= 0 ? g.steps[i][1] : (last ? last[1] : '🏅'), name: i >= 0 ? achName(st, id, g.steps[i]) : 'Усе зібрано!', from: i > 0 ? g.steps[i - 1][0] : 0,
          done: g.steps.filter(function (s, k) { return mine[achId(g, k)]; }).length, steps: g.steps.length,
          claim: ci >= 0 ? { key: achId(g, ci), icon: g.steps[ci][1], name: achName(st, id, g.steps[ci]) } : null }; }),
      first: mine.first ? { key: 'first', paid: !!(((st.achPaid || {})[id] || {}).first) } : null },
    items: [].concat(
      x.gift.length ? [{ what: 'prize', icon: '🎁', label: 'Невідкритий приз', n: x.gift.length, act: 'Відкрити' }] : [],
      x.ice ? [{ what: 'ice', icon: '🍦', label: 'Морозиво', n: x.ice, act: 'Хочу!', pr: (st.cfg.icePrice || 0) ? st.cfg.icePrice + ' ₴' : '' }] : [],
      x.vac.length ? [{ what: 'vac', icon: '🏖', label: 'Відпустка (' + money(x.vac[0]) + ' грн)', n: x.vac.length, act: 'Сьогодні' }] : [],
      x.cash ? [{ what: 'cash', icon: '💰', label: 'Грошовий приз', n: money(x.cash), unit: 'грн', act: 'Забрати' }] : [],
      Object.keys(x.coupons).filter(function (k) { return x.coupons[k] > 0 && shopItem(k); }).map(function (k) { const it = shopItem(k), cd = (st.choreDay || {})[id], blocked = CHORES.indexOf(k) >= 0 && cd && cd.day === dayKey(now, st.cfg), pn = (st.people[id] || {}).norm || 0, nd = money(doneToday(st, id, now)), noNorm = pn && nd < pn;
        return { what: 'cpn_' + k, icon: it.icon, label: it.label, n: x.coupons[k], pr: it.price + ' 💎', act: it.off || blocked || noNorm ? '' : 'Використати', rf: it.off ? couponBack(st, it) : 0, note: it.off ? '⏸ тимчасово недоступно' : blocked ? '🌙 завтра (1 справа на день)' : noNorm ? '🎯 після норми (ще ' + money(pn - nd) + ' ₴)' : '', chore: CHORES.indexOf(k) >= 0 }; }),
      x.freeze ? [{ what: '', icon: '❄️', label: 'Заморозка стріку', n: x.freeze, note: 'спрацює сама', pr: (shopItem('freeze') || {}).price + ' 💎' }] : [],
      x.food ? [{ what: '', icon: '🍖', label: 'Корм', n: x.food, note: 'для улюбленця', pr: FOOD_GEMS + ' 💎' }] : [],
      (houseOf(st, id).pc || 0) > 0 ? [{ what: 'pieces', icon: '🧩', label: 'Пазли', n: houseOf(st, id).pc, act: 'Вкласти', pr: HOUSE_PIECE_GEMS + ' 💎' }] : [],
      (houseOf(st, id).bones || 0) > 0 ? [{ what: 'bones', icon: '🦴', label: 'Кісточки', n: houseOf(st, id).bones, act: 'Подарувати' }] : []),
  };
}
// 🏦 12.12 FAMILY TRUST (beta first: SANDBOX or st.cfg.trustOn). Real money outside the game: units (паї) per person,
// the assets, an even monthly payout = the average income × the share (the owner smooths the months himself: reinvests a
// surplus or takes from the body). Deposits wait until the owner has bought assets with them; the farm's UAH pile up per
// person until he sells the gold. No family numbers live in this public code: the owner types them in «Управління».
const TR_KIDS = 'kids';
function TRUST_ON(st) { return SANDBOX || !!(st.cfg && st.cfg.trustOn); }
function trustOf(st) {
  const T = st.trust = st.trust || {};
  ['units', 'avail', 'farm', 'auto'].forEach(function (k) { T[k] = T[k] || {}; });
  ['assets', 'dep', 'out', 'hist', 'pays', 'cal'].forEach(function (k) { T[k] = T[k] || []; });
  T.avg = +T.avg || 0; T.seq = T.seq || 0; T.paid = T.paid || ''; T.kidsTo = T.kidsTo || '';
  return T;
}
function trFarmOn(st, uid) { return TRUST_ON(st) && !!uid; } // 🌾 one system for everyone: the farm pays 💎, the UAH go to the fund
function trTax(st) { return (st.cfg.landTax != null ? +st.cfg.landTax : 20) / 100; } // the share of a harvest for new plots
function trUnits(T) { return Object.keys(T.units).reduce(function (a, k) { return a + (+T.units[k] || 0); }, 0); }
function trCap(T) { return T.assets.reduce(function (a, x) { return a + (+x.amt || 0); }, 0); }
function trPrice(T) { return 1000; } // 1 пай = 1000 ₴ always (ОВДП at nominal); the assets above the units wait for the payout
function trMonthly(T, k) { const u = trUnits(T); return u ? money(T.avg * (+T.units[k] || 0) / u) : 0; }
function trWho(T, k) { return k === TR_KIDS ? String(T.kidsTo || '') : String(k); } // the kids' payout goes to Tanya for now
function trLog(T, uid, t, amt, x) { T.hist.push(Object.assign({ uid: String(uid), t: t, amt: money(amt), at: Date.now() }, x || {})); if (T.hist.length > 400) T.hist = T.hist.slice(-400); }
function trPay(st, now, force) { // 💸 the 1st of the month: everyone gets avg × share into «Можна витратити»
  const T = trustOf(st), mk = monthKey(now || Date.now());
  if (!T.avg || (!force && T.paid === mk)) return 0;
  let sum = 0; const per = {};
  Object.keys(T.units).forEach(function (k) {
    const amt = trMonthly(T, k), to = trWho(T, k); if (!amt || !to) return;
    per[k] = amt; sum += amt;
    if (T.auto[to]) { T.out.push({ id: ++T.seq, uid: to, amt: amt, at: Date.now(), st: 'wait', auto: 1, kids: k === TR_KIDS ? 1 : 0 }); trLog(T, to, 'pay', amt, { kids: k === TR_KIDS ? 1 : 0, card: 1 }); }
    else { T.avail[to] = money((T.avail[to] || 0) + amt); trLog(T, to, 'pay', amt, { kids: k === TR_KIDS ? 1 : 0 }); }
  });
  T.paid = mk; T.pays.push({ m: mk, per: per }); if (T.pays.length > 36) T.pays = T.pays.slice(-36);
  return money(sum);
}
function trFarmAdd(st, uid, uah) { const T = trustOf(st); T.farm[uid] = money((T.farm[uid] || 0) + uah); gmEarn(st, uid, uah); } // 🌾 a harvest's UAH wait for the gold sale
// ⚔️ 16.12 the owner's investing game «Імперія» (branch new-game): every NEW ₴ that lands in the fund for him (farm harvest UAH,
// a deposit) = 1 💠. The game itself runs in the app; the bot keeps its save and checks 💠 spent ≤ 💠 earned.
function gmEarn(st, uid, uah) { const G = (st.game || {})[uid]; if (G && uah > 0) G.earned = money((G.earned || 0) + uah); }
function appGame(st, id, a, q) {
  if (String(id) !== String(st.owner)) { q.out.push('Лише для власника ферми'); return; }
  st.game = st.game || {}; const G = st.game[id] = st.game[id] || { earned: 0, spent: 0, s: '', at: Date.now() };
  if (a.op === 'save') { const sp = +a.spent || 0, s = String(a.s || '');
    if (sp < (G.spent || 0) - 0.001 || sp > (G.earned || 0) + Math.max(0, +a.ret || 0) + 0.001) { q.out.push('💠 не сходяться — оновлюю'); q.res = G; return; }
    if (s.length > 90000) { q.out.push('Збереження завелике'); q.res = G; return; }
    G.spent = sp; G.s = s; G.at = Date.now(); }
  q.res = G; }
function trIcsParse(text) { // ovdp.in.ua calendar (iCal): «SUMMARY:Купон 1 428,00 UAH», «SUMMARY:Погашення 17 000,00 UAH»
  const out = []; String(text || '').replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).forEach(function (ev) {
    const d = (ev.match(/DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})/) || []), sm = (ev.match(/SUMMARY:([^\r\n]*)/) || [])[1] || '';
    const m = sm.match(/(Купон|Погашення)\s+([\d\s ]+(?:,\d+)?)/); if (!d[1] || !m) return;
    const isin = ((ev.match(/(UA\d{10})/) || [])[1]) || '';
    out.push({ d: d[1] + '-' + d[2] + '-' + d[3], k: m[1] === 'Купон' ? 'c' : 'r', amt: money(+m[2].replace(/[\s ]/g, '').replace(',', '.')), isin: isin });
  });
  return out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
}
function trIcsPull(st) { // the owner's private calendar link lives in the state (Script Properties), never in this public code
  const T = trustOf(st); if (!T.ics) return false;
  try { const r = UrlFetchApp.fetch(T.ics, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) return false;
    const L = trIcsParse(r.getContentText()); if (!L.length) return false; T.cal = L; T.calAt = Date.now(); return true; } catch (e) { return false; }
}
function trReitPull(st) { // 🏢 the IREIT certificate price from the public Inzhur page (daily); the manual field stays as a fallback
  const T = trustOf(st);
  try { const r = UrlFetchApp.fetch('https://www.inzhur.reit/offer/inzhur-reit', { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) return false;
    const t = r.getContentText().replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ');
    const m = /Ціна купівлі 1 сертифіката\D{0,40}?(\d+[,.]\d+)/.exec(t) || /ВЧА на 1 сертифікат\D{0,40}?(\d+[,.]\d+)/.exec(t); if (!m) return false;
    const v = +m[1].replace(',', '.'); if (!(v > 0 && v < 1000)) return false; T.reitPx = v; T.reitAt = Date.now(); return true; } catch (e) { return false; }
}
function loanDay(v) { // a sheet cell with a date: a Date, «2024-11-26», «2024-12» or «26.11.2024» → 'yyyy-MM-dd'
  if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Kiev', 'yyyy-MM-dd');
  const s = String(v || '').trim(), m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s), d = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s);
  return m ? m[1] + '-' + m[2] + '-' + (m[3] || '01') : d ? d[3] + '-' + d[2] + '-' + d[1] : '';
}
function loanNbu(day) { // the NBU USD rate on 'yyyy-MM-dd'
  try { const r = UrlFetchApp.fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&date=' + day.replace(/-/g, '') + '&json', { muteHttpExceptions: true });
    const j = JSON.parse(r.getContentText()); return j && j[0] && +j[0].rate > 0 ? +j[0].rate : 0; } catch (e) { return 0; }
}
function loanPull(st) { // 🏠 the loan: tab «Кредит» of the owner's private Google Sheet (Script Property FUND_SHEET) + NBU USD rates. No amounts in this public code.
  const T = trustOf(st), id = props().getProperty('FUND_SHEET'); if (!id) return false;
  try {
    const sh = SpreadsheetApp.openById(id).getSheetByName('Кредит'); if (!sh) return false;
    const num = function (v) { return +String(v).replace(/[\s ]/g, '').replace(',', '.') || 0; }, p = {}, log = [];
    sh.getDataRange().getValues().slice(1).forEach(function (r) {
      const k = String(r[0]).trim(), v = r[1];
      if (/^Сума кредиту/.test(k)) p.sum = num(v); else if (/^Дата видачі/.test(k)) p.from = loanDay(v); else if (/^Строк/.test(k)) p.n = num(v);
      else if (/^Ставка/.test(k)) p.rate = num(v); else if (/^Тіло/.test(k)) p.body = num(v); else if (/^День платежу/.test(k)) p.day = num(v);
      else if (/^Залишок тіла/.test(k)) p.bal = num(v); else if (/^Бачать/.test(k)) p.who = String(v);
      const m = loanDay(r[3]).slice(0, 7), a = num(r[5]); if (m && a > 0) log.push({ m: m, ins: /страх/i.test(String(r[4])), a: money(a) });
    });
    if (!(p.sum > 0 && p.rate > 0 && p.body > 0 && p.bal > 0 && p.from)) return false;
    const L = T.loan = T.loan || {}; L.p = p; L.log = log; L.fx = L.fx || {};
    const today = Utilities.formatDate(new Date(), 'Europe/Kiev', 'yyyy-MM-dd'), c = loanCalc(L, Date.now());
    if (!L.fx0) L.fx0 = loanNbu(p.from);
    const now = loanNbu(today); if (now) { L.fxNow = now; L.fxAt = Date.now(); }
    c.rows.forEach(function (x) { if (x.paid && !L.fx[x.m]) { const v = loanNbu(x.m + '-03'); if (v) L.fx[x.m] = v; } }); // paid early in the month
    L.at = Date.now(); return true;
  } catch (e) { console.warn('loan: ' + e); return false; }
}
function loanCalc(L, now) { // past months from the sheet's log, then the bank's model: body every month + interest on the rest, actual/365
  const p = L.p, rows = [], ym = function (y, m) { return y + '-' + (m < 10 ? '0' : '') + m; }, pays = L.log.filter(function (x) { return !x.ins; });
  pays.forEach(function (x) { const r = rows[rows.length - 1]; if (r && r.m === x.m) r.a = money(r.a + x.a); else rows.push({ m: x.m, a: x.a, paid: true }); });
  const last = rows.length ? rows[rows.length - 1].m : p.from.slice(0, 7), day = p.day || 25;
  let y = +last.slice(0, 4), m = +last.slice(5, 7), prev = Date.UTC(y, m - 1, day), bal = p.bal, left = p.bal;
  for (let k = 0; k < 600 && bal > 0.005; k++) {
    m++; if (m > 12) { m = 1; y++; }
    const due = Date.UTC(y, m - 1, day), b = Math.min(p.body, bal), i = bal * p.rate / 100 * Math.round((due - prev) / 86400000) / 365, paid = now >= Date.UTC(y, m - 1, 5);
    rows.push({ m: ym(y, m), a: money(b + i), paid: paid, model: true }); bal = money(bal - b); prev = due; if (paid) left = bal;
  }
  return { rows: rows, bal: left };
}
function loanView(st, id) { // only the owner and the names in the sheet's «Бачать» row
  const L = trustOf(st).loan; if (!L || !L.p) return null;
  const who = String(L.p.who || '').toLowerCase().split(/[,;]/).map(function (s) { return s.trim(); });
  if (String(id) !== String(st.owner) && who.indexOf(String(nameOf(st, id)).toLowerCase()) < 0) return null;
  const now = Date.now(), c = loanCalc(L, now), fx = L.fxNow || L.fx0 || 0, mon = (now - Date.UTC(+L.p.from.slice(0, 4), +L.p.from.slice(5, 7) - 1, +L.p.from.slice(8, 10))) / (30.4375 * 86400000);
  const g = L.fx0 && fx && mon > 1 ? Math.pow(fx / L.fx0, 1 / mon) - 1 : 0, cur = Utilities.formatDate(new Date(now), 'Europe/Kiev', 'yyyy-MM');
  let k = 0; const usd = function (x) { if (x.paid) return L.fx[x.m] || fx; k++; return fx * Math.pow(1 + g, k); }; // the future: today's rate growing by the average monthly devaluation
  return { sum: L.p.sum, body: L.p.body, bal: c.bal, n: L.p.n, from: L.p.from, cur: cur, fx: fx, g: g, at: L.at,
    rows: c.rows.map(function (x) { const r = usd(x); return [x.m, x.a, r ? money(x.a / r) : 0, x.paid ? 1 : 0]; }),
    ins: L.log.filter(function (x) { return x.ins; }).map(function (x) { const r = L.fx[x.m] || fx; return [x.m, x.a, r ? money(x.a / r) : 0]; }) };
}
function trSheetNum(v) { return +String(v).replace(/[^\d,.\-]/g, '').replace(/\.+$/, '').replace(',', '.') || 0; }
function trSheetWho(ss) { // «Беніфіціари Фонду»: name → Telegram ID; «Дитячі» → the kids' units
  const V = ss.getSheetByName('Беніфіціари Фонду').getDataRange().getValues(), H = V[0].map(String), M = {};
  const cn = H.findIndex(function (h) { return /Власник/.test(h); }), ci = H.findIndex(function (h) { return /Telegram/i.test(h); });
  V.slice(1).forEach(function (r) { const n = String(r[cn] || '').trim(); if (!n) return; const v = /^Дитяч/i.test(n) ? TR_KIDS : String(r[ci] || '').trim(); if (v) M[n] = v; });
  return M;
}
function trJournalPull(st, ss) { // 📒 tab «Журнал внесків» is the ledger: units per person = the sum of «В частинках» (write-offs are negative rows)
  const T = trustOf(st);
  try {
    const M = trSheetWho(ss), sh = ss.getSheetByName('Журнал внесків'); if (!sh) return false;
    const V = sh.getDataRange().getValues(), H = V[0].map(String), col = function (re) { return H.findIndex(function (h) { return re.test(h); }); };
    const c = { d: col(/^Дата/), k: col(/^Хто/), a: col(/^Сума/), u: col(/частинках/i), c: col(/Коментар/) };
    if (c.k < 0 || c.u < 0) return false;
    const U = {}, H2 = [], bad = [], old = T.uhist || [], ids = {}; Object.keys(M).forEach(function (n) { ids[n] = M[n]; });
    V.slice(1).forEach(function (r) {
      const n = String(r[c.k] || '').trim(), u = trSheetNum(r[c.u]); if (!n || !u) return;
      const k = M[n]; if (!k) { bad.push(n); return; }
      U[k] = Math.round(((U[k] || 0) + u) * 10000) / 10000;
      const d = trSheetDate(r[c.d]), cm = c.c < 0 ? '' : String(r[c.c] || '').trim(); if (!d) return;
      let by = null; if (k === TR_KIDS) { const o = old.filter(function (x) { return x.k === k && x.d === d && x.u === u && x.by; })[0]; // who paid into the kids' units: kept from before, or «Ім'я N» in the comment
        if (o) by = o.by; else { by = {}; Object.keys(M).forEach(function (nm) { const m = new RegExp(nm + '\\s+(-?[\\d,.]+)').exec(cm); if (m && M[nm] !== TR_KIDS) by[M[nm]] = trSheetNum(m[1]); }); if (!Object.keys(by).length) by = null; } }
      H2.push({ d: d, k: k, u: u, c: cm.slice(0, 60), amt: Math.abs(trSheetNum(r[c.a])) === Math.abs(u * 1000) ? 0 : trSheetNum(r[c.a]), by: by, app: /з додатку/.test(cm) ? 1 : 0 });
    });
    if (bad.length) { console.warn('Журнал внесків: немає Telegram ID для ' + bad.join(', ')); return false; } // never half-count the units
    if (!Object.keys(U).length) return false;
    Object.keys(U).forEach(function (k) { if (!(U[k] > 0)) delete U[k]; });
    T.units = U; T.uhist = H2.slice(0, 500); T.unitsAt = Date.now(); return true;
  } catch (e) { console.warn('Журнал внесків: ' + e); return false; }
}
function trJournalAdd(st, d) { // ✍️ an approved deposit from the app → a new row in «Журнал внесків», so the sheet stays the one ledger
  const id = props().getProperty('FUND_SHEET'); if (!id) return false;
  try {
    const ss = SpreadsheetApp.openById(id), M = trSheetWho(ss), nm = function (k) { return Object.keys(M).filter(function (n) { return M[n] === k; })[0] || nameOf(st, k); };
    const kids = d.to === TR_KIDS, u = String(d.units).replace('.', ',');
    ss.getSheetByName('Журнал внесків').appendRow([Utilities.formatDate(new Date(), 'Europe/Kiev', 'dd.MM.yyyy'), nm(kids ? TR_KIDS : d.uid), d.amt, u, (kids ? nm(d.uid) + ' ' + u + ', ' : '') + 'з додатку' + (d.src === 'farm' ? ' (ферма)' : '')]);
    return true;
  } catch (e) { console.warn('Журнал внесків +: ' + e); return false; }
}
function trSheetDate(v) { // a cell with a date: a Date, «2027-01-13» or «13.01.2027» → 'yyyy-MM-dd'
  if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Kiev', 'yyyy-MM-dd');
  const s = String(v || '').trim(), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s) || /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s);
  return !m ? '' : m[1].length === 4 ? m[1] + '-' + m[2] + '-' + m[3] : m[3] + '-' + m[2] + '-' + m[1];
}
function trSheetPull(st) { // 📗 the owner's private Google Sheet (id in Script Properties FUND_SHEET), tab «Активи»: assets + the coupon calendar
  const T = trustOf(st), id = props().getProperty('FUND_SHEET'); if (!id) return false;
  try {
    const ss = SpreadsheetApp.openById(id); trJournalPull(st, ss);
    const sh = ss.getSheetByName('Активи'); if (!sh) return false;
    const V = sh.getDataRange().getValues(), H = V[0].map(function (h) { return String(h); });
    const col = function (re) { for (let i = 0; i < H.length; i++) if (re.test(H[i])) return i; return -1; };
    const c = { id: col(/ISIN/i), t: col(/^Тип/), q: col(/Кількість/), bank: col(/Де лежить/), who: col(/На кого/), cur: col(/Валюта/), px: col(/^Ціна/), mat: col(/Погашення/), cp: col(/Купон/) };
    if (c.id < 0 || c.q < 0) return false;
    const num = function (v) { return +String(v).replace(/[\s ]/g, '').replace(',', '.') || 0; }, cell = function (r, k) { return c[k] < 0 ? '' : r[c[k]]; };
    const today = Utilities.formatDate(new Date(), 'Europe/Kiev', 'yyyy-MM') + '-01', ev = {}, assets = [];
    V.slice(1).forEach(function (r) {
      const name = String(cell(r, 'id')).trim(), t = String(cell(r, 't')).trim(), q = num(cell(r, 'q')); if (!name || !(q > 0) || /^РАЗОМ/i.test(name)) return;
      const bond = /^UA\d{10}$/.test(name), reit = /REIT/i.test(t + name);
      const px = bond ? 1000 : reit && +T.reitPx > 0 ? +T.reitPx : num(cell(r, 'px')) || 1; // ВЧА: ОВДП at nominal, IREIT at the live price
      assets.push({ id: 'a' + (assets.length + 1), name: (bond ? 'ОВДП ' : '') + name.slice(0, 34), amt: money(q * px), who: String(cell(r, 'who')).slice(0, 40), bank: String(cell(r, 'bank')).slice(0, 40), cur: String(cell(r, 'cur') || 'UAH').slice(0, 5) });
      if (!bond) return;
      const mat = trSheetDate(cell(r, 'mat')), rate = num(cell(r, 'cp')); if (!mat) return;
      const add = function (d, k, amt) { const key = d + k + name; ev[key] = ev[key] || { d: d, k: k, amt: 0, isin: name }; ev[key].amt = money(ev[key].amt + amt); };
      if (mat >= today) add(mat, 'r', q * 1000);
      const m0 = Date.UTC(+mat.slice(0, 4), +mat.slice(5, 7) - 1, +mat.slice(8, 10)); // ОВДП coupons: twice a year, every 182 days back from the maturity
      for (let k = 0; k < 80; k++) { const d = new Date(m0 - k * 182 * 86400000).toISOString().slice(0, 10); if (d < today) break; if (rate > 0) add(d, 'c', q * 1000 * rate / 200); }
    });
    if (!assets.length) return false;
    T.assets = assets.slice(0, 40); T.cal = Object.keys(ev).map(function (k) { return ev[k]; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    T.calAt = T.sheetAt = Date.now(); return true;
  } catch (e) { console.warn('FUND_SHEET: ' + e); return false; }
}
function trCalMonths(T, from, n) { // coupons + redemptions per month, from 'yyyy-MM'
  const out = []; let y = +from.slice(0, 4), m = +from.slice(5, 7);
  for (let i = 0; i < n; i++) { const k = y + '-' + (m < 10 ? '0' : '') + m; out.push({ m: k, c: 0, r: 0 }); m++; if (m > 12) { m = 1; y++; } }
  T.cal.forEach(function (e) { const o = out.filter(function (x) { return x.m === e.d.slice(0, 7); })[0]; if (o) o[e.k] = money(o[e.k] + e.amt); });
  return out;
}
function appTrust(st, id, a, q) { // all trust actions from the app
  const T = trustOf(st), own = String(id) === String(st.owner), A = a || {}, n = function (v) { return money(Math.max(0, +v || 0)); };
  const op = String(A.op || '');
  if (op === 'dep') { const amt = n(A.amt); if (!amt) { toast(q, MSG.appTrust.vkazhy_sumu); return; }
    T.dep.push({ id: ++T.seq, uid: String(id), amt: amt, src: String(A.src || 'Інше').slice(0, 20), to: A.to === TR_KIDS ? TR_KIDS : '', at: Date.now(), st: 'wait' }); toast(q, MSG.appTrust.zaiavku_na + amt + MSG.appTrust.stvoreno + (A.to === TR_KIDS ? MSG.appTrust.na_maibutnikh_ditei : '')); return; }
  if (op === 'out') { const amt = n(A.amt), have = T.avail[id] || 0; if (!amt) { toast(q, MSG.appTrust.vkazhy_sumu); return; } if (amt > have + 0.001) { toast(q, MSG.appTrust.mozhna_vytratyty_lyshe + have + ' ₴'); return; }
    T.avail[id] = money(have - amt); T.out.push({ id: ++T.seq, uid: String(id), amt: amt, at: Date.now(), st: 'wait' }); trLog(T, id, 'card', -amt); toast(q, '💳 ' + amt + MSG.appTrust.zaiavku_na_kartku); return; }
  if (op === 'buy') { treatBuy(st, { id: id }, A.cart, q, true); return; }
  if (op === 'goods') { goodsOp(st, id, 'goodsBuy', { k: A.k, n: A.n }, q, true); return; } // 🍬 a candy from the owner's stock
  if (op === 'auto') { T.auto[id] = !!A.on; toast(q, A.on ? MSG.appTrust.vyplaty_itymut_odrazu : MSG.appTrust.vyplaty_lyshaiutsia_v); return; }
  if (!own) { toast(q, MSG.appTrust.lyshe_dlia_upravlinnia); return; }
  if (op === 'cfg') { // units, assets, average income, the calendar link, who gets the kids' payout
    if (A.on != null && !SANDBOX) st.cfg.trustOn = !!A.on; // 🚀 the release: the fund for the whole farm
    if (A.units && typeof A.units === 'object' && !T.unitsAt) { const U = {}; Object.keys(A.units).forEach(function (k) { const v = +A.units[k]; if (v > 0) U[String(k)] = Math.round(v * 10000) / 10000; }); T.units = U; }
    if (Array.isArray(A.assets)) T.assets = A.assets.slice(0, 40).map(function (x, i) { return { id: String(x.id || 'a' + (i + 1)), name: String(x.name || '').slice(0, 40), amt: n(x.amt), who: String(x.who || '').slice(0, 40), bank: String(x.bank || '').slice(0, 40), cur: String(x.cur || 'UAH').slice(0, 5) }; });
    if (A.avg != null) T.avg = n(A.avg); if (!T.paid) T.paid = monthKey(Date.now()); // the first automatic payout is next month's 1st
    if (A.kidsTo != null) T.kidsTo = String(A.kidsTo);
    if (A.reitPx != null) T.reitPx = n(A.reitPx); if (A.reitDiv != null) T.reitDiv = n(A.reitDiv); // 🏢 IREIT certificate price, REIT dividends ₴ a month
    if (Array.isArray(A.uhist)) T.uhist = A.uhist.slice(0, 500).map(function (x) { return { d: String(x.d || '').slice(0, 10), k: String(x.k || ''), u: +x.u || 0, c: String(x.c || '').slice(0, 60), amt: +x.amt || 0, by: x.by && typeof x.by === 'object' ? x.by : null }; }).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.k && x.u; }); // 📈 the past deposits, for the income line
    if (A.migrate && typeof A.migrate === 'object' && !T.mig && TRUST_ON(st)) trMigrate(st, A.migrate);
    if (A.ics != null) { T.ics = /^https:\/\/ovdp\.in\.ua\/calendar\//.test(String(A.ics)) ? String(A.ics) : ''; if (T.ics) trIcsPull(st); }
    toast(q, MSG.appTrust.fond_zberezheno); return; }
  if (op === 'ok' || op === 'no') { const d = T.dep.filter(function (x) { return x.id === +A.id && x.st === 'wait'; })[0]; if (!d) { toast(q, MSG.appTrust.zaiavky_nemaie); return; }
    if (op === 'no') { d.st = 'no'; d.done = Date.now(); if (d.src === 'farm') T.farm[d.uid] = money((T.farm[d.uid] || 0) + d.amt); toast(q, MSG.appTrust.zaiavku_vidkhyleno); return; }
    const price = trPrice(T), u = d.amt / price, as = T.assets.filter(function (x) { return x.id === String(A.asset || ''); })[0] || T.assets[T.assets.length - 1];
    const cap0 = trCap(T); if (cap0 > 0) T.avg = money(T.avg + d.amt * T.avg / cap0); // new money earns like the old: nobody else's payout shrinks
    const key = d.to === TR_KIDS ? TR_KIDS : d.uid; T.units[key] = Math.round(((+T.units[key] || 0) + u) * 10000) / 10000; if (as) as.amt = money(as.amt + d.amt);
    d.st = 'ok'; d.done = Date.now(); d.units = Math.round(u * 10000) / 10000; trLog(T, d.uid, 'dep', d.amt, { src: d.src }); if (d.src !== 'farm') gmEarn(st, d.uid, d.amt);
    const jr = trJournalAdd(st, d); if (jr) trJournalPull(st, SpreadsheetApp.openById(props().getProperty('FUND_SHEET')));
    toast(q, MSG.appTrust.zarakhovano + d.amt + ' ₴ · +' + d.units + MSG.appTrust.paiu + (jr || !props().getProperty('FUND_SHEET') ? '' : ' · ⚠️ у таблицю не записано')); return; }
  if (op === 'sell') { const uid = String(A.uid || ''), amt = n(A.amt), have = T.farm[uid] || 0; if (!amt || amt > have + 0.001) { toast(q, MSG.appTrust.nakopycheno_lyshe + have + ' ₴'); return; } // 🌾 gold sold → a deposit request
    T.farm[uid] = money(have - amt); T.dep.push({ id: ++T.seq, uid: uid, amt: amt, src: 'farm', at: Date.now(), st: 'wait' }); toast(q, MSG.appTrust.prodazh + amt + MSG.appTrust.zaiavka); return; }
  if (op === 'sale') { const gold = Math.round(Math.max(0, +A.gold || 0)), got = n(A.uah), rate = st.cfg.uahPer1000 || 12, val = money(gold * rate / 1000); // 🪙 sold gold for got ₴: every pile pays its share at the real price
    const ids = Object.keys(T.farm).filter(function (k) { return T.farm[k] > 0; }), tot = ids.reduce(function (a, k) { return a + T.farm[k]; }, 0);
    if (!gold || !got || !tot) { toast(q, !tot ? MSG.appTrust.nichoho_ne_nakopycheno : MSG.appTrust.vkazhy_zoloto_i); return; }
    const take = Math.min(val, tot), k2 = got / val; let made = 0;
    ids.forEach(function (k) { const part = money(take * T.farm[k] / tot); if (!part) return; T.farm[k] = money(Math.max(0, T.farm[k] - part)); const amt = money(part * k2); made = money(made + amt);
      T.dep.push({ id: ++T.seq, uid: k, amt: amt, src: 'farm', at: Date.now(), st: 'wait', gold: Math.round(gold * part / take), price: money(got / gold * 1000) }); });
    toast(q, MSG.appTrust.prodano + gold + MSG.appTrust.zolota_za + got + ' ₴ (' + money(got / gold * 1000) + MSG.appTrust.za_1000_zaiavky + made + ' ₴'); return; }
  if (op === 'sent') { const o = T.out.filter(function (x) { return x.id === +A.id && x.st === 'wait'; })[0]; if (!o) { toast(q, MSG.appTrust.nemaie_takoho_perekazu); return; } o.st = 'done'; o.done = Date.now(); toast(q, MSG.appTrust.perekazano); return; }
  if (op === 'pay') { const s = trPay(st, Date.now(), true); toast(q, s ? MSG.appTrust.vyplacheno + s + ' ₴' : MSG.appTrust.nemaie_serednoho_dokhodu); return; }
  if (op === 'cal') { trReitPull(st); loanPull(st); toast(q, trSheetPull(st) || trIcsPull(st) ? MSG.appTrust.kalendar_onovleno + T.cal.length + MSG.appTrust.podii : MSG.appTrust.ne_vdalosia_prochytaty); return; }
  toast(q, MSG.appTrust.nevidoma_diia);
}
function trMigrate(st, M) { // 🏦 14.12: the reset. Balances, investment wallets and the new-plot account go to zero, land shares end (the owner keeps the land),
  const T = trustOf(st), own = String(st.owner);        // and each person's pile starts with the sum the owner decided (it must fit the gold he really has)
  Object.keys(st.people).forEach(function (id) {
    const b = money(st.balance[id] || 0); if (b) { st.balance[id] = 0; led(st, 'bal:' + id, 'dad', b, 'trust'); }
    const w = money((st.invWallet || {})[id] || 0); if (w) { st.invWallet[id] = 0; led(st, 'wal:' + id, 'dad', w, 'trust'); }
    T.farm[id] = money(Math.max(0, +M[id] || 0)); if (T.farm[id]) trLog(T, id, 'mig', T.farm[id]);
  });
  const sv = money(st.landSave || 0); if (sv) { st.landSave = 0; led(st, 'save', 'dad', sv, 'trust'); }
  if (st.fund && st.fund.lots) Object.keys(st.fund.lots).forEach(function (id) { if (id !== own) { (st.fund.lots[own] = st.fund.lots[own] || []).push.apply(st.fund.lots[own], st.fund.lots[id]); delete st.fund.lots[id]; } });
  T.mig = Date.now();
}
function trImport(st, cfg) { // 🏦 the owner sends trust.json to the bot: the numbers never touch the public code. Goes to the farm and to the beta.
  const one = function (S0) { const q = { app: true, out: [] }; appTrust(S0, S0.owner, Object.assign({}, cfg, { op: 'cfg' }), q); const T = trustOf(S0);
    return 'паїв ' + Object.keys(T.units).length + ' · активи ' + money(trCap(T)) + ' ₴ · дохід ' + T.avg + ' ₴/міс · календар ' + (T.cal.length ? '✓ ' + T.cal.length + ' подій' : (T.ics ? 'не прочитався' : '—')); };
  let tb = ''; // the beta first: loading it resets the ledger's pending lines, so the farm's own changes come after
  if (!SANDBOX) try { SANDBOX = true; const B = loadState(); if (B && B.owner) { tb = '\nБета: ' + one(B); saveState(B); } } catch (e) { tb = '\nБета: ⚠️ ' + e.message; } finally { SANDBOX = false; }
  return '🏦 <b>Фонд оновлено</b>\nФерма: ' + one(st) + tb;
}
function trPastDeps(T, uid) { // 📒 the deposits from before the app (the owner's table), shown in the history as credited
  return (T.uhist || []).map(function (x, i) { return { x: x, i: i, u: x.app ? 0 : x.k === TR_KIDS ? +((x.by || {})[uid] || 0) : (x.k === uid ? x.u : 0) }; }).filter(function (o) { return o.u > 0; })
    .map(function (o) { const kid = o.x.k === TR_KIDS; return { id: 'h' + o.i, uid: uid, amt: money(kid || !o.x.amt ? o.u * 1000 : o.x.amt), src: kid ? 'на майбутніх дітей' : (o.x.c || 'внесок'), to: kid ? TR_KIDS : '', at: Date.parse(o.x.d + 'T12:00:00'), st: 'ok' }; })
    .sort(function (a, b) { return a.at - b.at; });
}
function trPaySeries(T, uid) { // 📈 the monthly income line: the real payouts, and before them the units the person had each month × today's income per unit
  const real = T.pays.map(function (p) { return { m: p.m, amt: (p.per || {})[uid] || 0 }; }), H = (T.uhist || []).filter(function (x) { return x.k === uid; });
  if (!H.length) return real;
  const U = trUnits(T), rate = U ? T.avg / U : 0, first = (T.uhist || []).map(function (x) { return x.d.slice(0, 7); }).sort()[0], now = monthKey(Date.now()), out = [];
  let y = +first.slice(0, 4), m = +first.slice(5, 7);
  for (let i = 0; i < 120; i++) { const k = y + '-' + (m < 10 ? '0' : '') + m; if (k > now) break;
    const r = real.filter(function (p) { return p.m === k; })[0];
    out.push(r && r.amt ? r : { m: k, amt: money(rate * H.filter(function (x) { return x.d.slice(0, 7) <= k; }).reduce(function (a, x) { return a + x.u; }, 0)) });
    m++; if (m > 12) { m = 1; y++; } }
  return out;
}
function trustView(st, id) { // what the app shows: everyone their own part, the owner the whole picture
  const T = trustOf(st), own = String(id) === String(st.owner), mk = monthKey(Date.now()), price = trPrice(T), U = trUnits(T);
  const mine = function (uid) { return { units: +T.units[uid] || 0, share: U ? (+T.units[uid] || 0) / U : 0, value: money((+T.units[uid] || 0) * price), monthly: trMonthly(T, uid), avail: money(T.avail[uid] || 0), farm: money(T.farm[uid] || 0), auto: !!T.auto[uid],
    dep: trPastDeps(T, String(uid)).concat(T.dep.filter(function (x) { return x.uid === String(uid); })).slice(-60), out: T.out.filter(function (x) { return x.uid === String(uid); }).slice(-10),
    hist: trPastDeps(T, String(uid)).map(function (x) { return { uid: x.uid, t: 'dep', amt: x.amt, at: x.at, src: x.src }; }).concat(T.hist.filter(function (x) { return x.uid === String(uid); })).slice(-60), pays: trPaySeries(T, String(uid)) }; };
  const v = { on: true, avg: T.avg, price: money(price), rate1000: st.cfg.uahPer1000 || 12, tax: trTax(st), save: money(st.landSave || 0), rate: U ? T.avg / U : 0, me: mine(String(id)) }; // rate: ₴ a month per unit
  if (String(id) === String(T.kidsTo) || own) v.kids = { mine: String(id) === String(T.kidsTo), pays: trPaySeries(T, TR_KIDS), units: +T.units[TR_KIDS] || 0, monthly: trMonthly(T, TR_KIDS), value: money((+T.units[TR_KIDS] || 0) * price), share: U ? (+T.units[TR_KIDS] || 0) / U : 0 };
  if (own) v.admin = { units: T.units, assets: T.assets, cap: money(trCap(T)), total: U, kidsTo: T.kidsTo, calAt: T.calAt || 0, sheetAt: T.sheetAt || 0, unitsAt: T.unitsAt || 0, paid: T.paid,
    dep: T.dep.filter(function (x) { return x.st === 'wait'; }), out: T.out.filter(function (x) { return x.st === 'wait'; }), farm: T.farm,
    months: T.cal.length ? trCalMonths(T, mk, 12).map(function (m) { m.c = money(m.c + (+T.reitDiv || 0)); return m; }) : [], reitPx: +T.reitPx || 0, reitAt: T.reitAt || 0, reitDiv: +T.reitDiv || 0, ics: T.ics ? 'так' : '', members: Object.keys(st.people).map(function (k) { return { id: k, name: nameOf(st, k) }; }), people: Object.keys(T.units).map(function (k) { return { k: k, name: k === TR_KIDS ? 'Дитячі' : nameOf(st, k), units: +T.units[k] || 0, share: U ? (+T.units[k] || 0) / U : 0, monthly: trMonthly(T, k) }; }) };
  v.loan = loanView(st, id);
  return v;
}
function appState(st, id) {
  const now = Date.now(), p = st.people[id], x = inv(st, id), n = streakOf(st, id, now), today = shopToday(st, id);
  const pet = petOf(st, id), ok = petOk(pet), P = st.cfg.pet;
  const shop = shopFor(st, id);
  dwRelease(st, id, now);
  const dw = candyOn(st).length && houseOn() ? (function () { const w = st.dwheel && st.dwheel[id] && st.dwheel[id].day === dayKey(Date.now(), st.cfg) ? st.dwheel[id] : { st: 'ready' }; // 🎁 the daily free spin
    return Object.assign(wheelData(st), { nok: dwNormOk(st, id, now), pig: (function () { const pg = (st.piggy || {})[id]; return pg && pg.day === dayKey(now, st.cfg) ? pg.gems || 0 : 0; })(), w: { st: w.st, res: w.res || '', tries: w.tries || 0, ban: w.ban || '', want: w.want || '' } }); })() : null;
  return {
    dwheel: dw,
    trust: TRUST_ON(st) ? trustView(st, id) : null,
    goals: goalList(st).filter(function (g) { return !goalDone(g); }).map(function (g) { const total = g.price || g.count, sum = g.price ? g.fund : g.n, me = g.parts[id], e = goalEta(st, g); return { name: g.name, price: g.price || 0, count: g.count || 0, sum: money(sum), total: total, p: Math.min(1, total ? sum / total : 0), pct: g.price ? g.pct : 0, me: me ? me.s : '', mine: me ? money(me.uah || 0) : 0, myN: me ? me.n || 0 : 0, h: e.h, d: e.d, n: Object.keys(g.parts).filter(function (k) { return gIn(g, k); }).length,
      by: Object.keys(g.parts).filter(function (k) { return gIn(g, k); }).map(function (k) { const pp = g.parts[k]; return { id: k, name: nameOf(st, k), v: money(g.price ? pp.uah || 0 : pp.n || 0) }; }).filter(function (x) { return x.v > 0; }).sort(function (a2, b2) { return b2.v - a2.v; }) }; }),
    me: { id: id, name: p.name, female: !!p.female, harvGem: !!p.harvGem || trFarmOn(st, id), tfarm: trFarmOn(st, id), fundOn: FUND_ON(st), fundCan: !FUND_ON(st), gemPerUah: st.cfg.gemPerUah, color: colorOf(st, id), owner: String(id) === String(st.owner),
      gems: x.gems, balance: money(st.balance[id] || 0), streak: n, done: money(doneToday(st, id, now)), norm: p.norm || 0,
      src: (function () { const r = (st.stats['d:' + dayKey(now, st.cfg)] || {})[id] || {}; const e = ((st.boosts || {})[id] || {}).easy; return { auto: money(r.a || 0), quest: money(r.q || 0), invest: money(r.i || 0), pet: money(r.p || 0), task: money(r.t || 0), extra: money(r.x || 0), easy: e && e.day === dayKey(now, st.cfg) ? money(e.uah) : 0 }; })(), // the rest of "done" is the farm; extra = outside the norm
      games: ((st.stats['d:' + dayKey(now, st.cfg)] || {})[id] || {}).gm || null, // 🎮 { am: { farm, pet, auto, quest, invest, c_<id> }, asia: …, wow: … }
      invest: money(myShares(st, id).reduce(function (a, pl) { return a + offerDaily(st, pl) * shareOf(pl, id); }, 0) * 30),
      wallet: money((st.invWallet || {})[id] || 0) },
    petStage: pet ? pet.stage || 'ok' : 'none',
    pet: ok ? { kind: pet.kind, icon: PET_KINDS[pet.kind].icon, name: pet.name, female: !!pet.female, level: petLevel(pet), xp: pet.xp,
      xpFrom: PET_XP[petLevel(pet) - 1] || 0, xpTo: PET_XP[petLevel(pet)] || null, fed: Math.round(pet.fed), min: P.min, help: petPct(st, pet),
      trainedToday: pet.trainDay === dayKey(now, st.cfg), finds: pet.finds || 0, found: money(pet.found || 0), food: x.food, feedPct: P.feed,
      find: pet.find ? money(pet.find.uah) : 0, ask: false, miss: !!pet.miss, face: petFace(pet),
      slots: PET_SLOTS.map(function (s) { return { id: s.id, title: s.title, lvl: s.lvl, open: petLevel(pet) >= s.lvl, wear: (pet.wear || {})[s.id] || null,
        items: s.items.map(function (it) { return { id: it[0], icon: it[1], label: it[2], own: ((pet.own || {})[s.id] || []).indexOf(it[0]) >= 0 }; }) }; }),
      cloth: priceOf(st, { price: P.cloth }) } : null,
    goods: goodsView(st), goodsAll: String(id) === String(st.owner) ? candies(st).map(function (c) { return goodsItem(st, 'c:' + c.id); }).concat(TREATS.map(function (t) { return goodsItem(st, 't:' + t.id); })) : null,
    treats: { stock: st.treatStock || {}, owner: String(id) === String(st.owner), items: TREATS, orders: (st.treatOrders || []).filter(function (o) { return o.uid === String(id) && !o.done; }).map(function (o) { return { id: o.id, at: o.at, total: o.total, items: o.items }; }) },
    shop: { season: seasonOn(st, 'gems'), boost: SEASON_BOOST, daily: st.cfg.shopDaily, rise: st.cfg.shopRise,
      items: shop.map(function (it) { const open = n >= it.need, on = today.indexOf(it.id) >= 0;
        if (it.off) return { id: it.id, icon: it.icon, label: it.label, off: 1, open: true, need: it.need, price: it.base };
        return open && !on ? null : { id: open ? it.id : null, icon: open ? it.icon : '🔒', label: open ? it.label : null, hint: open ? it.hint || '' : '',
          need: it.need, open: open, price: Math.max(0, priceOf(st, it) - discOf(st, id)), disc: discOf(st, id), base: it.base, times: it.times }; }).filter(Boolean),
      disc: inv(st, id).disc && inv(st, id).disc.left > 0 ? inv(st, id).disc : null,
      resting: shop.filter(function (it) { return n >= it.need && !it.off && today.indexOf(it.id) < 0; }).length,
      food: { price: priceOf(st, { price: P.food }), pack: P.pack, packN: P.packN } },
    inv: { food: x.food, ice: x.ice, vac: x.vac.length, cash: money(x.cash), freeze: x.freeze, gifts: x.gift.length,
      coupons: Object.keys(x.coupons).filter(function (k) { return x.coupons[k] > 0 && shopItem(k); }).map(function (k) { const it = shopItem(k); return { id: k, icon: it.icon, label: it.label, n: x.coupons[k] }; }) },
    gemUah: st.cfg.gemUah,
    ver: BOT_VER, xmasEnd: xmasOn(st) ? XMAS_END : '', farm: appFarm(st, id, now), tasks: appTasks(st, id), invest: TRUST_ON(st) ? null : appInvest(st, id), fund: !TRUST_ON(st) && FUND_ON(st) ? fundView(st, id, Date.now()) : null, my: appMe(st, id, now), people: appPeople(st), looks: appLooks(st, id), trades: appTrades(st, id),
    trInv: Object.keys(st.people).reduce(function (o, u) { o[u] = trKeys(st, u).map(function (k) { return Object.assign(trItem(st, k, trHave(st, u, k)), { step: Math.abs(trSteps(st, k).filter(function (x) { return x[0] > 0; })[0][0]) }); }); return o; }, {}), fstats: appFarmStats(st, now), winter: appWinter(st, id, now), feat: featView(), house: houseState(st, id), grow: appGrow(st, id), contest: appContest(st, id, now), boosts: boostState(st, id, now), excl: Object.keys(EXCL).map(function (k) { const t = exclLeft(st, id, k); return { key: k, icon: EXCL[k].icon, label: EXCL[k].label, price: EXCL[k].price, holder: t ? String(id) : null, until: t }; }),
  };
}

// ---------------------------------------------------------------- 🔁 TRADE
// Anyone can offer a deal to anyone: UAH, crystals, inventory items or a piece of a plot share, for something back
// (or nothing: a gift). The deal goes back and forth: whoever's turn it is may accept, change it (then the other side
// has to agree again) or decline. When both agreed, everything moves at once, if both still have what they give.
// st.trades = [{ id, a, b, give: { uid: { key: amount } }, turn: uid, agreed: { uid: true }, sent: bool, at }]
// keys: uah, gem, ice, vac, cash, frz, c_<shop item>, s_<plot id> (share in UAH of the plot's price)
const TRADE_MAX = 10; // open deals at once
function trById(st, tid) { return st.trades.filter(function (t) { return t.id === tid; })[0]; }
function trOther(t, id) { return String(t.a) === String(id) ? String(t.b) : String(t.a); }
function fundFree(st, id) { const L = fundOf(st).lots[id] || [], lock = (st.cfg.fundLock || 30) * 86400000, now = Date.now(); return L.filter(function (l) { return now - l.at >= lock; }).reduce(function (a, l) { return a + l.n; }, 0); }
function trPlot(st, key) { return key.indexOf('s_') === 0 ? (st.cfg.iplots || []).filter(function (p) { return p.id === key.slice(2); })[0] : null; }
function trHave(st, id, key) {
  const x = inv(st, id);
  if (key === 'uah') return money(st.balance[id] || 0);
  if (key === 'gem') return x.gems;
  if (key === 'ice') return x.ice;
  if (key === 'vac') return x.vac.length;
  if (key === 'cash') return money(x.cash);
  if (key === 'frz') return x.freeze;
  if (key === 'food') return x.food;
  if (key === 'pc') return houseOf(st, id).pc || 0;
  if (key.indexOf('c_') === 0) return x.coupons[key.slice(2)] || 0;
  if (key === 'fund') return FUND_ON(st) ? fundFree(st, id) : 0; // 📈 shares that have done their month
  const p = trPlot(st, key); return p ? money(p.shares[id] || 0) : 0;
}
function trKeys(st, id) { // what this person could give now
  const x = inv(st, id), keys = (TRUST_ON(st) ? ['gem', 'food', 'ice', 'vac', 'frz'] : ['uah', 'gem', 'food', 'ice', 'vac', 'cash', 'frz']).concat(Object.keys(x.coupons).map(function (k) { return 'c_' + k; }))
    .concat(featOn('pzdeal') && houseOn() ? ['pc'] : []).concat(TRUST_ON(st) ? [] : FUND_ON(st) ? ['fund'] : (st.cfg.iplots || []).map(function (p) { return 's_' + p.id; })); // 7.12: the fund's shares replace the old plot parts
  return keys.filter(function (k) { return trHave(st, id, k) > 0; });
}
function trName(st, key) {
  const it = key.indexOf('c_') === 0 ? shopItem(key.slice(2)) : null, p = trPlot(st, key);
  return { uah: '💰 Гривні', gem: GEM + ' Кристали', ice: '🍦 Морозиво', vac: '🏖 Відпустка', cash: '💵 Грошовий приз', frz: '❄️ Заморозка стріку', food: '🍖 Корм', fund: '📈 Акції фонду', pc: '🧩 Пазли' }[key] ||
    (it ? it.icon + ' ' + it.label : p ? '🏡 Частка «' + p.name + '»' : key);
}
function trLabel(st, key, n) { // one line of a deal
  const p = trPlot(st, key);
  if (key === 'uah' || key === 'cash') return trName(st, key) + ': ' + b(money(n) + ' грн');
  if (key === 'gem') return GEM + ' ' + b(n) + ' ' + plural(n, ['кристал', 'кристали', 'кристалів']);
  if (key === 'fund') return '🏠 ' + b(n + ' ₴') + ' нерухомості';
  if (p) return '🏡 ' + b(pct1(n / p.price)) + ' «' + esc(p.name) + '» (' + money(n) + ' грн, ≈ +' + mon(offerDaily(st, p) * n / p.price) + ' грн/міс)';
  return trName(st, key) + ' × ' + b(n);
}
function pct1(x) { const v = Math.round(x * 1000) / 10; return v + '%'; }
function trSide(st, t, id) { const g = t.give[id] || {}, k = Object.keys(g).filter(function (k) { return g[k] > 0; }); return k.length ? k.map(function (k) { return '   ' + trLabel(st, k, g[k]); }).join('\n') : '   нічого'; }
function trEmpty(t) { return !Object.keys(t.give).some(function (id) { return Object.keys(t.give[id]).some(function (k) { return t.give[id][k] > 0; }); }); }
function trShort(st, t, id) { // "💰 20 грн + 💎 5" for lists
  const g = t.give[id] || {}, k = Object.keys(g).filter(function (k) { return g[k] > 0; });
  return k.length ? k.map(function (k) { return trLabel(st, k, g[k]).replace(/<\/?b>/g, '').replace(/ \(.*\)$/, ''); }).join(' + ') : 'нічого';
}
function tradeHome(st, id) {
  const mine = st.trades.filter(function (t) { return String(t.a) === id || String(t.b) === id; });
  const rows = mine.map(function (t) {
    const o = trOther(t, id), my = String(t.turn) === id;
    return [button((my ? '🔔 ' : '⏳ ') + nameOf(st, o) + ': ' + (t.sent ? (my ? 'чекає тебе' : 'чекаю відповідь') : 'чернетка'), 'tr:v:' + t.id)];
  });
  rows.push([button('➕ Нова угода', 'tr:new')]);
  return { text: '🔁 ' + b('Торгівля') + '\nОбмінюйся з родиною: кристали й речі з інвентаря. Можна і просто подарувати 🎁\n\n' +
    (mine.length ? 'Твої угоди:\n🔔 — твоя черга відповісти · ⏳ — чекаємо іншого' : 'Поки угод немає.'), kb: withBack({ inline_keyboard: rows }, 'trade') };
}
function tradeView(st, t, id) {
  const o = trOther(t, id), my = String(t.turn) === id, rows = [];
  let text = '🔁 ' + b('Угода з ' + nameOf(st, o)) + '\n\n📤 ' + b('Ти віддаєш:') + '\n' + trSide(st, t, id) + '\n\n📥 ' + b('Ти отримуєш:') + '\n' + trSide(st, t, o);
  if (!t.sent) text += '\n\nДодай, що віддаєш і що хочеш отримати. Потім надішли — ' + esc(nameOf(st, o)) + ' прийме або запропонує зміни.';
  else if (my && t.agreed[o]) text += '\n\n' + esc(nameOf(st, o)) + ' вже ' + verb(st.people[o], 'згоден', 'згодна') + '. Приймеш — і все переміститься одразу.';
  else if (my) text += '\n\nТи ' + verb(st.people[id], 'змінив', 'змінила') + ' угоду. Надішли її назад — ' + esc(nameOf(st, o)) + ' має погодитись.';
  else text += '\n\n⏳ Чекаємо, що скаже ' + esc(nameOf(st, o)) + '.';
  if (my) {
    rows.push([button('📤 + Віддати…', 'tr:add:' + t.id + ':m'), button('📥 + Отримати…', 'tr:add:' + t.id + ':o')]);
    const edits = [];
    [id, o].forEach(function (u) { Object.keys(t.give[u] || {}).forEach(function (k) { if (t.give[u][k] > 0) edits.push(button('✏️ ' + trName(st, k).split(' ')[0] + (u === id ? ' 📤' : ' 📥'), 'tr:pick:' + t.id + ':' + (u === id ? 'm' : 'o') + ':' + k)); }); });
    for (let i = 0; i < edits.length; i += 3) rows.push(edits.slice(i, i + 3));
    if (t.sent && t.agreed[o]) rows.push([button('✅ Прийняти угоду', 'tr:ok:' + t.id)]);
    else rows.push([button('📨 Надіслати ' + nameOf(st, o), 'tr:send:' + t.id)]);
  }
  rows.push([button(t.sent ? '❌ Відмовитись від угоди' : '🗑 Видалити чернетку', 'tr:no:' + t.id), button('⬅️ Торгівля', 'menu:trade')]);
  return { text: text, kb: { inline_keyboard: rows } };
}
function tradeAddView(st, t, id, side) { // what can be added: the giver's things
  const u = side === 'm' ? id : trOther(t, id), keys = trKeys(st, u);
  const rows = keys.map(function (k) { return [button(trName(st, k) + ' (є ' + (k.indexOf('s_') === 0 ? pct1(trHave(st, u, k) / trPlot(st, k).price) : trHave(st, u, k) + (k === 'uah' || k === 'cash' ? ' грн' : '')) + ')', 'tr:pick:' + t.id + ':' + side + ':' + k)]; });
  rows.push([button('⬅️ До угоди', 'tr:v:' + t.id)]);
  return { text: (side === 'm' ? '📤 Що ти віддаєш?' : '📥 Що хочеш отримати від ' + esc(nameOf(st, u)) + '?') + (keys.length ? '' : '\n\nУ ' + (side === 'm' ? 'тебе' : esc(nameOf(st, u))) + ' поки нічого немає для обміну.'), kb: { inline_keyboard: rows } };
}
function trSteps(st, key) {
  const p = trPlot(st, key);
  if (p) return [[-0.1, '−10%'], [-0.05, '−5%'], [-0.01, '−1%'], [0.01, '+1%'], [0.05, '+5%'], [0.1, '+10%']].map(function (x) { return [money(x[0] * p.price), x[1]]; });
  if (key === 'uah' || key === 'cash') return [[-50, '−50'], [-10, '−10'], [-1, '−1'], [1, '+1'], [10, '+10'], [50, '+50']];
  if (key === 'gem' || key === 'fund') return [[-10, '−10'], [-5, '−5'], [-1, '−1'], [1, '+1'], [5, '+5'], [10, '+10']];
  return [[-1, '−1'], [1, '+1']];
}
function tradeAmtView(st, t, id, side, key) {
  const u = side === 'm' ? id : trOther(t, id), have = trHave(st, u, key), n = (t.give[u] || {})[key] || 0, p = trPlot(st, key);
  const steps = trSteps(st, key), pre = 'tr:amt:' + t.id + ':' + side + ':' + key + ':', rows = [];
  for (let i = 0; i < steps.length; i += 3) rows.push(steps.slice(i, i + 3).map(function (x) { return button(x[1], pre + x[0]); }));
  rows.push([button('Все (' + (p ? pct1(have / p.price) : have) + ')', pre + 'all'), button('🗑 Прибрати', pre + 'zero')]);
  rows.push([button('✅ Готово', 'tr:v:' + t.id)]);
  return { text: (side === 'm' ? '📤 Ти віддаєш' : '📥 Ти отримуєш від ' + esc(nameOf(st, u))) + '\n' + trName(st, key) + '\n\nЗараз: ' + (n > 0 ? trLabel(st, key, n) : '0') +
    '\nЄ у ' + (side === 'm' ? 'тебе' : esc(nameOf(st, u))) + ': ' + (p ? pct1(have / p.price) + ' (' + money(have) + ' грн)' : have + (key === 'uah' || key === 'cash' ? ' грн' : '')), kb: { inline_keyboard: rows } };
}
function trNotice(st, t, text) { // 14.12: only the one whose turn it is sees it (a personal message in the chat), not the whole family
  dropK(st, 'trade:' + t.id);
  sayTo(st, String(t.turn || t.b), text, { inline_keyboard: [[button('👀 Відкрити угоду', 'tr:v:' + t.id)]] });
}
function trMove(st, from, to, key, n) {
  const x = inv(st, from), y = inv(st, to), p = trPlot(st, key);
  if (key === 'uah') { st.balance[from] = money((st.balance[from] || 0) - n); st.balance[to] = money((st.balance[to] || 0) + n); led(st, 'bal:' + from, 'bal:' + to, n, 'trade'); }
  else if (key === 'gem') { x.gems -= n; y.gems += n; }
  else if (key === 'ice') { x.ice -= n; y.ice += n; }
  else if (key === 'vac') { y.vac = y.vac.concat(x.vac.splice(0, n)); }
  else if (key === 'cash') { x.cash = money(x.cash - n); y.cash = money(y.cash + n); led(st, 'cash:' + from, 'cash:' + to, n, 'trade'); }
  else if (key === 'frz') { x.freeze -= n; y.freeze += n; }
  else if (key === 'food') { x.food -= n; y.food += n; }
  else if (key === 'pc') { houseOf(st, from).pc -= n; houseOf(st, to).pc = (houseOf(st, to).pc || 0) + n; }
  else if (key.indexOf('c_') === 0) { const k = key.slice(2); x.coupons[k] -= n; if (!x.coupons[k]) delete x.coupons[k]; y.coupons[k] = (y.coupons[k] || 0) + n; }
  else if (key === 'fund') { const F = fundOf(st), lock = (st.cfg.fundLock || 30) * 86400000, now = Date.now(), L = F.lots[from] || []; let left = n, at = now; // oldest free shares go; the new owner keeps their date (no new lock)
    L.filter(function (l) { return now - l.at >= lock; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (l) { const t = Math.min(l.n, left); if (t > 0) { l.n -= t; left -= t; at = Math.min(at, l.at); } });
    F.lots[from] = L.filter(function (l) { return l.n > 0; }); (F.lots[to] = F.lots[to] || []).push({ n: n - left, at: at }); }
  else if (p) { p.shares[from] = money(p.shares[from] - n); if (p.shares[from] <= 0.004) delete p.shares[from]; p.shares[to] = money((p.shares[to] || 0) + n); }
}
function trClose(st, t) { st.trades = st.trades.filter(function (x) { return x !== t; }); }
function onTrade(st, user, parts, q, edit, eph) {
  const id = String(user.id), act = parts[1], show = function (v) { if (eph) edit(v.text, v.kb); else sayTo(st, id, v.text, v.kb, q, 'trade'); };
  if (!st.people[id]) { toast(q, MSG.onTrade.spershu_natysny_pochaty); return; }
  if (act === 'new') {
    toast(q, '');
    const others = Object.keys(st.people).filter(function (k) { return k !== id; });
    show({ text: '🔁 ' + b('Нова угода') + '\nЗ ким торгуємо?', kb: { inline_keyboard: others.map(function (k) { return [button(colorOf(st, k) + ' ' + nameOf(st, k), 'tr:to:' + k)]; }).concat([[button('⬅️ Торгівля', 'menu:trade')]]) } });
    return;
  }
  if (act === 'to') {
    if (!st.people[parts[2]] || parts[2] === id) { toast(q, MSG.onTrade.nemaie_takoi_liudyny); return; }
    const open = st.trades.filter(function (t) { return String(t.a) === id; }).length;
    if (open >= TRADE_MAX) { toast(q, MSG.onTrade.zabahato_vidkrytykh_uhod); return; }
    st.tradeSeq = (st.tradeSeq || 0) + 1;
    const t = { id: 't' + st.tradeSeq, a: id, b: String(parts[2]), give: {}, turn: id, agreed: {}, sent: false, at: Date.now() };
    t.give[t.a] = {}; t.give[t.b] = {};
    st.trades.push(t); toast(q, ''); show(tradeView(st, t, id)); return;
  }
  const t = trById(st, parts[2]);
  if (!t) { toast(q, MSG.onTrade.tsiiei_uhody_vzhe); show(tradeHome(st, id)); return; }
  if (String(t.a) !== id && String(t.b) !== id) { toast(q, MSG.onTrade.tse_ne_tvoia); return; }
  const o = trOther(t, id), my = String(t.turn) === id, pe = person(st, user);
  if (act === 'v') { toast(q, ''); show(tradeView(st, t, id)); return; }
  if (act === 'no') {
    trClose(st, t); toast(q, t.sent ? MSG.onTrade.uhodu_skasovano : MSG.onTrade.chernetku_vydaleno);
    if (t.sent) { dropK(st, 'trade:' + t.id); sayTo(st, String(o), '🔁 ' + esc(pe.name) + ' ' + verb(pe, MSG.onTrade.skasuvav, MSG.onTrade.skasuvala) + MSG.onTrade.uhodu); }
    show(tradeHome(st, id)); return;
  }
  if (!my) { toast(q, MSG.onTrade.zaraz_cherha + nameOf(st, o)); show(tradeView(st, t, id)); return; }
  const side = parts[3], key = parts[4], u = side === 'm' ? id : o;
  if (act === 'add') { toast(q, ''); show(tradeAddView(st, t, id, side)); return; }
  if (act === 'pick') {
    if (!((t.give[u] || {})[key] > 0)) { const h = trHave(st, u, key), st1 = trSteps(st, key).filter(function (x) { return x[0] > 0; })[0][0]; t.give[u][key] = Math.min(h, st1); t.agreed = {}; }
    toast(q, ''); show(tradeAmtView(st, t, id, side, key)); return;
  }
  if (act === 'amt') {
    const h = trHave(st, u, key), d = parts[5], cur = t.give[u][key] || 0;
    t.give[u][key] = d === 'all' ? h : d === 'zero' ? 0 : money(Math.max(0, Math.min(h, cur + +d)));
    if (!t.give[u][key]) delete t.give[u][key];
    t.agreed = {}; toast(q, '');
    if (d === 'zero') show(tradeView(st, t, id)); else show(tradeAmtView(st, t, id, side, key)); return;
  }
  if (act === 'send') {
    if (trEmpty(t)) { toast(q, MSG.onTrade.uhoda_porozhnia_dodai); return; }
    const first = !t.sent;
    t.sent = true; t.agreed = {}; t.agreed[id] = true; t.turn = o; t.at = Date.now();
    toast(q, MSG.onTrade.nadislano + nameOf(st, o));
    trNotice(st, t, '🔁 ' + esc(pe.name) + (first ? ' пропонує угоду' : ' ' + verb(pe, 'змінив', 'змінила') + ' угоду') + ':\n📥 тобі: ' + esc(trShort(st, t, id)) + '\n📤 від тебе: ' + esc(trShort(st, t, o)) +
      (t.msg && t.msg.t && String(t.msg.from) === id ? '\n💬 «' + esc(t.msg.t) + '»' : ''));
    show(tradeView(st, t, id)); return;
  }
  if (act === 'ok') {
    if (!t.agreed[o]) { toast(q, MSG.onTrade.spershu_nadishly_uhodu + nameOf(st, o) + MSG.onTrade.maie_pohodytys); return; }
    const lack = [];
    [t.a, t.b].forEach(function (g) { Object.keys(t.give[g]).forEach(function (k) { if (t.give[g][k] > trHave(st, g, k) + 0.004) lack.push(nameOf(st, g) + ': ' + trName(st, k)); }); });
    if (lack.length) { toast(q, MSG.onTrade.ne_vystachaie + lack.join(', ')); show(tradeView(st, t, id)); return; }
    [t.a, t.b].forEach(function (g) { const r = trOther(t, g); Object.keys(t.give[g]).forEach(function (k) { if (t.give[g][k] > 0) trMove(st, g, r, k, t.give[g][k]); }); });
    trClose(st, t); toast(q, MSG.onTrade.uhodu_ukladeno);
    const ga = Object.keys(t.give[t.a] || {}).some(function (k) { return t.give[t.a][k] > 0; }), gb = Object.keys(t.give[t.b] || {}).some(function (k) { return t.give[t.b][k] > 0; });
    sayK(st, 'trade:' + t.id, ga && gb ? '🤝 ' + esc(nameOf(st, t.a)) + ' ⇄ ' + esc(nameOf(st, t.b)) + ': ' + esc(trShort(st, t, t.a)) + MSG.onTrade.za + esc(trShort(st, t, t.b))
      : '🎁 ' + esc(nameOf(st, ga ? t.a : t.b)) + ' → ' + esc(nameOf(st, ga ? t.b : t.a)) + ': ' + esc(trShort(st, t, ga ? t.a : t.b)));
    refreshOffer(st); show(tradeHome(st, id)); return;
  }
}

// ---------------------------------------------------------------- webhook
function doPost(e) {
  if (e && e.parameter && e.parameter.app === '1') return appApi(e);
  if (e && e.parameter && e.parameter.backup) { // GitHub Action: ?backup=<SECRET> → the whole state (encrypted there before it is saved)
    if (e.parameter.backup !== props().getProperty('SECRET')) return ok();
    return ContentService.createTextOutput(readState()).setMimeType(ContentService.MimeType.JSON);
  }
  if (e && e.parameter && e.parameter.update) { // GitHub Action after a push: ?update=<SECRET>
    if (e.parameter.update !== props().getProperty('SECRET')) return ok();
    try { const r = selfUpdate(e.parameter.sha || ''); const st = loadState(); if (st.owner) say(st.owner, r); } catch (err) { console.error(err); reportError(err); }
    return ok();
  } // 📱 Mini App requests (checked by Telegram's signature)
  try {
    const secretOk = !!e.parameter && e.parameter.k === props().getProperty('SECRET');
    console.log('doPost: secret ' + (secretOk ? 'ok' : 'MISMATCH (run setup() again)'));
    if (!secretOk) return ok();
    const upd = JSON.parse(e.postData.contents), um = upd.message;
    if (um && um.text && /^\/update(@\w+)?\s*$/.test(um.text)) { // /update runs without the lock: a slow GitHub must not stop the app for everyone
      const own = String((JSON.parse(readState() || '{}')).owner || '');
      if (own && String(um.from && um.from.id) === own) { try { say(um.chat.id, selfUpdate('')); } catch (err) { say(um.chat.id, MSG.doPost.onovlennia_ne_vdalosia + esc(String(err.message || err).split(props().getProperty('BOT_TOKEN') || '\u0000').join('‹token›')).slice(0, 600)); } return ok(); }
    }
    handleUpdate(upd);
  } catch (err) {
    console.error(err);
    reportError(err);
  }
  return ok();
}
// Fallback mode (setupPolling): every minute fetch new updates from Telegram, if the webhook ever misbehaves.
function poll() {
  const last = +(props().getProperty('LAST_UPDATE') || 0);
  const r = tg('getUpdates', { offset: last + 1, timeout: 0, allowed_updates: ['message', 'callback_query'] });
  (r.result || []).forEach(function (u) {
    try { handleUpdate(u); } catch (err) { console.error(err); }
  });
}
// Something broke: tell the owner privately (at most once in 10 minutes), so a silent bot never goes unnoticed.
function reportError(err) {
  try {
    const p = props(), last = +(p.getProperty('ERR_AT') || 0), owner = (JSON.parse(readState() || '{}')).owner;
    if (!owner || Date.now() - last < 600000) return;
    p.setProperty('ERR_AT', String(Date.now()));
    tg('sendMessage', { chat_id: owner, text: '⚠️ Помилка в боті:\n' + String(err && err.stack || err).slice(0, 1500) });
  } catch (e) { console.error(e); }
}
function handleUpdate(u) {
  withLock(function () { TG_Q = []; try { return updRun(); } finally { try { tgFlush(); } catch (e) { console.error(e); } TG_Q = null; }
  function updRun() {
    const last = +(props().getProperty('LAST_UPDATE') || 0); // every update is handled once
    if (u.update_id && u.update_id <= last) { console.log('duplicate update ' + u.update_id + ', skipped'); return; }
    if (u.update_id) props().setProperty('LAST_UPDATE', String(u.update_id));
    if (u.callback_query) onButton(u.callback_query);
    else if (u.message && u.message.document && /\.json$/i.test(u.message.document.file_name || '')) onScanFile(u.message);
    else if (u.message && (u.message.animation || u.message.sticker || u.message.photo)) onMedia(u.message);
    else if (u.message && u.message.text) onMessage(u.message);
    else if (u.message && (u.message.migrate_to_chat_id || u.message.migrate_from_chat_id)) onMessage(Object.assign({ text: '' }, u.message));
  }
  });
}
// HtmlService answers 200 directly; ContentService makes Apps Script answer with a 302 redirect, which Telegram
// treats as a failed delivery (it then re-sends the update and holds back newer ones).
function ok() { return HtmlService.createHtmlOutput('ok'); }
function doGet() { return ok(); }

function onButton(q) {
  const st = loadState();
  const now = Date.now(), user = q.from, chat = q.message.chat.id, mid = q.message.message_id;
  const parts = String(q.data).split(':'), action = parts[0];
  const isOwner = st.owner && String(user.id) === String(st.owner);
  const eph = q.message.ephemeral_message_id; // a button in a message only this user sees
  if (catchUpStreaks(st, now)) saveState(st);
  HSNAP = histPick(st); ACT = { uid: String(user.id), req: now + ':' + user.id + ':' + q.id, label: btnLabel(st, parts) };
  const edit = function (html, markup) {
    if (eph) tg('editEphemeralMessageText', { chat_id: chat, receiver_user_id: user.id, ephemeral_message_id: eph, text: html, parse_mode: 'HTML', reply_markup: markup || { inline_keyboard: [] } });
    else tg('editMessageText', { chat_id: chat, message_id: mid, text: html, parse_mode: 'HTML', reply_markup: markup || { inline_keyboard: [] } });
  };
  const old = toHtml(q.message);

  if (action === 'noop') { toast(q, ''); return; }
  if (action === 'set') { // settings panel in the owner's private chat
    if (!isOwner) { toast(q, MSG.onButton.nalashtuvannia_miniaie_lyshe); return; }
    const page = applySetting(st, parts);
    saveState(st); toast(q, parts[1] === 'page' ? '' : MSG.onButton.zberezheno); edit(settingsText(st, page), settingsKeyboard(st, page)); return;
  }
  if (action === 'ivdone' || action === 'ivcancel') { // the owner, private chat
    const o = offerById(st, parts[1]);
    if (!isOwner || !o) { toast(q, MSG.onButton.nemaie_vidkrytoho_zboru); return; }
    if (action === 'ivdone' && offerSum(o) < o.price - 0.005) { toast(q, MSG.onButton.shche_ne_100 + money(offerSum(o)) + MSG.onButton.z + o.price + MSG.onButton.hrn); return; }
    closeOffer(st, o, action === 'ivdone'); saveState(st); toast(q, action === 'ivdone' ? '🎉' : MSG.onButton.skasovano);
    edit(settingsText(st, 'invest'), settingsKeyboard(st, 'invest')); return;
  }
  if (action === 'sn') { // seasons, the owner's private chat
    if (!isOwner) { toast(q, MSG.onButton.sezony_obyraie_vlasnyk); return; }
    onSeasonButton(st, parts, q, edit); saveState(st); return;
  }
  if (action === 'tok' || action === 'tno') { // crystal tasks, the owner's private chat
    if (!isOwner) { toast(q, MSG.onButton.pidtverdzhuie_lyshe_vlasnyk); return; }
    decideTasks(st, action === 'tok', parts[1], q, edit); saveState(st); return;
  }
  if (action === 'petok' || action === 'petno') { // the pet quest: the owner confirms the Daru form, private chat
    if (!isOwner) { toast(q, MSG.onButton.pidtverdzhuie_lyshe_vlasnyk); return; }
    const done = petApprove(st, parts[1], action === 'petok');
    toast(q, done ? (action === 'petok' ? MSG.onButton.pidtverdzheno : MSG.onButton.ok) : MSG.onButton.vzhe_vyrisheno);
    edit(old + '\n' + (done ? (action === 'petok' ? MSG.onButton.pidtverdzheno_2 : MSG.onButton.shche_ni) : '—')); saveState(st); return;
  }
  if (action === 'cdy') { // 🍬 the owner switches candies on/off or removes them
    if (!isOwner) { toast(q, MSG.onButton.lyshe_vlasnyk); return; } const L = candies(st), c = L.filter(function (x) { return x.id === parts[2]; })[0];
    if (c && parts[1] === 'tog') c.on = c.on ? 0 : 1; if (c && parts[1] === 'del') st.candies = L.filter(function (x) { return x !== c; });
    saveState(st); toast(q, MSG.onButton.zberezheno); edit(candyText(st), candyKb(st)); return; }
  if (action === 'news') { // the owner publishes the announcement
    if (!isOwner || !st.group) { toast(q, MSG.onButton.lyshe_vlasnyk); return; }
    postPetNews(st); toast(q, MSG.onButton.nadislano); edit(MSG.onButton.anons_nadislano_v); return;
  }
  if (action === 'icebought') { toast(q, '😋'); edit(old + MSG.onButton.n_kupleno + hhmm(now)); if (st.group) sayK(st, 'ice', '🍦 ' + esc(nameOf(st, parts[1])) + MSG.onButton.morozyvo_chekaie); return; }
  if (action === 'pet') { onPetButton(st, user, parts, q, edit, eph); saveState(st); return; } // the pet works in the private chat too
  if (action === 'led') { if (String(user.id) !== String(st.owner)) { toast(q, ''); return; } const L = ledOf(st); // ✅ the owner moved the gold as the last report said
    if (parts[1] === 'ok' && L.offer && L.offer._day === parts[2]) { L.plan = L.offer; toast(q, MSG.onButton.zapysav); if (q.message) tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[button('✅ Переклав · записано', 'led:noop')]] } }); }
    else toast(q, parts[1] === 'ok' ? MSG.onButton.tse_stara_dovidka : ''); saveState(st); return; }
  if (action === 'trt') { if (String(user.id) === String(st.owner)) treatGiven(st, parts[1], q, edit); saveState(st); return; } // ✅ these buttons live in the owner's private chat
  if (String(chat) !== String(st.group)) { toast(q, MSG.onButton.tsei_chat_ne); return; }
  if (/^g[wvjpxq]$/.test(action)) { onGoalButton(st, user, parts, q, edit, eph); saveState(st); return; }
  const p = person(st, user);
  const kind = parts[1] === 'slot' ? 'plots' : parts[1];
  const K = KINDS[kind];

  if (action === 'here') { // "Я ТУТ! ЗАРАЗ ЗРОБЛЮ!"
    stopNag(st);
    armNag(st, st.cfg.snooze); // nobody harvested by then: nag again
    toast(q, MSG.onButton.diakuiu + p.name + MSG.onButton.chekaiu_na_zibrano);
    sayK(st, 'here', '🙋 ' + b(p.name) + MSG.onButton.zbyraie);
    saveState(st); return;
  }
  if (action === 'payout') {
    if (TRUST_ON(st)) { toast(q, MSG.onButton.hroshi_teper_u); return; }
    const text = payout(st, user, now);
    saveState(st); toast(q, text.replace(/<[^>]+>/g, '')); sayTo(st, user.id, text, withBack(null, 'payout'), q, 'payout'); return;
  }
  if (action === 'menu') {
    toast(q, '');
    if (FOLDERS[kind]) { const v = folderView(kind, st, user.id); if (eph) edit(v.text, v.kb); else sayTo(st, user.id, v.text, v.kb, q); }
    else if (kind === 'season') sayTo(st, user.id, st.season ? seasonCard(st) : MSG.onButton.zaraz_mizh_sezonamy, null, q);
    else if (kind === 'close') { if (eph) tg('deleteEphemeralMessage', { chat_id: chat, receiver_user_id: user.id, ephemeral_message_id: eph }); }
    else if (kind === 'go') startDay(st);
    else if (kind === 'next') sayTo(st, user.id, nextText(st, now), null, q, 'next');
    else if (kind === 'early') sayTo(st, user.id, MSG.onButton.meniu_shcho_ty + verb(st.people[String(user.id)] || {}, MSG.onButton.zibrav, MSG.onButton.zibrala) + '?', earlyKeyboard(st), q, 'early');
    else if (kind === 'back') { if (eph) edit(MSG.onButton.meniu_zakryto, null); else edit(old, menuKeyboard(st)); }
    else if (kind === 'stats') sayTo(st, user.id, statsText(st, now), withBack(TRUST_ON(st) ? null : MONEY_BUTTON, 'stats'), q, 'stats');
    else if (kind === 'farm') sayTo(st, user.id, farmText(st) + '\n\n' + landText(st) + goalList(st).map(function (g) { return '\n\n' + goalCard(st, g); }).join(''), withBack(null, 'farm'), q, 'farm');
    else if (kind === 'pet') { if (eph) edit(petCard(st, String(user.id)), petKeyboard(st, String(user.id))); else sayTo(st, user.id, petCard(st, String(user.id)), petKeyboard(st, String(user.id)), q); }
    else if (kind === 'trade') { const v = tradeHome(st, String(user.id)); if (eph) edit(v.text, v.kb); else sayTo(st, user.id, v.text, v.kb, q, 'trade'); }
    else if (kind === 'myinv') { if (eph) edit(myInvText(st, String(user.id)), myInvKeyboard(st, String(user.id))); else sayTo(st, user.id, myInvText(st, String(user.id)), myInvKeyboard(st, String(user.id)), q, 'invest'); }
    else if (kind === 'invest') { if (eph) edit(famInvText(st), famInvKeyboard(st)); else sayTo(st, user.id, famInvText(st), famInvKeyboard(st), q, 'invest'); }
    else if (kind === 'table') { const w = weekKey(dayKey(now, st.cfg)); sendViewTo(st, user.id, weekView(st, w), weekKeyboard(st, w), q, 'table'); }
    else if (kind === 'inv') sayTo(st, user.id, invText(st, user.id), invKeyboard(st, user.id), q, 'inv');
    else if (kind === 'race') sayTo(st, user.id, raceStatus(st, now), withBack(null, 'race'), q, 'race');
    else if (kind === 'shop') sayTo(st, user.id, shopText(st, user.id), shopKeyboard(st, user.id), q, 'shop');
    else if (kind === 'earn') { if (eph) edit(earnPickText(st, user.id), earnPickKeyboard(st, user.id)); else sayTo(st, user.id, earnPickText(st, user.id), earnPickKeyboard(st, user.id), q, 'earn'); }
    else if (kind === 'faq') sayK(st, 'faq', faqText(), faqKeyboard());
    else if (kind === 'goals') { const v = goalsView(st, String(user.id)); if (eph) edit(v.text, v.kb); else sayTo(st, user.id, v.text, v.kb, q, 'goals'); } // questions are for everyone
    else if (kind === 'ach') { checkAch(st, String(user.id)); sayTo(st, user.id, achText(st, String(user.id)), withBack(null, 'ach'), q, 'ach'); saveState(st); }
    else if (kind === 'pause') {
      ['beds', 'plots'].forEach(function (k) { cancelTimer(st, k); closeReminder(st, k); });
      stopNag(st);
      sayK(st, 'pause', MSG.onButton.pauza_do_zavtra + esc(p.name) + ')');
      if (eph) edit(MSG.onButton.pauza_do_zavtra_2, withBack(null, 'farmg'));
    } else if (kind === 'settings') { // old menus still have this button
      if (isOwner) say(st.owner, settingsText(st), settingsKeyboard(st));
    }
    saveState(st); return;
  }
  if (action === 'tab') { // statistics pages: tab:w:<monday> / tab:m:<yyyy-MM>
    toast(q, '');
    const v = parts[1] === 'm' ? monthView(st, parts[2]) : weekView(st, parts[2]), kb = parts[1] === 'm' ? monthKeyboard(st, parts[2]) : weekKeyboard(st, parts[2]);
    if (eph) editViewEph(chat, user.id, eph, v, kb); else editView(chat, mid, v, kb);
    return;
  }
  if (action === 'pet') { onPetButton(st, user, parts, q, edit, eph); saveState(st); return; }
  if (action === 'tr') { onTrade(st, user, parts, q, edit, eph); saveState(st); return; }
  if (action === 'prize') { openPrizes(st, user, q, old, edit); saveState(st); return; }
  if (action === 'inv') { useItem(st, user, parts[1], parts[2], q, edit); saveState(st); return; }
  if (action === 'food') { buyFood(st, user, parts[1], q, edit); saveState(st); return; }
  if (action === 'gemx' && TRUST_ON(st)) { toast(q, MSG.onButton.krystaly_teper_ne); return; }
  if (action === 'gemx') { gemExchange(st, user, parts[1], q, edit, eph); saveState(st); return; }
  if (action === 'buy') { buy(st, user, parts[1], parts[2], q, edit); saveState(st); return; }


  if (action === 'earng') { // ArcheRage or WoW tasks; remembered so a task press shows the same game again
    const g = GAMES[parts[1]] ? parts[1] : 'ar'; st.earnGame = st.earnGame || {}; st.earnGame[String(user.id)] = g; toast(q, '');
    if (eph) edit(earnText(st, user.id, g), earnKeyboard(st, user.id, g)); else sayTo(st, user.id, earnText(st, user.id, g), earnKeyboard(st, user.id, g), q, 'earn');
    saveState(st); return;
  }
  if (action === 'task') { doTask(st, user, parts[1], parts[2], q, edit); saveState(st); return; }
  if (action === 'faq') { onFaq(st, user, parts, q, edit); return; }
  if (action === 'quiz') { toast(q, '🧠'); sendQuiz(st); return; }
  if (action === 'iv') { // old cards: iv:20
    const oid = parts.length > 2 ? parts[1] : null;
    pledge(st, user, oid, parts[parts.length - 1], q);
    const o = offerById(st, oid); if (eph) { if (o) edit(offerText(st, o), offerDetailKeyboard(st, o)); else edit(famInvText(st), famInvKeyboard(st)); }
    saveState(st); return;
  }
  if (action === 'ivp' || action === 'ivo') { // a plot's or a fundraising's page
    toast(q, '');
    const p = action === 'ivp' ? (st.cfg.iplots || []).filter(function (x) { return x.id === parts[1]; })[0] : null, o = action === 'ivo' ? offerById(st, parts[1]) : null;
    const t = p ? plotDetailText(st, p) : o ? offerText(st, o) : famInvText(st), kb = p ? plotDetailKeyboard(st, p, String(user.id)) : o ? offerDetailKeyboard(st, o) : famInvKeyboard(st);
    if (eph) edit(t, kb); else sayTo(st, user.id, t, kb, q, 'invest');
    return;
  }
  if (action === 'ivshow') { toast(q, ''); const o = offerById(st, parts[1] || null); if (o) { showOffer(st, o); saveState(st); } return; }
  if (action === 'ivsell' || action === 'ivsellok') { sellShare(st, user, parts[1], parts[2], action === 'ivsellok', q, edit); saveState(st); return; }
  if (action === 'ivtake') { // move the land income from 💼 to the balance
    const id = String(user.id), w = money((st.invWallet || {})[id] || 0), pe = person(st, user);
    if (parts[1] !== id) { toast(q, MSG.onButton.tse_ne_tvoi); return; }
    if (w <= 0) { toast(q, MSG.onButton.poky_nichoho_zabyraty); edit(myInvText(st, id), myInvKeyboard(st, id)); return; }
    st.invWallet[id] = 0; st.balance[id] = money((st.balance[id] || 0) + w); led(st, 'wal:' + id, 'bal:' + id, w, 'wallet');
    toast(q, '💰 +' + w + MSG.onButton.hrn_na_balans);
    sayK(st, 'ivtake', '🏦 ' + esc(pe.name) + ' ' + verb(pe, MSG.onButton.zabrav, MSG.onButton.zabrala) + MSG.onButton.dokhid_iz_zemli + grn(w) + '! 🌱');
    edit(myInvText(st, id), myInvKeyboard(st, id)); checkAch(st, id); saveState(st); return;
  }
  if (action === 'ivinv') { toast(q, ''); edit(myInvText(st, String(user.id)), myInvKeyboard(st, String(user.id))); return; }
  if (action === 'daily') {
    if (parts[1] === 'done') {
      startTimerAt(st, 'daily', nextHour(st.cfg.dayStart)); // drop a pending "later", wait for tomorrow morning
      const r = 0; // old morning messages: dailies pay crystals now (task:daily)
      toast(q, (r ? '+' + r + MSG.onButton.hrn_2 : MSG.onButton.diakuiu) + p.name + '!');
      edit(old + '\n\n✅ ' + esc(p.name) + ' ' + verb(p, MSG.onButton.zrobyv, MSG.onButton.zrobyla) + MSG.onButton.use_o + hhmm(now) + (r ? ' (+' + grn(r) + ')' : ''));
    } else {
      startTimer(st, 'daily', 60);
      toast(q, MSG.onButton.nahadaiu + whenText(st.timers.daily.due));
      edit(old + '\n⏳ ' + esc(p.name) + MSG.onButton.nahadaiu_2 + whenText(st.timers.daily.due) + '.');
    }
    saveState(st); return;
  }
  if (!K && kind !== 'both') return;
  const kinds = kindsOf(kind), title = kind === 'both' ? '🧺 Грядки й ' + plotType(st.cfg).label.toLowerCase() : K.title(st.cfg);
  const base = old.split('\n⏳ ')[0]; // drop older "готовий через" lines
  const fromMenu = /^🌾 Меню/.test(q.message.text || '');
  const isOpen = function (k) { return st.open && st.open[k] === mid; };
  // a reminder that is no longer the open one (already harvested, or replaced by a newer one): ignore its buttons
  if (!fromMenu && !kinds.some(isOpen)) {
    const t = kinds.map(function (k) { return st.timers[k]; }).filter(Boolean)[0];
    toast(q, action === 'done' && t ? MSG.onButton.vzhe_zibrano_nastupne + whenText(t.due) : MSG.onButton.tse_stare_nahaduvannia);
    if (action === 'done') edit(old);
    return;
  }
  const mine = fromMenu ? kinds : kinds.filter(isOpen);
  const nextLine = function () {
    return mine.map(function (k) { return st.timers[k] ? (mine.length > 1 ? KINDS[k].title(st.cfg).split(' ')[0] + ' ' : '') + whenText(st.timers[k].due) : ''; })
      .filter(Boolean).join(', ');
  };
  if (action === 'done') {
    const before = doneToday(st, user.id, now);
    let reward = 0, gems = 0;
    st._cut = 0; st._early = 0; st._hgem = 0;
    const rc = routeCrops(st, mine, '', now); // 🗺️ before the credit (the night crop)
    mine.forEach(function (k) {
      const r = KINDS[k].reward(hcfg(st, k, now)); // the first seedbed harvest of the day: the night crop
      gems += credit(st, user, k, r, now); reward += r;
      startTimer(st, k, KINDS[k].cycle(st.cfg));
    });
    const saved = st._cut || 0; delete st._cut; delete st._own;
    reward = money(reward - saved);
    const early = st._early || 0; delete st._early;
    const hgem = st._hgem || 0; delete st._hgem;
    const hpay = st._hpay || 0; delete st._hpay; if (hpay) reward = 0;
    const savedLine = (saved ? '\n🐷 ' + grn(saved) + ' відкладено на цілі' : '') + (early ? ' · 🌅 +' + early + ' ' + GEM : '');
    refreshSeason(st);
    const n = doneToday(st, user.id, now);
    const normDone = (before < p.norm && n >= p.norm ? '\n🎯 ' + esc(p.name) + ' ✅' + streakNow(st, user.id, now) : ''); dwRelease(st, user.id, now); // 🍬 a waiting wheel prize (also when the lazy boost already crossed the norm)
    const payTxt = '+' + (hpay ? Math.round(hpay + gems + hgem) + ' ' + GEM : grn(reward) + (gems + hgem ? ' · +' + money(gems + hgem) + ' ' + GEM : '')); // 14.12: one short line
    stopNag(st);
    toast(q, (hpay ? '+' + hpay + ' ' + GEM + MSG.onButton.za_zbir : '+' + reward + MSG.onButton.hrn) + (gems + hgem ? ', +' + (gems + hgem) + ' ' + GEM : '') + ', ' + p.name + '!');
    if (!fromMenu && !eph) react(chat, mid, before < p.norm && n >= p.norm ? '🔥' : '👍'); // 🔥 when this harvest completed the norm
    checkAch(st, String(user.id));
    const petAsk = petAfterHarvest(st, String(user.id), rc, now); // 🗺️ a route stop = a walk
    const petSay = function (head) { if (petAsk) sayTo(st, user.id, head + petAsk.text, petAsk.kb, q); };
    if (fromMenu) { // "Я вже зібрав(ла)…" in the menu
      mine.forEach(function (k) {
        const shared = st.open && st.open[k] && st.open[k] === st.open[k === 'beds' ? 'plots' : 'beds'];
        closeReminder(st, k);
        if (shared) { const o = k === 'beds' ? 'plots' : 'beds'; delete st.open[o]; postReminder(st, o); } // the other part still waits
      });
      armNag(st, st.cfg.nagAfter);
      if (eph) edit(MSG.onButton.zarakhovano + grn(reward), null); else edit(old, menuKeyboard(st));
      sayK(st, 'harvest', '✅ ' + esc(p.name) + ' · ' + (kind === 'beds' ? '🌱' : kind === 'both' ? '🌱🪱' : '🪱') + ' ' + payTxt + savedLine + (nextLine() ? MSG.onButton.dali + nextLine() : '') + normDone);
      petSay('✅ Зараховано: +' + grn(reward) + '\n\n');
      saveState(st); return;
    }
    mine.forEach(function (k) { delete st.open[k]; });
    armNag(st, st.cfg.nagAfter); // the other kind may still wait
    edit('✅ ' + esc(p.name) + ' · ' + mine.map(function (k) { return k === 'beds' ? '🌱' : '🪱'; }).join('') + ' ' + payTxt + savedLine + (nextLine() ? MSG.onButton.dali + nextLine() : '') + normDone); // 14.12: the reminder itself becomes the result — no new message
    petSay('');
  } else if (action === 'later') {
    mine.forEach(function (k) { startTimer(st, k, st.cfg.snooze); });
    stopNag(st); armNag(st, st.cfg.snooze + st.cfg.nagAfter);
    toast(q, MSG.onButton.nahadaiu + whenText(st.timers[mine[0]].due));
    edit(base + '\n⏳ ' + esc(p.name) + MSG.onButton.cherez + minutesWords(st.cfg.snooze), harvestButtons(kind, st));
  } else if (action === 'stop') {
    mine.forEach(function (k) { cancelTimer(st, k); delete st.open[k]; });
    stopNag(st); armNag(st, st.cfg.nagAfter);
    toast(q, MSG.onButton.dobre_do_zavtra);
    edit(base + '\n🛑 ' + esc(p.name) + MSG.onButton.na_sohodni_vse);
  } else {
    return;
  }
  saveState(st);
}

// The owner sends GIFs or stickers to the bot in a private chat: they go into the pool for nag messages.
function pricesNag(st) { const at = (st.prices || {}).at || 0, days = Math.floor((Date.now() - at) / 86400000); if (at && days < 3) return; if (st.owner) say(st.owner, MSG.pricesNag.tsiny_na_auktsioni + (at ? MSG.pricesNag.skan + st.prices.date + ')' : '') + MSG.pricesNag.zroby_scan_v); }
function onScanFile(msg) { // 💹 the owner sends the addon's auction scan: new prices for everything
  const st = loadState(); if (msg.chat.type !== 'private' || String(msg.from.id) !== String(st.owner)) return;
  let t; try { t = pricesFromScan(st, msg.document); } catch (e) { t = '⚠️ ' + e.message; }
  saveState(st); tg('sendMessage', { chat_id: msg.chat.id, text: t, parse_mode: 'HTML' });
}
function onMedia(msg) {
  const st = loadState();
  if (msg.chat.type !== 'private' || String(msg.from.id) !== String(st.owner)) return;
  const cm = msg.photo && String(msg.caption || '').match(/^\s*(.+?)\s*[—–-]\s*(\d+(?:[.,]\d+)?)\s*(?:грн|₴)?\s*$/);
  if (cm) { // 🍬 a photo «Назва — ціна»: a candy for the fortune wheel (or a new picture/price for one with this name)
    const ph = msg.photo.filter(function (x) { return x.width >= 200; })[0] || msg.photo[msg.photo.length - 1], name = cm[1].trim(), price = +cm[2].replace(',', '.'), L = candies(st);
    let c = L.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
    if (!c) { c = { id: 'c' + Date.now().toString(36), name: name, price: price, on: 1 }; L.push(c); }
    c.price = price; c.img = ph.file_id; c.v = Date.now(); c.on = 1; saveState(st);
    say(msg.chat.id, '🍬 ' + b(esc(name)) + ' — ' + price + MSG.onMedia.hrn_na_kolesi); return; }
  if (msg.photo) { st.newsPhoto = msg.photo[msg.photo.length - 1].file_id; newsPrompt(st); saveState(st); return; } // a poster for the announcement
  st.gifs = st.gifs || [];
  const item = msg.animation ? { type: 'animation', id: msg.animation.file_id } : { type: 'sticker', id: msg.sticker.file_id };
  if (st.gifs.some(function (g) { return g.id === item.id; })) { say(msg.chat.id, MSG.onMedia.tsia_vzhe_ie); return; }
  st.gifs.push(item); st.gifs = st.gifs.slice(-50); saveState(st);
  say(msg.chat.id, MSG.onMedia.dodav_teper_dlia + st.gifs.length + ' ' + plural(st.gifs.length, [MSG.onMedia.hifka, MSG.onMedia.hifky, MSG.onMedia.hifok]) + MSG.onMedia.stikeriv);
}

function startDay(st) {
  cancelTimer(st, 'beds'); cancelTimer(st, 'plots'); // postReminder closes the old reminders
  if (!st.timers.daily || !st.timers.evening) scheduleDayEvents(st);
  if (st.cfg.together) postBoth(st); else { postReminder(st, 'beds'); postReminder(st, 'plots'); }
}

const CMDS_V = 2; // 📋 14.12 the commands Telegram suggests after «/» (the owner's private chat, and the family group)
function setCommands(st) {
  tg('setMyCommands', { scope: { type: 'chat', chat_id: Number(st.owner) }, commands: [
    { command: 'update', description: 'Оновити бота з GitHub' }, { command: 'backup', description: 'Резервна копія зараз' },
    { command: 'beta', description: 'Бета — тестова копія' }, { command: 'menu', description: 'Налаштування ферми' },
    { command: 'news', description: 'Новина для родини' }, { command: 'candy', description: 'Цукерки колеса' },
    { command: 'gems', description: 'Задати кристали: /gems Ім’я 45' },
    { command: 'app', description: 'Підключити міні-застосунок' }, { command: 'diag', description: 'Перевірка бота в групі' }] });
  tg('setMyCommands', { scope: { type: 'all_group_chats' }, commands: [
    { command: 'menu', description: 'Меню ферми' }, { command: 'stats', description: 'Статистика' }, { command: 'go', description: 'Почати день' }] });
}
function onMessage(msg) {
  const st = loadState();
  const text = msg.text.trim();
  const cmd = (text.match(/^\/(\w+)(?:@\w+)?/) || [])[1];
  const arg = text.replace(/^\/\w+(?:@\w+)?\s*/, '').trim();
  const isOwner = st.owner && String(msg.from.id) === String(st.owner);

  if (msg.chat.type === 'private') {
    if (cmd === 'start' && !st.owner) {
      st.owner = msg.from.id; person(st, msg.from); saveState(st);
      say(msg.chat.id, MSG.onMessage.vy_vlasnyk_bota);
      return;
    }
    if (!isOwner) { say(msg.chat.id, MSG.onMessage.tsei_bot_uzhe); return; }
    if (st.cmdsV !== CMDS_V) { setCommands(st); st.cmdsV = CMDS_V; saveState(st); } // the «/» list in Telegram, set once per new list
    if (cmd === 'diag') { // can the bot read plain messages in the group?
      const me = tg('getMe', {}), mem = st.group ? tg('getChatMember', { chat_id: st.group, user_id: me && me.result ? me.result.id : 0 }) : null;
      const status = mem && mem.result ? mem.result.status : '?', all = me && me.result ? me.result.can_read_all_group_messages : '?';
      say(msg.chat.id, MSG.onMessage.bot_u_hrupi + b(status) + (status === 'administrator' ? ' ✅' : MSG.onMessage.zrobit_administratorom) +
        '\nPrivacy mode: ' + (all === true ? MSG.onMessage.vymkneno : MSG.onMessage.uvimkneno_bot_bachyt) +
        MSG.onMessage.nhrupa + st.group); return;
    }
    if (cmd === 'news') { newsPrompt(st); return; }
    if (cmd === 'candy') { say(msg.chat.id, candyText(st), candyKb(st)); return; } // 🍬 the fortune wheel's candies
    if (cmd === 'backup') { backupToOwner(st); return; } // 💾 the backup file now, not only in the evening
    if (cmd === 'update') { // /update: take the bot's code from GitHub and publish it as a new version
      try { say(msg.chat.id, selfUpdate('')); } catch (err) { say(msg.chat.id, MSG.onMessage.onovlennia_ne_vdalosia + esc(String(err.message || err).split(props().getProperty('BOT_TOKEN') || '\u0000').join('‹token›')).slice(0, 600)); }
      return;
    }
    if (cmd === 'beta') { // /beta: the owner's test copy of the app (its own balances, nothing reaches the group) — now: the house & puzzles
      if (String(msg.from.id) !== String(st.owner)) { say(msg.chat.id, MSG.onMessage.beta_poky_lyshe); return; }
      const u = appFullUrl(); if (!u) { say(msg.chat.id, MSG.onMessage.spershu_pidkliuchy_zastosunok); return; }
      say(msg.chat.id, '🧪 ' + b(MSG.onMessage.beta_budynochok_i) + MSG.onMessage.nokrema_kopiia_fermy,
        { inline_keyboard: [[{ text: '🧸 Відкрити бету', web_app: { url: u + (u.indexOf('?') < 0 ? '?' : '&') + 'beta=1' } }]] });
      return;
    }
    if (cmd === 'app') { // /app https://<you>.github.io/farm/ : connect the 📱 Mini App
      if (arg) props().setProperty('APP_URL', arg.trim().replace(/\?.*$/, ''));
      const full = appFullUrl();
      if (!full) { say(msg.chat.id, MSG.onMessage.napyshit_adresu_storinky); return; }
      const me = tg('getMe', {}); if (me && me.result) props().setProperty('BOT_USERNAME', me.result.username);
      tg('setChatMenuButton', { menu_button: { type: 'web_app', text: '🌱 Ферма', web_app: { url: full } } });
      say(msg.chat.id, '📱 ' + b(MSG.onMessage.zastosunok_pidkliucheno) + MSG.onMessage.n_nostannii_krok + esc(full) + '</code>\n\n' +
        MSG.onMessage.pislia_tsoho_v);
      return;
    }
    if (cmd === 'gems') { // /gems Сашко 45: set someone's crystals exactly
      const m = arg.match(/^(.+?)\s+(\d+)$/), id = m && Object.keys(st.people).find(function (k) { return st.people[k].name.toLowerCase() === m[1].trim().toLowerCase(); });
      if (id) { inv(st, id).gems = +m[2]; saveState(st); }
      say(msg.chat.id, (m && !id ? MSG.onMessage.ne_znaiu + esc(m[1]) + '». ' : '') + MSG.onMessage.krystaly + Object.keys(st.people).map(function (k) { return esc(st.people[k].name) + ' ' + b(inv(st, k).gems); }).join(', ') + MSG.onMessage.nzminyty_gems_sashko); return;
    }
    if (st.setMsg) tg('deleteMessage', { chat_id: msg.chat.id, message_id: st.setMsg }); // one settings panel
    tg('deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id });
    const sr = say(msg.chat.id, settingsText(st), settingsKeyboard(st)); st.setMsg = sr && sr.result ? sr.result.message_id : null; saveState(st); return; // /menu, /config, anything else
  }

  // group
  // A basic group becomes a supergroup (e.g. when admin rights are changed) and gets a new id: follow it.
  const from = msg.migrate_from_chat_id, to = msg.migrate_to_chat_id;
  if ((to && String(msg.chat.id) === String(st.group)) || (from && String(from) === String(st.group))) {
    st.group = to || msg.chat.id; saveState(st);
    console.log('group migrated to ' + st.group);
    { say(st.group, MSG.onMessage.hrupa_onovylas_do); sendMenu(st); saveState(st); }
    return;
  }
  if (cmd === 'bind') {
    if (!isOwner) { say(msg.chat.id, MSG.onMessage.pryv_iazaty_chat); return; }
    st.group = msg.chat.id; scheduleDayEvents(st); saveState(st);
    say(msg.chat.id, MSG.onMessage.hotovo_kozhen_napyshit);
    sendMenu(st); saveState(st);
    return;
  }
  if (String(msg.chat.id) !== String(st.group)) return;
  if (cmd === 'iam') {
    if (!arg) { say(st.group, MSG.onMessage.napyshit_iam_im); return; }
    const p = person(st, msg.from);
    p.name = arg.slice(0, 30); p.female = isFemale(p.name); saveState(st);
    sayK(st, 'iam', MSG.onMessage.pryvit + esc(p.name) + MSG.onMessage.teper_zbory_rakhuvatymutsia + p.norm + MSG.onMessage.hrn_na_den); return;
  }
  if (cmd === 'bday') { // 🎂 /bday Ім'я 27.12 — the owner sets a birthday (only in the bot state)
    if (!isOwner) return; const m = String(arg || '').match(/^(.+?)\s+(\d{1,2})\.(\d{1,2})$/), u = m && Object.keys(st.people).filter(function (k) { return st.people[k].name === m[1].trim(); })[0];
    if (!u) { say(st.group, '🎂 Напиши так: /bday Ім\'я 27.12'); return; }
    st.people[u].bday = ('0' + m[3]).slice(-2) + '-' + ('0' + m[2]).slice(-2); saveState(st); say(st.group, '🎂 Записав: ' + esc(st.people[u].name) + ' — ' + m[2] + '.' + m[3]); return;
  }
  if (cmd === 'n') { if (!onPetName(st, msg, arg)) onGoalText(st, msg, arg); saveState(st); return; }
  if (!cmd && (onPetName(st, msg, text) || onGoalText(st, msg))) { saveState(st); return; }
  if (cmd === 'go') { startDay(st); saveState(st); return; }
  if (cmd === 'menu' || cmd === 'start') {
    tg('deleteMessage', { chat_id: st.group, message_id: msg.message_id }); // the "/menu" itself; works when the bot is an admin
    sendMenu(st); saveState(st); return;
  }
  if (cmd === 'stats') { sayK(st, 'stats', statsText(st, Date.now()), TRUST_ON(st) ? null : MONEY_BUTTON); return; }
  if (cmd === 'payout' && !TRUST_ON(st)) { const t = payout(st, msg.from, Date.now()); saveState(st); sayK(st, 'payout', t); return; }
}

// ---------------------------------------------------------------- one-time setup
// Diagnostics: what Telegram knows about the webhook (the URL is hidden: it contains the secret).
function checkWebhook() {
  const info = tg('getWebhookInfo', {}).result || {};
  delete info.url;
  Logger.log(JSON.stringify(info));
  const s = readState();
  Logger.log('STATE: ' + s.length + ' chars, format v' + (props().getProperty('STATE_V') || '1'));
  Logger.log(s);
}
// Instant mode (default): Telegram calls this web app. Needs the Web app deployment, WEBAPP_URL and SECRET.
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'poll') ScriptApp.deleteTrigger(t); });
  const url = props().getProperty('WEBAPP_URL') + '?k=' + encodeURIComponent(props().getProperty('SECRET'));
  Logger.log(JSON.stringify(tg('setWebhook', { url: url, allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true })));
  setCommands();
  migrate();
}
// ---------------------------------------------------------------- 🔄 code from GitHub
// The code runs through bot/loader.gs in the Apps Script project: it takes this file from GitHub and keeps it
// in the script cache for 15 minutes. selfUpdate drops that cache, so the next run uses the newest code.
function selfUpdate(sha) {
  // raw.githubusercontent.com keeps a file ~5 min in its cache, so the plain address can still give the old code.
  // The address with the exact commit is never stale: take the newest commit, fetch that file and put it into the loader's cache.
  const c = CacheService.getScriptCache();
  try {
    let head = null; try { head = UrlFetchApp.fetch('https://api.github.com/repos/Crystallord/farm/commits/main', { headers: { Accept: 'application/vnd.github.sha' }, muteHttpExceptions: true }); } catch (e) { console.warn('GitHub API: ' + e); } // «Address unavailable» happens
    let ref = head && head.getResponseCode() === 200 ? head.getContentText().trim() : (sha || '');
    if (!/^[0-9a-f]{40}$/.test(ref)) { // GitHub's API limit (403, shared Google IPs): read the commit from the plain git address, it has no such limit
      try { const g = UrlFetchApp.fetch('https://github.com/Crystallord/farm.git/info/refs?service=git-upload-pack', { muteHttpExceptions: true }); ref = ((g.getContentText().match(/([0-9a-f]{40}) refs\/heads\/main\b/) || [])[1]) || ''; } catch (e) { console.warn('git refs: ' + e); }
    }
    if (!/^[0-9a-f]{40}$/.test(ref)) ref = 'main'; // last resort: the branch itself (its cache can lag ~5 min)
    const r = UrlFetchApp.fetch('https://raw.githubusercontent.com/Crystallord/farm/' + ref + '/bot/farm_reminder_bot.gs', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('GitHub: ' + r.getResponseCode());
    const src = r.getContentText();
    const v = (src.match(/const BOT_VER = '([^']*)'/) || [])[1] || '?';
    if (ref === 'main' && v === BOT_VER) return '🔄 На GitHub поки v' + v + ', як зараз. Якщо щойно пушив — повтори /update за хвилину.'; // stale cache: keep the running code
    new Function(src); // a broken file would stop the bot: check that it parses before using it
    const parts = {}, N = Math.ceil(src.length / 40000);
    for (let i = 0; i < N; i++) parts['botsrc_' + i] = src.slice(i * 40000, (i + 1) * 40000);
    parts.botsrc_n = String(N);
    c.putAll(parts, 900);
    return '🔄 ' + b('Оновлено до v' + v) + (ref === 'main' ? ' (може бути на ~5 хв старіша)' : '');
  } catch (err) {
    c.remove('botsrc_n');
    return '🔄 Кеш скинуто, свіжий код підтягнеться за кілька хвилин (' + esc(String(err.message || err)).slice(0, 120) + ').';
  }
}
// Fallback: no webhook, the bot checks Telegram every minute (replies come up to a minute late).
function setupPolling() {
  Logger.log(JSON.stringify(tg('deleteWebhook', { drop_pending_updates: false })));
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'poll') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('poll').timeBased().everyMinutes(1).create();
  setCommands();
  migrate();
}
// After an update: clear timers of old versions and plan the morning checklist and the evening summary.
function migrate() {
  withLock(function () {
    const st = loadState();
    ['trig', 'ftrig'].forEach(function (k) { if (st[k]) dropTrigger(st[k]); delete st[k]; });
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (['fireReminder', 'fireFarm'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
    });
    if (st.timers.slot) { st.timers.plots = st.timers.slot; delete st.timers.slot; }
    if (st.group) scheduleDayEvents(st);
    saveState(st);
    Logger.log(settingsText(st));
  });
}
// Only three commands in the "/" list; everything else is in /menu.
function setCommands() {
  Logger.log(JSON.stringify(tg('setMyCommands', { commands: [
    { command: 'menu', description: 'Меню ферми: статистика, гроші, нагадування' },
    { command: 'go', description: 'Почати день' },
    { command: 'iam', description: 'Як мене звати: /iam Марія' },
  ] })));
  Logger.log(JSON.stringify(tg('setMyCommands', { scope: { type: 'all_private_chats' }, commands: [
    { command: 'menu', description: 'Налаштування бота' },
  ] })));
}

/* ---------------------------------------------------------------- FUTURE: the private chat with Марія (not built yet)
 * Researched 16.11.2026; for when we want a personal space for Марія outside the family group.
 * 1. HTML widgets (Bot API 10.4, 9.11.2026): sendWidget puts a small HTML/CSS/JS block inside a message.
 *    In production only in the private chat with the bot (groups/forwards: test server only). One document,
 *    <= 32768 bytes HTML and <= 4096 bytes zlib-compressed; offline (no fetch, no external fonts/images);
 *    CSS animations, theme colors (--tg-theme-*), localStorage 4 KB per message; taps only, no text input.
 *    Data: chat_data / public_data JSON <= 1024 bytes, written by the bot (editMessageWidgetData); an open widget
 *    gets changes at once (chatDataChanged). The widget can ask the bot: TelegramWidget.request(1-64 bytes) ->
 *    widget_query -> answerWidgetQuery (<= 1024 bytes). Apps without support show "unsupported" + the caption.
 *    Idea: "Панель Марії": animated streak flame, crystals, progress bar to the next badge, her plot's earnings,
 *    week chart; updated by the bot after each harvest. Docs: https://core.telegram.org/bots/widgets
 * 2. Message effects (Bot API 7.4): message_effect_id (confetti, hearts...) on send methods, private chats only:
 *    confetti for a new achievement, a land milestone, a race win.
 * 3. Needed first: the bot answers Марія in the private chat (now it answers only the owner there): /start from
 *    her links her private chat to her person; then personal notices (her reminders, her achievements) can go there.
 * 4. Maybe later: a Mini App (fullscreen dashboard, home-screen shortcut) needs its own HTTPS hosting; emoji status
 *    (setUserEmojiStatus) needs a Mini App permission. Custom emoji in messages need the bot owner's Premium.
 */
