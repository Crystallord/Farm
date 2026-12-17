-- MarketAnalyzer: labor profitability (gold per labor) from live Auction House prices.
-- Search: Husbandry recipes (test scope). Scan: 14-day market history of every item in the draft DB.
--   Search : AH listings (up to 3 pages/item) for Husbandry -> recipe table with gold/labor (-40% labor).
--   Scan   : 14-day market history (AskMarketPrice) for every item of the draft DB. Items that returned
--            data are listed in scans/history_done.txt and skipped by later scans.
--            Output: scans/history_<stamp>.json per run + scans/market_history.ndjson (one line per item, cumulative).
--   Update : soft reload of every file listed in toc.g, without restarting the client.
-- Debug log: Documents/ArcheRage/Addon/MarketAnalyzer/debug.log

if API_TYPE == nil then
	ADDON:ImportAPI(8)
	X2Chat:DispatchChatMessage(CMF_SYSTEM, "MarketAnalyzer: globals folder not found. Install Addon/globals first.")
	return
end

ADDON:ImportObject(OBJECT_TYPE.TEXT_STYLE)
ADDON:ImportObject(OBJECT_TYPE.BUTTON)
ADDON:ImportObject(OBJECT_TYPE.DRAWABLE)
ADDON:ImportObject(OBJECT_TYPE.NINE_PART_DRAWABLE)
ADDON:ImportObject(OBJECT_TYPE.COLOR_DRAWABLE)
ADDON:ImportObject(OBJECT_TYPE.WINDOW)
ADDON:ImportObject(OBJECT_TYPE.LABEL)
ADDON:ImportObject(OBJECT_TYPE.ICON_DRAWABLE)
ADDON:ImportObject(OBJECT_TYPE.IMAGE_DRAWABLE)

ADDON:ImportAPI(API_TYPE.CHAT.id)
ADDON:ImportAPI(API_TYPE.UNIT.id)
ADDON:ImportAPI(API_TYPE.AUCTION.id)
ADDON:ImportAPI(API_TYPE.BAG.id)
ADDON:ImportAPI(API_TYPE.BANK.id)
ADDON:ImportAPI(API_TYPE.COFFER.id)
ADDON:ImportAPI(API_TYPE.CRAFT.id)
ADDON:ImportAPI(API_TYPE.CASH_STORE.id) -- X2InGameShop: credits shop (discovery) -- X2Craft: craft order board (Crafting Request Board) discovery
ADDON:ImportAPI(API_TYPE.MAIL.id) -- X2Mail: auction sale notices (my own sale prices), discovery
ADDON:ImportAPI(API_TYPE.ABILITY.id) -- X2Ability:GetAllMyActabilityInfos(): proficiency points per profession
ADDON:ImportAPI(API_TYPE.WORLD.id) -- X2World:GetZoneText(): where a farm trip happens (trip.lua)

local MA = {}
MarketAnalyzer = MA
-- Survives a soft reload (Update): widgets are created once and re-bound by each new version.
local P = MA_PERSIST or {}
MA_PERSIST = P
local IS_RELOAD = P.loaded == true

MA.NAME = "MarketAnalyzer"
MA.VERSION = "0.14.3"
MA.ADDON_NAME = "MarketAnalyzer" -- folder name, used by ADDON:ReloadAddon

local ADDON_DIR = "../Documents/Addon/MarketAnalyzer/"
local LOG_PATH = ADDON_DIR .. "debug.log"

-- Server ("realm"). NA and Asia clients share this addon folder and even the account folder
-- (ADDON:SaveData), so scans, market metadata and the live price cache are kept per realm.
-- The realm comes from the server address in the game log: "connection requested to: <ip>:1239".
local GAME_LOG_PATH = "../Documents/ArcheRage.log"
local REALMS_PATH = ADDON_DIR .. "realms.txt" -- manual choices: "<ip>=<realm>" per line
local REALM_ORDER = { "na", "asia" }
local REALM_LABEL = { na = "NA", asia = "Asia" }
local REALM_BY_IP = { ["167.114.141.50"] = "na", ["162.19.102.69"] = "asia" }

local function ReadRealmChoices()
	local map = {}
	local f = io.open(REALMS_PATH, "r")
	if f == nil then return map end
	for line in f:lines() do
		local ip, realm = string.match(line, "^%s*([^=%s]+)%s*=%s*(%a+)")
		if ip and REALM_LABEL[realm] then map[ip] = realm end
	end
	f:close()
	return map
end

-- Returns realm, how it was found ("log", "manual", "guess"), server ip (or "unknown").
local function DetectRealm()
	local ip
	local f = io.open(GAME_LOG_PATH, "r")
	if f then
		local text = f:read("*a") or ""
		f:close()
		for x in string.gmatch(text, "connection requested to: ([%d%.]+):1239") do ip = x end
	end
	ip = ip or "unknown"
	local manual = ReadRealmChoices()[ip]
	if P.realmChoice and P.realmChoice.ip == ip then return P.realmChoice.realm, "manual", ip end
	if manual then return manual, "manual", ip end
	if REALM_BY_IP[ip] then return REALM_BY_IP[ip], "log", ip end
	return "na", "guess", ip
end

local REALM, REALM_SOURCE, REALM_IP = DetectRealm()
local SCAN_DIR = ADDON_DIR .. "scans/" .. REALM .. "/"

-- Market metadata of this realm (market_meta_<realm>.lua). A realm without its own history yet
-- borrows the NA whitelist so Search still knows which recipes are traded, but no NA prices.
do
	local all = MA_META_REALMS or {}
	local mine = all[REALM]
	MA_META = (mine and mine.meta) or {}
	MA_WHITELIST = (mine and mine.white) or (all.na and all.na.white) or nil
	MA_META_BORROWED = (mine == nil)
end
local LOG_MAX_BYTES = 400000
-- Auction window content id: the client's own UIC_AUCTION constant (58 was a guess from auctionfavs).
local UIC_AH = (type(UIC_AUCTION) == "number" and UIC_AUCTION) or 58

-- Auction pacing. The native UI shows 9 rows per page and caps paging at 50 pages.
local PAGE_SIZE = 9
local SEARCH_SPACING_MS = 1300
local FIRST_READ_MS = 350
local RETRY_READ_MS = 250
local SEARCH_TIMEOUT_MS = 4500
local ASR_TIMEOUT_MS = 4000
local AH_OPEN_SETTLE_MS = 1500
local SEARCH_MAX_PAGES = 3
-- Labor discount comes from the character's real proficiency (see Proficiency below).
-- Used only when the client does not report proficiency.
local LABOR_MULT_FALLBACK = 0.6
local AH_KEEP = 0.95 -- the seller gets 95%: the AH takes a 5% fee from every sale

-- ---------------------------------------------------------------------------
-- Logging
-- ---------------------------------------------------------------------------
local function Chat(msg)
	X2Chat:DispatchChatMessage(CMF_SYSTEM, "|cFF66CCFF[MA]|r " .. tostring(msg))
end

local function Log(fmt, ...)
	local ok, line = pcall(string.format, fmt, ...)
	if not ok then line = tostring(fmt) end
	local f = io.open(LOG_PATH, "a")
	if f == nil then return end
	f:write(os.date("%H:%M:%S"), " ", line, "\n")
	f:close()
end

local function TrimLog()
	local f = io.open(LOG_PATH, "r")
	if f == nil then return end
	local size = f:seek("end")
	f:close()
	if size and size > LOG_MAX_BYTES then
		local w = io.open(LOG_PATH, "w")
		if w then w:write("-- log trimmed\n"); w:close() end
	end
end

local function Safe(tag, fn)
	return function(...)
		local ok, err = pcall(fn, ...)
		if not ok then
			Log("ERROR in %s: %s", tag, tostring(err))
			Chat("|cFFFF5555error in " .. tag .. "|r (see debug.log)")
		end
	end
end

local function Describe(value, depth)
	depth = depth or 0
	if type(value) ~= "table" then return tostring(value) end
	if depth > 2 then return "{...}" end
	local parts = {}
	for k, v in pairs(value) do
		parts[#parts + 1] = tostring(k) .. "=" .. Describe(v, depth + 1)
		if #parts >= 40 then parts[#parts + 1] = "..."; break end
	end
	table.sort(parts)
	return "{" .. table.concat(parts, ", ") .. "}"
end

local function HasMethod(obj, name)
	local ok, v = pcall(function() return obj[name] end)
	return ok and type(v) == "function"
end

-- ---------------------------------------------------------------------------
-- Money and prices
-- ---------------------------------------------------------------------------
local function Money(copper)
	if copper == nil then return "-" end
	local sign = copper < 0 and "-" or ""
	local c = math.floor(math.abs(copper) + 0.5)
	local g, s, cc = math.floor(c / 10000), math.floor((c % 10000) / 100), c % 100
	if g > 0 then return string.format("%s%dg %02ds %02dc", sign, g, s, cc) end
	if s > 0 then return string.format("%s%ds %02dc", sign, s, cc) end
	return string.format("%s%dc", sign, cc)
end

-- AH offers from the last Search, per item, cheapest first (kept across soft reloads).
local offers = P.offers or {}
P.offers = offers

local PRICE_KEY = "prices_v2_" .. REALM -- per realm: the account folder is shared by NA and Asia
local prices = {} -- [itemId] = { unit = copper per item, stack = n, when = "HH:MM" }

local function SavePrices()
	local flat = {}
	for id, p in pairs(prices) do
		-- strings: SaveData stores numbers as float32, which corrupts large copper values
		flat["p" .. id] = string.format("%d|%d|%s", math.floor((p.unit or 0) + 0.5), p.stack or 0, p.when or "")
	end
	pcall(function() ADDON:SaveData(PRICE_KEY, flat) end)
end

local function LoadPrices()
	local ok, flat = pcall(function() return ADDON:LoadData(PRICE_KEY) end)
	if not ok or type(flat) ~= "table" then return end
	for k, v in pairs(flat) do
		local id = tonumber(string.match(tostring(k), "^p(%d+)$"))
		local unit, stack, when = string.match(tostring(v), "^(%-?%d+)|(%d+)|(.*)$")
		if id and tonumber(unit) and tonumber(unit) > 0 then
			prices[id] = { unit = tonumber(unit), stack = tonumber(stack), when = when }
		end
	end
end

local function ItemData(id)
	return MA_DATA and MA_DATA.items and MA_DATA.items[id]
end

local function ItemName(id)
	local it = ItemData(id)
	return it and it.name or ("#" .. tostring(id))
end

-- ---------------------------------------------------------------------------
-- Auction helpers
-- ---------------------------------------------------------------------------
local function AuctionVisible()
	local ok, _, _, _, _, visible = pcall(function() return ADDON:GetContentMainScriptPosVis(UIC_AH) end)
	if ok and type(visible) == "boolean" then return visible end
	return nil
end

-- ShowContent(id, true) only opens (omnicraft does the same); ToggleContent would close an open AH.
local function OpenAuction()
	local ok, err = pcall(function() ADDON:ShowContent(UIC_AH, true) end)
	Log("ShowContent(UIC_AUCTION=%s, true) ok=%s err=%s", tostring(UIC_AH), tostring(ok), tostring(err))
	if not ok then
		ok, err = pcall(function() ADDON:ToggleContent(UIC_AH) end)
		Log("ToggleContent fallback ok=%s err=%s", tostring(ok), tostring(err))
	end
	return ok
end

-- exact: isMatchWord flag of the native search. On this client exact=true returns nothing
-- (tested 24.10, v0.2.0), so searches are partial-name and rows are filtered by itemType.
local function SendSearch(keyword, page, exact)
	page = page or 1
	local ok, result = pcall(function()
		return X2Auction:SearchAuctionArticle(page, 0, 0, 1, 0, exact == true, keyword, "0", "0")
	end)
	Log("Search('%s', page %d, exact=%s) ok=%s", keyword, page, tostring(exact == true), tostring(ok))
	return ok and result ~= false
end

local function AskHistory(itemId, grade)
	local ok, err = pcall(function() X2Auction:AskMarketPrice(itemId, grade, true) end)
	Log("AskMarketPrice(%d, grade %d) ok=%s err=%s", itemId, grade, tostring(ok), tostring(err))
	return ok
end

local function Listing(info)
	local direct = tonumber(rawget(info, "directPriceStr"))
	local stack = tonumber(rawget(info, "stackCount")) or tonumber(rawget(info, "stack"))
	if not direct or direct <= 0 or not stack or stack <= 0 then return nil end
	return {
		article = tostring(rawget(info, "articleId") or ""),
		stack = stack,
		buyout = direct,
		unit = math.floor(direct / stack + 0.5),
		bid = tonumber(rawget(info, "bidPriceStr")),
		bid_state = tonumber(rawget(info, "bidState")),
		left_s = tonumber(rawget(info, "leftTime")),
		grade = tostring(rawget(info, "grade") or ""),
	}
end

-- Reads the current searched page.
-- returns status ("ok" | "empty" | "nomatch" | "stale" | "error"), rows (matching listings), count
local function ReadPage(itemId, itemName, expectPage, itemPrefix)
	local count, page
	local okMeta, metaErr = pcall(function()
		count = X2Auction:GetSearchedItemCount()
		page = X2Auction:GetSearchedItemPage()
	end)
	if not okMeta then
		Log("  meta error: %s", tostring(metaErr))
		return "error", {}, 0
	end
	count, page = tonumber(count) or 0, tonumber(page) or 0
	if page ~= expectPage and count > 0 then return "stale", {}, count end
	if count <= 0 then return "empty", {}, 0 end
	local rows = {}
	for idx = 1, math.min(count, PAGE_SIZE) do
		local info
		local okInfo = pcall(function() info = X2Auction:GetSearchedItemInfo(idx) end)
		if okInfo and type(info) == "table" then
			local rowId = tonumber(rawget(info, "itemType"))
			local rowName = rawget(info, "name")
			local match
			if itemId then
				match = rowId == itemId or (rowId == nil and rowName == itemName)
			elseif itemPrefix then -- credits shop names cut on screen: match by prefix
				match = type(rowName) == "string" and string.sub(rowName, 1, #itemPrefix) == itemPrefix
			else
				match = rowName == itemName
			end
			if match then
				local l = Listing(info)
				if l then l.itemType, l.name = rowId, rowName; rows[#rows + 1] = l end
			end
		end
	end
	if #rows == 0 then return "nomatch", rows, count end
	return "ok", rows, count
end

-- ---------------------------------------------------------------------------
-- Recipes
-- ---------------------------------------------------------------------------
-- Search scope: whitelisted recipes (output and inputs are traded, see market_meta.lua) of the chosen profession.
local PROF_ORDER = { "all", "farming", "gathering", "husbandry", "logging", "tailoring", "leatherwork", "metalwork",
	"carpentry", "masonry", "commerce", "construction", "alchemy" }
local PROF_KEY = "search_prof"
local searchProf = "all"
pcall(function()
	local s = ADDON:LoadData(PROF_KEY)
	if type(s) == "table" and type(s.prof) == "string" then searchProf = s.prof end
end)

local function ProfLabel(p)
	if p == "all" then return "All professions" end
	return string.upper(string.sub(p, 1, 1)) .. string.sub(p, 2)
end

local searchRecipes = nil
local function RecipeSet()
	if searchRecipes == nil then
		searchRecipes = {}
		for prof, set in pairs((MA_DATA and MA_DATA.recipes) or {}) do
			if searchProf == "all" or searchProf == prof then
				for _, r in ipairs(set) do
					local white = (MA_WHITELIST == nil) or MA_WHITELIST[r.id]
					if white and not string.find(r.name, "Mass Production", 1, true) then
						r.prof = prof
						searchRecipes[#searchRecipes + 1] = r
					end
				end
			end
		end
	end
	return searchRecipes
end

local function SetProfession(p)
	searchProf = p
	searchRecipes = nil
	pcall(function() ADDON:SaveData(PROF_KEY, { prof = searchProf }) end)
end

-- Professions that have whitelisted recipes, with their recipe counts (for the dropdown).
local function ProfessionChoices()
	local keep, saved = {}, searchProf
	for _, p in ipairs(PROF_ORDER) do
		searchProf, searchRecipes = p, nil
		local n = #RecipeSet()
		if n > 0 then keep[#keep + 1] = { prof = p, count = n } end
	end
	searchProf, searchRecipes = saved, nil
	return keep
end

-- Market metadata (14-day sales, volume-weighted price) for an item, or nil.
local function Meta(id)
	return MA_META and MA_META[id]
end

-- Price used for profit: live AH price from the last Search, else the 14-day average (marked).
local function PriceOf(id)
	local p = prices[id]
	if p then return p.unit, "live" end
	local m = Meta(id)
	if m and m.price and m.price > 0 then return m.price, "avg" end
	return nil
end

-- Unit price to buy `qty` of a material: walk the live AH offers cheapest-first until qty is covered,
-- so a lone 1-piece undercut listing cannot fake a cheap material.
-- returns unit price, source ("live" | "avg" | "short"), units available in the loaded offers
local function BuyPrice(id, qty)
	local list = offers[id]
	if list ~= nil then
		local left, cost, avail = qty, 0, 0
		for _, l in ipairs(list) do
			avail = avail + l.stack
			if left > 0 then
				local take = math.min(left, l.stack)
				cost = cost + take * l.unit
				left = left - take
			end
		end
		if left <= 0 then return cost / qty, "live", avail end
		return nil, "short", avail
	end
	local m = Meta(id)
	if m and m.price and m.price > 0 then return m.price, "avg", nil end
	return nil, "none", 0
end

-- ---------------------------------------------------------------------------
-- Proficiency: the labor discount of each profession from the character's real points.
-- Points = point + modifyPoint of X2Ability:GetAllMyActabilityInfos() (same source as omnicraft).
-- Discount tiers (ArcheRage, as used by omnicraft): 20k 5%, 30k 10%, 40k 15%, 50k 20%,
-- 130k 25%, 150k 30%, 180k 40%.
-- ---------------------------------------------------------------------------
local DISCOUNT_TIERS = { { 180000, 0.40 }, { 150000, 0.30 }, { 130000, 0.25 }, { 50000, 0.20 },
	{ 40000, 0.15 }, { 30000, 0.10 }, { 20000, 0.05 } }
local proficiency = { ok = false, points = {}, logged = false } -- points[lowercase profession] = n

local function DiscountFor(points)
	for _, t in ipairs(DISCOUNT_TIERS) do
		if points >= t[1] then return t[2] end
	end
	return 0
end

local function RefreshProficiency()
	local ok, infos = pcall(function() return X2Ability:GetAllMyActabilityInfos() end)
	if not ok or type(infos) ~= "table" then
		if not proficiency.logged then
			Log("proficiency: not available (%s), using fixed -40%%", tostring(infos))
			proficiency.logged = true
		end
		proficiency.ok = false
		return
	end
	local points = {}
	for _, info in pairs(infos) do
		if type(info) == "table" and type(info.name) == "string" then
			points[string.lower(info.name)] = (tonumber(info.point) or 0) + (tonumber(info.modifyPoint) or 0)
		end
	end
	proficiency.ok, proficiency.points = true, points
	if not proficiency.logged then
		local parts = {}
		for name, pts in pairs(points) do
			parts[#parts + 1] = string.format("%s %d (-%d%%)", name, pts, DiscountFor(pts) * 100)
		end
		table.sort(parts)
		Log("proficiency: %s", table.concat(parts, ", "))
		local _, first = next(infos)
		Log("proficiency raw sample: %s", Describe(first))
		proficiency.logged = true
	end
end

-- Labor multiplier of a profession (lowercase key as in MA_DATA.recipes), e.g. 0.6 at max.
local function LaborMult(prof)
	if not proficiency.ok or prof == nil then return LABOR_MULT_FALLBACK end
	local pts = proficiency.points[prof]
	if pts == nil then return LABOR_MULT_FALLBACK end -- name not reported: keep the old assumption
	return 1 - DiscountFor(pts)
end

local function ProfDiscountText(prof)
	if not proficiency.ok or prof == "all" or proficiency.points[prof] == nil then return "" end
	return string.format(" -%d%%", math.floor((1 - LaborMult(prof)) * 100 + 0.5))
end

-- Labor of one craft with the character's discount for the recipe's profession.
local function Labor(r)
	if r.labor <= 0 then return 0 end
	return math.max(1, math.floor(r.labor * LaborMult(r.prof) + 0.5))
end

local function ItemsOfRecipes(recipes)
	local seen, list = {}, {}
	for _, r in ipairs(recipes) do
		local function add(id)
			if not seen[id] then seen[id] = true; list[#list + 1] = id end
		end
		for _, m in ipairs(r.mats) do add(m.id) end
		add(r.out.id)
	end
	return list
end

-- 3-day volume-weighted price of an item (falls back to the 14-day price).
local function Price3d(id)
	local m = Meta(id)
	if m == nil then return nil end
	if m.p3 and m.p3 > 0 then return m.p3 end
	return m.price
end

local function Evaluate(r, outOverride)
	local outP = outOverride or PriceOf(r.out.id)
	local cost, missing = 0, false
	for _, m in ipairs(r.mats) do
		local p = BuyPrice(m.id, m.qty)
		if p == nil then missing = true else cost = cost + p * m.qty end
	end
	local revenue = outP and (outP * r.out.qty * AH_KEEP) or nil
	if revenue and not missing and Labor(r) > 0 then return (revenue - cost) / Labor(r) end
	return nil
end

-- Gold per labor if material matId is bought at unit price `unit` (everything else at its current price).
local function EvaluateWith(r, matId, unit, outOverride)
	local outP = outOverride or PriceOf(r.out.id)
	if outP == nil or Labor(r) <= 0 then return nil end
	local cost = 0
	for _, m in ipairs(r.mats) do
		local p = (m.id == matId) and unit or BuyPrice(m.id, m.qty)
		if p == nil then return nil end
		cost = cost + p * m.qty
	end
	return (outP * r.out.qty * AH_KEEP - cost) / Labor(r)
end

local rowsModel = {}

-- Market filter: recipes whose output sells too little go to the end of the list (Sold/day shown in red).
-- auto = the market must take in a day what 1000 labor of this recipe makes; the numbers are units sold per day.
local MARKET_MODES = { "auto", 100, 1000, 10000, 0 }
local marketMode = "auto"
pcall(function()
	local s = ADDON:LoadData("market_mode")
	if type(s) == "table" and s.mode ~= nil then marketMode = s.mode end
end)
local function MarketModeLabel()
	if marketMode == "auto" then return "Market: auto" end
	if marketMode == 0 then return "Market: any" end
	return "Market: " .. (marketMode >= 1000 and (marketMode / 1000) .. "k" or tostring(marketMode)) .. "+/day"
end
local function Liquid(r)
	if marketMode == 0 then return true end
	local m = Meta(r.out.id)
	local perDay = m and m.sold / 14 or 0
	if marketMode == "auto" then
		local labor = math.max(1, Labor(r))
		return perDay >= 1000 / labor * r.out.qty
	end
	return perDay >= marketMode
end

local function BuildRows()
	local list = {}
	for _, r in ipairs(RecipeSet()) do
		local p3 = Price3d(r.out.id)
		list[#list + 1] = { r = r, gpl = Evaluate(r), gpl3 = p3 and Evaluate(r, p3) or nil, liquid = Liquid(r) }
	end
	table.sort(list, function(a, b)
		if a.liquid ~= b.liquid then return a.liquid end -- what the market cannot take goes last
		if a.gpl and b.gpl then return a.gpl > b.gpl end
		if a.gpl then return true end
		if b.gpl then return false end
		return a.r.name < b.r.name
	end)
	rowsModel = {}
	for _, e in ipairs(list) do
		for i, m in ipairs(e.r.mats) do
			rowsModel[#rowsModel + 1] = { recipe = e.r, first = (i == 1), mat = m, gpl = e.gpl, gpl3 = e.gpl3, liquid = e.liquid }
		end
		if #e.r.mats == 0 then -- labor-only crafts (Tax Certificate): one row without a material
			rowsModel[#rowsModel + 1] = { recipe = e.r, first = true, mat = nil, gpl = e.gpl, gpl3 = e.gpl3, liquid = e.liquid }
		end
	end
end

-- ---------------------------------------------------------------------------
-- UI
-- ---------------------------------------------------------------------------
local W, H = 1040, 560
local LAYOUT = 15 -- bump when widgets change: a soft reload then builds a fresh window
local PAD = 18
local VISIBLE_ROWS = 14
local ROW_H = 24
local TABLE_TOP = 112
local COLS = {
	{ key = "out", title = "Output", x = 0, w = 175 },
	{ key = "outPrice", title = "Out price now (3d)", x = 175, w = 160 },
	{ key = "mat", title = "Material (input)", x = 340, w = 175 },
	{ key = "matPrice", title = "Price/ea", x = 520, w = 95 },
	{ key = "labor", title = "Labor", x = 620, w = 45 },
	{ key = "gpl", title = "Gold/labor now (3d)", x = 670, w = 180 },
	{ key = "perDay", title = "Sold/day", x = 855, w = 70 },
}
local BUY_X, BUY_W = 930, 70

local ui = P.ui or {}
if ui.window ~= nil and P.layout ~= LAYOUT then
	pcall(function() ui.window:Show(false) end) -- old layout: retire it, build a new one below
	ui = {}
end
P.ui, P.layout = ui, LAYOUT
local WID = "ma" .. LAYOUT -- widget id prefix, unique per layout
local scrollOffset = 0

local function Label(parent, id, x, y, w, h, size, align)
	local l = parent:CreateChildWidget("label", id, 0, true)
	l:SetExtent(w, h)
	l:AddAnchor("TOPLEFT", parent, x, y)
	l:SetAutoResize(false)
	l.style:SetFontSize(size or 13)
	l.style:SetAlign(align or ALIGN_LEFT)
	l.style:SetColorByKey("brown")
	l:SetText("")
	return l
end

local function TextButton(parent, id, text, w, h)
	local b = parent:CreateChildWidget("button", id, 0, true)
	b:SetStyle("text_default")
	b:SetAutoResize(false)
	b:SetExtent(w, h)
	b:SetText(text)
	return b
end

local function SetStatus(text)
	if ui.status then ui.status:SetText(text) end
end

local RenderTable -- forward

local function CreateUi()
	if ui.window ~= nil then return end -- soft reload: reuse existing widgets
	local win = CreateEmptyWindow(WID .. "MainWindow", "UIParent")
	win:SetExtent(W, H)
	win:AddAnchor("CENTER", "UIParent", 0, 0)
	win:SetCloseOnEscape(true)
	win:Clickable(true)
	win:EnableDrag(true)
	win:SetHandler("OnDragStart", function(self) self:StartMoving(); return true end)
	win:SetHandler("OnDragStop", function(self) self:StopMovingOrSizing() end)
	ui.window = win

	local bg = win:CreateDrawable("ui/common/default.dds", "main_bg", "background")
	bg:AddAnchor("TOPLEFT", win, -5, -5)
	bg:AddAnchor("BOTTOMRIGHT", win, 5, 5)

	local close = win:CreateChildWidget("button", WID .. "CloseButton", 0, true)
	close:AddAnchor("TOPRIGHT", win, -2, 2)
	close:SetStyle("btn_close_default")
	close:SetHandler("OnClick", function() win:Show(false) end)

	ui.title = Label(win, WID .. "Title", PAD, 14, 400, 26, 20)
	ui.version = Label(win, WID .. "Version", PAD, 42, 110, 20, 14)
	ui.realmButton = TextButton(win, WID .. "RealmButton", "", 150, 24)
	ui.realmButton:AddAnchor("TOPLEFT", win, PAD + 115, 39)
	ui.creditsButton = TextButton(win, WID .. "CreditsButton", "Credits", 110, 24)
	ui.creditsButton:AddAnchor("TOPLEFT", win, PAD + 275, 39)
	ui.marketButton = TextButton(win, WID .. "MarketButton", "Market: auto", 150, 24)
	ui.marketButton:AddAnchor("TOPRIGHT", win, -(PAD + 30), 44)

	ui.updateButton = TextButton(win, WID .. "UpdateButton", "Update", 100, 28)
	ui.updateButton:AddAnchor("TOPRIGHT", win, -(PAD + 30 + 220), 16)
	ui.scanButton = TextButton(win, WID .. "ScanButton", "Scan", 100, 28)
	ui.scanButton:AddAnchor("TOPRIGHT", win, -(PAD + 30 + 110), 16)
	ui.searchButton = TextButton(win, WID .. "SearchButton", "Search", 100, 28)
	ui.searchButton:AddAnchor("TOPRIGHT", win, -(PAD + 30), 16)
	ui.profButton = TextButton(win, WID .. "ProfButton", "", 200, 28)
	ui.profButton:AddAnchor("TOPRIGHT", win, -(PAD + 30 + 340), 16)

	ui.status = Label(win, WID .. "Status", PAD, 70, W - PAD * 2, 20, 13)

	for i, c in ipairs(COLS) do
		local l = Label(win, WID .. "Head" .. i, PAD + c.x, TABLE_TOP - 24, c.w, 20, 13)
		l:SetText(c.title)
		l.style:SetColor(0.35, 0.2, 0.05, 1)
	end
	local lh = Label(win, WID .. "HeadBuy", PAD + BUY_X, TABLE_TOP - 24, BUY_W, 20, 13)
	lh:SetText("Auction")
	lh.style:SetColor(0.35, 0.2, 0.05, 1)

	ui.rows = {}
	for i = 1, VISIBLE_ROWS do
		local y = TABLE_TOP + (i - 1) * ROW_H
		local row = { cells = {} }
		for ci, c in ipairs(COLS) do
			row.cells[c.key] = Label(win, WID .. "Cell" .. i .. "_" .. ci, PAD + c.x, y, c.w, ROW_H - 2, 13)
		end
		-- invisible button over the material cell: opens the offers panel
		local mc = COLS[3]
		row.matClick = win:CreateChildWidget("button", WID .. "MatClick" .. i, 0, true)
		row.matClick:SetExtent(mc.w, ROW_H - 2)
		row.matClick:AddAnchor("TOPLEFT", win, PAD + mc.x, y)
		row.buy = TextButton(win, WID .. "Buy" .. i, "Buy", BUY_W, ROW_H - 2)
		row.buy:AddAnchor("TOPLEFT", win, PAD + BUY_X, y)
		row.buy:Show(false)
		ui.rows[i] = row
	end

	ui.prev = TextButton(win, WID .. "Prev", "< Prev", 80, 26)
	ui.prev:AddAnchor("BOTTOMLEFT", win, PAD, -14)
	ui.next = TextButton(win, WID .. "Next", "Next >", 80, 26)
	ui.next:AddAnchor("BOTTOMLEFT", win, PAD + 92, -14)
	ui.pageLabel = Label(win, WID .. "Page", PAD + 186, H - 38, 300, 20, 13)
	ui.note = Label(win, WID .. "Note", W - PAD - 560, H - 38, 560, 20, 12, ALIGN_RIGHT)

	-- profession dropdown: a list of option buttons under the trigger, shown on click
	local DD_ROW = 26
	local list = win:CreateChildWidget("window", WID .. "ProfList", 0, true)
	list:SetExtent(200, #PROF_ORDER * DD_ROW + 8)
	list:AddAnchor("TOPLEFT", ui.profButton, "BOTTOMLEFT", 0, 2)
	local listBg = list:CreateColorDrawable(0.12, 0.09, 0.05, 0.92, "background")
	listBg:AddAnchor("TOPLEFT", list, 0, 0)
	listBg:AddAnchor("BOTTOMRIGHT", list, 0, 0)
	ui.profOptions = {}
	for i = 1, #PROF_ORDER do
		local o = TextButton(list, WID .. "ProfOpt" .. i, "", 192, DD_ROW - 2)
		o:AddAnchor("TOPLEFT", list, 4, 4 + (i - 1) * DD_ROW)
		o:Show(false)
		ui.profOptions[i] = o
	end
	list:Show(false)
	ui.profList = list

	-- offers panel: AH listings of one material with gold/labor if bought at that price
	local OF_ROWS, OF_H = 12, 20
	local panel = win:CreateChildWidget("window", WID .. "Offers", 0, true)
	panel:SetExtent(560, 58 + OF_ROWS * OF_H)
	-- same parchment as the main window, so the panel reads as a card on top of the table
	local pbg = panel:CreateDrawable("ui/common/default.dds", "main_bg", "background")
	pbg:AddAnchor("TOPLEFT", panel, -5, -5)
	pbg:AddAnchor("BOTTOMRIGHT", panel, 5, 5)
	local pclose = panel:CreateChildWidget("button", WID .. "OffClose", 0, true)
	pclose:AddAnchor("TOPRIGHT", panel, -2, 2)
	pclose:SetStyle("btn_close_default")
	pclose:SetHandler("OnClick", function() panel:Show(false) end)
	ui.offTitle = Label(panel, WID .. "OffTitle", 14, 10, 500, 20, 15)
	ui.offCols = { { x = 14, w = 30, t = "#", a = ALIGN_LEFT }, { x = 44, w = 70, t = "Qty", a = ALIGN_RIGHT },
		{ x = 124, w = 100, t = "Price/ea", a = ALIGN_RIGHT }, { x = 234, w = 100, t = "Bought total", a = ALIGN_RIGHT },
		{ x = 344, w = 200, t = "Gold/labor now (3d)", a = ALIGN_RIGHT } }
	for ci, c in ipairs(ui.offCols) do
		local h = Label(panel, WID .. "OffHead" .. ci, c.x, 36, c.w, OF_H, 12, c.a)
		h:SetText(c.t)
		h.style:SetColor(0.45, 0.28, 0.08, 1)
	end
	ui.offRows = {}
	for i = 1, OF_ROWS do
		local cells = {}
		for ci, c in ipairs(ui.offCols) do
			cells[ci] = Label(panel, WID .. "Off" .. i .. "_" .. ci, c.x, 36 + i * OF_H, c.w, OF_H, 13, c.a)
		end
		ui.offRows[i] = cells
	end
	panel:Show(false)
	ui.offers = panel
end

-- Handlers are (re)bound on every load so a soft reload swaps in the new code.
local function BindUi()
	ui.title:SetText(MA.NAME)
	ui.version:SetText("Version " .. MA.VERSION)
	ui.realmButton:SetText("Server: " .. REALM_LABEL[REALM] .. (REALM_SOURCE == "guess" and " ?" or ""))
	ui.realmButton:SetHandler("OnClick", Safe("realm", function() MA.SwitchRealm() end))
	-- normal layer: other game windows (Auction House) can come on top when clicked
	pcall(function() ui.window:SetUILayer("normal") end)
	ui.note:SetText(proficiency.ok and "Labor: your proficiency discount.  ~ = 14-day avg.  AH fee 5% deducted"
		or "Labor: -40% assumed (proficiency unknown).  ~ = 14-day avg.  AH fee 5% deducted")
	ui.profButton:SetText(ProfLabel(searchProf) .. ProfDiscountText(searchProf) .. "  v")
	local win = ui.window
	local function Scroll(delta)
		local maxOffset = math.max(0, #rowsModel - VISIBLE_ROWS)
		scrollOffset = math.max(0, math.min(maxOffset, scrollOffset + delta))
		RenderTable()
	end
	ui.prev:SetHandler("OnClick", function() Scroll(-VISIBLE_ROWS) end)
	ui.next:SetHandler("OnClick", function() Scroll(VISIBLE_ROWS) end)
	win:SetHandler("OnWheelUp", function() Scroll(-3) end)
	win:SetHandler("OnWheelDown", function() Scroll(3) end)
end

-- Material price cell: average unit price for one craft's quantity.
local function MatPriceCell(id, qty)
	local v, src, avail = BuyPrice(id, qty)
	if src == "short" then return string.format("only %d on AH", avail or 0) end
	if v == nil then return "-" end
	return (src == "avg" and "~" or "") .. Money(v)
end

local function PriceCell(id)
	local v, src = PriceOf(id)
	if v == nil then return "-" end
	return (src == "avg" and "~" or "") .. Money(v)
end

local function PerDayCell(id)
	local m = Meta(id)
	if m == nil then return "-" end
	local d = m.sold / 14
	if d >= 1000 then return string.format("%.0fk", d / 1000) end
	if d >= 10 then return string.format("%.0f", d) end
	return string.format("%.1f", d)
end

RenderTable = function()
	if ui.rows == nil then return end
	for i = 1, VISIBLE_ROWS do
		local row = ui.rows[i]
		local m = rowsModel[i + scrollOffset]
		if m == nil then
			for _, c in ipairs(COLS) do row.cells[c.key]:SetText("") end
			row.buy:Show(false)
			row.matClick:Show(false)
		else
			local r = m.recipe
			if m.first then
				row.cells.out:SetText(string.format("%d %s", r.out.qty, ItemName(r.out.id)))
				local p3 = Price3d(r.out.id)
				row.cells.outPrice:SetText(PriceCell(r.out.id) .. (p3 and ("  (" .. Money(p3) .. ")") or ""))
				row.cells.labor:SetText(tostring(Labor(r)))
				row.cells.perDay:SetText(PerDayCell(r.out.id))
				if m.liquid then row.cells.perDay.style:SetColorByKey("brown") else row.cells.perDay.style:SetColor(0.7, 0.05, 0.05, 1) end
				local gl = row.cells.gpl
				if m.gpl == nil then
					gl:SetText("no price")
					gl.style:SetColorByKey("brown")
				else
					gl:SetText(Money(m.gpl) .. (m.gpl3 and ("  (" .. Money(m.gpl3) .. ")") or ""))
					if m.gpl >= 0 then gl.style:SetColor(0.05, 0.45, 0.05, 1) else gl.style:SetColor(0.7, 0.05, 0.05, 1) end
				end
			else
				row.cells.out:SetText("")
				row.cells.outPrice:SetText("")
				row.cells.labor:SetText("")
				row.cells.gpl:SetText("")
				row.cells.perDay:SetText("")
			end
			if m.mat == nil then
				row.cells.mat:SetText("labor only")
				row.cells.matPrice:SetText("")
				row.matClick:Show(false)
				row.buy:Show(false)
			else
			local has = offers[m.mat.id] and #offers[m.mat.id] > 0
			row.cells.mat:SetText(string.format("%s%d %s", has and "+ " or "", m.mat.qty, ItemName(m.mat.id)))
			local rr, mm, rowIdx = r, m.mat, i
			row.matClick:SetHandler("OnClick", Safe("offers", function() MA.ShowOffers(rr, mm, rowIdx) end))
			row.matClick:Show(true)
			row.cells.matPrice:SetText(MatPriceCell(m.mat.id, m.mat.qty))
			local matId = m.mat.id
			row.buy:SetHandler("OnClick", Safe("buy", function() MA.OpenAuctionSearch(ItemName(matId)) end))
			row.buy:Show(true)
			end
		end
	end
	local pages = math.max(1, math.ceil(#rowsModel / VISIBLE_ROWS))
	local page = math.floor(scrollOffset / VISIBLE_ROWS) + 1
	ui.pageLabel:SetText(string.format("Rows %d-%d of %d  (page %d/%d)",
		math.min(#rowsModel, scrollOffset + 1), math.min(#rowsModel, scrollOffset + VISIBLE_ROWS), #rowsModel, page, pages))
end

local offersFor = nil -- "recipeId/matId" currently shown

function MA.ShowOffers(r, mat, rowIdx)
	local key = r.id .. "/" .. mat.id
	if ui.offers:IsVisible() and offersFor == key then
		ui.offers:Show(false)
		offersFor = nil
		return
	end
	local list = offers[mat.id]
	if list == nil or #list == 0 then
		SetStatus(ItemName(mat.id) .. ": no AH offers in memory. Press Search for this profession first.")
		return
	end
	offersFor = key
	ui.offTitle:SetText(ItemName(mat.id))
	local p3 = Price3d(r.out.id)
	local total = 0
	for i, cells in ipairs(ui.offRows) do
		local l = list[i]
		if l then
			total = total + l.stack
			local g = EvaluateWith(r, mat.id, l.unit)
			local g3 = p3 and EvaluateWith(r, mat.id, l.unit, p3) or nil
			cells[1]:SetText(tostring(i))
			cells[2]:SetText(tostring(l.stack))
			cells[3]:SetText(Money(l.unit))
			cells[4]:SetText(tostring(total))
			if g == nil then
				cells[5]:SetText("-")
				cells[5].style:SetColorByKey("brown")
			else
				cells[5]:SetText(Money(g) .. (g3 and ("  (" .. Money(g3) .. ")") or ""))
				if g >= 0 then cells[5].style:SetColor(0.05, 0.45, 0.05, 1) else cells[5].style:SetColor(0.7, 0.05, 0.05, 1) end
			end
		else
			for _, c in ipairs(cells) do c:SetText("") end
		end
	end
	if #list > #ui.offRows then
		ui.offRows[#ui.offRows][1]:SetText("...")
		ui.offRows[#ui.offRows][2]:SetText(string.format("+%d more", #list - #ui.offRows + 1))
		for c = 3, 5 do ui.offRows[#ui.offRows][c]:SetText("") end
	end
	ui.offers:RemoveAllAnchors()
	ui.offers:AddAnchor("TOPLEFT", ui.rows[rowIdx].cells.mat, "BOTTOMLEFT", -10, 2)
	ui.offers:Show(true)
	ui.offers:Raise()
end

function MA.Refresh()
	RefreshProficiency()
	BuildRows()
	RenderTable()
end

-- ---------------------------------------------------------------------------
-- Query engine: walks a list of items; per item reads up to maxPages listing pages
-- and (scan mode) the 14-day market history. Driven by an always-visible ticker.
-- ---------------------------------------------------------------------------
local run = nil        -- active job (mode "search" or "scan")
local buyPending = nil -- { name, t }
local sinceSend = SEARCH_SPACING_MS

local function Median(list)
	if #list == 0 then return nil end
	local t = {}
	for i, v in ipairs(list) do t[i] = v end
	table.sort(t)
	local n = #t
	if n % 2 == 1 then return t[(n + 1) / 2] end
	return math.floor((t[n / 2] + t[n / 2 + 1]) / 2 + 0.5)
end

local function SummarizeItem(rec)
	local units, qty, minUnit = {}, 0, nil
	for _, l in ipairs(rec.listings) do
		units[#units + 1] = l.unit
		qty = qty + l.stack
		if minUnit == nil or l.unit < minUnit then minUnit = l.unit end
	end
	rec.listings_count = #rec.listings
	rec.quantity_listed = qty
	rec.min_unit = minUnit
	rec.median_unit = Median(units)
	if minUnit then
		-- cost to buy 100 / 1000 units walking up the cheapest listings
		table.sort(rec.listings, function(a, b) return a.unit < b.unit end)
		local function costFor(n)
			local left, cost = n, 0
			for _, l in ipairs(rec.listings) do
				local take = math.min(left, l.stack)
				cost = cost + take * l.unit
				left = left - take
				if left <= 0 then return cost end
			end
			return nil
		end
		rec.cost_100 = costFor(100)
		rec.cost_1000 = costFor(1000)
	end
end

-- Scan (history only) bookkeeping: items with 14-day data are never asked again.
local HIST_DONE_PATH = SCAN_DIR .. "history_done.txt"
local HIST_NDJSON_PATH = SCAN_DIR .. "market_history.ndjson"
local histDone = {} -- item id -> os.time() of its last 14-day history (0 for lines written before v0.9.6)
-- Prices older than this are asked again by Scan.
local FRESH_DAYS = 3
local histStats = { fresh = 0, stale = 0, last = 0, oldest = nil }

-- Returns the number of items whose history is fresh (younger than FRESH_DAYS); histStats gets the rest.
local function LoadHistDone()
	histDone = {}
	local f = io.open(HIST_DONE_PATH, "r")
	if f ~= nil then
		for line in f:lines() do
			local id = tonumber(string.match(line, "^%s*(%d+)"))
			local t = tonumber(string.match(line, "\t(%d+)%s*$")) or 0
			if id and t >= (histDone[id] or -1) then histDone[id] = t end
		end
		f:close()
	end
	local now, fresh, stale, last, oldest = os.time(), 0, 0, 0, nil
	for _, t in pairs(histDone) do
		if now - t < FRESH_DAYS * 86400 then fresh = fresh + 1 else stale = stale + 1 end
		if t > last then last = t end
		if oldest == nil or t < oldest then oldest = t end
	end
	histStats = { fresh = fresh, stale = stale, last = last, oldest = oldest }
	return fresh
end

local function IsFresh(id)
	local t = histDone[id]
	return t ~= nil and os.time() - t < FRESH_DAYS * 86400
end

-- "2d ago" style age of the newest scanned price, or nil when nothing was scanned with a time stamp.
function MA.ScanAgeText()
	if (histStats.last or 0) <= 0 then return nil end
	local d = (os.time() - histStats.last) / 86400
	if d < 1 then return string.format("%dh ago", math.floor(d * 24)) end
	return string.format("%dd ago", math.floor(d))
end

local function AppendLine(path, text)
	local f = io.open(path, "a")
	if f == nil then return false end
	f:write(text, "\n")
	f:close()
	return true
end

-- Professions left out of Scan for now (user cannot verify Alchemy items yet).
local SCAN_SKIP_PROFESSIONS = { alchemy = true }

-- Scan list: every item used by a recipe of a scanned profession, except shop-bought ones (seeds, spores, saplings, young animals) and skipped ones (bundles, patches, woodlots, larders, packs, currency).
local function AllItemIds()
	local seen, list = {}, {}
	for id, it in pairs((MA_DATA and MA_DATA.items) or {}) do
		if it.shop or it.skip then seen[id] = true end
	end
	for prof, set in pairs((MA_DATA and MA_DATA.recipes) or {}) do
		if not SCAN_SKIP_PROFESSIONS[prof] or prof == searchProf then for _, r in ipairs(set) do -- a skipped profession is scanned when it is the selected one
			for _, m in ipairs(r.mats) do
				if not seen[m.id] then seen[m.id] = true; list[#list + 1] = m.id end
			end
			if not seen[r.out.id] then seen[r.out.id] = true; list[#list + 1] = r.out.id end
		end end
	end
	for id, it in pairs((MA_DATA and MA_DATA.items) or {}) do -- scan = true in data_all.lua: items no scanned recipe uses
		if it.scan and not seen[id] then seen[id] = true; list[#list + 1] = id end
	end
	table.sort(list)
	return list
end

-- One request per item. Market history is keyed by grade: Basic items answer only for grade 0,
-- Grand and higher only for their own grade (scans 24.10: a grade-0 retry never found anything).
local function HistoryGrades(grade)
	grade = tonumber(grade) or 0
	if grade <= 1 then return { 0 } end
	return { grade }
end

local function HistoryFromValues(values)
	local hist, vol, days, sum, n = {}, 0, 0, 0, 0
	for k = 1, 14 do
		local v = values[k]
		if type(v) ~= "table" then break end
		local h = {
			daily_avg = tonumber(v.dailyAvg) or 0, weekly_avg = tonumber(v.weeklyAvg) or 0,
			min = tonumber(v.minPrice) or 0, max = tonumber(v.maxPrice) or 0, volume = tonumber(v.volume) or 0,
		}
		hist[#hist + 1] = h
		vol = vol + h.volume
		if h.volume > 0 then days = days + 1 end
		if h.daily_avg > 0 then sum = sum + h.daily_avg; n = n + 1 end
	end
	return hist, vol, days, (n > 0) and math.floor(sum / n + 0.5) or nil
end

local function WriteHistoryRunFile(job)
	local counts = { traded = 0, price_only = 0, no_data = 0, no_answer = 0 }
	local done = {}
	for _, rec in ipairs(job.items) do
		if rec.status then
			counts[rec.status] = (counts[rec.status] or 0) + 1
			done[#done + 1] = rec
		end
	end
	local doc = {
		addon = MA.NAME, version = MA.VERSION, server = "ArcheRage " .. REALM_LABEL[REALM], realm = REALM, kind = "market_history_14d",
		started = job.started, finished = os.date("%Y-%m-%d %H:%M:%S"), complete = job.complete == true,
		price_unit = "copper (10000 = 1g)", skipped_known = job.skipped, queued = #job.items,
		counts = counts, periods = job.periods, items = done,
	}
	local text = MA_JSON.Encode(doc, "  ")
	local path = SCAN_DIR .. "history_" .. os.date("%Y%m%d_%H%M") .. ".json"
	local f, err = io.open(path, "w")
	if f == nil then
		Log("cannot write %s: %s", path, tostring(err))
		return false, path, counts
	end
	f:write(text)
	f:close()
	Log("history file written: %s (%d bytes, %d items)", path, string.len(text), #done)
	return true, path, counts
end

local function FinishRun(reason)
	local job = run
	if job == nil then return end
	run = nil
	ui.searchButton:SetText("Search")
	ui.scanButton:SetText("Scan")
	if ui.creditsButton then ui.creditsButton:SetText("Credits") end
	if job.mode == "credits" then
		if MA.CreditsFinished then MA.CreditsFinished(job, reason) end
	elseif job.mode == "value" then
		if MA.ValueFinished then MA.ValueFinished(job, reason) end
	elseif job.mode == "scan" then
		job.complete = (reason == "ok")
		local ok, path, c = WriteHistoryRunFile(job)
		local total = #AllItemIds()
		local known = LoadHistDone()
		Log("scan finished (%s): traded=%d price_only=%d no_data=%d no_answer=%d, known %d/%d",
			reason, c.traded, c.price_only, c.no_data, c.no_answer, known, total)
		SetStatus(string.format("Scan %s: %d traded, %d no trades, %d no answer. Fresh %d/%d items.%s",
			reason == "ok" and "done" or reason, c.traded + c.price_only, c.no_data, c.no_answer, known, total,
			ok and "" or " File write FAILED"))
		Chat(string.format("scan %s: %d traded, %d without trades; fresh %d/%d", reason == "ok" and "done" or "stopped",
			c.traded + c.price_only, c.no_data, known, total))
		if reason == "ok" then job.chainCredits = true end -- a finished Scan always goes on with the credits prices
	else
		local found, none = 0, 0
		for _, rec in ipairs(job.items) do
			if rec.min_unit then found = found + 1 else none = none + 1 end
		end
		Log("search finished (%s): %d with listings, %d without, of %d", reason, found, none, #job.items)
		SetStatus(string.format("Search %s: %d prices found, %d items without listings.", reason == "ok" and "done" or reason, found, none))
		Chat(string.format("search done: %d/%d prices", found, #job.items))
		SavePrices()
	end
	MA.Refresh()
	if job.chainCredits and MA.StartCredits then
		Chat("scan done: now the credits prices")
		MA.StartCredits()
	end
end

local function StartRun(mode)
	if run then
		FinishRun("stopped by user")
		return
	end
	local items, skipped = {}, 0
	if mode == "scan" then
		LoadHistDone()
		for _, id in ipairs(AllItemIds()) do
			if IsFresh(id) then
				skipped = skipped + 1
			else
				local d = ItemData(id) or {}
				items[#items + 1] = { id = id, name = ItemName(id), grade = d.grade or 0 }
			end
		end
		if #items == 0 then
			SetStatus(string.format("Scan: all %d items have prices younger than %d days. Checking credits only.", skipped, FRESH_DAYS))
			if MA.StartCredits then MA.StartCredits() end -- the credits prices are checked on every Scan
			return
		end
	elseif mode == "credits" then
		items = MA.CreditItems and MA.CreditItems() or {}
	else
		for _, id in ipairs(ItemsOfRecipes(RecipeSet())) do
			local d = ItemData(id) or {}
			if not d.shop then -- NPC-shop inputs are not on the AH
				items[#items + 1] = { id = id, name = ItemName(id), grade = d.grade or 1, listings = {}, pages_read = 0 }
			end
		end
	end
	run = {
		mode = mode, items = items, skipped = skipped, i = 1, page = 1,
		stage = (mode == "scan") and "history" or "list", maxPages = SEARCH_MAX_PAGES,
		phase = "settle", t = 0, attempts = 0, eventSeen = false, seenArticles = {},
		started = os.date("%Y-%m-%d %H:%M:%S"), periods = nil,
	}
	-- Search and Scan query the AH API directly and do not need the AH window (only Buy opens it).
	Log("=== %s start: %d items (skipped %d known)", mode, #items, skipped)
	run.settle = 0
	if mode == "scan" then ui.scanButton:SetText("Stop")
	elseif mode == "credits" then ui.creditsButton:SetText("Stop")
	else ui.searchButton:SetText("Stop") end
end

local function NextItem()
	local rec = run.items[run.i]
	if rec and run.mode == "credits" and run.stage == "list" then
		SummarizeItem(rec)
		Log("CREDITS %s -> #%s %s: %d listings, min %s", rec.name, tostring(rec.id), tostring(rec.fullName),
			rec.listings_count or 0, Money(rec.min_unit))
		if rec.id then -- same item, now its 14-day history
			rec.grade = MA.CreditGrade and MA.CreditGrade(rec) or 0
			run.stage, run.phase, run.t = "history", "send", 0
			run.asrGrades, run.asrIdx, run.asrValues, run.asrName = nil, 1, nil, nil
			if MA.CreditsProgress then MA.CreditsProgress() end
			return
		end
	elseif rec and run.mode == "credits" then
		Log("CREDITS HIST %s (#%d): %s, vol14 %s, avg %s", rec.name, rec.id, tostring(rec.status),
			tostring(rec.volume_14d), Money(rec.avg_price_14d))
	elseif rec and run.mode == "search" then
		SummarizeItem(rec)
		offers[rec.id] = rec.listings -- sorted by unit price when any exist
		if rec.min_unit then
			prices[rec.id] = { unit = rec.min_unit, stack = rec.listings[1] and rec.listings[1].stack or 0, when = os.date("%H:%M") }
		else
			prices[rec.id] = nil
		end
		Log("%s %s (#%d): %d listings on %d pages, min %s, median %s, qty %d", rec.min_unit and "ITEM" or "NONE",
			rec.name, rec.id, rec.listings_count, rec.pages_read, Money(rec.min_unit), Money(rec.median_unit), rec.quantity_listed or 0)
	elseif rec then
		Log("HIST %s (#%d) %s: grade %s, vol14 %s, days %s, avg %s", rec.name, rec.id, tostring(rec.status),
			tostring(rec.history_grade), tostring(rec.volume_14d), tostring(rec.days_traded), Money(rec.avg_price_14d))
		if rec.status == "traded" or rec.status == "price_only" then
			histDone[rec.id] = os.time()
			-- fresh prices go into the in-memory market data at once (the .lua file is rebuilt offline)
			if type(rec.history) == "table" and MA_META then
				local vol, vw, v3, w3, last = 0, 0, 0, 0, nil
				for k, h in ipairs(rec.history) do
					local v, a = tonumber(h.volume) or 0, tonumber(h.daily_avg) or 0
					vol, vw = vol + v, vw + a * v
					if k > #rec.history - 3 then v3, w3 = v3 + v, w3 + a * v end
					if a > 0 then last = a end
				end
				if vol > 0 then
					MA_META[rec.id] = { sold = vol, price = math.floor(vw / vol + 0.5), days = rec.days_traded or 0,
						p3 = v3 > 0 and math.floor(w3 / v3 + 0.5) or last, sold3 = v3 }
				end
			end
			AppendLine(HIST_DONE_PATH, tostring(rec.id) .. "\t" .. rec.name .. "\t" .. tostring(os.time()))
		end
		AppendLine(HIST_NDJSON_PATH, MA_JSON.Encode({
			id = rec.id, name = rec.name, grade = rec.history_grade, status = rec.status, at = os.date("%Y-%m-%d %H:%M"),
			volume_14d = rec.volume_14d, days_traded = rec.days_traded, avg_price_14d = rec.avg_price_14d, history = rec.history,
		}))
	end
	run.i = run.i + 1
	run.page, run.phase, run.t = 1, "send", 0
	run.stage = (run.mode == "search" or run.mode == "credits") and "list" or "history" -- scan and value ask market history
	if run.mode == "credits" and MA.CreditsProgress then MA.CreditsProgress() end
	run.seenArticles = {}
	run.asrGrades, run.asrIdx, run.asrValues, run.asrName = nil, 1, nil, nil
	if run.mode == "search" then MA.Refresh() end
end

local function AfterListings()
	NextItem()
end

local function StepRun(dt)
	run.t = run.t + dt
	if run.phase == "settle" then
		if run.t < run.settle then return end
		run.phase, run.t = "send", 0
	end
	local rec = run.items[run.i]
	if rec == nil then
		FinishRun("ok")
		return
	end

	if run.phase == "send" then
		if sinceSend < SEARCH_SPACING_MS then return end
		sinceSend = 0
		run.eventSeen, run.attempts, run.t = false, 0, 0
		if run.stage == "list" then
			SetStatus(string.format("%s %d/%d: %s (page %d)", run.mode == "credits" and "Credits" or "Search", run.i, #run.items, rec.name, run.page))
			if SendSearch(rec.name, run.page, false) then run.phase = "wait" else AfterListings() end
		else
			run.asrGrades = run.asrGrades or HistoryGrades(rec.grade)
			run.asrIdx = run.asrIdx or 1
			local grade = run.asrGrades[run.asrIdx]
			if run.mode == "value" then
				if MA.ValueStatus then MA.ValueStatus(string.format("Market history %d/%d: %s", run.i, #run.items, rec.name)) end
			elseif run.mode == "credits" then
				SetStatus(string.format("Credits %d/%d: %s, 14-day history", run.i, #run.items, rec.name))
			else
				SetStatus(string.format("Scan %d/%d (+%d known): %s, grade %d", run.i, #run.items, run.skipped, rec.name, grade))
			end
			run.asrValues, run.asrName = nil, nil
			if AskHistory(rec.id, grade) then
				run.phase = "wait"
			else
				rec.status = "no_answer"
				NextItem()
			end
		end
		return
	end

	if run.phase ~= "wait" then return end

	if run.stage == "history" then
		local grade = run.asrGrades[run.asrIdx]
		local answered = run.asrValues ~= nil
		local hist, vol, days, avg
		if answered then hist, vol, days, avg = HistoryFromValues(run.asrValues) end
		if answered and (vol > 0 or avg) then
			if run.asrName and run.asrName ~= rec.name then
				Log("  history name differs: asked '%s', answer '%s'", rec.name, tostring(run.asrName))
			end
			rec.history, rec.history_grade = hist, grade
			rec.volume_14d, rec.days_traded, rec.avg_price_14d = vol, days, avg
			rec.status = (vol > 0) and "traded" or "price_only"
			if run.periods == nil then
				local okP, periods = pcall(function() return X2Auction:GetMarkerPricePeriod() end)
				if okP and type(periods) == "table" then
					run.periods = {}
					for k, pp in ipairs(periods) do
						run.periods[k] = { month = tonumber(pp.month), day = tonumber(pp.day), year = tonumber(pp.year) }
					end
				end
			end
			NextItem()
		elseif answered or run.t >= ASR_TIMEOUT_MS then
			if run.asrIdx < #run.asrGrades then
				run.asrIdx = run.asrIdx + 1 -- try the next grade
				run.phase, run.t = "send", 0
			else
				rec.status = answered and "no_data" or "no_answer"
				rec.history_grade, rec.volume_14d, rec.days_traded = grade, 0, 0
				NextItem()
			end
		end
		return
	end

	-- listing page (Search)
	local due = FIRST_READ_MS + run.attempts * RETRY_READ_MS
	if run.t < due then return end
	run.attempts = run.attempts + 1
	local status, rows, count = ReadPage(rec.id, rec.name, run.page, rec.prefix)
	local timedOut = run.t >= SEARCH_TIMEOUT_MS

	if status == "ok" then
		-- page 2+ can still hold the previous page for a moment: require new article ids
		local fresh = 0
		for _, l in ipairs(rows) do
			if not run.seenArticles[l.article] then
				run.seenArticles[l.article] = true
				l.page = run.page
				rec.listings[#rec.listings + 1] = l
				fresh = fresh + 1
			end
		end
		if fresh == 0 and not timedOut and run.page > 1 then return end
		if rec.id == nil and rows[1] and rows[1].itemType then -- credits mode learns the item id from the AH
			rec.id, rec.fullName = rows[1].itemType, rows[1].name
		end
		rec.pages_read = run.page
		Log("  page %d: rows=%d matching=%d new=%d", run.page, count, #rows, fresh)
		if count >= PAGE_SIZE and fresh > 0 and run.page < run.maxPages then
			run.page = run.page + 1
			run.phase, run.t = "send", 0
		else
			AfterListings()
		end
		return
	end

	local settled = run.eventSeen and run.attempts >= 2
	if status == "nomatch" and (settled or timedOut) and count >= PAGE_SIZE and run.page < run.maxPages then
		Log("  page %d: %d rows of other items, next page", run.page, count)
		run.page = run.page + 1
		run.phase, run.t = "send", 0
	elseif (status == "empty" or status == "nomatch") and (settled or timedOut) then
		Log("  page %d: %s (event=%s, %dms)", run.page, status, tostring(run.eventSeen), run.t)
		AfterListings()
	elseif timedOut then
		Log("  page %d: gave up, last status %s", run.page, status)
		AfterListings()
	end
end

function MA.StartSearch() StartRun("search") end
function MA.StartScan() StartRun("scan") end
function MA.StartCredits() StartRun("credits") end

function MA.OpenAuctionSearch(name)
	if run then
		SetStatus("Wait until the " .. run.mode .. " finishes (or press Stop).")
		return
	end
	local vis = AuctionVisible()
	Log("buy: '%s' auction visible=%s", name, tostring(vis))
	if vis ~= true then
		OpenAuction()
		buyPending = { name = name, t = 0 }
		SetStatus("Opening the Auction House for " .. name .. "...")
	else
		SendSearch(name, 1, false)
		SetStatus("Auction search: " .. name)
	end
end

local ticker = P.ticker
if ticker == nil then
	ticker = CreateEmptyWindow("maTicker", "UIParent")
	ticker:SetExtent(1, 1)
	ticker:AddAnchor("TOPLEFT", "UIParent", -20, -20)
	ticker:Show(true)
	P.ticker = ticker
end
local SoftReload -- forward
local reloadQueued = false
ticker:SetHandler("OnUpdate", Safe("tick", function(_, dt)
	dt = tonumber(dt) or 0
	sinceSend = sinceSend + dt
	if reloadQueued then reloadQueued = false; SoftReload(); return end
	if run then StepRun(dt) end
	if MA.StorageTick then MA.StorageTick(dt) end
	if MA.PurseTick then MA.PurseTick(dt) end
	if MA.TripTick then MA.TripTick(dt) end
	if buyPending then
		buyPending.t = buyPending.t + dt
		if buyPending.t >= AH_OPEN_SETTLE_MS then
			local name = buyPending.name
			buyPending = nil
			SendSearch(name, 1, false)
			SetStatus("Auction search: " .. name)
		end
	end
end))

-- Native-style event registration (RegisterEvent + OnEvent), as x2ui/auction does.
local loggedAsrShape = false
ticker:SetHandler("OnEvent", function(_, event, ...)
	if event == "AUCTION_ITEM_SEARCHED" then
		if run and run.phase == "wait" and run.stage == "list" then run.eventSeen = true end
	elseif string.find(event, "INGAME_SHOP", 1, true) or event == "RELOAD_CASH" then
		if MA.ShopEvent then MA.ShopEvent(event, ...) end
	elseif string.find(event, "CRAFT_ORDER", 1, true) then
		if MA.OrderEvent then MA.OrderEvent(event, ...) end
	elseif event == "MAIL_INBOX_UPDATE" or event == "MAIL_INBOX_MONEY_TAKEN" or event == "AUCTION_BOUGHT_BY_SOMEONE" or event == "PLAYER_MONEY" or event == "AUCTION_ITEM_PUT_UP" or event == "AUCTION_BOUGHT" then
		-- PLAYER_MONEY's 1st value is the change in copper: a running total for purses.lua / trip.lua
		if event == "PLAYER_MONEY" then P.moneyIn = (P.moneyIn or 0) + (tonumber((...)) or 0) end
		if MA.SaleEvent then MA.SaleEvent(event, ...) end
	elseif event == "DIAGONAL_ASR" then
		local itemName, itemGrade, askUi, values = ...
		if not loggedAsrShape then
			loggedAsrShape = true
			Log("  DIAGONAL_ASR shape: name=%s grade=%s ui=%s values=%s", tostring(itemName), tostring(itemGrade), tostring(askUi), Describe(values))
		end
		if run and run.stage == "history" and run.phase == "wait" and type(values) == "table" and run.asrValues == nil then
			run.asrValues, run.asrName = values, itemName
		end
	end
end)
-- ---------------------------------------------------------------------------
-- Craft order board (Crafting Request Board), step 1: discovery. The client API of the board is not
-- documented, so this version logs what the client offers: X2Craft methods, globals that mention
-- craft orders, and the payload of every board event. Read-only: only Get*/Is*/Count* getters are called.
-- ---------------------------------------------------------------------------
local ORDER_EVENTS = { "OPEN_CRAFT_ORDER_BOARD", "CRAFT_ORDER_ENTRY_SEARCHED", "UPDATE_CRAFT_ORDER_SKILL",
	"CLOSE_CRAFT_ORDER", "PROCESS_CRAFT_ORDER", "COMPLETE_CRAFT_ORDER" }

local function Keys(obj)
	local names, seen = {}, {}
	local function add(t)
		if type(t) ~= "table" then return end
		for k in pairs(t) do
			if type(k) == "string" and not seen[k] then seen[k] = true; names[#names + 1] = k end
		end
	end
	pcall(function() add(obj) end)
	pcall(function()
		local mt = getmetatable(obj)
		if mt then add(mt); if type(mt.__index) == "table" then add(mt.__index) end end
	end)
	table.sort(names)
	return names
end

local function DescribeDeep(v, depth)
	depth = depth or 0
	if type(v) ~= "table" then return tostring(v) end
	if depth > 3 then return "{...}" end
	local parts = {}
	for k, x in pairs(v) do
		parts[#parts + 1] = tostring(k) .. "=" .. DescribeDeep(x, depth + 1)
		if #parts >= 30 then parts[#parts + 1] = "..."; break end
	end
	table.sort(parts)
	return "{" .. table.concat(parts, ", ") .. "}"
end

local function OrderGetters()
	local list = {}
	for _, name in ipairs(Keys(X2Craft)) do
		if string.find(string.lower(name), "order", 1, true) and
			(string.find(name, "^Get") or string.find(name, "^Is") or string.find(name, "Count")) then
			list[#list + 1] = name
		end
	end
	return list
end

local function ProbeOrderGetters(tag)
	for _, name in ipairs(OrderGetters()) do
		local ok, a, b, c = pcall(function() return X2Craft[name](X2Craft) end)
		Log("  [%s] X2Craft:%s() ok=%s -> %s | %s | %s", tag, name, tostring(ok), DescribeDeep(a), DescribeDeep(b), DescribeDeep(c))
	end
end

function MA.OrderEvent(event, ...)
	local args = { ... }
	local parts = {}
	for i = 1, select("#", ...) do parts[#parts + 1] = i .. ": " .. DescribeDeep(args[i]) end
	if event == "CRAFT_ORDER_ENTRY_SEARCHED" then
		Log("ORDER page %s, total %s", tostring(args[3]), tostring(args[2]))
	else
		Log("ORDER EVENT %s (%d args) %s", event, select("#", ...), table.concat(parts, " || "))
	end
	if event == "CRAFT_ORDER_ENTRY_SEARCHED" and MA.OrdersCollect then MA.OrdersCollect(args[1], args[2], args[3]) end
	if not P.boardProbed and (event == "OPEN_CRAFT_ORDER_BOARD" or event == "CRAFT_ORDER_ENTRY_SEARCHED") then
		P.boardProbed = true
		-- can the board's own window (and its page buttons) be reached? logged once per session
		local okC, content = pcall(function() return ADDON:GetContent(UIC_CRAFT_ORDER) end)
		Log("board content: ok=%s type=%s keys=%s", tostring(okC), type(content), table.concat(Keys(content), ", "))
		local okV, x, y, w, h, vis = pcall(function() return ADDON:GetContentMainScriptPosVis(UIC_CRAFT_ORDER) end)
		Log("board pos: ok=%s %s %s %s %s visible=%s", tostring(okV), tostring(x), tostring(y), tostring(w), tostring(h), tostring(vis))
	end
end

do
	local craftKeys = Keys(X2Craft)
	Log("X2Craft: %d keys: %s", #craftKeys, table.concat(craftKeys, ", "))
	local hits = {}
	pcall(function()
		for k, v in pairs(_G) do
			if type(k) == "string" and (string.find(k, "ORDER", 1, true) or string.find(k, "Order", 1, true)) then
				hits[#hits + 1] = k .. "=" .. tostring(v)
			end
		end
	end)
	table.sort(hits)
	Log("globals mentioning order: %s", table.concat(hits, ", "))
	if not P.orderEventsRegistered then
		for _, ev in ipairs(ORDER_EVENTS) do
			local ok = pcall(function() ticker:RegisterEvent(ev) end)
			Log("RegisterEvent(%s) ok=%s", ev, tostring(ok))
		end
		P.orderEventsRegistered = true
	end
end

-- ---------------------------------------------------------------------------
-- Credits shop (in-game shop, X2InGameShop), step 1: discovery. Logs what the client offers:
-- X2InGameShop methods, the result of its Get* getters, and the payload of the shop events.
-- Read-only: only Get*/Is*/Count* functions are called, nothing is bought.
-- ---------------------------------------------------------------------------
local SHOP_EVENTS = { "UPDATE_INGAME_SHOP", "UPDATE_INGAME_SHOP_VIEW", "RELOAD_CASH" }
local shopProbeCount = 0

local function ProbeShopGetters(tag)
	for _, name in ipairs(Keys(X2InGameShop)) do
		if string.find(name, "^Get") or string.find(name, "^Is") or string.find(name, "Count") then
			local ok, a, b, c = pcall(function() return X2InGameShop[name](X2InGameShop) end)
			Log("  [%s] X2InGameShop:%s() ok=%s -> %s | %s | %s", tag, name, tostring(ok),
				string.sub(DescribeDeep(a), 1, 3000), string.sub(DescribeDeep(b), 1, 500), string.sub(DescribeDeep(c), 1, 300))
		end
	end
end

-- X2InGameShop is not enumerable, so method names are guessed: indexing only tells whether a function exists.
local SHOP_VERBS = { "Get", "Request", "Is", "Has", "Count" }
local SHOP_NOUNS = { "Goods", "GoodsList", "GoodsInfo", "GoodsCount", "GoodsData", "CurrentGoods", "CurrentGoodsList",
	"CurGoods", "CurGoodsList", "SelectedGoods", "SelectedGoodsInfo", "ShopGoods", "ShopGoodsList", "GoodsByIndex",
	"GoodsInfoByIndex", "Item", "Items", "ItemList", "ItemInfo", "Product", "Products", "ProductList", "ProductInfo",
	"MainTab", "SubTab", "MainTabList", "SubTabList", "MainTabInfo", "SubTabInfo", "MainTabCount", "SubTabCount",
	"Tab", "TabList", "TabInfo", "Category", "CategoryList", "CurMainTab", "CurSubTab", "SelectedMainTab",
	"SelectedSubTab", "ExchangeRatio", "ExchangeRate", "Money", "Cash", "AAPoint", "Point", "Credit", "Credits",
	"Page", "CurPage", "CurrentPage", "MaxPage", "TotalPage", "PageCount", "GoodsPerPage", "Count", "List",
	"Info", "ShopInfo", "PriceInfo", "Price", "SaleInfo", "Discount", "BuyInfo", "CartList", "Cart" }
local shopFns = P.shopFns

local function FindShopFunctions()
	if shopFns then return shopFns end
	shopFns = {}
	local okT = pcall(function() return X2InGameShop ~= nil end)
	Log("X2InGameShop type=%s", okT and type(X2InGameShop) or "error")
	for _, v in ipairs(SHOP_VERBS) do
		for _, n in ipairs(SHOP_NOUNS) do
			local name = (v == "Count") and (n .. "Count") or (v .. n)
			local ok, f = pcall(function() return X2InGameShop[name] end)
			if ok and f ~= nil then shopFns[#shopFns + 1] = name end
		end
	end
	P.shopFns = shopFns
	Log("X2InGameShop functions found: %s", table.concat(shopFns, ", "))
	return shopFns
end

local shopCalled = {}
local function CallShopGetters(tag, page)
	for _, name in ipairs(FindShopFunctions()) do
		if string.find(name, "^Get") or string.find(name, "^Is") or string.find(name, "^Has") or string.find(name, "Count$") then
			for _, args in ipairs({ {}, { 1 }, { page or 1, 1 } }) do
				local key = name .. "#" .. #args
				if not shopCalled[key] or name:find("Goods") then
					shopCalled[key] = true
					local ok, a, b = pcall(function() return X2InGameShop[name](X2InGameShop, (unpack or table.unpack)(args)) end)
					Log("  [%s] X2InGameShop:%s(%s) ok=%s -> %s | %s", tag, name, table.concat(args, ","), tostring(ok),
						string.sub(DescribeDeep(a), 1, 3000), string.sub(DescribeDeep(b), 1, 300))
				end
			end
		end
	end
end

function MA.ShopEvent(event, ...)
	shopProbeCount = shopProbeCount + 1
	local a1, a2 = ...
	if event == "UPDATE_INGAME_SHOP" and (a1 == "goods" or a1 == "exchange_ratio" or a1 == "money") and shopProbeCount <= 12 then
		CallShopGetters(tostring(a1), tonumber(a2))
	end
	if shopProbeCount > 60 then return end -- keep the log readable
	local args = { ... }
	local parts = {}
	for i = 1, select("#", ...) do parts[#parts + 1] = i .. ": " .. string.sub(DescribeDeep(args[i]), 1, 4000) end
	Log("SHOP EVENT %s (%d args) %s", event, select("#", ...), table.concat(parts, " || "))
end

do
	local shopKeys = Keys(X2InGameShop)
	Log("X2InGameShop: %d keys: %s", #shopKeys, table.concat(shopKeys, ", "))
	if not P.shopEventsRegistered then
		for _, ev in ipairs(SHOP_EVENTS) do
			local ok = pcall(function() ticker:RegisterEvent(ev) end)
			Log("RegisterEvent(%s) ok=%s", ev, tostring(ok))
		end
		P.shopEventsRegistered = true
	end
	ProbeShopGetters("boot")
end

local evOk1, evOk2 = P.evOk1, P.evOk2
if not IS_RELOAD then
	evOk1 = pcall(function() ticker:RegisterEvent("AUCTION_ITEM_SEARCHED") end)
	evOk2 = pcall(function() ticker:RegisterEvent("DIAGONAL_ASR") end)
	P.evOk1, P.evOk2 = evOk1, evOk2
end

-- ---------------------------------------------------------------------------
-- My auction sales, step 1: discovery. Sale notices ("Successful Auction Notice") hold the item, the count and the
-- trade price; this version only logs what the client gives when a mail is opened or money arrives, so the next
-- version can read them reliably. Read-only: nothing is taken or deleted.
-- ---------------------------------------------------------------------------
local function MailCall(name, ...)
	local args = { ... }
	local ok, a, b, c, d = pcall(function() return X2Mail[name](X2Mail, (unpack or table.unpack)(args)) end)
	if not ok then return "ERR " .. tostring(a) end
	return DescribeDeep(a) .. (b ~= nil and (" | " .. DescribeDeep(b)) or "") .. (c ~= nil and (" | " .. DescribeDeep(c)) or "") .. (d ~= nil and (" | " .. DescribeDeep(d)) or "")
end
local mailListed = false
local function DumpKeys(tag, obj)
	local ks = Keys(obj)
	Log("KEYS %s (%d): %s", tag, #ks, table.concat(ks, " "))
end
if not P.saleKeys then
	P.saleKeys = true
	DumpKeys("X2Mail", X2Mail); DumpKeys("X2Auction", X2Auction)
	local g = {}
	for k, v in pairs(_G) do if type(k) == "string" and (string.find(string.lower(k), "mail", 1, true) or string.find(k, "^X2")) then g[#g + 1] = k .. ":" .. type(v) end end
	table.sort(g); Log("GLOBALS mail/X2: %s", table.concat(g, " "))
end
MA.SaleEvent = Safe("SaleEvent", function(event, ...)
	local args = { ... }
	local shown = {}
	for i = 1, select("#", ...) do shown[#shown + 1] = DescribeDeep(args[i]) end
	Log("SALE-EVENT %s (%s)", event, table.concat(shown, ", "))
	if event ~= "MAIL_INBOX_UPDATE" and event ~= "MAIL_INBOX_MONEY_TAKEN" then return end
	Log("  mail type=%s body?=%s money=%s", MailCall("GetCurrentMailType"), MailCall("IsExistCurrentMailBody"), MailCall("GetCurrentMailMoneyStr"))
	Log("  body=%s", MailCall("GetCurrentMailBody"))
	Log("  items=%s first=%s", MailCall("GetCurrentMailAttachedItemCount"), MailCall("GetCurrentMailItem", 1))
	if not mailListed then
		mailListed = true
		local n = tonumber((MailCall("GetReceivedMailCount"))) or 0
		Log("  inbox count=%s", tostring(n))
		for i = 0, math.min(n, 8) do Log("  title[%d]=%s", i, MailCall("GetReceivedMailTitleInfo", i)) end
		Chat("Mail: inbox listed in debug.log (sales test)")
	end
end)
if P.saleEv ~= 2 then
	for _, ev in ipairs({ "MAIL_INBOX_UPDATE", "MAIL_INBOX_MONEY_TAKEN", "AUCTION_BOUGHT_BY_SOMEONE", "PLAYER_MONEY", "AUCTION_ITEM_PUT_UP", "AUCTION_BOUGHT" }) do
		local ok = pcall(function() ticker:RegisterEvent(ev) end)
		Log("RegisterEvent(%s) ok=%s", ev, tostring(ok))
	end
	P.saleEv = 2
end

-- ---------------------------------------------------------------------------
-- Storage value: a "Value" button on an open chest (coffer), the warehouse (bank) and the bag.
-- Prices: 3-day volume-weighted market price (market_meta.lua); items without metadata get their
-- 14-day history requested on the spot (same AskMarketPrice as Scan).
-- ---------------------------------------------------------------------------
local GRADE_BY_NAME = { Basic = 1, Grand = 2, Rare = 3, Arcane = 4, Heroic = 5, Unique = 6, Celestial = 7,
	Divine = 8, Epic = 9, Legendary = 10, Mythic = 11, Eternal = 12 }
local valueCache = P.valueCache or {} -- [id] = { p3 =, p14 =, sold = } from on-the-spot history answers
P.valueCache = valueCache

local STORAGES = {
	{ key = "coffer", title = "Chest", uic = function() return UIC_COFFER end, api = function() return X2Coffer end },
	{ key = "bank", title = "Warehouse", uic = function() return UIC_BANK end, api = function() return X2Bank end },
	{ key = "bag", title = "Inventory", uic = function() return UIC_BAG end, api = function() return X2Bag end, bag = true },
}

local function ContentPos(uic)
	if uic == nil then return nil end
	local ok, x, y, w, h, vis = pcall(function() return ADDON:GetContentMainScriptPosVis(uic) end)
	if ok and vis == true then return x, y, w, h end
	return nil
end

-- X2Bag:GetBagItemInfo(bagId, slot); another addon (autostore) may have replaced it with a Lua
-- wrapper that takes only (slot). A Lua function can be string.dump'ed, a native one cannot.
local function BagInfo(st, api, slot)
	if st.bag then
		if pcall(string.dump, api.GetBagItemInfo) then return api:GetBagItemInfo(slot) end
		return api:GetBagItemInfo(1, slot)
	end
	return api:GetBagItemInfo(slot)
end
-- helpers for purses.lua (the purse log)
MA.H = { SCAN_DIR = SCAN_DIR, ADDON_DIR = ADDON_DIR, REALM = REALM, Log = Log, Chat = Chat, Describe = Describe, BagInfo = BagInfo, Safe = Safe, P = P }

local loggedBagShape = false
local function ReadStorage(st, quiet)
	local api = st.api()
	if api == nil then return nil, "storage API not available" end
	local okCap, cap = pcall(function() return api:Capacity() end)
	if not okCap or type(cap) ~= "number" then return nil, "Capacity() failed: " .. tostring(cap) end
	local byId, order = {}, {}
	for slot = 1, cap do
		local ok, info = pcall(BagInfo, st, api, slot)
		if ok and type(info) == "table" then
			if not loggedBagShape then
				loggedBagShape = true
				Log("  %s slot shape: %s", st.key, Describe(info))
			end
			local id = tonumber(rawget(info, "itemType"))
			if id then
				local qty = tonumber(rawget(info, "stack")) or tonumber(rawget(info, "stackCount")) or 1
				local e = byId[id]
				if e == nil then
					local g = rawget(info, "grade")
					local grade = tonumber(g) or GRADE_BY_NAME[tostring(g)] or (ItemData(id) or {}).grade or 1
					e = { id = id, name = tostring(rawget(info, "name") or ItemName(id)), qty = 0, grade = grade }
					byId[id] = e
					order[#order + 1] = e
				end
				e.qty = e.qty + qty
			end
		end
	end
	if not quiet then Log("%s: capacity %d, %d different items", st.key, cap, #order) end
	return order
end

local function HistoryPrices(hist)
	local vol, vw = 0, 0
	for _, h in ipairs(hist) do
		vol = vol + (h.volume or 0)
		vw = vw + (h.daily_avg or 0) * (h.volume or 0)
	end
	local v3, w3, carried = 0, 0, nil
	for k = math.max(1, #hist - 2), #hist do
		local h = hist[k]
		v3 = v3 + (h.volume or 0)
		w3 = w3 + (h.daily_avg or 0) * (h.volume or 0)
	end
	for _, h in ipairs(hist) do if (h.daily_avg or 0) > 0 then carried = h.daily_avg end end
	local p3 = (v3 > 0) and (w3 / v3) or carried
	return p3, (vol > 0) and (vw / vol) or nil, vol
end

-- price per unit (3-day), units sold in 14 days; nil when the item has no market
local function MarketValue(id)
	local m = Meta(id)
	if m then return (m.p3 and m.p3 > 0) and m.p3 or m.price, m.sold end
	local c = valueCache[id]
	if c then return c.p3, c.sold end
	return nil
end

-- ---- value window
local VLAYOUT = 1
local vui = P.vui or {}
if vui.window ~= nil and P.vlayout ~= VLAYOUT then pcall(function() vui.window:Show(false) end); vui = {} end
P.vui, P.vlayout = vui, VLAYOUT
local VID = "maV" .. VLAYOUT
local VW, VROWS, VROW_H = 640, 15, 22
local VCOLS = {
	{ key = "name", t = "Item", x = 0, w = 250, a = ALIGN_LEFT },
	{ key = "qty", t = "Qty", x = 255, w = 70, a = ALIGN_RIGHT },
	{ key = "price", t = "Price/ea (3d)", x = 330, w = 110, a = ALIGN_RIGHT },
	{ key = "total", t = "Total", x = 445, w = 110, a = ALIGN_RIGHT },
	{ key = "perDay", t = "Sold/day", x = 560, w = 70, a = ALIGN_RIGHT },
}
local valueRows, valueOffset, valueCtx = {}, 0, nil

local function CreateValueUi()
	if vui.window ~= nil then return end
	local H2 = 110 + VROWS * VROW_H + 40
	local win = CreateEmptyWindow(VID .. "Window", "UIParent")
	win:SetExtent(VW + PAD * 2, H2)
	win:AddAnchor("CENTER", "UIParent", 0, 0)
	win:SetCloseOnEscape(true)
	win:Clickable(true)
	win:EnableDrag(true)
	win:SetHandler("OnDragStart", function(self) self:StartMoving(); return true end)
	win:SetHandler("OnDragStop", function(self) self:StopMovingOrSizing() end)
	local bg = win:CreateDrawable("ui/common/default.dds", "main_bg", "background")
	bg:AddAnchor("TOPLEFT", win, -5, -5)
	bg:AddAnchor("BOTTOMRIGHT", win, 5, 5)
	local close = win:CreateChildWidget("button", VID .. "Close", 0, true)
	close:AddAnchor("TOPRIGHT", win, -2, 2)
	close:SetStyle("btn_close_default")
	close:SetHandler("OnClick", function() win:Show(false) end)
	vui.window = win
	vui.title = Label(win, VID .. "Title", PAD, 14, VW - 40, 26, 20)
	vui.total = Label(win, VID .. "Total", PAD, 44, VW, 22, 16)
	vui.status = Label(win, VID .. "Status", PAD, 68, VW, 20, 12)
	for ci, c in ipairs(VCOLS) do
		local h = Label(win, VID .. "Head" .. ci, PAD + c.x, 90, c.w, 20, 12, c.a)
		h:SetText(c.t)
		h.style:SetColor(0.45, 0.28, 0.08, 1)
	end
	vui.rows = {}
	for i = 1, VROWS do
		local cells = {}
		for ci, c in ipairs(VCOLS) do
			cells[c.key] = Label(win, VID .. "Cell" .. i .. "_" .. ci, PAD + c.x, 90 + i * VROW_H, c.w, VROW_H, 13, c.a)
		end
		vui.rows[i] = cells
	end
	vui.prev = TextButton(win, VID .. "Prev", "< Prev", 80, 26)
	vui.prev:AddAnchor("BOTTOMLEFT", win, PAD, -12)
	vui.next = TextButton(win, VID .. "Next", "Next >", 80, 26)
	vui.next:AddAnchor("BOTTOMLEFT", win, PAD + 92, -12)
	vui.page = Label(win, VID .. "Page", PAD + 186, H2 - 36, 300, 20, 13)
	win:Show(false)
end

local function RenderValue()
	for i, cells in ipairs(vui.rows) do
		local e = valueRows[i + valueOffset]
		if e == nil then
			for _, c in ipairs(VCOLS) do cells[c.key]:SetText("") end
		else
			cells.name:SetText(e.name)
			cells.qty:SetText(tostring(e.qty))
			cells.price:SetText(e.price and Money(e.price) or "no market")
			cells.total:SetText(e.price and Money(e.price * e.qty) or "-")
			cells.perDay:SetText(e.sold and string.format("%.0f", e.sold / 14) or "-")
		end
	end
	local pages = math.max(1, math.ceil(#valueRows / VROWS))
	vui.page:SetText(string.format("Page %d/%d", math.floor(valueOffset / VROWS) + 1, pages))
end

local function BuildValue()
	if valueCtx == nil then return end
	local total, priced, unpriced = 0, 0, 0
	valueRows = {}
	for _, e in ipairs(valueCtx.items) do
		local p, sold = MarketValue(e.id)
		e.price, e.sold = p, sold
		if p then total = total + p * e.qty; priced = priced + 1 else unpriced = unpriced + 1 end
		valueRows[#valueRows + 1] = e
	end
	table.sort(valueRows, function(a, b)
		local ta, tb = a.price and a.price * a.qty or -1, b.price and b.price * b.qty or -1
		if ta ~= tb then return ta > tb end
		return a.name < b.name
	end)
	vui.title:SetText(valueCtx.title)
	vui.total:SetText(string.format("Total: %s%s", Money(total),
		unpriced > 0 and string.format("   (%d items without market)", unpriced) or ""))
	valueOffset = 0
	RenderValue()
end

do -- module scope: keeps the main chunk under Lua's 200-locals limit
-- ---------------------------------------------------------------------------
-- Craft order board (Crafting Request Board): every page the board shows is collected here.
-- The client gives addons no call to page the board, so the board's own pages are captured from
-- CRAFT_ORDER_ENTRY_SEARCHED (entries, total, page) and the window lists what is still missing.
-- Pay = totalFee (fee minus the board's cut); the requester supplies materials, the crafter only labor.
-- ---------------------------------------------------------------------------
local OLAYOUT = 1
local oui = P.oui or {}
if oui.window ~= nil and P.olayout ~= OLAYOUT then pcall(function() oui.window:Show(false) end); oui = {} end
P.oui, P.olayout = oui, OLAYOUT
local OID = "maO" .. OLAYOUT
local OW, OROWS, OROW_H = 720, 15, 22
local OCOLS = {
	{ key = "name", t = "Order", x = 0, w = 230, a = ALIGN_LEFT },
	{ key = "prof", t = "Profession", x = 235, w = 95, a = ALIGN_LEFT },
	{ key = "labor", t = "Labor", x = 335, w = 55, a = ALIGN_RIGHT },
	{ key = "pay", t = "Pay", x = 395, w = 100, a = ALIGN_RIGHT },
	{ key = "gpl", t = "Gold/labor", x = 500, w = 85, a = ALIGN_RIGHT },
	{ key = "left", t = "Time left", x = 590, w = 70, a = ALIGN_RIGHT },
	{ key = "can", t = "You", x = 665, w = 55, a = ALIGN_RIGHT },
}
local orders = P.orders or { byId = {}, pages = {}, total = 0, last = 0 }
P.orders = orders
local craftInfoCache = P.craftInfoCache or {}
P.craftInfoCache = craftInfoCache
local orderRows, orderOffset = {}, 0
local loggedCraftShape = false

local function FirstString(t, keys)
	if type(t) ~= "table" then return nil end
	for _, k in ipairs(keys) do
		if type(t[k]) == "string" and t[k] ~= "" then return t[k] end
	end
	return nil
end

-- Name and profession of a craft id (craftType) from X2Craft; field names are logged once.
local function CraftInfo(ct)
	local c = craftInfoCache[ct]
	if c then return c end
	c = { name = "craft #" .. tostring(ct), prof = "" }
	local okB, base = pcall(function() return X2Craft:GetCraftBaseInfo(ct) end)
	local okP, prod = pcall(function() return X2Craft:GetCraftProductInfo(ct) end)
	if not loggedCraftShape then
		loggedCraftShape = true
		Log("craft %s base: %s", tostring(ct), okB and DescribeDeep(base) or tostring(base))
		Log("craft %s product: %s", tostring(ct), okP and DescribeDeep(prod) or tostring(prod))
	end
	if okB and type(base) == "table" then
		c.name = FirstString(base, { "title", "name", "craftName", "craft_name" }) or c.name
		c.prof = FirstString(base, { "required_actability_name", "actabilityName" }) or ""
	end
	if okP and type(prod) == "table" then
		local first = prod[1] or prod
		local id = type(first) == "table" and tonumber(first.itemType or first.item_type or first.itemId)
		if id and ItemData(id) then c.name = ItemName(id) end
		c.itemId = id or nil
	end
	craftInfoCache[ct] = c
	return c
end

local function Remain(sec)
	sec = math.max(0, tonumber(sec) or 0)
	if sec >= 86400 then return string.format("%dd %dh", math.floor(sec / 86400), math.floor(sec % 86400 / 3600)) end
	return string.format("%dh %02dm", math.floor(sec / 3600), math.floor(sec % 3600 / 60))
end

local function OrderPages()
	return math.max(1, math.ceil((orders.total or 0) / (CRAFT_ORDER_ENTRY_PER_SEARCH or 8)))
end

local function MissingPages()
	local miss = {}
	for pg = 1, OrderPages() do
		if not orders.pages[pg] then miss[#miss + 1] = pg end
	end
	return miss
end

local function CreateOrdersUi()
	if oui.window ~= nil then return end
	local H2 = 110 + OROWS * OROW_H + 40
	local win = CreateEmptyWindow(OID .. "Window", "UIParent")
	win:SetExtent(OW + PAD * 2, H2)
	win:AddAnchor("CENTER", "UIParent", 0, 0)
	win:SetCloseOnEscape(true)
	win:Clickable(true)
	win:EnableDrag(true)
	win:SetHandler("OnDragStart", function(self) self:StartMoving(); return true end)
	win:SetHandler("OnDragStop", function(self) self:StopMovingOrSizing() end)
	local bg = win:CreateDrawable("ui/common/default.dds", "main_bg", "background")
	bg:AddAnchor("TOPLEFT", win, -5, -5)
	bg:AddAnchor("BOTTOMRIGHT", win, 5, 5)
	local close = win:CreateChildWidget("button", OID .. "Close", 0, true)
	close:AddAnchor("TOPRIGHT", win, -2, 2)
	close:SetStyle("btn_close_default")
	close:SetHandler("OnClick", function() win:Show(false) end)
	oui.window = win
	oui.title = Label(win, OID .. "Title", PAD, 14, OW - 140, 26, 20)
	oui.summary = Label(win, OID .. "Summary", PAD, 44, OW, 22, 15)
	oui.status = Label(win, OID .. "Status", PAD, 68, OW, 20, 12)
	oui.clear = TextButton(win, OID .. "Clear", "Clear", 80, 26)
	oui.clear:AddAnchor("TOPRIGHT", win, -(PAD + 30), 14)
	for ci, c in ipairs(OCOLS) do
		local h = Label(win, OID .. "Head" .. ci, PAD + c.x, 90, c.w, 20, 12, c.a)
		h:SetText(c.t)
		h.style:SetColor(0.45, 0.28, 0.08, 1)
	end
	oui.rows = {}
	for i = 1, OROWS do
		local cells = {}
		for ci, c in ipairs(OCOLS) do
			cells[c.key] = Label(win, OID .. "Cell" .. i .. "_" .. ci, PAD + c.x, 90 + i * OROW_H, c.w, OROW_H, 13, c.a)
		end
		oui.rows[i] = cells
	end
	oui.prev = TextButton(win, OID .. "Prev", "< Prev", 80, 26)
	oui.prev:AddAnchor("BOTTOMLEFT", win, PAD, -12)
	oui.next = TextButton(win, OID .. "Next", "Next >", 80, 26)
	oui.next:AddAnchor("BOTTOMLEFT", win, PAD + 92, -12)
	oui.page = Label(win, OID .. "Page", PAD + 186, H2 - 36, 400, 20, 13)
	win:Show(false)
end

local function RenderOrders()
	if oui.rows == nil then return end
	for i, cells in ipairs(oui.rows) do
		local e = orderRows[i + orderOffset]
		if e == nil then
			for _, c in ipairs(OCOLS) do cells[c.key]:SetText("") end
		else
			local info = CraftInfo(e.ct)
			cells.name:SetText(string.format("%s x%d", info.name, e.count))
			cells.prof:SetText(info.prof)
			cells.labor:SetText(tostring(e.lp))
			cells.pay:SetText(Money(e.pay))
			cells.gpl:SetText(e.lp > 0 and Money(e.pay / e.lp) or "-")
			cells.left:SetText(Remain(e.remain - (os.time() - e.seen)))
			cells.can:SetText(e.can and "ok" or "no prof")
			if e.can then cells.can.style:SetColor(0.05, 0.45, 0.05, 1) else cells.can.style:SetColor(0.7, 0.05, 0.05, 1) end
		end
	end
	local pages = math.max(1, math.ceil(#orderRows / OROWS))
	oui.page:SetText(string.format("Rows %d of %d  (page %d/%d)", math.min(#orderRows, orderOffset + OROWS),
		#orderRows, math.floor(orderOffset / OROWS) + 1, pages))
end

local function SaveOrders()
	local list = {}
	for _, e in pairs(orders.byId) do
		local info = CraftInfo(e.ct)
		list[#list + 1] = { entryId = e.id, craftType = e.ct, name = info.name, profession = info.prof, itemId = info.itemId,
			count = e.count, labor = e.lp, pay = e.pay, fee = e.fee, remainSec = e.remain, seenAt = e.seen, canDo = e.can }
	end
	local f = io.open(SCAN_DIR .. "orders_latest.json", "w")
	if f == nil then return end
	f:write(MA_JSON.Encode({ realm = REALM, at = os.date("%Y-%m-%d %H:%M"), total = orders.total,
		pagesSeen = OrderPages() - #MissingPages(), pages = OrderPages(), orders = list }))
	f:close()
end

function MA.BuildOrders()
	orderRows = {}
	local can = 0
	for _, e in pairs(orders.byId) do
		orderRows[#orderRows + 1] = e
		if e.can then can = can + 1 end
	end
	table.sort(orderRows, function(a, b)
		local ga, gb = a.lp > 0 and a.pay / a.lp or 0, b.lp > 0 and b.pay / b.lp or 0
		if ga ~= gb then return ga > gb end
		return a.id < b.id
	end)
	local miss = MissingPages()
	local shown = {}
	for i = 1, math.min(#miss, 20) do shown[i] = tostring(miss[i]) end
	oui.title:SetText("Crafting Request Board  (" .. REALM_LABEL[REALM] .. ")")
	oui.summary:SetText(string.format("Collected %d of %d orders, pages %d/%d.  You can do %d.",
		#orderRows, orders.total or 0, OrderPages() - #miss, OrderPages(), can))
	oui.status:SetText(#miss == 0 and "All pages collected. Sorted by gold per labor; materials come from the requester."
		or ("Open on the board the missing pages: " .. table.concat(shown, ", ") .. (#miss > 20 and ", ..." or "")))
	RenderOrders()
end

-- Called from the event handler with the board's page: entries, total count, page number.
function MA.OrdersCollect(entries, total, page)
	if type(entries) ~= "table" then return end
	local now = os.time()
	if now - (orders.last or 0) > 600 then -- a new visit to the board: start over
		orders.byId, orders.pages = {}, {}
	end
	orders.last = now
	orders.total = tonumber(total) or orders.total
	if tonumber(page) then orders.pages[tonumber(page)] = true end
	for _, e in pairs(entries) do
		if type(e) == "table" and e.entryId then
			orders.byId[e.entryId] = { id = e.entryId, ct = e.craftType, count = tonumber(e.craftCount) or 0,
				lp = tonumber(e.consumeLp or e.requireLp) or 0, pay = tonumber(e.totalFee) or 0, fee = tonumber(e.fee) or 0,
				remain = tonumber(e.remainTime) or 0, seen = now, can = e.enableAct == true }
		end
	end
	CreateOrdersUi()
	if not oui.window:IsVisible() then oui.window:Show(true) end
	orderOffset = 0
	MA.BuildOrders()
	SaveOrders()
end

function MA.BindOrdersUi()
	CreateOrdersUi()
	oui.prev:SetHandler("OnClick", function() orderOffset = math.max(0, orderOffset - OROWS); RenderOrders() end)
	oui.next:SetHandler("OnClick", function()
		if orderOffset + OROWS < #orderRows then orderOffset = orderOffset + OROWS end
		RenderOrders()
	end)
	oui.clear:SetHandler("OnClick", Safe("orders", function()
		orders.byId, orders.pages, orders.total, orders.last = {}, {}, 0, 0
		MA.BuildOrders()
	end))
end
end -- orders module

do -- module scope
-- ---------------------------------------------------------------------------
-- Credits market: goods of the in-game credits shop (credit_shop.lua) checked on the AH.
-- 1 credit in gold = AH price of "1000 Credits" / 1000. Cost of a shop purchase = its credits x that price.
-- Button "Credits": searches only these items (live listings + 14-day history), separate from Scan/Search.
-- ---------------------------------------------------------------------------
local CREDITS_ITEM = "1000 Credits"
local CLAYOUT = 4 -- bump when the credits window's widgets or columns change
local cui = P.cui or {}
if cui.window ~= nil and P.clayout ~= CLAYOUT then pcall(function() cui.window:Show(false) end); cui = {} end
P.cui, P.clayout = cui, CLAYOUT
local CID = "maC" .. CLAYOUT
local CW, CROWS, CROW_H = 960, 15, 22
local CCOLS = {
	{ key = "name", t = "Shop goods", x = 0, w = 250, a = ALIGN_LEFT },
	{ key = "credits", t = "Credits", x = 255, w = 60, a = ALIGN_RIGHT },
	{ key = "cost", t = "Cost (gold)", x = 320, w = 95, a = ALIGN_RIGHT },
	{ key = "now", t = "AH now", x = 420, w = 95, a = ALIGN_RIGHT },
	{ key = "p3", t = "AH 3d", x = 520, w = 95, a = ALIGN_RIGHT },
	{ key = "profit", t = "Profit (-5%)", x = 620, w = 95, a = ALIGN_RIGHT },
	{ key = "margin", t = "Margin", x = 720, w = 70, a = ALIGN_RIGHT },
	{ key = "perDay", t = "Sold/day", x = 795, w = 65, a = ALIGN_RIGHT },
}
local creditRows, creditOffset = P.creditRows or {}, 0
local creditHead = P.creditHead or nil

local function ShopName(e)
	return (string.gsub(string.gsub(e.name, "%.%.$", ""), "%s+$", ""))
end

-- unique AH searches for the shop list (one per name; packs share the search)
function MA.CreditItems()
	local list, seen = {}, {}
	for _, e in ipairs(MA_CREDIT_SHOP or {}) do
		local limited = e.note and string.find(e.note, "limit", 1, true)
		local key = ShopName(e)
		if not seen[key] and not limited then
			seen[key] = true
			local prefix = string.find(e.name, "%.%.$") and key or nil
			list[#list + 1] = { name = key, prefix = prefix, listings = {}, pages_read = 0 }
		end
	end
	return list
end

function MA.CreditGrade(rec)
	local l = rec.listings and rec.listings[1]
	local g = l and l.grade
	return tonumber(g) or GRADE_BY_NAME[g] or 0
end

local function P3(rec)
	local h = rec.history
	if type(h) ~= "table" or #h == 0 then return nil end
	local v, sum = 0, 0
	for k = math.max(1, #h - 2), #h do
		v = v + (h[k].volume or 0); sum = sum + (h[k].daily_avg or 0) * (h[k].volume or 0)
	end
	if v > 0 then return math.floor(sum / v + 0.5) end
	for k = #h, 1, -1 do if (h[k].daily_avg or 0) > 0 then return h[k].daily_avg end end
	return nil
end

local function CreateCreditsUi()
	if cui.window ~= nil then return end
	local H2 = 110 + CROWS * CROW_H + 40
	local win = CreateEmptyWindow(CID .. "Window", "UIParent")
	win:SetExtent(CW + PAD * 2, H2)
	win:AddAnchor("CENTER", "UIParent", 0, 0)
	win:SetCloseOnEscape(true)
	win:Clickable(true)
	win:EnableDrag(true)
	win:SetHandler("OnDragStart", function(self) self:StartMoving(); return true end)
	win:SetHandler("OnDragStop", function(self) self:StopMovingOrSizing() end)
	local bg = win:CreateDrawable("ui/common/default.dds", "main_bg", "background")
	bg:AddAnchor("TOPLEFT", win, -5, -5)
	bg:AddAnchor("BOTTOMRIGHT", win, 5, 5)
	local close = win:CreateChildWidget("button", CID .. "Close", 0, true)
	close:AddAnchor("TOPRIGHT", win, -2, 2)
	close:SetStyle("btn_close_default")
	close:SetHandler("OnClick", function() win:Show(false) end)
	cui.window = win
	cui.title = Label(win, CID .. "Title", PAD, 14, CW - 160, 26, 20)
	cui.head = Label(win, CID .. "Head", PAD, 44, CW, 22, 15)
	cui.status = Label(win, CID .. "Status", PAD, 68, CW, 20, 12)
	cui.run = TextButton(win, CID .. "Run", "Refresh", 100, 26)
	cui.run:AddAnchor("TOPRIGHT", win, -(PAD + 30), 14)
	for ci, c in ipairs(CCOLS) do
		local h = Label(win, CID .. "HeadC" .. ci, PAD + c.x, 90, c.w, 20, 12, c.a)
		h:SetText(c.t)
		h.style:SetColor(0.45, 0.28, 0.08, 1)
	end
	cui.rows = {}
	for i = 1, CROWS do
		local cells = {}
		for ci, c in ipairs(CCOLS) do
			cells[c.key] = Label(win, CID .. "Cell" .. i .. "_" .. ci, PAD + c.x, 90 + i * CROW_H, c.w, CROW_H, 13, c.a)
		end
		-- anchored to the window's right edge: the game's button style has a minimum width
		cells.ah = TextButton(win, CID .. "AH" .. i, "AH", 70, CROW_H - 2)
		cells.ah:AddAnchor("TOPRIGHT", win, -PAD, 90 + i * CROW_H)
		cells.ah:Show(false)
		cui.rows[i] = cells
	end
	cui.prev = TextButton(win, CID .. "Prev", "< Prev", 80, 26)
	cui.prev:AddAnchor("BOTTOMLEFT", win, PAD, -12)
	cui.next = TextButton(win, CID .. "Next", "Next >", 80, 26)
	cui.next:AddAnchor("BOTTOMLEFT", win, PAD + 92, -12)
	cui.page = Label(win, CID .. "Page", PAD + 186, H2 - 36, 300, 20, 13)
	cui.note = Label(win, CID .. "Note", CW - 400, H2 - 36, 420, 20, 12, ALIGN_RIGHT)
	cui.note:SetText("Margin = profit after the 5% AH fee / cost. Sold < 1/day listed last. * = other currency")
	win:Show(false)
end

local function RenderCredits()
	if cui.rows == nil then return end
	for i, cells in ipairs(cui.rows) do
		local e = creditRows[i + creditOffset]
		if e == nil then
			for _, c in ipairs(CCOLS) do cells[c.key]:SetText("") end
			cells.ah:Show(false)
		else
			local search = e.search
			cells.ah:SetHandler("OnClick", Safe("credits ah", function() MA.OpenAuctionSearch(search) end))
			cells.ah:Show(true)
			cells.name:SetText(e.label)
			cells.credits:SetText(tostring(e.credits) .. (e.other and "*" or ""))
			cells.cost:SetText(e.cost and Money(e.cost) or "-")
			cells.now:SetText(e.now and Money(e.now) or (e.limited and "buy limit" or "no listings"))
			cells.p3:SetText(e.p3 and Money(e.p3) or "-")
			cells.profit:SetText(e.profit and Money(e.profit) or "-")
			if e.profit then
				if e.profit >= 0 then cells.profit.style:SetColor(0.05, 0.45, 0.05, 1) else cells.profit.style:SetColor(0.7, 0.05, 0.05, 1) end
			end
			cells.margin:SetText(e.margin and string.format("%+.0f%%", e.margin) or "-")
			if e.margin then
				if e.margin >= 0 then cells.margin.style:SetColor(0.05, 0.45, 0.05, 1) else cells.margin.style:SetColor(0.7, 0.05, 0.05, 1) end
			end
			cells.perDay:SetText(e.perDay and string.format("%.0f", e.perDay) or "-")
		end
	end
	local pages = math.max(1, math.ceil(#creditRows / CROWS))
	cui.page:SetText(string.format("Page %d/%d  (%d goods)", math.floor(creditOffset / CROWS) + 1, pages, #creditRows))
end

function MA.ShowCredits()
	CreateCreditsUi()
	cui.title:SetText("Credits market  (" .. REALM_LABEL[REALM] .. ")")
	if creditHead then cui.head:SetText(creditHead) else cui.head:SetText("Press Refresh to check the shop goods on the AH.") end
	cui.window:Show(true)
	cui.window:Raise()
	RenderCredits()
end

function MA.CreditsProgress()
	if cui.run and run and run.mode == "credits" then cui.run:SetText("Stop") end
	if cui.status and run and run.mode == "credits" then
		local rec = run.items[run.i]
		cui.status:SetText(string.format("Checking %d/%d: %s", run.i, #run.items, rec and rec.name or ""))
	end
end

function MA.CreditsFinished(job, reason)
	local byName = {}
	for _, rec in ipairs(job.items) do byName[rec.name] = rec end
	local cr = byName[CREDITS_ITEM]
	local creditNow = cr and cr.min_unit and cr.min_unit / 1000       -- copper per credit
	local credit3 = cr and P3(cr) and P3(cr) / 1000
	creditRows = {}
	local out = {}
	for _, e in ipairs(MA_CREDIT_SHOP or {}) do
		local rec = byName[ShopName(e)]
		local qty = e.qty or 1
		local row = { label = string.format("%s%s", rec and rec.fullName or ShopName(e), qty > 1 and (" x" .. qty) or ""),
			credits = e.credits, note = e.note, search = rec and rec.fullName or ShopName(e) }
		row.other = e.currency ~= nil -- priced in another shop currency: no gold cost
		if creditNow and not row.other then row.cost = e.credits * creditNow end
		if rec and rec.min_unit then row.now = rec.min_unit * qty end
		row.limited = e.note and string.find(e.note, "limit", 1, true) and true or nil
		local p3 = rec and P3(rec)
		if p3 then row.p3 = p3 * qty end
		if row.now and row.cost then row.profit = row.now * AH_KEEP - row.cost end
		if row.profit and row.cost and row.cost > 0 then row.margin = row.profit / row.cost * 100 end -- % of what was spent
		if row.now and not row.other then row.per1000 = row.now * AH_KEEP / e.credits * 1000 end
		if rec and rec.volume_14d then row.perDay = rec.volume_14d / 14 end
		if e.name ~= CREDITS_ITEM then creditRows[#creditRows + 1] = row end
		out[#out + 1] = { name = row.label, item_id = rec and rec.id, qty = qty, credits = e.credits, note = e.note,
			cost_copper = row.cost, ah_now_copper = row.now, ah_3d_copper = row.p3, profit_copper = row.profit,
			gold_per_1000_credits = row.per1000 and row.per1000 / 10000, margin_pct = row.margin, sold_per_day = row.perDay }
	end
	-- best margin first; goods selling less than once a day go below the liquid ones
	table.sort(creditRows, function(a, b)
		local la, lb = (a.perDay or 0) >= 1, (b.perDay or 0) >= 1
		if la ~= lb then return la end
		local ma, mb = a.margin or -1e15, b.margin or -1e15
		if ma ~= mb then return ma > mb end
		return a.label < b.label
	end)
	creditHead = creditNow and string.format("1000 Credits on AH: %s now%s  ->  1 credit = %s",
		Money(creditNow * 1000), credit3 and ("  (3d " .. Money(credit3 * 1000) .. ")") or "", Money(creditNow))
		or "1000 Credits: no listings found on the AH"
	P.creditRows, P.creditHead = creditRows, creditHead
	local doc = { realm = REALM, at = os.date("%Y-%m-%d %H:%M"), complete = (reason == "ok"),
		credit_copper_now = creditNow, credit_copper_3d = credit3, price_unit = "copper (10000 = 1g)", goods = out }
	for _, path in ipairs({ SCAN_DIR .. "credits_latest.json", SCAN_DIR .. "credits_" .. os.date("%Y%m%d_%H%M") .. ".json" }) do
		local f = io.open(path, "w")
		if f then f:write(MA_JSON.Encode(doc, "  ")); f:close() end
	end
	Log("credits finished (%s): %s", reason, creditHead)
	CreateCreditsUi()
	cui.status:SetText(string.format("Done %s (%s). Sorted by margin, goods that sell every day first.",
		os.date("%H:%M"), reason == "ok" and "complete" or reason))
	creditOffset = 0
	if cui.run then cui.run:SetText("Refresh") end
	MA.ShowCredits()
end

function MA.BindCreditsUi()
	CreateCreditsUi()
	cui.prev:SetHandler("OnClick", function() creditOffset = math.max(0, creditOffset - CROWS); RenderCredits() end)
	cui.next:SetHandler("OnClick", function()
		if creditOffset + CROWS < #creditRows then creditOffset = creditOffset + CROWS end
		RenderCredits()
	end)
	cui.run:SetHandler("OnClick", Safe("credits", function()
		if run and run.mode ~= "credits" then cui.status:SetText("Wait until the " .. run.mode .. " finishes."); return end
		local starting = run == nil
		MA.StartCredits()
		cui.run:SetText(starting and "Stop" or "Refresh")
	end))
end
end -- credits module

function MA.ValueStatus(text)
	if vui.status then vui.status:SetText(text) end
end

function MA.ValueFinished(job, reason)
	for _, rec in ipairs(job.items) do
		if rec.history then
			local p3, p14, sold = HistoryPrices(rec.history)
			if p3 or p14 then valueCache[rec.id] = { p3 = p3 or p14, p14 = p14, sold = sold } end
		end
	end
	MA.ValueStatus(reason == "ok" and "" or ("Stopped: " .. tostring(reason)))
	BuildValue()
end

function MA.ShowStorageValue(st)
	CreateValueUi()
	local items, err = ReadStorage(st)
	if items == nil then
		Log("value %s failed: %s", st.key, tostring(err))
		Chat("|cFFFF5555Value failed|r: " .. tostring(err))
		return
	end
	valueCtx = { title = st.title .. " value", items = items }
	MA.ValueStatus("")
	BuildValue()
	vui.window:Show(true)
	vui.window:Raise()
	-- unknown items: ask their 14-day history now
	local ask = {}
	for _, e in ipairs(items) do
		if MarketValue(e.id) == nil and not (ItemData(e.id) or {}).shop then
			ask[#ask + 1] = { id = e.id, name = e.name, grade = e.grade }
		end
	end
	if #ask > 0 then
		if run then
			MA.ValueStatus(string.format("%d items need market history; %s is running", #ask, run.mode))
			return
		end
		run = {
			mode = "value", items = ask, skipped = 0, i = 1, page = 1, stage = "history", maxPages = 1,
			phase = "send", t = 0, attempts = 0, eventSeen = false, seenArticles = {},
			started = os.date("%Y-%m-%d %H:%M:%S"), settle = 0,
		}
		Log("=== value start: %d items need history", #ask)
	end
end

-- Keep a "Value" button on top of every open storage window.
local storageButtons = P.storageButtons or {}
P.storageButtons = storageButtons
local storageElapsed = 0
function MA.StorageTick(dt)
	storageElapsed = storageElapsed + dt
	if storageElapsed < 200 then return end
	storageElapsed = 0
	for _, st in ipairs(STORAGES) do
		local x, y, w = ContentPos(st.uic())
		local b = storageButtons[st.key]
		if x then
			if b == nil then
				b = UIParent:CreateWidget("button", "maValueBtn_" .. st.key, "UIParent", "")
				b:SetStyle("text_default")
				b:SetExtent(80, 26)
				b:SetText("Value")
				pcall(function() b:SetUILayer("system") end)
				storageButtons[st.key] = b
			end
			b:SetHandler("OnClick", Safe("value", function() MA.ShowStorageValue(st) end))
			b:RemoveAllAnchors()
			b:AddAnchor("TOPLEFT", "UIParent", x + w - 130, y + 8)
			b:Show(true)
		elseif b then
			b:Show(false)
		end
	end
end

-- ---------------------------------------------------------------------------
-- Update (hot reload) and toggling
-- ---------------------------------------------------------------------------
local OPEN_KEY = "window_open"

local function ReadFile(path)
	local f, err = io.open(path, "r")
	if f == nil then return nil, err end
	local text = f:read("*a")
	f:close()
	return text
end

-- Files of this addon in toc.g order (skips ../globals and comments), read fresh from disk.
local function AddonFiles()
	local toc = ReadFile(ADDON_DIR .. "toc.g")
	local files = {}
	if toc == nil then return files end
	for line in string.gmatch(toc, "[^\r\n]+") do
		line = string.match(line, "^%s*(.-)%s*$")
		if line ~= "" and string.sub(line, 1, 1) ~= "#" and string.sub(line, 1, 3) ~= "../" then
			files[#files + 1] = line
		end
	end
	return files
end

-- Soft reload: compile every addon file first (nothing changes on a syntax error), then run them.
local ADDON_ENV = getfenv and getfenv(1) or nil -- the environment this addon runs in

SoftReload = function()
	if loadstring == nil and loadfile == nil then return false, "loadstring is not available" end
	local chunks = {}
	for _, file in ipairs(AddonFiles()) do
		local path = ADDON_DIR .. file
		local chunk, cerr
		if loadstring ~= nil then
			local src, err = ReadFile(path)
			if src == nil then return false, "cannot read " .. file .. ": " .. tostring(err) end
			chunk, cerr = loadstring(src, "@addon/MarketAnalyzer/" .. file)
		else
			chunk, cerr = loadfile(path)
		end
		if chunk == nil then return false, tostring(cerr) end
		-- run with the addon's own globals (ADDON, X2Auction, MA_PERSIST, globals helpers)
		if ADDON_ENV and setfenv then setfenv(chunk, ADDON_ENV) end
		chunks[#chunks + 1] = { file = file, chunk = chunk }
	end
	if #chunks == 0 then return false, "toc.g lists no files" end
	for _, c in ipairs(chunks) do
		local ok, rerr = pcall(c.chunk)
		if not ok then return false, c.file .. ": " .. tostring(rerr) end
	end
	return true
end

local function ReloadAddonByName()
	local name = MA.ADDON_NAME
	pcall(function()
		for _, info in ipairs(ADDON:GetAddonInfos() or {}) do
			if type(info) == "table" and string.lower(tostring(info.name)) == string.lower(MA.ADDON_NAME) then name = info.name end
		end
	end)
	local ok, err = pcall(function() ADDON:ReloadAddon(name) end)
	Log("ReloadAddon('%s') ok=%s err=%s", tostring(name), tostring(ok), tostring(err))
end

function MA.Reload()
	if run then
		SetStatus("Stop the " .. run.mode .. " before Update.")
		return
	end
	Log("update requested (running v%s)", MA.VERSION)
	SavePrices()
	pcall(function() ADDON:SaveData(OPEN_KEY, { open = "1" }) end)
	SetStatus("Updating...")
	reloadQueued = true -- run outside the click handler, on the next frame
end

-- Manual server choice (button "Server: ..."): remembered for this server address in realms.txt,
-- then everything is reloaded with that realm's files.
function MA.SwitchRealm()
	if run then
		SetStatus("Stop the " .. run.mode .. " before switching server.")
		return
	end
	local nextRealm = REALM_ORDER[1]
	for i, r in ipairs(REALM_ORDER) do
		if r == REALM then nextRealm = REALM_ORDER[i % #REALM_ORDER + 1] end
	end
	P.realmChoice = { ip = REALM_IP, realm = nextRealm }
	local f = io.open(REALMS_PATH, "a")
	if f then f:write(REALM_IP, "=", nextRealm, "\n"); f:close() end
	for k in pairs(offers) do offers[k] = nil end
	for k in pairs(valueCache) do valueCache[k] = nil end
	Log("realm switched by hand: %s -> %s (server %s)", REALM, nextRealm, REALM_IP)
	MA.Reload()
end

local hardReloadTried = false
local origSoftReload = SoftReload
SoftReload = function()
	local ok, err = origSoftReload()
	if ok then return true end
	Log("soft reload failed: %s", tostring(err))
	if string.find(tostring(err), "loadstring", 1, true) and not hardReloadTried then
		hardReloadTried = true
		ReloadAddonByName()
		return false
	end
	SetStatus("Update failed: " .. tostring(err))
	Chat("|cFFFF5555Update failed|r: " .. tostring(err))
	return false
end

function MA.Toggle()
	local show = not ui.window:IsVisible()
	ui.window:Show(show)
	if show then
		MA.Refresh()
		ui.window:Raise()
	end
end

-- ---------------------------------------------------------------------------
-- Boot
-- ---------------------------------------------------------------------------
TrimLog()
Log("=== %s v%s %s | loadstring=%s loadfile=%s setfenv=%s ReloadAddon=%s Search=%s AskMarketPrice=%s SearchedListSort=%s events: searched=%s asr=%s | ahVisible=%s",
	MA.NAME, MA.VERSION, IS_RELOAD and "soft-reloaded" or "loaded", type(loadstring), type(loadfile), type(setfenv),
	tostring(HasMethod(ADDON, "ReloadAddon")), tostring(HasMethod(X2Auction, "SearchAuctionArticle")),
	tostring(HasMethod(X2Auction, "AskMarketPrice")), tostring(HasMethod(X2Auction, "SearchedListSort")),
	tostring(evOk1), tostring(evOk2), tostring(AuctionVisible()))

Log("realm %s (%s, server %s)%s, scans in %s", REALM, REALM_SOURCE, REALM_IP,
	MA_META_BORROWED and ", no own market history yet: NA whitelist, no 14-day prices" or "", SCAN_DIR)
RefreshProficiency()
LoadPrices()
CreateUi()
BindUi()
ui.updateButton:SetHandler("OnClick", Safe("update", MA.Reload))
ui.scanButton:SetHandler("OnClick", Safe("scan", MA.StartScan))
ui.searchButton:SetHandler("OnClick", Safe("search", MA.StartSearch))
ui.marketButton:SetText(MarketModeLabel())
ui.marketButton:SetHandler("OnClick", Safe("market", function()
	local i = 1
	for k, v in ipairs(MARKET_MODES) do if v == marketMode then i = k end end
	marketMode = MARKET_MODES[i % #MARKET_MODES + 1]
	pcall(function() ADDON:SaveData("market_mode", { mode = marketMode }) end)
	ui.marketButton:SetText(MarketModeLabel())
	scrollOffset = 0
	BuildRows()
	RenderTable()
	SetStatus(marketMode == "auto" and "Low-volume recipes go last: the market must take what 1000 labor of the recipe makes in a day."
		or marketMode == 0 and "Market filter off." or ("Recipes whose output sells under " .. MarketModeLabel():sub(9) .. " go last."))
end))
ui.creditsButton:SetHandler("OnClick", Safe("credits", function()
	if run and run.mode ~= "credits" then SetStatus("Wait until the " .. run.mode .. " finishes (or press Stop)."); return end
	if run then MA.StartCredits(); return end -- Stop: end the running credits check first, nothing else
	if MA.ShowCredits then pcall(MA.ShowCredits) end
	MA.StartCredits()
end))
local function ChooseProfession(p)
	ui.profList:Show(false)
	SetProfession(p)
	ui.profButton:SetText(ProfLabel(searchProf) .. ProfDiscountText(searchProf) .. "  v")
	scrollOffset = 0
	MA.Refresh()
	SetStatus(string.format("%s: %d recipes", ProfLabel(searchProf), #RecipeSet()))
end

ui.profButton:SetHandler("OnClick", Safe("profession", function()
	if run then
		SetStatus("Wait until the " .. run.mode .. " finishes (or press Stop).")
		return
	end
	if ui.profList:IsVisible() then ui.profList:Show(false); return end
	local choices = ProfessionChoices()
	for i, o in ipairs(ui.profOptions) do
		local c = choices[i]
		if c then
			o:SetText(string.format("%s%s (%d)%s", c.prof == searchProf and "> " or "", ProfLabel(c.prof), c.count, ProfDiscountText(c.prof)))
			local prof = c.prof
			o:SetHandler("OnClick", Safe("profession", function() ChooseProfession(prof) end))
			o:Show(true)
		else
			o:Show(false)
		end
	end
	ui.profList:SetExtent(200, #choices * 26 + 8)
	ui.profList:Show(true)
	ui.profList:Raise()
end))

CreateValueUi()
MA.BindCreditsUi()
MA.BindOrdersUi()
vui.prev:SetHandler("OnClick", function() valueOffset = math.max(0, valueOffset - VROWS); RenderValue() end)
vui.next:SetHandler("OnClick", function()
	if valueOffset + VROWS < #valueRows then valueOffset = valueOffset + VROWS end
	RenderValue()
end)

local recipeCount = #RecipeSet()
local knownCount, totalItems = LoadHistDone(), #AllItemIds()
local scanAge = MA.ScanAgeText()
local scanStale = histStats.stale > 0 or knownCount == 0
SetStatus(string.format("%s: %s: %d recipes.  Prices: %d/%d fresh, last scan %s%s", REALM_LABEL[REALM], ProfLabel(searchProf),
	recipeCount, knownCount, totalItems, scanAge or "unknown",
	MA_META_BORROWED and "  (no 14-day prices for this server yet: run Scan)"
	or (scanStale and string.format("  - older than %d days: run Scan", FRESH_DAYS) or "")))
MA.Refresh()

local opener = P.opener
if opener == nil then
	opener = CreateSimpleButton("Market", 700, -340)
	P.opener = opener
end
opener:SetHandler("OnClick", Safe("toggle", MA.Toggle))

local chatListener = P.chatListener
if chatListener == nil then
	chatListener = CreateEmptyWindow("maChatListener", "UIParent")
	chatListener:Show(false)
	chatListener:RegisterEvent("CHAT_MESSAGE")
	P.chatListener = chatListener
end
chatListener:SetHandler("OnEvent", function(_, event, channel, relation, name, message)
	if event ~= "CHAT_MESSAGE" or name ~= X2Unit:UnitName("player") then return end
	local cmd = string.match(tostring(message or ""), "^!(%w+)")
	if cmd == "ma" or cmd == "market" then MA.Toggle() end
	if cmd == "trip" and MA.TripToggle then MA.TripToggle() end
end)

local reopen = true
pcall(function()
	local s = ADDON:LoadData(OPEN_KEY)
	if type(s) == "table" and s.open == "0" then reopen = false end
	ADDON:SaveData(OPEN_KEY, { open = "0" })
end)
if IS_RELOAD then reopen = true end
P.loaded = true
ui.window:Show(reopen)
if reopen then ui.window:Raise() end
Chat(string.format("%s v%s " .. (IS_RELOAD and "updated" or "loaded") .. ", server %s%s (%d recipes). Toggle: button 'Market' or type !ma",
	MA.NAME, MA.VERSION, REALM_LABEL[REALM], REALM_SOURCE == "guess" and " (not detected, check the Server button)" or "", recipeCount))
if scanStale then
	Chat(string.format("Prices: %d of %d items are older than %d days (last scan %s). Press Scan to refresh them.",
		histStats.stale, histStats.stale + knownCount, FRESH_DAYS, scanAge or "unknown"))
end
