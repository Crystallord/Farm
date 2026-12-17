-- MarketAnalyzer: extra items for Scan (30.11.2026) — crops that grow only in one region, Auroria flowers,
-- coral and pearls from aquafarms. Not used by any scanned recipe, so they are listed here. Loaded after data_all.lua.
MA_EXTRA_SCAN = MA_EXTRA_SCAN or {}
local I = MA_DATA.items
local function add(id, name, grade)
	if not I[id] then I[id] = { name = name, grade = grade or 1 } end
	MA_EXTRA_SCAN[#MA_EXTRA_SCAN + 1] = id
end
-- region-only crops (seeds from the local merchant; ~1 d 8 h; 2-4 per seed)
add(41451, "Pineapple", 3)   -- Gweonid Forest
add(41453, "Amaranth", 3)    -- Silent Forest
add(41459, "Pansy", 3)       -- Karkasse Ridgelands
add(41976, "Impatiens", 3)   -- Ahnimar
add(41457, "Watermelon", 3)  -- Rokhala Mountains
add(41455, "Hibiscus", 3)    -- Villanelle (tree)
-- Auroria flowers
add(49245, "Indigo Peony", 5)
-- aquafarms / marine houses
add(18936, "Red Coral", 1)
add(18937, "Green Coral", 1)
add(18938, "Antler Coral", 2)
add(18940, "White Coral", 2)
add(18941, "Blue Coral", 2)
add(8083, "Pearl", 1)
-- loot from Ancestral Crate (mob farm, 17.12.2026): priced by Scan for the farm-trip dashboard
add(35301, "Radiant Archeum Tree Sapling")
add(47074, "Unidentified Pet Accessory Infusion")
add(15621, "Glowing Prism")
add(15983, "Regrade Brazier")
add(45606, "Sealed Honorbold Lunafrost")
add(45604, "Sealed Flawless Lunafrost")
add(45605, "Sealed Honorbound Lunafrost")
add(45915, "Lunar Temper")
add(45914, "Solar Temper")
