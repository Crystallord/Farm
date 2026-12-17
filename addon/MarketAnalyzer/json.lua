-- Minimal JSON encoder for MarketAnalyzer scan files (Lua 5.1, no external libs).
MA_JSON = {}

local function escape(s)
	s = string.gsub(s, '[%c"\\]', function(c)
		if c == '"' then return '\\"' end
		if c == "\\" then return "\\\\" end
		if c == "\n" then return "\\n" end
		if c == "\r" then return "\\r" end
		if c == "\t" then return "\\t" end
		return string.format("\\u%04x", string.byte(c))
	end)
	return s
end

local function isArray(t)
	local n = 0
	for k in pairs(t) do
		if type(k) ~= "number" or k < 1 or k ~= math.floor(k) then return false end
		n = n + 1
	end
	for i = 1, n do
		if t[i] == nil then return false end
	end
	return true
end

local function encode(v, indent, depth, out)
	local tv = type(v)
	if tv == "nil" then
		out[#out + 1] = "null"
	elseif tv == "boolean" then
		out[#out + 1] = v and "true" or "false"
	elseif tv == "number" then
		if v ~= v or v == math.huge or v == -math.huge then
			out[#out + 1] = "null"
		elseif v == math.floor(v) and math.abs(v) < 1e15 then
			out[#out + 1] = string.format("%.0f", v) -- %d is 32-bit on Windows builds
		else
			out[#out + 1] = string.format("%.4f", v)
		end
	elseif tv == "string" then
		out[#out + 1] = '"' .. escape(v) .. '"'
	elseif tv == "table" then
		local nl = indent and ("\n" .. string.rep(indent, depth + 1)) or ""
		local close = indent and ("\n" .. string.rep(indent, depth)) or ""
		-- compact single-line form for small flat tables (listings, history rows)
		local flat = true
		for _, x in pairs(v) do if type(x) == "table" then flat = false; break end end
		if flat then nl, close = "", "" end
		if isArray(v) then
			if #v == 0 then out[#out + 1] = "[]"; return end
			out[#out + 1] = "["
			for i = 1, #v do
				if i > 1 then out[#out + 1] = "," end
				out[#out + 1] = nl
				encode(v[i], indent, depth + 1, out)
			end
			out[#out + 1] = close .. "]"
		else
			local keys = {}
			for k in pairs(v) do keys[#keys + 1] = tostring(k) end
			table.sort(keys)
			out[#out + 1] = "{"
			for i, k in ipairs(keys) do
				if i > 1 then out[#out + 1] = "," end
				out[#out + 1] = nl .. '"' .. escape(k) .. '":' .. (flat and "" or " ")
				local val = v[k]
				if val == nil then val = v[tonumber(k)] end
				encode(val, indent, depth + 1, out)
			end
			out[#out + 1] = close .. "}"
		end
	else
		out[#out + 1] = '"' .. escape(tostring(v)) .. '"'
	end
end

function MA_JSON.Encode(value, indent)
	local out = {}
	encode(value, indent, 0, out)
	return table.concat(out)
end
