// The minimap's frame: its borders, zone bar, addon buttons and + and −, measured as the addon measures them.
// Everything here is in the game's UI units from the map's middle, x right and y down.
const FRAME = (() => {
const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

const BAR = 23, CURVED = 18, ICON = 18, STEP = 33, BUTTON = 15.5, CORNER = .16, DARK_LINE = 3;
const REACH = 60 / 480, INSET = 10 / 480, FIT = 1 + REACH, CUT = 320 / 1440;
const TRAY = { columns: 4, cell: 34, toggle: 18, held: 7 };
const PLATE = "rgb(18 14 10)";
const STRIP = { w: 1104, h: 288, across: 1080, side: 12, edge: 19, line: 28 };
const BORDERS = {
	dark: { name: "Default" },
	metallic: { name: "Metallic", framed: true, pale: .45, lift: 0 },
	jewel: { name: "Glossy", framed: true, pale: .95, lift: .22 },
	none: { name: "None" },
	runestone: { name: "Runestone", drawn: true, clear: 10 / 480 },
	serpent: { name: "Serpent", drawn: true, clear: 15 / 480 },
	kraken: { name: "Kraken", drawn: true, clear: 20 / 480, under: true, at: 10 / 480, arms: .236, head: [.26, .468] }
};

/* ---- the look, worked out ---- */
// the map's own size for a look: a drawn frame's outer edge is the size, its map inside that
function sizeOf(look) {
	const drawn = BORDERS[look.border].drawn;
	if (look.shape === "round" || (drawn && look.w === look.h)) {
		const s = Math.min(look.w, look.h) / (drawn ? FIT : 1);
		return [s, s];
	}
	return [look.w, look.h];
}
// a look on a map w by h: which border and bar it really has there, and how far each reaches
function measure(look, w, h) {
	const round = look.shape === "round";
	let border = look.border;
	// (a drawn frame is round or square: any other shape has the default border)
	if (BORDERS[border].drawn && !round && look.w !== look.h) border = "dark";
	const b = BORDERS[border], drawn = !!b.drawn, hw = w / 2, hh = h / 2;
	const bar = look.bar === "curved" && (!round || drawn) ? "straight" : look.bar;
	const plate = bar === "straight" || bar === "curved", shown = bar !== "hidden";
	const share = b.framed ? 5 / 256 * look.thick / 100 : 7.5 / 256;
	const m = { round, border, b, drawn, bar, plate, shown, w, h, hw, hh, share, under: !!b.under, reach: 0, band: 0, up: 0, r: 0, inside: false, strip: null, gap: look.gap };
	if (drawn) {
		m.reach = hw * REACH; m.clear = hw * b.clear; m.inside = !round && plate;
		if (m.inside) m.up = BAR + hw * INSET;
		else if (round && plate) {
			const out = hw * FIT, k = 2 * out / STRIP.across;
			m.strip = { k, out, line: STRIP.line * k, at: hw * (b.at ?? REACH) };
		}
	} else if (!round && look.rounded) {
		const framed = b.framed || border === "dark", bars = framed && plate;
		const P = bars ? Math.min(w, (h + BAR) / (1 - share)) : Math.min(w, h);
		m.band = framed ? share * P : 0; m.up = bars ? BAR + m.band : 0; m.r = CORNER * P;
	} else if (b.framed) { m.band = share * Math.min(w, h); if (!round && plate) m.up = BAR + m.band; }
	else if (border === "dark") { if (round) m.band = share * w; else m.reach = DARK_LINE; }
	// how far it all goes past the map's edge, the addon buttons round it too
	const past = drawn ? hw * Math.max(REACH, round && b.arms || 0) : 0, ring = past + m.gap + 16;
	let over = m.strip ? m.strip.at + m.strip.line * 2 + BAR + STRIP.edge * m.strip.k
		: m.inside ? m.up + m.reach : m.up ? m.up
		: shown ? (bar === "curved" ? CURVED : BAR) + (round ? 0 : m.reach) + (drawn ? m.reach : 0)
		: round ? (drawn ? past : 0) + BAR : m.reach;
	if (drawn && !m.inside && !m.strip) over = Math.max(over, m.reach);
	const far = Math.max(ring, b.head ? hh * b.head[1] + 2 : 0);
	m.past = past; m.over = over; m.other = Math.max(past, b.head ? hh * b.head[1] : 0, m.reach);
	m.coords = look.coords ? (m.under ? hh + over + 9 : hh + Math.max(m.reach, past) + 13) : 0;
	const slack = look.bare ? 3 : drawn ? 12 : 6, e = look.tray || look.bare ? { l: past + slack, r: past + slack, t: m.under ? m.other + 3 : over + slack, b: (m.under ? over : m.other) + slack }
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
	if (m.b.head) { const h = m.hh * m.b.head[1]; taken.push([0, -(m.hh + h / 2), m.hh * m.b.head[0], h / 2]); }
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
		if (m.drawn) for (let i = 0; i < 50 && !pair.every(p => Math.hypot(pull * cx + p[0] - mx, pull * cy + p[1] - my) + 10.5 <= m.hw - m.clear); i++) pull -= .02;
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
		const p = pic(`frames/${m.border}-${m.round ? "round" : "square"}.webp`), s = m.w * 1.5, x = -s / 2;
		if (p && !m.inside) c.drawImage(p, x, x, s, s);
		else if (p) {
			// (round map and bar together: its corners as drawn, its straight sides as long as it takes)
			const y = x - (m.under ? 0 : m.up), high = s * CUT, ph = p.height, pw = p.width;
			c.drawImage(p, 0, 0, pw, ph * CUT, x, y, s, high);
			c.drawImage(p, 0, ph * CUT, pw, ph * (1 - 2 * CUT), x, y + high - .2, s, s + m.up - 2 * high + .4);
			c.drawImage(p, 0, ph * (1 - CUT), pw, ph * CUT, x, y + s + m.up - high, s, high);
		}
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
		const { k, out, line, at } = m.strip, top = m.under ? m.hh + at + line : -m.hh - at - line - BAR, p = pic(`frames/${m.border}-bar.webp`);
		if (p) {
			// (its two halves, meeting along the panel's middle)
			const over = (STRIP.edge + STRIP.line) * k, part = Math.min(.5, (STRIP.edge + STRIP.line + BAR / 2 / k) / STRIP.h), x = -out - STRIP.side * k, w = 2 * -x, h = over + BAR / 2;
			c.drawImage(p, 0, p.height * (1 - part), p.width, p.height * part, x, top + BAR / 2 - .3, w, h + .3);
			c.drawImage(p, 0, 0, p.width, p.height * part, x, top - over, w, h);
		}
		pieces(c, m, -out, out, top + BAR / 2, 3 + line, zone, time, false);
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

return { BORDERS, TRAY, drawCoords, drawToggle, PLATE, BUTTON, BAR, sizeOf, measure, slots, arrange, zoomers, drawUnder, drawOver, block, trace, inCorners, clearIn, SERIF, rgb, css, shade, toward };
})();
