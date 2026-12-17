-- MarketAnalyzer: farm trip log. Button "Trip" (or !trip in chat) starts a trip, the next press ends it.
-- Start: a look at the bag + the money counter. End: one line in scans/<realm>/trips.ndjson:
--   {"t0":..,"t1":..,"sec":..,"realm":..,"zone":..,"sub":..,"rate":{"min":..,"max":..,"avg":..},
--    "gold":copper,"got":[{"id":..,"name":..,"qty":..}],"spent":[...]}
-- got = what the bag gained, spent = what it lost (potions, juice, opened purses).
-- rate = the player's loot drop rate (X2Unit:UnitInfo("player").drop_rate_mul), checked every 5 s;
-- avg is weighted by time. War is not visible here: the owner says it in the chat.
-- Kills come from the loottracker addon's saved data, not from here.
-- The trip lives in MA_PERSIST, so Update (soft reload) does not lose it.
local MA = MarketAnalyzer
if MA == nil or MA.H == nil or MA.BagLook == nil then return end
local H = MA.H
local P = H.P

local RATE_EVERY = 5

local function Rate()
	local ok, v = pcall(function() return X2Unit:UnitInfo("player").drop_rate_mul end)
	return ok and tonumber(v) or nil
end

local ZONE_GROUP_NAMES = { -- id → name, from X2Unit:GetCurrentZoneGroup() (table as in the loottracker addon)
	[1] = "Gweonid Forest",
	[2] = "Marianople",
	[3] = "Dewstone Plains",
	[4] = "Solis Headlands",
	[5] = "Solzreed Peninsula",
	[6] = "Lilyut Hills",
	[7] = "Arcum Iris",
	[8] = "Two Crowns",
	[9] = "Mahadevi",
	[10] = "Airain Rock",
	[11] = "Falcorth Plains",
	[12] = "Villanelle",
	[13] = "Sunbite Wilds",
	[14] = "Windscour Savannah",
	[15] = "Perinoor Ruins",
	[16] = "Rookborne Basin",
	[17] = "Ynystere",
	[18] = "White Arden",
	[19] = "Karkasse Ridgelands",
	[20] = "Cinderstone Moor",
	[21] = "Aubre Cradle",
	[22] = "Halcyona",
	[23] = "Hasla",
	[24] = "Tigerspine Mountains",
	[25] = "Silent Forest",
	[26] = "Hellswamp",
	[27] = "Sanddeep",
	[28] = "The Wastes",
	[29] = "Libertia Sea",
	[30] = "Castaway Strait",
	[31] = "Drill Camp",
	[32] = "Dreadnought",
	[33] = "Heedmar",
	[34] = "Nuimari",
	[36] = "Arcadian Sea",
	[39] = "Halcyona Gulf",
	[40] = "Feuille Sound",
	[41] = "Forbidden Sea",
	[42] = "Forbidden Shore",
	[43] = "Marcala",
	[44] = "Calmlands",
	[45] = "Burnt Castle Armory",
	[46] = "Hadir Farm",
	[47] = "Palace Cellar",
	[48] = "Saltswept Atoll",
	[49] = "Mirage Isle",
	[50] = "Sharpwind Mines",
	[51] = "Howling Abyss",
	[52] = "Kroloal Cradle",
	[53] = "Violent Maelstrom Arena",
	[54] = "Exeloch",
	[55] = "Serpentis",
	[56] = "Sungold Fields",
	[57] = "Golden Ruins",
	[58] = "Greater Howling Abyss",
	[59] = "Sunspeck Sea",
	[60] = "Stormraw Sound",
	[61] = "Diamond Shores",
	[62] = "Sea of Drowned Love",
	[63] = "Reedwind",
	[64] = "Lesser Sea of Drowned Love",
	[65] = "Verdant Skychamber",
	[66] = "Lesser Serpentis",
	[67] = "Introspect Path",
	[68] = "Lucius's Dream",
	[69] = "Evening Botanica",
	[70] = "Encyclopedia Room",
	[71] = "Libris Garden",
	[72] = "Screaming Archives",
	[73] = "Screening Hall",
	[74] = "Frozen Study",
	[75] = "Deranged Bookroom",
	[76] = "Corner Reading Room",
	[77] = "Gladiator Arena",
	[78] = "Mistmerrow",
	[79] = "Miroir Tundra",
	[80] = "Shattered Sea",
	[81] = "New Arena",
	[82] = "Epherium",
	[83] = "Greater Hadir Farm",
	[84] = "Greater Burnt Castle Armory",
	[85] = "Heart of Ayanad",
	[86] = "Greater Palace Cellar",
	[87] = "Greater Sharpwind Mines",
	[88] = "Greater Kroloal Cradle",
	[89] = "Mistsong Summit",
	[90] = "Arena",
	[91] = "Decisive Arena",
	[92] = "Free-For-All Arena",
	[93] = "Ahnimar",
	[94] = "Ancient Ezna",
	[95] = "Boiling Sea",
	[96] = "Sylvina Caldera",
	[97] = "Bloodsalt Bay",
	[98] = "Queen's Chamber",
	[99] = "Rokhala Mountains",
	[100] = "Queen's Chamber",
	[101] = "Burnt Castle Cellar",
	[102] = "Aegis Island",
	[103] = "Whalesong Harbor",
	[104] = "Whaleswell Straits",
	[105] = "Ipnysh Sanctuary",
	[106] = "Snowball Arena",
	[107] = "Western Hiram Mountains",
	[108] = "Golden Plains Battle",
	[109] = "Golden Plains Battle",
	[110] = "Eastern Hiram Mountains",
	[111] = "Screening Hall (Disabled)",
	[112] = "Frozen Study (Disabled)",
	[113] = "Deranged Bookroom (Disabled)",
	[114] = "Corner Reading Room (Disabled)",
	[115] = "Heart of Ayanad (Disabled)",
	[116] = "Unused",
	[117] = "Verdant Skychamber (Disabled)",
	[118] = "Evening Botanica (Disabled)",
	[119] = "Constellation Breakroom (Disabled)",
	[120] = "Abyssal Library",
	[121] = "Red Dragon's Keep",
	[122] = "The Fall of Hiram City",
	[125] = "Noryette Challenge",
	[126] = "Mistsong Banquet",
	[127] = "Naval Survival Game (test)",
	[129] = "Stillwater Gulf",
	[130] = "Hereafter Rebellion",
	[131] = "Battle of Mistmerrow",
	[132] = "Kadum",
	[133] = "Garden of the Gods",
	[134] = "Gatekeeper Hall",
	[135] = "Dairy Cow Dreamland",
	[136] = "Circle of Authority",
	[137] = "Delphinad Mirage",
	[138] = "Test Arena",
	[139] = "Mysthrane Gorge",
	[140] = "Ipnya Ridge",
	[141] = "Skyfin War",
	[142] = "Queen's Altar",
	[143] = "Event Arena",
	[144] = "Guild House",
	[145] = "Unused",
	[146] = "Black Thorn Prison",
	[147] = "Great Prairie of the West",
	[148] = "Greater Serpentis",
	[149] = "Squid Game Event Arena",
	[150] = "Dimensional Boundary Defense Raid",
	[151] = "Ahnimar Event Arena",
	[152] = "Goldleaf Forest",
	[153] = "Make a Splash",
	[154] = "Nightmare Burnt Castle Armory",
	[155] = "Crossroads Arena",
	[156] = "Noryette Arena",
	[158] = "Island of Abundance",
	[159] = "Golden Plains Battle",
}

-- 17.12: X2World:GetZoneText() came back empty in game, so the zone group is the fallback
local function Zone()
	local z, s = "", ""
	pcall(function() z = tostring(X2World:GetZoneText() or "") end)
	pcall(function() s = tostring(X2World:GetSubZoneText() or "") end)
	if z == "" then pcall(function() z = ZONE_GROUP_NAMES[tonumber(X2Unit:GetCurrentZoneGroup())] or "" end) end
	return z, s
end

local function Counts(look)
	local c = {}
	for id, e in pairs(look or {}) do c[id] = { name = e.name, qty = e.qty } end
	return c
end

local function Diff(a, b) -- items b has more of than a
	local out = {}
	for id, e in pairs(b) do
		local d = e.qty - ((a[id] or {}).qty or 0)
		if d > 0 then out[#out + 1] = string.format('{"id":%d,"name":%s,"qty":%d}', id, MA.JsonStr(e.name), d) end
	end
	return table.concat(out, ",")
end

local function Clock(sec)
	return string.format("%d:%02d", math.floor(sec / 60), math.floor(sec % 60))
end

local function Start()
	local look = MA.BagLook()
	if look == nil then H.Chat("Trip: не бачу сумку, спробуй ще раз"); return end
	local z, s = Zone()
	local r = Rate()
	P.trip = { t0 = os.time(), bag = Counts(look), money = MA.MoneyNow(), zone = z, sub = s,
		rmin = r, rmax = r, rsum = 0, rsec = 0, acc = 0, last = r }
	H.Chat(string.format("Trip: старт, %s%s, лут-рейт %s", z, s ~= "" and (" / " .. s) or "", tostring(r or "?")))
	H.Log("trip start %s / %s rate=%s", z, s, tostring(r))
end

local function Stop()
	local T = P.trip
	P.trip = nil
	local look = MA.BagLook() or {}
	local now = Counts(look)
	local t1 = os.time()
	local sec = t1 - T.t0
	local gold = MA.MoneyNow() - (T.money or 0)
	local avg = T.rsec > 0 and (T.rsum / T.rsec) or T.last
	local z, s = T.zone, T.sub
	if z == "" then z, s = Zone() end
	local line = string.format('{"t0":%d,"t1":%d,"sec":%d,"realm":%s,"zone":%s,"sub":%s,"rate":{"min":%s,"max":%s,"avg":%s},"gold":%d,"got":[%s],"spent":[%s]}',
		T.t0, t1, sec, MA.JsonStr(H.REALM), MA.JsonStr(z), MA.JsonStr(s),
		tostring(T.rmin or "null"), tostring(T.rmax or "null"), avg and string.format("%.2f", avg) or "null",
		gold, Diff(T.bag, now), Diff(now, T.bag))
	local f = io.open(H.SCAN_DIR .. "trips.ndjson", "a")
	if f then f:write(line, "\n"); f:close() end
	H.Chat(string.format("Trip: стоп, %s, золото %dg %ds %dc. Записано в trips.ndjson",
		Clock(sec), math.floor(gold / 10000), math.floor(gold / 100) % 100, gold % 100))
	H.Log("trip stop: %s", line)
end

function MA.TripToggle()
	if P.trip then Stop() else Start() end
	if P.tripButton then P.tripButton:SetText(P.trip and "Trip ■" or "Trip") end
end

function MA.TripTick(dt)
	local T = P.trip
	if T == nil then return end
	dt = tonumber(dt) or 0
	T.acc = T.acc + dt
	if T.acc < RATE_EVERY then return end
	local r = Rate()
	if T.last then T.rsum = T.rsum + T.last * T.acc; T.rsec = T.rsec + T.acc end
	T.acc = 0
	if r then
		T.last = r
		if T.rmin == nil or r < T.rmin then T.rmin = r end
		if T.rmax == nil or r > T.rmax then T.rmax = r end
	end
end

local b = P.tripButton
if b == nil then
	b = CreateSimpleButton("Trip", 700, -300)
	P.tripButton = b
end
b:SetText(P.trip and "Trip ■" or "Trip")
b:SetHandler("OnClick", H.Safe("trip", MA.TripToggle))
