// The minimap's frame: its borders, zone bar, addon buttons and + and −, measured as the addon measures them.
// Everything here is in the game's UI units from the map's middle, x right and y down.
const FRAME = (() => {
const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

const BAR = 23, CURVED = 18, ICON = 18, STEP = 33, BUTTON = 15.5, CORNER = .16, DARK_LINE = 3;
const REACH = 60 / 480, INSET = 10 / 480, CUT = 320 / 1440;
const TRAY = { columns: 4, cell: 34, toggle: 18, held: 7 };
const PLATE = "rgb(18 14 10)";
const STRIP = { w: 1104, h: 288, across: 1080, side: 12, edge: 19, line: 28 };
// a drawn frame's measures, as the addon has them: `bar` its zone bar's picture, `fit` the square picture's plain parts, which
// repeat along a wide or tall map, `lights` what glows on it, `dye` its coloured part's colour to start with
const CARVED = { drawn: true, clear: .024, reach: .25, stick: .36, barAt: .25, bar: { w: 1120, h: 350, across: 1080, side: 20, edge: 30, line: 48, foot: 22, own: true } };
const sculpted = (name, foot, room, o) => ({ name, drawn: true, under: true, scale: 1.55, inset: .04, lights: 1, barLights: 1, bar: { w: 1401.6, h: 460.8, across: 1080, side: 160.8, edge: 95.76, line: 40.8, foot, room, own: true }, ...o });
const BORDERS = {
	dark: { name: "Default" },
	metallic: { name: "Metallic", framed: true, pale: .45, lift: 0 },
	jewel: { name: "Glossy", framed: true, pale: .95, lift: .22 },
	none: { name: "None" },
	runestone: { name: "Runestone", drawn: true, clear: 10 / 480, lights: 1, barLights: 1, fit: { x: [.2578, .4688], y: [.2188, .4883] } },
	serpent: { name: "Serpent", drawn: true, clear: 15 / 480, lights: 1, barLights: 1, fit: { x: [.2031, .3203], y: [.2773, .4805] } },
	kraken: { name: "Kraken", drawn: true, clear: 20 / 480, under: true, barAt: 10 / 480, arms: .236, head: [.26, .468], lights: 1, fit: { x: [.2695, .3398], y: [.2617, .4805] } },
	ornate: { ...CARVED, name: "Ornate Ivory", dye: "#1fbd82", lights: [["dye", .85], ["#f5e6c2", .38]], fit: { x: [.26, .34], y: [.26, .34], on: true } },
	vintage: { ...CARVED, name: "Vintage", dye: "#14a899", lights: [["dye", .72]], fit: { x: [.3016, .4467], y: [.3016, .4467], on: true } },
	ent: sculpted("Forest Ent", 47, 0, { barAt: .148, clear: { round: .085, low: .135, square: .08 }, stick: { round: .28, square: .35 }, head: [.4, .52], ends: [40.8, 240], fit: { x: [.229, .2968, .2, .3129, 1], y: [.2935, .429, .2, .4452, 1] } }),
	skeletal: sculpted("Skeletal", 20, 0, { barAt: .14, clear: { round: .06, square: .05 }, stick: { round: .242, square: .372 }, head: [.512, .5], fit: { x: [.2254, .3284, .2252, .3355, 1], y: [.3647, .4677, .229, .4935, 1] } }),
	bloodthorn: sculpted("Bloodthorn", 40, 0, { barAt: .13, clear: { round: .08, square: .06 }, stick: { round: .3, square: .33 }, head: [.43, .366], fit: { x: [.2419, .3581, .2226, .3613, 1], y: [.3161, .4323, .2226, .4613, 1] } }),
	clockwork: sculpted("Clockwork", 38, 22, { barAt: .144, clear: { round: .06, square: .07 }, stick: { round: .242, square: .242 }, head: [.38, .475], fit: { x: [.229, .3065, .2226, .3129, 1], y: [.2548, .4097, .2484, .4226, 2] } }),
	scarab: sculpted("Scarab", 38, 10, { barAt: .142, clear: { round: .105, square: .11 }, stick: { round: .213, square: .182 }, head: [.21, .533], fit: { x: [.2097, .3, .2032, .3, 1], y: [.2645, .4452, .2097, .4645, 2] } }),
	watcher: sculpted("Watcher", 62, 10, { barAt: .126, clear: { round: .06, square: .06 }, stick: { round: .304, square: .36 }, head: [.25, .342], fit: { x: [.2226, .3387, .2097, .3452, 1], y: [.3032, .4194, .2097, .4677, 1] } })
};

/* ---- the look, worked out ---- */
// the map's own size for a look: a drawn frame's outer edge is the size, its map inside that
function sizeOf(look) {
	const b = BORDERS[look.border], short = Math.min(look.w, look.h), long = look.shape === "round" ? short : Math.max(look.w, look.h);
	const k = b.drawn ? 1 + (b.reach || REACH) * short / long : 1;
	return look.shape === "round" ? [short / k, short / k] : [look.w / k, look.h / k];
}
// a look on a map w by h: which border and bar it really has there, and how far each reaches
function measure(look, w, h) {
	const round = look.shape === "round", border = look.border;
	const b = BORDERS[border], drawn = !!b.drawn, hw = w / 2, hh = h / 2, short = Math.min(hw, hh);
	const bar = look.bar === "curved" && (!round || drawn) ? "straight" : look.bar;
	const plate = bar === "straight" || bar === "curved", shown = bar !== "hidden";
	const share = b.framed ? 5 / 256 * look.thick / 100 : 7.5 / 256;
	const m = { round, border, b, drawn, bar, plate, shown, w, h, hw, hh, share, short, under: !!b.under, reach: 0, band: 0, up: 0, r: 0, inside: false, strip: null, gap: look.gap };
	if (drawn) {
		const clear = b.clear[look.shape] ?? b.clear;
		m.reach = short * (b.reach || REACH); m.clear = short * clear; m.low = short * (round && b.clear.low || clear); m.inside = !round && plate;
		if (m.inside) m.up = BAR + short * (b.inset || INSET);
		else if (round && plate) {
			const as = b.bar || STRIP, out = hw * (1 + (b.reach || REACH)), k = 2 * out / as.across;
			m.strip = { k, out, as, line: as.line * k, at: hw * (b.barAt ?? REACH) };
		}
	} else if (!round && look.rounded) {
		const framed = b.framed || border === "dark", bars = framed && plate;
		const P = bars ? Math.min(w, (h + BAR) / (1 - share)) : Math.min(w, h);
		m.band = framed ? share * P : 0; m.up = bars ? BAR + m.band : 0; m.r = CORNER * P;
	} else if (b.framed) { m.band = share * Math.min(w, h); if (!round && plate) m.up = BAR + m.band; }
	else if (border === "dark") { if (round) m.band = share * w; else m.reach = DARK_LINE; }
	// how far it all goes past the map's edge, the addon buttons round it too
	const past = drawn ? Math.max(m.reach, short * (b.stick?.[look.shape] ?? b.stick ?? (round && b.arms || 0))) : 0, ring = past + m.gap + 16;
	let over = m.strip ? m.strip.at + m.strip.line * 2 + BAR + (m.strip.as.foot || m.strip.as.edge) * m.strip.k
		: m.inside ? m.up + past : m.up ? m.up
		: shown ? (bar === "curved" ? CURVED : BAR) + (round ? 0 : m.reach) + (drawn ? m.reach : 0)
		: round ? (drawn ? past : 0) + BAR : m.reach;
	if (drawn && !m.inside && !m.strip) over = Math.max(over, m.reach);
	const far = Math.max(ring, b.head ? short * b.head[1] + 2 : 0), wide = m.strip ? Math.max(past, m.strip.out - hw + (b.ends ? m.strip.as.side : m.strip.as.foot || 0) * m.strip.k) : past;
	m.past = past; m.over = over; m.other = Math.max(past, b.head ? short * b.head[1] : 0, m.reach);
	m.coords = look.coords ? (m.under ? hh + over + 9 : hh + Math.max(m.reach, past) + 13) : 0;
	const slack = look.bare ? 3 : drawn ? 12 : 6, e = look.tray || look.bare ? { l: wide + slack, r: wide + slack, t: m.under ? m.other + 3 : over + slack, b: (m.under ? over : m.other) + slack }
		: { l: ring, r: ring, t: m.under ? far : over + 2, b: m.under ? over + 2 : far };
	if (look.tray) {
		const t = m.tray = trayAt(m, look.tray.corner, look.tray.side);
		e.l = Math.max(e.l, -t.x - hw + 6); e.r = Math.max(e.r, t.x + t.w - hw + 6); e.t = Math.max(e.t, -t.y - hh + 6); e.b = Math.max(e.b, t.y + t.h - hh + 8);
	}
	if (m.coords) e.b = Math.max(e.b, m.coords - hh + 9);
	m.ext = e;
	return m;
}
// the addon buttons' tray: its box beside the map, lined up with the corner its button is in, a place for each
// button in it, and the button itself just inside that corner (or in the corner of the square round a round map)
function trayAt(m, corner, side) {
	const cols = Math.min(TRAY.columns, TRAY.held), rows = Math.ceil(TRAY.held / TRAY.columns), w = cols * TRAY.cell + 6, h = rows * TRAY.cell + 6;
	const top = corner.startsWith("top"), right = corner.endsWith("Right"), edge = Math.max(m.past, m.reach), X = m.hw + edge, Y = m.hh + edge;
	let x, y;
	if (side === "above" || side === "below") {
		x = right ? X - w : -X;
		const over = m.over, other = Math.max(edge, m.other);
		y = side === "above" ? -m.hh - (m.under ? other : Math.max(edge, over)) - h : m.hh + (m.under ? Math.max(edge, over) : other);
	} else { x = side === "right" ? X : -X - w; y = top ? -Y : Y - h; }
	const cells = Array.from({ length: TRAY.held }, (_, i) => [x + 3 + (i % TRAY.columns + .5) * TRAY.cell, y + 3 + (Math.floor(i / TRAY.columns) + .5) * TRAY.cell]);
	const sx = right ? 1 : -1, sy = top ? -1 : 1, half = TRAY.toggle / 2;
	let d = 3 + (m.round ? -edge : m.drawn ? m.clear : m.band), at = [sx * (m.hw - d - half), sy * (m.hh - d - half)];
	for (let i = 0; m.r && i < 400 && !(Math.hypot(Math.max(0, Math.abs(at[0]) - (m.hw - m.r)), Math.max(0, Math.abs(at[1]) - ((top ? m.hh + m.up : m.hh) - m.r))) <= m.r - 3 - m.band - half); i++) { d += .5; at = [sx * (m.hw - d - half), sy * (m.hh - d - half)]; }
	return { x, y, w, h, cells, toggle: at };
}
// whether a point is inside a rounded map's corners, `shrink` in from their curve
function inCorners(m, x, y, shrink) {
	if (!m.r) return true;
	const cx = m.hw - m.r, cy = (y < 0 ? m.hh + m.up : m.hh) - m.r, ax = Math.abs(x), ay = Math.abs(y);
	if (ax <= cx || ay <= cy) return true;
	const rr = m.r - shrink;
	return rr > 0 && Math.hypot(ax - cx, ay - cy) <= rr;
}

/* ---- the addon buttons' places round the edge ---- */
function slots(m) {
	const flip = m.under ? 1 : -1, half = m.hw + m.past, halfY = m.hh + m.past, out = [];
	let at, length;
	if (m.round) {
		const R = half + m.gap, from = 150 * Math.PI / 180, to = 390 * Math.PI / 180;
		length = R * (to - from);
		at = s => { const a = from + s / R; return [Math.cos(a) * R, Math.sin(a) * R * flip]; };
	} else {
		const c = half - m.r, cy = halfY - m.r, rho = m.gap + m.r, x = c + rho, top = halfY - STEP / 2;
		const side = top + cy, arc = rho * HALF_PI, bottom = 2 * c;
		length = 2 * side + 2 * arc + bottom;
		const up = s => {
			if (s <= side) return [-x, top - s];
			if (s <= side + arc) { const a = Math.PI + (s - side) / rho; return [-c + Math.cos(a) * rho, -cy + Math.sin(a) * rho]; }
			if (s <= side + arc + bottom) return [-c + (s - side - arc), -(cy + rho)];
			if (s <= side + 2 * arc + bottom) { const a = Math.PI * 1.5 + (s - side - arc - bottom) / rho; return [c + Math.cos(a) * rho, -cy + Math.sin(a) * rho]; }
			return [x, -cy + (s - side - 2 * arc - bottom)];
		};
		at = s => { const p = up(s); return [p[0], p[1] * flip]; };
	}
	const n = Math.max(1, Math.floor(length / STEP) + 1), taken = [];
	if (m.b.head) { const h = m.short * m.b.head[1]; taken.push([0, -(m.hh + h / 2), m.short * m.b.head[0], h / 2]); }
	for (const z of zoomers(m)) taken.push([z[0], z[1], 9, 7]);
	if (m.coords) taken.push([0, m.coords, 34, 6]);
	for (let i = 0; i < n; i++) {
		const s = n > 1 ? i * length / (n - 1) : length / 2, p = at(s);
		if (taken.every(t => Math.abs(p[0] - t[0]) >= t[2] + BUTTON || Math.abs(p[1] - t[1]) >= t[3] + BUTTON)) out.push([p[0], p[1], s / length]);
	}
	return out;
}
// which slot each button has: side by side near the bottom left, as addons start them; or, once one has
// been dragged, each where it was put, none sharing
function arrange(all, shares) {
	const n = shares.length, last = all.length - 1;
	if (shares.some(s => s === null)) {
		let best = 0, d = Infinity;
		all.forEach((p, i) => { const a = Math.abs(Math.atan2(Math.sin(Math.atan2(-p[1], p[0]) + 2.356), Math.cos(Math.atan2(-p[1], p[0]) + 2.356))); if (a < d) { d = a; best = i; } });
		const start = clamp(Math.floor(best - (n - 1) / 2 + .5), 0, Math.max(0, last - n + 1));
		return shares.map((_, i) => Math.min(last, start + i));
	}
	const order = shares.map((s, i) => [i, all.reduce((b, p, j) => Math.abs(p[2] - s) < Math.abs(all[b][2] - s) ? j : b, 0), s]).sort((a, b) => a[2] - b[2]);
	for (let i = 1; i < n; i++) order[i][1] = Math.max(order[i][1], order[i - 1][1] + 1);
	for (let i = n - 1, most = last; i >= 0; i--, most--) order[i][1] = Math.min(order[i][1], most);
	const got = [];
	for (const [i, slot] of order) got[i] = Math.max(0, slot);
	return got;
}

/* ---- the + and − ---- */
// where the game has them on its own 198 map, kept at a round map's edge or by a square one's corner,
// clear of the border
function zoomers(m) {
	const pair = [[88, 68], [72, 84]], mx = 80, my = 76, k = 99;
	if (m.round) {
		const cx = mx * m.hw / k, cy = my * m.hh / k;
		let pull = 1;
		if (m.drawn) for (let i = 0; i < 50 && !pair.every(p => Math.hypot(pull * cx + p[0] - mx, pull * cy + p[1] - my) + 10.5 <= m.hw - m.low); i++) pull -= .02;
		return pair.map(p => [pull * cx + p[0] - mx, pull * cy + p[1] - my]);
	}
	const inX = m.drawn ? m.clear : m.band, inY = m.under && m.inside ? 0 : inX;
	let spots = pair.map(p => [p[0] + m.hw - k - inX + .5, p[1] + m.hh - k - inY - 4.5]);
	for (let i = 0; m.r && i < 200 && !spots.every(p => inCorners(m, p[0], p[1], m.band + 10.5)); i++) spots = spots.map(p => [p[0] - .5, p[1] - .5]);
	return spots;
}

/* ---- borders ---- */
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const css = c => `rgb(${c.map(v => Math.round(clamp(v, 0, 255)))})`;
const toward = (c, to, t) => c.map(v => v + (to - v) * t);
const along = (stops, b) => { b = clamp(b, 0, 1); const n = stops.length - 1, i = Math.min(n - 1, Math.floor(b * n)); return stops[i] + (stops[i + 1] - stops[i]) * (b * n - i); };
const bump = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));
// how a band is lit at `t` across it (0 outside, 1 inside), `lit` how much its edge faces the light:
// the colour's share, and the shine's over it
function metal(t, lit) {
	const b = .52 + .34 * Math.cos(Math.PI * t) * lit + .10 * (1 - Math.abs(2 * t - 1)) + .30 * bump(t, .38, .14) * (.55 + .45 * Math.max(lit, 0));
	return [along([.27, .62, 1, 1], b), along([0, 0, 0, 1], b)];
}
function jewel(t, lit) {
	const b = .34 + .40 * Math.cos(Math.PI * t) * lit + .22 * (1 - Math.abs(2 * t - 1)) + .14 * bump(t, .84, .10) * (.6 - .4 * lit);
	const spec = Math.min(1, 1.15 * bump(t, .30, .10) * (.20 + .80 * Math.max(lit, 0)));
	return [along([.30, .60, 1, 1, 1], b), 1 - (1 - along([0, 0, 0, .36, .95], b)) * (1 - spec)];
}
function shade(kind, tint, gloss, t, lit) {
	const [grey, shine] = (kind === "jewel" ? jewel : metal)(t, lit);
	return css(tint.map((v, i) => v * grey * (1 - shine) + gloss[i] * shine));
}
const litAt = a => -(Math.cos(a) + Math.sin(a)) * Math.SQRT1_2;
// a band `wide` across just inside an outline: a circle of radius `hw`, or a box with corners `r`
function drawBand(c, px, o, wide, paint) {
	const n = clamp(Math.ceil(wide * px / .8), 5, 26), w = wide / n;
	const conic = (x, y, t) => { const g = c.createConicGradient(0, x, y); for (let i = 0; i <= 40; i++) g.addColorStop(i / 40, paint(t, litAt(i / 40 * TAU))); return g; };
	c.lineCap = "butt"; c.lineWidth = w * 1.35;
	for (let i = 0; i < n; i++) {
		const t = (i + .5) / n, d = (i + .5) * w;
		if (o.circle) { c.strokeStyle = conic(0, 0, t); c.beginPath(); c.arc(0, 0, o.circle - d, 0, TAU); c.stroke(); continue; }
		const x0 = o.x0 + d, y0 = o.y0 + d, x1 = o.x1 - d, y1 = o.y1 - d, r = Math.max(0, o.r - d), lit = paint(t, Math.SQRT1_2), dim = paint(t, -Math.SQRT1_2), e = o.r ? 0 : w / 2;
		const line = (s, ...p) => { c.strokeStyle = s; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); };
		line(dim, x1, y0 + r - e, x1, y1 - r + e); line(dim, x0 + r - e, y1, x1 - r + e, y1);
		line(lit, x0, y0 + r - e, x0, y1 - r + e); line(lit, x0 + r - e, y0, x1 - r + e, y0);
		if (r > .2) for (const [x, y, a] of [[x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1]]) {
			c.strokeStyle = conic(x, y, t); c.beginPath(); c.arc(x, y, r, a * HALF_PI - .02, (a + 1) * HALF_PI + .02); c.stroke();
		}
	}
}
// the block round the map, with the bar in it where the border is round both
function block(m) {
	if (m.round) return { circle: m.hw };
	const o = m.border === "dark" && !m.r ? DARK_LINE : 0;
	return { x0: -m.hw - o, x1: m.hw + o, y0: -m.hh - (o && m.plate ? DARK_LINE + BAR : m.up + o), y1: m.hh + o, r: m.r };
}
function trace(c, o) {
	c.beginPath();
	if (o.circle) c.arc(0, 0, o.circle, 0, TAU); else c.roundRect(o.x0, o.y0, o.x1 - o.x0, o.y1 - o.y0, o.r);
}
function lineColour(m, look) { return css(toward(rgb(look.colour), 255, m.b.lift)); }

/* ---- a drawn frame ---- */
// Where each part of a picture goes along a side `long` as drawn, `extra` longer on the map: [from, to (shares of the
// picture), where it starts, where it ends]. Its plain part repeats, turned over each time (`on`: as it is), so
// nothing on it is ever stretched. With its unit known: as many more of them as come nearest, what's left shared out
function cuts([a, b, from, to, count], on, long, extra) {
	const out = []; let at = 0;
	const put = (p, q, len) => { if (Math.abs(q - p) > 1e-6) { out.push([p, q, at, at + len]); at += len; } };
	if (extra < .01) return [[0, 1, 0, long + extra]];
	if (count) {
		const more = extra / 2 / long, unit = (b - a) / count, units = clamp(Math.floor((b - a + more) / unit + .5), 1, 15 * count);
		const k = (to - from + more) / (to - from + (units - count) * unit), rest = units % count, half = [[0, from, 1], [from, a, k], [a, a + rest * unit, k]];
		for (let i = 0; i < (units - rest) / count; i++) half.push([a, b, k]);
		half.push([b, to, k]);
		for (const [p, q, s] of half) put(p, q, (q - p) * long * s);
		put(to, 1 - to, (1 - 2 * to) * long);
		for (const [p, q, s] of half.reverse()) put(1 - q, 1 - p, (q - p) * long * s);
		return out;
	}
	const plain = (b - a) * long, times = (plain + extra / 2) / plain, n = Math.min(15, on ? Math.floor(times + .5) : 1 + 2 * Math.floor(times / 2)), each = (plain + extra / 2) / n;
	const run = (p, q) => { for (let i = 0; i < n; i++) if (on || i % 2 === 0) put(p, q, each); else put(q, p, each); };
	put(0, a, a * long); run(a, b); put(b, 1 - b, (1 - 2 * b) * long); run(1 - b, 1 - a); put(1 - a, 1, a * long);
	return out;
}
// part of a picture, on the screen's own pixels so nothing shows between it and the next
function patch(c, p, [u0, u1, x0, x1], [v0, v1, y0, y1]) {
	const t = c.getTransform(), l = Math.round(t.a * x0 + t.e), r = Math.round(t.a * x1 + t.e), top = Math.round(t.d * y0 + t.f), low = Math.round(t.d * y1 + t.f), w = p.width, h = p.height;
	if (r <= l || low <= top) return;
	c.save(); c.setTransform(u1 < u0 ? -1 : 1, 0, 0, v1 < v0 ? -1 : 1, u1 < u0 ? r : l, v1 < v0 ? low : top);
	c.drawImage(p, Math.min(u0, u1) * w, Math.min(v0, v1) * h, Math.abs(u1 - u0) * w, Math.abs(v1 - v0) * h, 0, 0, r - l, low - top); c.restore();
}
// one of a frame's pictures, round the map and the bar inside it
function drawSkin(c, m, p) {
	const b = m.b, S = 2 * m.short, size = S * (b.scale || 1.5), out = (size - S) / 2, x = -m.hw - out, up = m.inside ? m.up : 0, y = -m.hh - out - (m.under ? 0 : up), wide = m.w - S, tall = m.h - S + up;
	const known = b.fit.x.length > 2, put = ([p0, p1, a, z], o) => [p0, p1, o + a, o + z];
	let cols, rows;
	if (!m.round && (Math.abs(wide) + Math.abs(m.h - S) > .5 || m.inside && known)) { cols = cuts(b.fit.x, b.fit.on, size, wide); rows = cuts(b.fit.y, b.fit.on, size, tall); }
	else { cols = [[0, 1, 0, size]]; rows = up ? [[0, CUT, 0, size * CUT], [CUT, 1 - CUT, size * CUT, size * (1 - CUT) + up], [1 - CUT, 1, size * (1 - CUT) + up, size + up]] : [[0, 1, 0, size]]; }
	const middle = q => Math.min(q[0], q[1]) >= .25 && Math.max(q[0], q[1]) <= .75;
	for (const col of cols) for (const row of rows) if (cols.length === 1 || !middle(col) || !middle(row)) patch(c, p, put(col, x), put(row, y));
}
// its zone bar's: two halves, meeting along the panel's middle
function drawStrip(c, m, p) {
	const { k, out, line, at, as } = m.strip, top = m.under ? m.hh + at + line : -m.hh - at - line - BAR, mid = top + BAR / 2;
	const over = (as.edge + as.line) * k, part = Math.min(.5, (as.edge + as.line + BAR / 2 / k) / as.h), across = [0, 1, -out - as.side * k, out + as.side * k];
	patch(c, p, across, [1 - part, 1, mid, top + BAR + over]); patch(c, p, across, [0, part, top - over, mid]);
}
// what stands at the bar's ends: drawn for the right one, turned over for the left
function drawEnds(c, m, p) {
	const { k, out, line, at } = m.strip, [past, size] = m.b.ends.map(v => v * k), y = (m.under ? 1 : -1) * (m.hh + at + line + BAR / 2), high = [0, 1, y - size / 2, y + size / 2];
	patch(c, p, [0, 1, out + past - size / 2, out + past + size / 2], high); patch(c, p, [1, 0, -out - past - size / 2, -out - past + size / 2], high);
}
// a picture in greys, in a colour
const dyed = new WeakMap();
function inColour(p, colour) {
	const key = colour.map(Math.round).join(), was = dyed.get(p);
	if (was && was.key === key) return was.cv;
	const cv = was ? was.cv : document.createElement("canvas"), q = cv.getContext("2d"); cv.width = p.width; cv.height = p.height;
	q.drawImage(p, 0, 0); q.globalCompositeOperation = "multiply"; q.fillStyle = css(colour); q.fillRect(0, 0, cv.width, cv.height);
	q.globalCompositeOperation = "destination-in"; q.drawImage(p, 0, 0); dyed.set(p, { key, cv });
	return cv;
}
const dyeOf = (m, look) => m.b.dye && rgb(look.dyes?.[m.border] || m.b.dye);
// the light on it, added over all the rest
function drawGlow(c, m, look, pic) {
	const lights = m.b.lights;
	if (!lights) return false;
	const each = (part, draw, many) => { for (let i = 0; i < (Array.isArray(many) ? many.length : 1); i++) {
		const p = pic(`frames/${m.border}-${part}-glow${Array.isArray(many) ? i + 1 : ""}.webp`);
		if (!p) continue;
		const [of, much] = Array.isArray(many) ? many[i] : [];
		draw(c, m, of ? inColour(p, (of === "dye" ? dyeOf(m, look) : rgb(of)).map(v => v * much)) : p);
	} };
	c.save(); c.globalCompositeOperation = "lighter";
	each(m.round ? "round" : "square", drawSkin, lights);
	if (m.strip && (m.b.barLights || m.b.dye)) each("bar", drawStrip, m.b.dye ? lights : 1);
	if (m.strip && m.b.ends) each("ends", drawEnds, 1);
	c.restore();
	return true;
}

/* ---- the zone bar ---- */
// (the game's own pictures for these two, drawn ones until they've loaded)
let art = () => null;
function lens(c, x, y, s) {
	const p = art("icons/tracking.webp");
	if (p) { c.drawImage(p, x - s * .58, y - s * .58, s * 1.16, s * 1.16); return; }
	c.save(); c.translate(x, y); c.scale(s / 18, s / 18);
	c.fillStyle = "#0d0a08"; c.strokeStyle = "#a5793f"; c.lineWidth = 1.2; c.beginPath(); c.roundRect(-8.2, -8.2, 16.4, 16.4, 2.4); c.fill(); c.stroke();
	c.lineCap = "round"; c.strokeStyle = "#7d5528"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(1.8, 1.8); c.lineTo(5.2, 5.2); c.stroke();
	c.fillStyle = "#33414c"; c.strokeStyle = "#cfd3d8"; c.lineWidth = 1.3; c.beginPath(); c.arc(-1.3, -1.3, 4, 0, TAU); c.fill(); c.stroke();
	c.strokeStyle = "rgb(255 255 255 / .7)"; c.lineWidth = 1; c.beginPath(); c.arc(-1.3, -1.3, 2.3, 3.4, 4.6); c.stroke();
	c.restore();
}
function calendar(c, x, y, s) {
	const p = art("icons/calendar.webp");
	if (p) { c.drawImage(p, x - s * .58, y - s * .58, s * 1.16, s * 1.16); return; }
	c.save(); c.translate(x, y); c.scale(s / 18, s / 18);
	c.fillStyle = "#1a0f05"; c.strokeStyle = "#a5793f"; c.lineWidth = 1.2; c.beginPath(); c.roundRect(-8.2, -8.2, 16.4, 16.4, 2.4); c.fill(); c.stroke();
	c.fillStyle = "#f4b942"; c.fillRect(-6.4, -6.2, 12.8, 12.6); c.fillStyle = "#b3531c"; c.fillRect(-6.4, -6.2, 12.8, 3.6);
	c.strokeStyle = "#9b5f16"; c.lineWidth = .8; c.beginPath();
	for (const v of [-2.1, 2.1]) { c.moveTo(v, -2.6); c.lineTo(v, 6.4); }
	for (const v of [.5, 3.5]) { c.moveTo(-6.4, v); c.lineTo(6.4, v); }
	c.stroke(); c.restore();
}
function write(c, text, x, y, colour, outlined) {
	if (outlined) { c.lineJoin = "round"; c.lineWidth = 3; c.strokeStyle = "#000"; c.strokeText(text, x, y); }
	else { c.fillStyle = "rgb(0 0 0 / .8)"; c.fillText(text, x + .8, y + .8); }
	c.fillStyle = colour; c.fillText(text, x, y);
}
function cut(c, text, room) {
	if (c.measureText(text).width <= room) return text;
	while (text.length > 2 && c.measureText(text + "…").width > room) text = text.slice(0, -1).trimEnd();
	return text + "…";
}
// the pieces along a straight bar from x0 to x1, its middle at y, `inset` in from its ends
function pieces(c, m, x0, x1, y, inset, zone, time, outlined) {
	const clear = (side, from, wide, high) => { let a = from; for (let i = 0; m.r && i < 300 && !inCorners(m, side * (Math.max(-x0, x1) - a - wide / 2), y, inset + Math.min(wide, high) / 2); i++) a += .5; return a; };
	let left = clear(-1, inset, ICON, ICON), right = clear(1, inset, ICON, ICON);
	lens(c, x0 + left + ICON / 2, y, ICON); left += ICON + 5;
	calendar(c, x1 - right - ICON / 2, y, ICON); right += ICON + 5;
	c.textBaseline = "middle"; c.font = `700 13px ${SERIF}`; c.textAlign = "right"; write(c, time, x1 - right, y + .5, "#fff", outlined);
	right += c.measureText(time).width + 7;
	c.textAlign = "left"; write(c, cut(c, zone[0], x1 - x0 - left - right), x0 + left, y + .5, zone[1], outlined);
}
function curvedBar(c, m, look, zone, time) {
	const r0 = m.hw, r1 = r0 + CURVED, mid = r0 + CURVED / 2, cap = CURVED / 2 / mid;
	const lo = Math.max(Math.acos(r0 / r1), Math.PI / 6 + (STEP / 2 + 2) / (r0 + m.gap)), rim = m.b.framed ? clamp(2 * look.thick / 100, 1, 4) : 0;
	const arc = (w, s) => { c.beginPath(); c.arc(0, 0, mid, -Math.PI + lo + cap, -lo - cap); c.lineCap = "round"; c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
	if (m.border !== "none") { if (rim) arc(CURVED, lineColour(m, look)); arc(CURVED - rim * 2, PLATE); }
	const icon = 14, bare = m.border === "none", spot = (from, right) => { const a = right ? -lo - from / mid : -Math.PI + lo + from / mid; return [Math.cos(a) * mid, Math.sin(a) * mid]; };
	let left = 3 + rim, right = left;
	lens(c, ...spot(left + icon / 2), icon); left += icon + 4;
	calendar(c, ...spot(right + icon / 2, true), icon); right += icon + 4;
	// (the clock sits level where the band slopes: small enough there to stay on it)
	let fit = 1;
	for (let i = 0; i < 3; i++) { const tilt = Math.abs(HALF_PI - lo - (right + 14 * fit) / mid); fit = Math.min(1, (CURVED / 2 - 2) / (14 * Math.sin(tilt) + 5 * Math.cos(tilt))); }
	c.font = `700 ${13 * fit}px ${SERIF}`; c.textBaseline = "middle"; c.textAlign = "center";
	const tw = c.measureText(time).width; write(c, time, ...spot(right + tw / 2, true), "#fff", bare); right += tw + 6;
	// (the zone's name, letter by letter round the curve, in the middle of its room)
	c.font = `700 12.5px ${SERIF}`;
	const length = (Math.PI - 2 * lo) * mid, name = cut(c, zone[0], length - left - right), wide = c.measureText(name).width;
	let s = clamp(length / 2 - wide / 2, left, length - right - wide);
	for (let i = 0; i < name.length; i++) {
		const w = c.measureText(name.slice(0, i + 1)).width - c.measureText(name.slice(0, i)).width, a = -Math.PI + lo + (s + w / 2) / mid;
		c.save(); c.translate(Math.cos(a) * mid, Math.sin(a) * mid); c.rotate(a + HALF_PI); write(c, name[i], 0, .5, zone[1], bare); c.restore();
		s += w;
	}
}

/* ---- all of it ---- */
// what lies under the map: the frame's shadow on the page and the bar's plate
function drawUnder(c, m) {
	if (m.drawn) return;
	c.save(); c.shadowColor = "rgb(0 0 0 / .55)"; c.shadowBlur = 26; c.shadowOffsetY = 7;
	trace(c, block(m)); c.fillStyle = PLATE; c.fill(); c.restore();
}
// what lies over it. `pic` gives a picture once it has loaded; `px` is how many of the screen's own pixels a unit is
function drawOver(c, m, look, zone, time, pic, px) {
	art = pic;
	const o = block(m), flip = m.under ? 1 : -1;
	if (m.drawn) {
		if (m.inside) { const y = m.under ? m.hh - .5 : -m.hh - m.up; c.fillStyle = PLATE; c.fillRect(-m.hw, y, m.w, m.up + .5); }
		// (its picture, its coloured part over that; a bar with a crest of its own lies under the frame, any other over it)
		const shape = m.round ? "round" : "square", dye = dyeOf(m, look);
		const both = (part, draw) => { const p = pic(`frames/${m.border}-${part}.webp`), q = dye && pic(`frames/${m.border}-${part}-dye.webp`); if (p) draw(c, m, p); if (p && q) draw(c, m, inColour(q, dye)); };
		const strip = () => { if (m.strip) both("bar", drawStrip); if (m.strip && m.b.ends) { const p = pic(`frames/${m.border}-ends.webp`); if (p) drawEnds(c, m, p); } };
		if (m.b.bar) strip();
		both(shape, drawSkin);
		if (!m.b.bar) strip();
	} else if (m.b.framed) {
		const tint = rgb(look.colour), gloss = toward(tint, 255, m.b.pale);
		drawBand(c, px, o, m.band, (t, lit) => shade(m.border, tint, gloss, t, lit));
	} else if (m.border === "dark" && m.round) {
		const u = m.w / 256, tint = [29, 20, 7], gloss = [30, 22, 13];
		c.lineWidth = 7.5 * u; c.strokeStyle = "rgb(4 3 2)"; c.beginPath(); c.arc(0, 0, m.hw - 3.75 * u, 0, TAU); c.stroke();
		drawBand(c, px, { circle: m.hw - u }, 5 * u, (t, lit) => shade("metallic", tint, gloss, t, lit));
	} else if (m.border === "dark" && m.r) {
		const band = (d, w, s) => { trace(c, { x0: o.x0 + d, y0: o.y0 + d, x1: o.x1 - d, y1: o.y1 - d, r: o.r - d }); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
		band(m.band / 2, m.band, "rgb(26 22 17)"); band(m.band * .07, m.band * .14, "rgb(4 3 2)"); band(m.band * .9, m.band * .2, "rgb(4 3 2)");
	} else if (m.border === "dark") {
		c.lineWidth = DARK_LINE; c.strokeStyle = PLATE; c.strokeRect(o.x0 + 1.5, o.y0 + 1.5, o.x1 - o.x0 - 3, o.y1 - o.y0 - 3);
	}
	// the bar and what's in it
	const bare = !m.plate || m.border === "none", edge = m.hh * flip;
	if (m.bar === "curved") curvedBar(c, m, look, zone, time);
	else if (m.strip) {
		const { k, out, line, at, as } = m.strip;
		pieces(c, m, -out, out, (m.under ? 1 : -1) * (m.hh + at + line + BAR / 2), 3 + line + (as.room || 0) * k, zone, time, false);
	} else if (m.bar === "straight" || m.bar === "text") {
		const y = m.inside ? edge + flip * BAR / 2 : edge + flip * ((m.reach || 0) + BAR / 2), x = m.hw + (m.inside ? 0 : m.reach);
		if (m.round && m.plate && m.border !== "none") {
			c.fillStyle = PLATE; c.fillRect(-x, y - BAR / 2, x * 2, BAR);
			if (m.b.framed) { const t = clamp(2 * look.thick / 100, 1, 4); c.lineWidth = t; c.strokeStyle = lineColour(m, look); c.strokeRect(-x + t / 2, y - BAR / 2 + t / 2, x * 2 - t, BAR - t); }
		}
		pieces(c, m, -x, x, y, 3 + (m.inside ? m.clear : m.round && m.b.framed ? m.w * 7.5 / 256 : m.plate && !m.round ? m.band : 0), zone, time, bare);
	} else {
		// (no bar: what was in it goes to the map's corners, or by a round map's edge)
		c.font = `700 13px ${SERIF}`; c.textBaseline = "middle"; c.textAlign = "right";
		if (m.round) {
			const y = (m.hh + m.past + 11) * flip, x = m.hw / 2;
			lens(c, -x, y, ICON); calendar(c, x, y, ICON); c.textAlign = "left"; write(c, time, x + ICON / 2 + 5, y, "#fff", true);
		} else {
			let d = 3 + (m.drawn ? m.clear : m.band); const n = d;
			for (let i = 0; m.r && i < 200 && !inCorners(m, m.hw - d - ICON / 2, (m.hh - n - ICON / 2) * flip, n + ICON / 2); i++) d += .5;
			const y = (m.hh - n - ICON / 2) * flip;
			lens(c, -m.hw + d + ICON / 2, y, ICON); calendar(c, m.hw - d - ICON / 2, y, ICON); write(c, time, m.hw - d - ICON - 5, y, "#fff", true);
		}
	}
}
// where you are, under the map
function drawCoords(c, m, text) {
	if (!m.coords) return;
	c.font = '600 11.5px "Segoe UI", system-ui, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; write(c, text, 0, m.coords, "#fff", true);
}
// the tray's button: + to open it, − to fold it away
function drawToggle(c, [x, y], open) {
	c.save(); c.translate(x, y);
	const g = c.createLinearGradient(-7, -8, 7, 8); g.addColorStop(0, "#b1332a"); g.addColorStop(1, "#5c0f0b");
	c.beginPath(); c.roundRect(-8.5, -8.5, 17, 17, 3.5); c.fillStyle = "#0b0806"; c.fill();
	c.beginPath(); c.roundRect(-7, -7, 14, 14, 2.5); c.fillStyle = g; c.fill(); c.lineWidth = 1.3; c.strokeStyle = "#a8a49a"; c.stroke();
	c.fillStyle = "#ffd21f"; c.fillRect(-4.2, -1.2, 8.4, 2.4); if (!open) c.fillRect(-1.2, -4.2, 2.4, 8.4);
	c.restore();
}
// how far in from the map's edge its markers stay
const clearIn = m => m.drawn ? m.clear : m.band;

return { BORDERS, TRAY, drawCoords, drawToggle, PLATE, BUTTON, BAR, sizeOf, measure, slots, arrange, zoomers, drawUnder, drawOver, drawGlow, block, trace, inCorners, clearIn, SERIF, rgb, css, shade, toward };
})();
