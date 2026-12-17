-- MarketAnalyzer: purse log. Writes what every opened purse (coinpurse, pouch, sack...) gave.
-- How: every 0.5 s it compares the bag and the gold with the previous look. When a purse-like item
-- goes down and gold or items come in, one line goes to scans/<realm>/purses.ndjson:
--   {"t":..., "used":{"Jester's Coinpurse":1}, "gold":copper, "got":[{"id":..,"name":..,"qty":..,"sell":..}]}
-- Loot that arrives a moment later is written with "after":"<purse>" instead of "used".
-- Which names count as purses: purses.txt in the addon folder, one part of a name per line.
local MA = MarketAnalyzer
if MA == nil or MA.H == nil then return end
local H = MA.H -- helpers shared by main.lua: SCAN_DIR, ADDON_DIR, Log, Chat, Describe, BagInfo

local EVERY = 0.5      -- seconds between looks at the bag
local LATE = 2.0       -- loot this long after an opening still belongs to it
local DEFAULT_NAMES = { "Coinpurse", "Purse", "Pouch", "Sack", "Crate", "Chest", "Box" }

local names = nil
local function PurseNames()
	if names then return names end
	names = {}
	local f = io.open(H.ADDON_DIR .. "purses.txt", "r")
	if f then
		for line in f:lines() do
			line = string.match(line, "^%s*(.-)%s*$")
			if line ~= "" and string.sub(line, 1, 1) ~= "#" then names[#names + 1] = string.lower(line) end
		end
		f:close()
	end
	if #names == 0 then
		for _, n in ipairs(DEFAULT_NAMES) do names[#names + 1] = string.lower(n) end
		local w = io.open(H.ADDON_DIR .. "purses.txt", "w")
		if w then w:write("# Parts of item names that count as purses (one per line)\n", table.concat(DEFAULT_NAMES, "\n"), "\n"); w:close() end
	end
	return names
end

local function IsPurse(name)
	local low = string.lower(tostring(name or ""))
	for _, n in ipairs(PurseNames()) do
		if string.find(low, n, 1, true) then return true end
	end
	return false
end

-- 17.12: X2Bag:GetCurrency() gave nothing (a 1g 62s coinpurse was logged as gold 0), so money is now
-- the running total of PLAYER_MONEY changes that main.lua keeps in P.moneyIn (copper).
local function Money() return H.P.moneyIn or 0 end

-- vendor price: the field name is not known yet, so try the usual ones and log the item once
local shapeLogged = false
local function SellPrice(info)
	for _, k in ipairs({ "refund", "sellPrice", "sell_price", "price", "sell" }) do
		local v = tonumber(rawget(info, k))
		if v then return v end
	end
	return nil
end

local function Look()
	local byId = {}
	local okCap, cap = pcall(function() return X2Bag:Capacity() end)
	if not okCap or type(cap) ~= "number" then return nil end
	for slot = 1, cap do
		local ok, info = pcall(H.BagInfo, { bag = true }, X2Bag, slot)
		if ok and type(info) == "table" then
			local id = tonumber(rawget(info, "itemType"))
			if id then
				local qty = tonumber(rawget(info, "stack")) or tonumber(rawget(info, "stackCount")) or 1
				local e = byId[id]
				if e == nil then
					e = { name = tostring(rawget(info, "name") or ("#" .. id)), qty = 0, sell = SellPrice(info), info = info }
					byId[id] = e
				end
				e.qty = e.qty + qty
			end
		end
	end
	return byId
end

local function Json(s) return '"' .. string.gsub(tostring(s), '[%c"\\]', function(c) return c == '"' and '\\"' or c == "\\" and "\\\\" or " " end) .. '"' end

local prev, prevMoney, acc = nil, nil, 0
local lastPurse, lastAt, opened = nil, -100, 0
local clock = 0

local function Write(usedTxt, afterName, gold, got)
	local parts = {}
	for _, g in ipairs(got) do
		parts[#parts + 1] = string.format('{"id":%d,"name":%s,"qty":%d%s}', g.id, Json(g.name), g.qty, g.sell and (',"sell":' .. g.sell) or "")
	end
	local line = string.format('{"t":%d,"realm":%s,%s,"gold":%d,"got":[%s]}', os.time(), Json(H.REALM),
		usedTxt and ('"used":{' .. usedTxt .. '}') or ('"after":' .. Json(afterName)), gold or 0, table.concat(parts, ","))
	local f = io.open(H.SCAN_DIR .. "purses.ndjson", "a")
	if f then f:write(line, "\n"); f:close() end
end

function MA.PurseTick(dt)
	clock = clock + (tonumber(dt) or 0)
	acc = acc + (tonumber(dt) or 0)
	if acc < EVERY then return end
	acc = 0
	local now, money = Look(), Money()
	if now == nil then return end
	if prev then
		local used, usedN, got = {}, 0, {}
		for id, e in pairs(prev) do
			local d = e.qty - ((now[id] or {}).qty or 0)
			if d > 0 and IsPurse(e.name) then used[#used + 1] = Json(e.name) .. ":" .. d; usedN = usedN + d; lastPurse = e.name end
		end
		for id, e in pairs(now) do
			local d = e.qty - ((prev[id] or {}).qty or 0)
			if d > 0 then
				got[#got + 1] = { id = id, name = e.name, qty = d, sell = e.sell }
				if not shapeLogged and H.Log then shapeLogged = true; H.Log("purse loot item shape: %s", H.Describe(e.info)) end
			end
		end
		local gold = (money and prevMoney) and (money - prevMoney) or 0
		if usedN > 0 then
			lastAt = clock
			Write(table.concat(used, ","), nil, gold, got)
			local before = opened
			opened = opened + usedN
			if math.floor(opened / 25) > math.floor(before / 25) and H.Chat then H.Chat("Мішечки: записано " .. opened) end
		elseif lastPurse and clock - lastAt <= LATE and (gold > 0 or #got > 0) then
			Write(nil, lastPurse, gold, got)
		elseif gold > 0 and #got == 0 then
			-- 17.12: a sale to a vendor (bag goes down, money up, no purse): the bag API has no vendor price,
			-- so we learn it here. One line per sale in scans/<realm>/vendor.ndjson: {"t","name","id","qty","gold"}
			local sold, n = nil, 0
			for id, e in pairs(prev) do
				local d = e.qty - ((now[id] or {}).qty or 0)
				if d > 0 then sold = { id = id, name = e.name, qty = d }; n = n + 1 end
			end
			if n == 1 then
				local f = io.open(H.SCAN_DIR .. "vendor.ndjson", "a")
				if f then
					f:write(string.format('{"t":%d,"realm":%s,"id":%d,"name":%s,"qty":%d,"gold":%d}\n', os.time(), Json(H.REALM), sold.id, Json(sold.name), sold.qty, gold))
					f:close()
				end
			end
		end
	end
	prev, prevMoney = now, money
end

-- for trip.lua
MA.BagLook, MA.MoneyNow, MA.JsonStr = Look, Money, Json
