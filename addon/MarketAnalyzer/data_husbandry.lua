-- MarketAnalyzer: Husbandry recipes (draft DB, source wiki.archerage.to/na-en, 24.10.2026)
-- Generated from aa_db/db.json. Mass/UltraMass variants skipped: same ratios as the base recipe.
MA_DATA = MA_DATA or {}
MA_DATA.items = MA_DATA.items or {}
MA_DATA.recipes = MA_DATA.recipes or {}

local I = MA_DATA.items
I[3433] = { name = "Bamboo Stalk", grade = 1 }
I[3507] = { name = "Chicken Meat", grade = 1 }
I[3515] = { name = "Duck Meat", grade = 1 }
I[3680] = { name = "Cultivated Ginseng", grade = 3 }
I[3685] = { name = "Clover", grade = 1 }
I[3712] = { name = "Hay Bale", grade = 1 }
I[4053] = { name = "Memory Ink", grade = 1 }
I[7747] = { name = "Pork", grade = 1 }
I[7769] = { name = "Snowflake Icicle", grade = 1 }
I[8018] = { name = "Pumpkin", grade = 2 }
I[8036] = { name = "Lemon", grade = 1 }
I[8048] = { name = "Beef", grade = 2 }
I[8052] = { name = "Mutton", grade = 1 }
I[8054] = { name = "Olive", grade = 2 }
I[8055] = { name = "Milk", grade = 2 }
I[8329] = { name = "Blue Salt Hammer", grade = 1 }
I[8337] = { name = "Lumber", grade = 1 }
I[8343] = { name = "Stone Brick", grade = 1 }
I[8521] = { name = "Comet's Flare", grade = 1 }
I[15581] = { name = "Hushed Star", grade = 1 }
I[16220] = { name = "Livestock Supplement", grade = 1 }
I[16221] = { name = "Goat Meat", grade = 1 }
I[16225] = { name = "Dairy Calf", grade = 2 }
I[16226] = { name = "Lamb", grade = 1 }
I[16230] = { name = "Chick", grade = 1 }
I[18649] = { name = "Pet Dual-Recovery Potion", grade = 1 }
I[19939] = { name = "Duckling", grade = 1 }
I[19940] = { name = "Gosling", grade = 1 }
I[19942] = { name = "Goat Kid", grade = 1 }
I[19944] = { name = "Goose Meat", grade = 1 }
I[19945] = { name = "Turkey Meat", grade = 1 }
I[26638] = { name = "Cashmere Yata Calf", grade = 3 }
I[26673] = { name = "Yata Meat", grade = 3 }
I[26744] = { name = "Combined Feed", grade = 1 }
I[26821] = { name = "Small Bamboo Coop", grade = 1 }
I[27142] = { name = "Bait Worm", grade = 1 }
I[27545] = { name = "Handicraft Yarn", grade = 1 }
I[28125] = { name = "Blizzard Cub", grade = 3 }
I[28481] = { name = "Honey", grade = 1 }
I[28482] = { name = "Royal Jelly", grade = 4 }
I[28938] = { name = "Honey Larder", grade = 1 }
I[28939] = { name = "Cheese Larder", grade = 1 }
I[28940] = { name = "Herb Larder", grade = 1 }
I[29507] = { name = "Organic Milk", grade = 4 }
I[29517] = { name = "Frosty Bear Claw", grade = 4 }
I[30905] = { name = "Trimmed Meat", grade = 1 }
I[32933] = { name = "Small Bamboo Duck Cage", grade = 1 }
I[32934] = { name = "Small Bamboo Goose Cage", grade = 1 }
I[32935] = { name = "Sheep Pen", grade = 1 }
I[32936] = { name = "Goat Pen", grade = 1 }
I[32937] = { name = "Dairy Pen", grade = 2 }
I[32938] = { name = "Cashmere Yata Pen", grade = 3 }
I[32939] = { name = "Blizzard Bear Pen", grade = 3 }
I[34311] = { name = "Experia Duck Patch", grade = 1 }
I[42344] = { name = "Heavy Hardwood", grade = 4 }

MA_DATA.recipes.husbandry = {
	{ id = 5466, name = "Combined Feed", category = "Consumables", labor = 10, out = { id = 26744, qty = 10 }, mats = { { id = 3685, qty = 6 }, { id = 8018, qty = 3 }, { id = 3712, qty = 2 } } },
	{ id = 5468, name = "Pet Dual-Recovery Potion", category = "Consumables", labor = 15, out = { id = 18649, qty = 1 }, mats = { { id = 8521, qty = 5 }, { id = 16220, qty = 10 } } },
	{ id = 9368, name = "Livestock Supplement", category = "Consumables", labor = 15, out = { id = 16220, qty = 1 }, mats = { { id = 15581, qty = 3 }, { id = 3685, qty = 3 } } },
	{ id = 7055, name = "Experia Duck Patch", category = "Experia Patches", labor = 24, out = { id = 34311, qty = 1 }, mats = { { id = 19939, qty = 25 }, { id = 4053, qty = 20 }, { id = 8329, qty = 8 } } },
	{ id = 5742, name = "Honey Larder", category = "Larders", labor = 65, out = { id = 28938, qty = 1 }, mats = { { id = 28481, qty = 5 }, { id = 28482, qty = 1 }, { id = 3712, qty = 10 }, { id = 7769, qty = 5 }, { id = 8337, qty = 5 }, { id = 8343, qty = 5 } } },
	{ id = 5743, name = "Cheese Larder", category = "Larders", labor = 65, out = { id = 28939, qty = 1 }, mats = { { id = 8055, qty = 100 }, { id = 29507, qty = 10 }, { id = 8036, qty = 10 }, { id = 7769, qty = 5 }, { id = 8337, qty = 5 }, { id = 8343, qty = 5 } } },
	{ id = 5744, name = "Herb Larder", category = "Larders", labor = 65, out = { id = 28940, qty = 1 }, mats = { { id = 3680, qty = 25 }, { id = 29517, qty = 1 }, { id = 8054, qty = 10 }, { id = 7769, qty = 5 }, { id = 8337, qty = 5 }, { id = 8343, qty = 5 } } },
	{ id = 5477, name = "Small Bamboo Coop", category = "Pens", labor = 4, out = { id = 26821, qty = 1 }, mats = { { id = 16230, qty = 5 }, { id = 3433, qty = 10 }, { id = 27142, qty = 5 } } },
	{ id = 6801, name = "Small Bamboo Duck Cage", category = "Pens", labor = 7, out = { id = 32933, qty = 1 }, mats = { { id = 19939, qty = 5 }, { id = 3433, qty = 10 }, { id = 27142, qty = 5 } } },
	{ id = 6802, name = "Small Bamboo Goose Cage", category = "Pens", labor = 10, out = { id = 32934, qty = 1 }, mats = { { id = 19940, qty = 5 }, { id = 3433, qty = 10 }, { id = 27142, qty = 5 } } },
	{ id = 6803, name = "Sheep Pen", category = "Pens", labor = 20, out = { id = 32935, qty = 1 }, mats = { { id = 16226, qty = 5 }, { id = 8337, qty = 2 }, { id = 27545, qty = 2 }, { id = 42344, qty = 1 } } },
	{ id = 6804, name = "Goat Pen", category = "Pens", labor = 20, out = { id = 32936, qty = 1 }, mats = { { id = 19942, qty = 4 }, { id = 8337, qty = 2 }, { id = 27545, qty = 2 }, { id = 42344, qty = 1 } } },
	{ id = 6805, name = "Dairy Pen", category = "Pens", labor = 40, out = { id = 32937, qty = 1 }, mats = { { id = 16225, qty = 3 }, { id = 8337, qty = 2 }, { id = 27545, qty = 2 }, { id = 42344, qty = 1 } } },
	{ id = 6806, name = "Cashmere Yata Pen", category = "Pens", labor = 90, out = { id = 32938, qty = 1 }, mats = { { id = 26638, qty = 3 }, { id = 8337, qty = 2 }, { id = 27545, qty = 2 }, { id = 42344, qty = 2 } } },
	{ id = 6807, name = "Blizzard Bear Pen", category = "Pens", labor = 90, out = { id = 32939, qty = 1 }, mats = { { id = 28125, qty = 3 }, { id = 8337, qty = 2 }, { id = 27545, qty = 2 }, { id = 42344, qty = 2 } } },
	{ id = 7650, name = "Trimmed Meat: Pork", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 7747, qty = 100 } } },
	{ id = 7651, name = "Trimmed Meat: Chicken Meat", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 3507, qty = 100 } } },
	{ id = 7652, name = "Trimmed Meat: Duck Meat", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 3515, qty = 100 } } },
	{ id = 7653, name = "Trimmed Meat: Turkey", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 19945, qty = 100 } } },
	{ id = 7654, name = "Trimmed Meat: Goose Meat", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 19944, qty = 100 } } },
	{ id = 7655, name = "Trimmed Meat: Mutton", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 8052, qty = 100 } } },
	{ id = 7656, name = "Trimmed Meat: Goat Meat", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 300 }, mats = { { id = 16221, qty = 100 } } },
	{ id = 7657, name = "Trimmed Meat: Beef", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 500 }, mats = { { id = 8048, qty = 100 } } },
	{ id = 7658, name = "Trimmed Meat: Yata Meat", category = "Trimmed Meat", labor = 50, out = { id = 30905, qty = 1000 }, mats = { { id = 26673, qty = 100 } } },
}
