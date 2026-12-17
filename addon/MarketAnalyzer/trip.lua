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

local function Zone()
	local z, s = "", ""
	pcall(function() z = tostring(X2World:GetZoneText() or "") end)
	pcall(function() s = tostring(X2World:GetSubZoneText() or "") end)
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
