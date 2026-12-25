// The minimap on this page: the painted map, its markers and everything you can do to it. Its frame is frame.js's.
{
const $ = id => document.getElementById(id);
const box = $("mapbox"), canvas = $("map"), ctx = canvas.getContext("2d"), tip = $("tip"), menu = $("menu"), hint = $("hint"), zoomers = $("zoomers");
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches, PHONE = matchMedia("(max-width: 860px)");
const F = FRAME, BORDERS = F.BORDERS, SERIF = F.SERIF;
const W = WORLD, YARD = W.yard, NEAR = 500, FAR = 10000, STOCK = 233, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const yardsOf = px => Math.round(px * YARD);
const say = n => n.toLocaleString("en-US") + (n === 1 ? " yard" : " yards");

/* ---- pictures ---- */
let dirty = true, loaded = 0, coming = 0;
const pics = {};
function pic(src) {
	let p = pics[src];
	if (!p) {
		p = pics[src] = new Image(); coming++;
		// (unpacked before it's wanted, so the page never stops for it as you scroll)
		const got = as => { p.as = as; p.ready = true; loaded++; coming--; dirty = true; };
		p.onload = () => { if (window.createImageBitmap) createImageBitmap(p).then(got, () => got(p)); else got(p); };
		p.onerror = () => { coming--; };
		p.src = "img/" + src;
	}
	return p.ready ? p.as : null;
}

/* ---- state ---- */
const player = { x: W.start[0], y: W.start[1], a: Math.PI / 2, route: [], wait: 1.5, round: 0 };
const pan = { x: 0, y: 0, until: 0 };
// (the addon's own settings as it's installed, to start with)
const FRESH = { w: 198, h: 198, rounded: false, border: "dark", colour: "#f5c55a", thick: 100, bar: "straight", gap: 18, coords: false };
const look = { shape: "square", ...FRESH, tray: null, dyes: {} };
let hintUp = -1;
const BIGGEST = 2.4;     // on a large screen the minimap and its buttons grow to this and no further
let room = 280;          // the units across the box, at the closest a look is seen
const SIZES = { square: [310, 310], round: [310, 310], wide: [340, 206], tall: [206, 330] };
let mine = false, footsteps = true, yards = 1000, wanted = 1000, peeking = false, turning = false, turn = 0, always = false, areas = true;
let waypoint = null, placing = false, scene = "start", hover = false, pointer = null, C = 500, dpr = 1, geo = null, M = null;
const trail = [];
// the frames' own part: each has its place in the world, the light it throws and the light over the world behind it. The look you came with is put aside
// for it (`kept`) unless you pick one here (`chosen`); `home` is where you were walking
const SHOW = {
	runestone: { at: [2176, 1812], glow: "#59b4ff", mood: ["#a9cdf2", "#4f7db4", "#14233a"], words: "Carved stone, with runes that glow in the snow." },
	serpent: { at: [3150, 2010], glow: "#c99a2e", mood: ["#ffd98a", "#b9782a", "#2c1707"], words: "Golden scales that shimmer, its tail in its own mouth." },
	kraken: { at: [1840, 1672], glow: "#9a45ff", mood: ["#a88bf0", "#4a3690", "#0c0a26"], words: "Up from the deep, its arms around your map." },
	ent: { at: [1530, 1960], glow: "#5fae3a", mood: ["#c3d98a", "#4f7a35", "#0f1d0d"], words: "The old forest, awake: leaves, roots and glowing mushrooms." },
	skeletal: { at: [1436, 1338], glow: "#4fd0e6", mood: ["#b9dbdc", "#4a6f78", "#0c171b"], words: "A spine and ribs round your map, a horned skull on top." },
	bloodthorn: { at: [2280, 1020], glow: "#d0203a", mood: ["#f0a3a0", "#96303c", "#22070d"], words: "Roses in full bloom on a ring of thorns." },
	clockwork: { at: [2190, 2290], glow: "#e0a24a", mood: ["#f0cf98", "#96683a", "#1f140b"], words: "Brass cogs and glowing glass, wound by a clock." },
	scarab: { at: [3110, 2500], glow: "#ffb52e", mood: ["#ffe3a0", "#c08a35", "#0e2438"], words: "A sacred scarab lifts the sun on wings of blue and gold." },
	watcher: { at: [3510, 1150], glow: "#e0562e", mood: ["#eba58c", "#7d3340", "#1b0912"], words: "It has eyes all the way round, and they're all on you." },
	ornate: { at: [1922, 1372], glow: "dye", mood: ["#efe6cf", "#7d8a72", "#141d18"], words: "Carved ivory, with a ring in any colour you like." },
	vintage: { at: [2010, 2210], glow: "dye", mood: ["#e9d9b4", "#7a8a78", "#1a1a16"], words: "Old scrollwork, its paint in any colour you like." }
}, ORDER = Object.keys(SHOW);
let kept = null, chosen = false, stepAt = -1, home = null, fly = null;
let terrain = 100, ground = 0, level = 22, day = false;      // the terrain scene's slider and how much of it shows now, your level, a 24-hour clock
const tray = { on: true, open: true, corner: "bottomLeft", side: "left", x: null, y: 0 };
const den = { on: false, floor: 1, room: 0, step: 1, x: 501, y: 334, s: 0, ox: 0, oy: 0, tour: true, next: 0 };

/* ---- roads: the way from one point to another ---- */
const nodes = new Map(), segments = [];
for (const road of W.roads) road.forEach((p, i) => {
	const k = p.join();
	if (!nodes.has(k)) nodes.set(k, { p, to: [] });
	if (i) {
		const a = nodes.get(road[i - 1].join()), b = nodes.get(k), d = dist(a.p, b.p);
		a.to.push([b, d]); b.to.push([a, d]); segments.push([a, b]);
	}
});
function onRoad(p) {
	let best = null;
	for (const s of segments) {
		const [a, b] = [s[0].p, s[1].p], dx = b[0] - a[0], dy = b[1] - a[1];
		const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
		const q = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q);
		if (!best || d < best.d) best = { q, d, s };
	}
	return best;
}
function route(from, to) {
	const a = onRoad(from), b = onRoad(to);
	if (a.s === b.s || dist(from, to) < 25) return [to];
	const cost = new Map(), back = new Map(), open = new Set();
	for (const n of a.s) { cost.set(n, dist(a.q, n.p)); open.add(n); }
	while (open.size) {
		let n = null;
		for (const o of open) if (!n || cost.get(o) < cost.get(n)) n = o;
		open.delete(n);
		for (const [m, d] of n.to) {
			const c = cost.get(n) + d;
			if (c < (cost.get(m) ?? Infinity)) { cost.set(m, c); back.set(m, n); open.add(m); }
		}
	}
	let end = null;
	for (const n of b.s) if (cost.has(n) && (!end || cost.get(n) + dist(n.p, b.q) < cost.get(end) + dist(end.p, b.q))) end = n;
	if (!end) return [to];
	const way = [to, b.q];
	for (let n = end; n; n = back.get(n)) way.push(n.p);
	way.push(a.q);
	return way.reverse();
}

/* ---- markers ---- */
const FOLK = { flight: "Flight Master", innkeeper: "Innkeeper", mailbox: "Mailbox", repair: "Repair", trainer: "Trainer", vendor: "Vendor", banker: "Banker", auctioneer: "Auctioneer", stable: "Stable Master" };
const FIND = ["flight", "innkeeper", "mailbox", "repair", "trainer"];
const folk = [], SIDE = Object.fromEntries(W.towns.map(t => [t[0], t[4]])), WINGS = { h: "wings-horde", a: "wings-alliance", x: "wings-neutral" };
for (const [town, x, y, , , who] of W.towns) who.forEach((kind, i) => folk.push({ town, kind, x, y, i, n: who.length }));

function zoneAt(p, whole) {
	if (!whole) {
	for (const [name, x, y, r, side] of W.towns) if (dist(p, [x, y]) < r) return [name, side === "h" ? "#35e03a" : side === "a" ? "#ff5b45" : "#ffd45e"];
	for (const [name, x, y, r] of W.places) if (dist(p, [x, y]) < r) return [name, "#ffc62e"];
	}
	let best = ["", 1e9];
	for (const [name, seeds] of W.zones) for (const s of seeds) { const d = dist(p, s); if (d < best[1]) best = [name, d]; }
	return [best[0], "#ffc62e"];
}
const me = () => [player.x, player.y];
const centre = () => [player.x + pan.x, player.y + pan.y];

function nearest(kind) {
	let best = null;
	for (const f of folk) if (f.kind === kind) { const d = dist(me(), [f.x, f.y]); if (!best || d < best.d) best = { f, d }; }
	const n = yardsOf(best.d), s = Math.round(n / 7);
	return { f: best.f, yards: n, time: s < 60 ? Math.max(1, s) + " sec" : Math.round(s / 60) + " min" };
}
function setWaypoint(x, y, name) {
	waypoint = { x, y, name: name || "Waypoint" };
	player.route = route(me(), [x, y]); player.wait = 0;
	pan.x = pan.y = 0; pan.until = 0;
	hint.textContent = `${waypoint.name}: ${say(yardsOf(dist(me(), [x, y])))} away. You're on your way.`;
	dirty = true;
}
function clearWaypoint(text) {
	waypoint = null; player.route = []; player.wait = 2;
	hint.textContent = text; dirty = true;
}
function find(kind) {
	const n = nearest(kind);
	if (n.yards < 15) { hint.textContent = `The nearest ${FOLK[kind].toLowerCase()} is right here.`; return; }
	setWaypoint(n.f.x, n.f.y, `${FOLK[kind]}, ${n.f.town}`);
	zoomTo(clamp(n.yards * 2.5, 900, FAR));
}

/* ---- zoom ---- */
const slider = $("yards"), readout = $("yardsOut"), timesOut = $("times");
const toSlider = y => Math.log(y / NEAR) / Math.log(FAR / NEAR) * 100;
// (this page has the real terrain only as seen from far out, so it stays there while that shows)
const closest = () => scene === "terrain" && terrain > 0 ? 1900 : NEAR;
// a part opens at its own zoom, or as far out as the painted map needs to stay sharp at this size
function startAt(y, w, h) { return Math.max(y, Math.min(C / room, look.bare ? 9 : BIGGEST) * (look.bare ? .73 : 1) * Math.min(w, h) * YARD); }
function zoomTo(y) { wanted = clamp(y, closest(), FAR); slider.value = toSlider(wanted); dirty = true; }
slider.oninput = () => { wanted = NEAR * Math.pow(FAR / NEAR, slider.value / 100); dirty = true; };
$("in").onclick = () => den.on ? denStep(1) : zoomTo(wanted / 1.4);
$("out").onclick = () => den.on ? denStep(2) : zoomTo(wanted * 1.4);

/* ---- where everything goes ---- */
// The look laid out in the box, as big as it fits with all of it inside: the frame and what sticks out of
// it, the zone bar and the addon buttons round it. A unit is one of the game's; `u` how many pixels it is
function layout() {
	const [w, h] = F.sizeOf(look), e = F.measure(look, w, h).ext;
	const u = Math.min(C / room, look.bare ? 9 : BIGGEST, (C - 4) / (w + e.l + e.r), (C - 4) / (h + e.t + e.b));
	const cy = C / 2 + (e.t - e.b) / 2 * u;
	// (`up`: how far the line under the box can come up to it, clear of the buttons round its edge)
	return { w, h, u, cx: C / 2 + (e.l - e.r) / 2 * u, cy, up: Math.max(0, Math.round(C - cy - (h / 2 + e.b + 8) * u)) };
}
// a point of the map on the canvas, and back
function eye() {
	const g = geo, c = centre(), s = Math.min(g.w, g.h) * g.u / (yards / YARD);
	return { cx: g.cx, cy: g.cy, s, vx: c[0], vy: c[1], cos: Math.cos(turn), sin: Math.sin(turn) };
}
const toScreen = (e, x, y) => { const dx = (x - e.vx) * e.s, dy = (y - e.vy) * e.s; return [e.cx + dx * e.cos - dy * e.sin, e.cy + dx * e.sin + dy * e.cos]; };
const toWorld = (e, x, y) => { const dx = (x - e.cx) / e.s, dy = (y - e.cy) / e.s; return [e.vx + dx * e.cos + dy * e.sin, e.vy - dx * e.sin + dy * e.cos]; };
const unit = p => [(p[0] - geo.cx) / geo.u, (p[1] - geo.cy) / geo.u];
function inside(p, m) {
	const [x, y] = unit(p), d = m / geo.u + F.clearIn(M);
	if (M.round) return Math.hypot(x, y) < M.hw - d;
	return Math.abs(x) < M.hw - d && Math.abs(y) < M.hh - d && F.inCorners(M, x, y, d);
}
// the edge of the map on the way from its middle to a point
function edge(e, p, m) {
	const dx = p[0] - e.cx, dy = p[1] - e.cy, g = geo, a = Math.atan2(dy, dx), d = m + F.clearIn(M) * g.u, w = M.hw * g.u - d, h = M.hh * g.u - d;
	if (M.round) return [e.cx + Math.cos(a) * w, e.cy + Math.sin(a) * w, a];
	const k = Math.min(w / Math.abs(dx || 1e-6), h / Math.abs(dy || 1e-6)), q = [dx * k, dy * k];
	for (let i = 0; i < 60 && !F.inCorners(M, q[0] / g.u, q[1] / g.u, d / g.u); i++) { q[0] *= .99; q[1] *= .99; }
	return [e.cx + q[0], e.cy + q[1], a];
}

/* ---- drawing ---- */
// a quest's area: a soft-cornered patch round where it's done
const AREAS = [[1355, 640, 46], [1206, 524, 58], [1530, 610, 50], [1015, 868, 44], [1100, 1330, 60], [1735, 1560, 48], [2150, 945, 66], [2300, 1980, 56], [1510, 1655, 52]].map(([x, y, r], n) => {
	x += W.tile; y += W.tile;
	const pts = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, d = r * (.82 + .26 * Math.sin(i * 2.3 + n * 1.7)); return [x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d]; });
	const path = new Path2D(), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
	path.moveTo(...mid(pts[8], pts[0]));
	pts.forEach((p, i) => path.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % 9])));
	path.closePath();
	return path;
});
// each zone's border in the colour of its levels against yours, as the addon colours them
const bands = W.levels.map(([id, name, lo, hi, x, y, w, h]) => ({ id, name, lo, hi, x, y, w, h, colour: "", cv: document.createElement("canvas") }));
function dangerOf(lo, hi) {
	if (level >= hi + 5) return "rgb(140 140 140)";
	if (level > hi) return "rgb(64 191 64)";
	if (level >= lo) return "rgb(255 230 26)";
	return level >= lo - 2 ? "rgb(255 128 38)" : "rgb(255 26 26)";
}
function tinted(b) {
	const p = pic(`zones/${b.id}.webp`), colour = dangerOf(b.lo, b.hi);
	if (!p) return null;
	if (b.colour !== colour) {
		b.colour = colour; b.cv.width = b.cv.height = 128;
		const c = b.cv.getContext("2d"); c.drawImage(p, 0, 0, 128, 128);
		c.globalCompositeOperation = "source-in"; c.fillStyle = colour; c.fillRect(0, 0, 128, 128);
		// (soft where the picture itself ends)
		c.globalCompositeOperation = "destination-out";
		for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(0, 0, 9, 0); g.addColorStop(0, "#000"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(0, 0, 9, 128); c.translate(128, 0); c.rotate(Math.PI / 2); }
	}
	return b.cv;
}
let tint = 0;
// the painted land itself, on any canvas already set to the map's own units: `s` pixels to a unit, seen
// from (vx, vy) out to (rx, ry) either way
function land(c, vx, vy, rx, ry, s) {
	const all = pic("map/all.webp"), T = W.tile;
	if (all) {
		c.drawImage(all, 0, 0, W.w, W.h);
		// (past its north and west edges only sea: the picture's own, turned over)
		if (vy - ry < 0) { c.save(); c.scale(1, -1); c.drawImage(all, 0, 0, W.w, W.h); c.restore(); }
		if (vx - rx < 0) { c.save(); c.scale(-1, 1); c.drawImage(all, 0, 0, W.w, W.h); if (vy - ry < 0) { c.scale(1, -1); c.drawImage(all, 0, 0, W.w, W.h); } c.restore(); }
	}
	if (s <= .36) return;
	for (let j = Math.max(0, Math.floor((vy - ry) / T)); j <= Math.min(W.rows - 1, Math.floor((vy + ry) / T)); j++)
		for (let i = Math.max(0, Math.floor((vx - rx) / T)); i <= Math.min(W.cols - 1, Math.floor((vx + rx) / T)); i++) {
			const p = pic(`map/${i}_${j}.webp`);
			if (p) c.drawImage(p, i * T - 1, j * T - 1, 512, 512);
		}
}
function drawMap(e) {
	const g = geo, R = Math.hypot(g.w, g.h) * g.u / 2 / e.s;
	ctx.save();
	ctx.translate(e.cx, e.cy); ctx.rotate(turn); ctx.scale(e.s, e.s); ctx.translate(-e.vx, -e.vy);
	land(ctx, e.vx, e.vy, R, R, e.s * dpr);
	const real = ground > .004 && pic("map/terrain.webp");
	if (real) { ctx.globalAlpha = ground; ctx.drawImage(real, 0, 0, W.w, W.h); ctx.globalAlpha = 1; }
	if (tint > .01 && !turning) { ctx.globalAlpha = .6 * tint; for (const b of bands) { const p = tinted(b); if (p) ctx.drawImage(p, b.x, b.y, b.w, b.h); } ctx.globalAlpha = 1; }
	// (the game can't turn its quest areas, so they're away while the map turns with you)
	if (areas && !turning && scene !== "frames") { ctx.fillStyle = "rgb(38 126 238 / .27)"; ctx.strokeStyle = "rgb(128 200 255 / .85)"; ctx.lineWidth = 1.6 / e.s; for (const a of AREAS) { ctx.fill(a); ctx.stroke(a); } }
	ctx.restore();
}
function disc(x, y, r, fill, line) {
	ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
	if (line) { ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, r * .3); ctx.stroke(); }
}
// one of the game's own icons, its middle at (x, y) and its longer side `size`
function stamp(c, name, x, y, size) {
	const p = pic(`icons/${name}.webp`); if (!p) return;
	const k = size / Math.max(p.width, p.height); c.drawImage(p, x - p.width * k / 2, y - p.height * k / 2, p.width * k, p.height * k);
}
// the game's arrow, pointing along `a`, in a colour or its own silver
const arrows = {};
function arrow(c, x, y, a, size, colour) {
	let p = pic("icons/arrow.webp"); if (!p) return;
	if (colour) {
		let t = arrows[colour];
		if (!t) {
			t = arrows[colour] = document.createElement("canvas"); t.width = t.height = 32; const q = t.getContext("2d");
			q.drawImage(p, 0, 0); q.globalCompositeOperation = "multiply"; q.fillStyle = colour; q.fillRect(0, 0, 32, 32); q.globalCompositeOperation = "screen"; q.globalAlpha = .28; q.fillRect(0, 0, 32, 32);
			q.globalAlpha = 1; q.globalCompositeOperation = "destination-in"; q.drawImage(p, 0, 0);
		}
		p = t;
	}
	c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.shadowColor = "rgb(0 0 0 / .9)"; c.shadowBlur = 3; c.drawImage(p, -size / 2, -size / 2, size, size); c.restore();
}
/* ---- inside a dungeon ---- */
const PAGE = [1002, 668], SCARLET = W.monastery;
const roomOf = () => SCARLET[den.floor][1][den.room];
// a room's extent, or a whole floor's, on the floor's picture
function extent(rooms) {
	let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
	for (const [, parts] of rooms) for (const [x, y, w, h] of parts) { l = Math.min(l, x - w / 2); r = Math.max(r, x + w / 2); t = Math.min(t, y - h / 2); b = Math.max(b, y + h / 2); }
	return [l, t, r, b];
}
// where the view goes: close up on the room, or the whole floor cut to its rooms
function denAim() {
	const w = geo.w, h = geo.h, fit = Math.min(w / PAGE[0], h / PAGE[1]), zoomFor = ([l, t, r, b], fill) => Math.min(fill * w / (r - l + 48), fill * h / (b - t + 48)) / fit;
	const close = Math.max(2, zoomFor(extent([roomOf()]), .6)), all = extent(SCARLET[den.floor][1]);
	const e = den.step === 1 ? extent([roomOf()]) : all, zoom = clamp(den.step === 1 ? close : Math.min(zoomFor(all, .9), close / 1.25), 1, 6), s = fit * zoom;
	const over = (v, size, view) => { const m = Math.max(0, (size * s - view) / 2 / s); return clamp(v, size / 2 - m, size / 2 + m); };
	const x = over((e[0] + e[2]) / 2 + den.ox, PAGE[0], w), y = over((e[1] + e[3]) / 2 + den.oy, PAGE[1], h);
	den.ox = x - (e[0] + e[2]) / 2; den.oy = y - (e[1] + e[3]) / 2;
	if (!den.dragged) den.ox = den.oy = 0;
	return { x, y, s };
}
function denStep(n) { den.step = n; den.ox = den.oy = 0; den.dragged = false; dirty = true; }
function toRoom(floor, room, by) {
	if (by) den.tour = false;
	if (floor !== den.floor) dissolve();
	const other = floor !== den.floor;
	den.floor = floor; den.room = room; den.ox = den.oy = 0; den.dragged = false; if (other) den.s = 0;
	denSync(); dirty = true;
}
function drawDen() {
	const g = geo, k = den.s, p = pic(`dungeon/${den.floor + 1}.webp`);
	ctx.setTransform(g.u * dpr, 0, 0, g.u * dpr, g.cx * dpr, g.cy * dpr);
	ctx.fillStyle = "rgb(33 28 20)"; ctx.fillRect(-g.w, -g.h, g.w * 2, g.h * 2);
	ctx.save(); ctx.scale(k, k); ctx.translate(-den.x, -den.y);
	if (p) ctx.drawImage(p, 0, 0, ...PAGE);
	ctx.beginPath(); for (const [x, y, w, h] of roomOf()[1]) ctx.rect(x - w / 2, y - h / 2, w, h);
	ctx.fillStyle = `rgb(255 209 64 / ${.33 + (CALM ? 0 : .06 * Math.sin(performance.now() / 420))})`; ctx.fill();
	ctx.restore();
	// (the room above, the floor and its arrows below)
	const say = (text, x, y, colour) => { ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.strokeStyle = "rgb(0 0 0 / .85)"; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y); };
	const y = denArrows();
	ctx.font = `700 11.5px ${SERIF}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
	say(`${SCARLET[den.floor][0]}  ${den.floor + 1} / ${SCARLET.length}`, 0, y, "#fff");
	say("<", -70, y, "#ffd21f"); say(">", 70, y, "#ffd21f");
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const denArrows = () => M.hh - F.clearIn(M) - (M.round ? 20 : 12);
let shown = [];          // the markers drawn, for the mouse
function drawMarkers(e) {
	shown = [];
	const k = clamp(geo.u / 1.35, .72, 1.15) * (1 - .42 * clamp((yards - 3500) / 3000, 0, 1)), size = 23 * k;
	const mark = (p, name, wx, wy) => shown.push({ p, name, wx, wy });
	// the trail
	if (footsteps && scene === "pins" && yards < 3200) { ctx.fillStyle = "rgb(255 244 214 / .8)"; for (const t of trail) { const p = toScreen(e, t[0], t[1]); if (inside(p, 4)) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.7 * k, 0, TAU); ctx.fill(); } } }
	for (const [name, x, y, level] of W.dungeons) {
		const p = toScreen(e, x, y); if (!inside(p, 10)) continue;
		stamp(ctx, "dungeon", p[0], p[1], 34 * k); mark(p, `${name} (${level})`, x, y);
	}
	for (const [x, y] of W.quests) {
		const p = toScreen(e, x, y); if (!inside(p, 10)) continue;
		stamp(ctx, "quest", p[0], p[1], 27 * k); mark(p, "A quest starts here", x, y);
	}
	// townsfolk: one tidy row to a town, and from far out only the flight master
	// (innkeepers, mailboxes and flight masters to start with; the others where the page is about them)
	const here = folk.filter(f => scene === "pins" || f.kind === "flight" || f.kind === "innkeeper" || f.kind === "mailbox"), rows = {};
	for (const f of here) f.row = (rows[f.town] = (rows[f.town] ?? -1) + 1);
	for (const f of here) {
		const far = yards > 2300;
		if (far && f.kind !== "flight") continue;
		const c = toScreen(e, f.x, f.y), p = far ? c : [c[0] + (f.row - rows[f.town] / 2) * size * 1.06, c[1] + size * .95];
		if (!inside(p, size * .5)) continue;
		if (f.kind === "flight") stamp(ctx, WINGS[SIDE[f.town]], p[0], p[1], size * 1.2);
		else { const i = pic(`folk/${f.kind}.webp`); if (i) ctx.drawImage(i, p[0] - size / 2, p[1] - size / 2, size, size); }
		mark(p, `${FOLK[f.kind]}, ${f.town}`, f.x, f.y);
	}
	// the party: a dot, or an arrow on the edge
	if (scene !== "frames") for (const [name, colour, x, y] of party()) {
		const p = toScreen(e, x, y);
		if (inside(p, 8)) { disc(p[0], p[1], 5.2 * k, colour, "#120d08"); mark(p, name, x, y); }
		else { const q = edge(e, p, 15 * k); arrow(ctx, q[0], q[1], q[2], 36 * k, colour); mark(q, name, x, y); }
	}
	if (waypoint) {
		const p = toScreen(e, waypoint.x, waypoint.y);
		if (inside(p, 8)) {
			stamp(ctx, "waypoint", p[0], p[1], 30 * k);
			mark(p, waypoint.name, waypoint.x, waypoint.y);
		} else { const q = edge(e, p, 20 * k); arrow(ctx, q[0], q[1], q[2], 48 * k, "#ffd100"); mark(q, waypoint.name, waypoint.x, waypoint.y); }
	}
	// how far the game's own minimap goes, zoomed right out
	if (scene === "zoom" && yards > 620) {
		const p = toScreen(e, player.x, player.y), q = STOCK / YARD * e.s, fade = clamp((yards - 620) / 500, 0, 1);
		ctx.save(); ctx.globalAlpha = fade;
		ctx.beginPath(); ctx.arc(p[0], p[1], q, 0, TAU); ctx.fillStyle = "rgb(255 255 255 / .14)"; ctx.fill();
		ctx.lineWidth = 5; ctx.strokeStyle = "rgb(0 0 0 / .7)"; ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = "#fff"; ctx.stroke();
		const half = M.hh * geo.u, small = half < 160, lx = p[0] - (small ? 8 : 26), ly = p[1] - Math.max(q + (small ? 26 : 46), half * .48), text = "The game's minimap stops here", a = Math.atan2(ly + 9 - p[1], lx - p[0]), line = [p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q];
		ctx.beginPath(); ctx.moveTo(lx, ly + 9); ctx.lineTo(...line); ctx.lineWidth = 4.5; ctx.strokeStyle = "rgb(0 0 0 / .7)"; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
		if (ly > geo.cy - M.hh * geo.u + 14) {
			ctx.font = "600 " + (small ? 13 : 16) + 'px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
			ctx.lineWidth = 5; ctx.strokeStyle = "rgb(0 0 0 / .85)"; ctx.strokeText(text, lx, ly); ctx.fillStyle = "#fff"; ctx.fillText(text, lx, ly);
		}
		ctx.restore();
	}
	// you
	const p = toScreen(e, player.x, player.y), a = player.a + turn;
	if (inside(p, 6)) {
		arrow(ctx, p[0], p[1], a, 52 * k);
	} else { const q = edge(e, p, 16 * k); arrow(ctx, q[0], q[1], q[2], 42 * k); mark(q, "You", player.x, player.y); }
}
// the mage keeps up behind you; the others are where they are
function party() {
	const back = trail[Math.max(0, trail.length - 9)] || [player.x - 26, player.y + 12];
	return W.party.map((m, i) => i ? m : [m[0], m[1], back[0], back[1]]);
}

/* ---- addon buttons ---- */
const GLYPHS = [1, 2, 3, 4, 5, 6, 7].map(n => ({ n, share: null, slot: 0, x: null, y: null }));
let buttonsAt = 0, trayAt = 0, spots = [];
// the tray's back and the button that opens it
function drawTray(c) {
	const t = M.tray; if (!t) return;
	if (trayAt > .02) {
		c.save(); c.globalAlpha = .92 * trayAt; c.shadowColor = "rgb(0 0 0 / .5)"; c.shadowBlur = 14; c.shadowOffsetY = 5;
		c.fillStyle = F.PLATE; c.fillRect(tray.x, tray.y, t.w, t.h); c.restore();
	}
	F.drawToggle(c, t.toggle, tray.open);
}
function openTray(on) { tray.open = on; hint.textContent = on ? "Click the \u2212 to fold the tray away." : "Click the + in the minimap's corner to open the tray."; $("trayOpen").textContent = on ? "Close the tray" : "Open the tray"; dirty = true; }
// where you are on your zone's own map, as the game counts it
function coords() {
	const zone = zoneAt(me(), true)[0], b = bands.find(z => z.name === zone) || bands[0], at = (v, from, size) => clamp((v - from) / size * 100, 0, 100).toFixed(1);
	return `${at(player.x, b.x, b.w)}, ${at(player.y, b.y, b.h)}`;
}
function placeButtons() {
	spots = F.slots(M);
	const got = F.arrange(spots, GLYPHS.map(b => b.share));
	GLYPHS.forEach((b, i) => { b.slot = got[i]; });
}
// one of them put in slot `to`: those between it and where it was each move along one, closing up behind it
function putButton(b, to) {
	const from = b.slot, dir = Math.sign(from - to);
	if (!dir) return;
	for (const o of GLYPHS) if (o !== b && (o.slot - to) * dir >= 0 && (from - o.slot) * dir > 0) o.slot += dir;
	b.slot = to;
	for (const o of GLYPHS) o.share = spots[o.slot][2];
}
function drawButtons(c) {
	if (buttonsAt < .02) return;
	c.save(); c.globalAlpha = buttonsAt;
	for (const b of [...GLYPHS].sort((p, q) => (p === held) - (q === held))) {
		c.save(); c.translate(b.x, b.y); if (b === held) c.scale(1.12, 1.12);
		c.shadowColor = "rgb(0 0 0 / .6)"; c.shadowBlur = 8; c.shadowOffsetY = 3;
		c.beginPath(); c.arc(0, 0, 14.6, 0, TAU); c.fillStyle = "#0d0a07"; c.fill(); c.shadowColor = "transparent";
		// (a dim light behind the logo, so the dark ones stand out)
		const back = c.createRadialGradient(0, -2, 1, 0, 0, 13); back.addColorStop(0, "#544c42"); back.addColorStop(1, "#17120d"); c.fillStyle = back; c.fill();
		c.save(); c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.clip(); stamp(c, "addon-" + b.n, 0, 0, 25); c.restore();
		const ring = pic("icons/buttonring.webp"), s = F.BUTTON / 45; if (ring) c.drawImage(ring, -47.5 * s, -48 * s, 95 * s, 96 * s);
		c.restore();
	}
	c.restore();
}

/* ---- a frame of it ---- */
// the frame's two layers, under and over the map, drawn again only when something about them changes
const layers = [document.createElement("canvas"), document.createElement("canvas")];
const lit = $("lit");
let layerKey = "", old = null, oldAt = 0;
const paint = { colour: F.rgb(look.colour), thick: look.thick };
const hex = c => "#" + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
function frameLayers() {
	const g = geo, now = new Date(), time = (day ? now.getHours() : now.getHours() % 12 || 12) + ":" + String(now.getMinutes()).padStart(2, "0"), zone = den.on ? [roomOf()[0], "#ffc62e"] : zoneAt(me());
	const l = { ...look, colour: hex(paint.colour), thick: paint.thick };
	const key = [g.w, g.h, g.u, g.cx, g.cy, C, dpr, l.shape, l.rounded, l.border, l.colour, l.thick, l.bar, l.gap, l.dyes[l.border], time, zone[0], loaded].join();
	if (key === layerKey) return;
	layerKey = key;
	// (its light is a picture of its own over the map, brought up and down by the page's styles)
	const small = Math.round(canvas.width / 2), k = g.u * dpr / 2;
	if (lit.width !== small) lit.width = lit.height = small;
	const q = lit.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, small, small); q.setTransform(k, 0, 0, k, g.cx * dpr / 2, g.cy * dpr / 2);
	lit.hidden = !F.drawGlow(q, M, l, pic);
	layers.forEach((cv, i) => {
		if (cv.width !== canvas.width) cv.width = cv.height = canvas.width;
		const c = cv.getContext("2d"), px = g.u * dpr;
		c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.imageSmoothingQuality = "high";
		c.setTransform(px, 0, 0, px, g.cx * dpr, g.cy * dpr);
		if (i) F.drawOver(c, M, l, zone, time, pic, px); else F.drawUnder(c, M);
	});
}
function draw() {
	const g = geo, e = eye(), px = g.u * dpr;
	frameLayers();
	ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(layers[0], 0, 0);
	ctx.imageSmoothingQuality = "high";
	ctx.save();
	// (cut to its shape, a hair inside a border's outer edge)
	ctx.setTransform(px, 0, 0, px, g.cx * dpr, g.cy * dpr);
	if (M.r) { const b = F.block(M); F.trace(ctx, { ...b, x0: b.x0 + .4, y0: b.y0 + .4, x1: b.x1 - .4, y1: b.y1 - .4 }); ctx.clip(); }
	ctx.beginPath(); if (M.round) ctx.arc(0, 0, M.hw - (M.border === "none" ? 0 : .4), 0, TAU); else ctx.rect(-M.hw, -M.hh, M.w, M.h); ctx.clip();
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.fillStyle = "#85857f"; ctx.fillRect(0, 0, C, C);
	if (den.on) { shown = []; drawDen(); } else { drawMap(e); drawMarkers(e); }
	ctx.restore();
	ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layers[1], 0, 0);
	ctx.setTransform(px, 0, 0, px, g.cx * dpr, g.cy * dpr); drawTray(ctx); drawButtons(ctx); F.drawCoords(ctx, M, coords());
	if (old) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = oldAt; ctx.drawImage(old, 0, 0); ctx.globalAlpha = 1; }
	F.zoomers(M).forEach((p, i) => { const b = zoomers.children[i]; b.style.transform = `translate(${g.cx + p[0] * g.u}px, ${g.cy + p[1] * g.u}px) translate(-50%, -50%)`; b.style.setProperty("--u", g.u + "px"); });
	write(readout, say(Math.round(yards / 10) * 10) + " across");
	const more = yards * yards * M.w * M.h / Math.min(M.w, M.h) ** 2 * (M.round ? Math.PI / 4 : 1) / (Math.PI * STOCK * STOCK);
	write(timesOut, more < 1.5 ? "About what the game's own minimap shows" : `${Math.round(more).toLocaleString("en-US")} times the land the game's own minimap shows`);
}
const write = (n, s) => { if (n.textContent !== s) n.textContent = s; };
// the picture as it is now, faded out over what comes next
function dissolve() {
	if (CALM || !geo) return;
	const c = document.createElement("canvas"); c.width = c.height = canvas.width; c.getContext("2d").drawImage(canvas, 0, 0);
	old = c; oldAt = 1; dirty = true;
	lit.parentNode.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], 800);
}

/* ---- the world behind the page ---- */
// The same land from the same place at the same scale, on past the minimap's edges: the minimap is a window
// on it. Zoomed far out it stops where the painted land still fills the screen.
const world = $("world"), wctx = world.getContext("2d"), LAST = [2560, 1560];
let far = { x: player.x, y: player.y, s: 1 }, ending = false, worldKey = "", worldAt = null;
function drawWorld(dt) {
	const w = world.clientWidth, h = world.clientHeight, q = Math.min(1.25, dpr);
	if (!w || !geo) return;
	if (world.width !== Math.round(w * q)) world.width = Math.round(w * q);
	if (world.height !== Math.round(h * q)) world.height = Math.round(h * q);
	const b = box.getBoundingClientRect(), grown = b.width / C || 1, e = eye(), seen = b.bottom > 0 && b.top < h;
	let cx = b.left + e.cx * grown, cy = b.top + e.cy * grown, x = e.vx, y = e.vy, sc = Math.max(e.s * grown, w / 2700, h / 2000);
	if (ending) { cx = w / 2; cy = h / 2; [x, y] = LAST; sc = Math.max(w / 3400, h / 2300); }
	else if (!seen && far.cx !== undefined) { cx = far.cx; cy = far.cy; x = far.x; y = far.y; sc = far.s; }
	// (from one part's view to the next it glides; with the minimap it keeps step)
	const k = ending || far.apart > .01 ? 1 - Math.pow(.03, dt) : 1;
	far.apart = ending ? 1 : (far.apart || 0) * (1 - k);
	if (far.cx === undefined || CALM || k === 1) Object.assign(far, { x, y, cx, cy, s: sc });
	else { far.x = lerp(far.x, x, k); far.y = lerp(far.y, y, k); far.cx = lerp(far.cx, cx, k); far.cy = lerp(far.cy, cy, k); far.s = Math.exp(lerp(Math.log(far.s), Math.log(sc), k)); }
	// (a walk moves it less than a pixel a frame: it waits until that shows)
	const o = worldAt, still = o && Math.abs(far.x - o.x) * far.s < .5 && Math.abs(far.y - o.y) * far.s < .5;
	const key = [still ? o.x : far.x, still ? o.y : far.y, far.cx.toFixed(1), far.cy.toFixed(1), far.s.toFixed(4), ground.toFixed(2), tint.toFixed(2), level, den.on && den.floor, loaded, world.width, world.height].join();
	if (key === worldKey) return;
	worldKey = key; worldAt = { x: far.x, y: far.y };
	const c = wctx, f = far;
	c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#77776f"; c.fillRect(0, 0, world.width, world.height);
	const page = den.on && pic(`dungeon/${den.floor + 1}.webp`);
	if (page) {
		const z = Math.max(world.width / PAGE[0], world.height / PAGE[1]) * 1.1;
		c.drawImage(page, (world.width - PAGE[0] * z) / 2, (world.height - PAGE[1] * z) / 2, PAGE[0] * z, PAGE[1] * z);
		behind(); return;
	}
	c.setTransform(f.s * q, 0, 0, f.s * q, (f.cx - f.x * f.s) * q, (f.cy - f.y * f.s) * q);
	const rx = Math.max(f.cx, w - f.cx) / f.s, ry = Math.max(f.cy, h - f.cy) / f.s;
	land(c, f.x, f.y, rx, ry, f.s * q);
	const real = ground > .004 && pic("map/terrain.webp");
	if (real) { c.globalAlpha = ground; c.drawImage(real, 0, 0, W.w, W.h); c.globalAlpha = 1; }
	if (tint > .01) { c.globalAlpha = .6 * tint; for (const z of bands) { const p = tinted(z); if (p) c.drawImage(p, z.x, z.y, z.w, z.h); } c.globalAlpha = 1; }
	behind();
}
// on a narrow screen the minimap stays at the top, over its own piece of that world
const strip = $("strip"), sctx = strip.getContext("2d");
function behind() {
	if (!PHONE.matches) return;
	const r = strip.getBoundingClientRect(), k = world.width / world.clientWidth, w = Math.round(r.width * k), h = Math.round(r.height * k);
	if (!w || r.bottom < 0) return;
	if (strip.width !== w || strip.height !== h) { strip.width = w; strip.height = h; }
	sctx.drawImage(world, 0, Math.round(r.top * k), w, h, 0, 0, w, h);
}
new IntersectionObserver(l => { ending = l[0].isIntersecting; document.body.classList.toggle("ending", ending); }, { rootMargin: "0px 0px -35% 0px" }).observe($("install"));
// the light a border throws behind the minimap
const colourNow = () => BORDERS[look.border].dye ? look.dyes[look.border] || BORDERS[look.border].dye : look.colour;
function glow() { const g = SHOW[look.border]?.glow; document.body.style.setProperty("--glow", look.border === "dark" || look.border === "none" ? "#000000" : g && g !== "dye" ? g : colourNow()); }
// the first moment, once the map has loaded: it all fades in a little close, and draws back to its place in
// one move. Nothing else moves the zoom until then (step)
let arrived = false;
function arrive() {
	arrived = true;
	document.body.classList.add("here");
	if (CALM) return;
	for (const n of [box, world, strip]) n.animate([{ opacity: 0 }, {}], { duration: 700, easing: "ease-out" });
	if (scrollY > 40) return;
	box.animate([{ transform: "scale(1.6)" }, { transform: "none" }], { duration: 1700, easing: "cubic-bezier(.3, .6, .15, 1)" });
	document.querySelector(".hint").animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], 2000);
}

/* ---- time ---- */
function step(dt, now) {
	// walking: a round of the roads, or to your waypoint
	if (player.wait > 0) player.wait -= dt;
	else if (!player.route.length) {
		if (!CALM) { player.round = (player.round + 1) % W.rounds.length; player.route = route(me(), W.rounds[player.round]); }
		else player.wait = 1e9;
	}
	if (player.wait <= 0 && player.route.length) {
		let go = (waypoint ? 42 : 11) * dt;
		while (go > 0 && player.route.length) {
			const to = player.route[0], d = dist(me(), to);
			if (d > .5) {
				const a = Math.atan2(to[1] - player.y, to[0] - player.x), da = Math.atan2(Math.sin(a - player.a), Math.cos(a - player.a));
				player.a += da * Math.min(1, dt * 7);
			}
			if (d <= go) { player.x = to[0]; player.y = to[1]; player.route.shift(); go -= d; }
			else { player.x += (to[0] - player.x) / d * go; player.y += (to[1] - player.y) / d * go; go = 0; }
		}
		const last = trail[trail.length - 1];
		if (!last || dist(last, me()) > 5) { trail.push(me()); if (trail.length > 90) trail.shift(); }
		if (!player.route.length) { if (waypoint) clearWaypoint("You're there, and the waypoint has cleared itself."); else player.wait = 3; }
		dirty = true;
	}
	// looking around: back to you once the time is up
	if ((pan.x || pan.y) && !drag && now > pan.until) {
		const k = CALM ? 0 : Math.pow(.02, dt); pan.x *= k; pan.y *= k;
		if (Math.hypot(pan.x, pan.y) < .5) pan.x = pan.y = 0;
		dirty = true;
	}
	const goal = peeking ? Math.max(9000, wanted) : wanted;
	if (den.on) {
		if (den.tour && !CALM && now > den.next) { if (den.next) {
			// (on to the next room; the gardens' own marks cover half their floor, so the tour leaves them out)
			let f = den.floor, i = den.room;
			do { if (++i >= SCARLET[f][1].length) { f = (f + 1) % SCARLET.length; i = 0; } } while (SCARLET[f][1][i][1].some(p => p[2] * p[3] > 1e5));
			toRoom(f, i);
		} den.next = now + 2600; }
		if (geo) { const a = denAim(), k = !den.s || CALM || drag ? 1 : 1 - Math.pow(.004, dt); den.x = lerp(den.x, a.x, k); den.y = lerp(den.y, a.y, k); den.s = den.s ? Math.exp(lerp(Math.log(den.s), Math.log(a.s), k)) : a.s; }
		dirty = true;
	}
	const real = scene === "terrain" ? terrain / 100 : 0, coloured = scene === "zones" ? 1 : 0;
	if (Math.abs(real - ground) > .003) { ground = CALM ? real : lerp(ground, real, 1 - Math.pow(.06, dt)); dirty = true; } else if (ground !== real) { ground = real; dirty = true; }
	if (Math.abs(coloured - tint) > .01) { tint = CALM ? coloured : lerp(tint, coloured, 1 - Math.pow(.02, dt)); dirty = true; } else tint = coloured;
	look.tray = tray.on && scene === "buttons" ? tray : null;
	if (Math.abs(goal - yards) > .5) { yards = CALM || !arrived ? goal : Math.exp(lerp(Math.log(yards), Math.log(goal), 1 - Math.pow(.012, dt))); if (Math.abs(goal - yards) < 1) yards = goal; dirty = true; }
	// flying over the land from one frame's place to the next
	if (fly) {
		fly.t = CALM ? 1 : Math.min(1, fly.t + dt / 1.5);
		const k = fly.t * fly.t * (3 - 2 * fly.t); player.x = lerp(fly.from[0], fly.to[0], k); player.y = lerp(fly.from[1], fly.to[1], k); dirty = true;
		if (fly.t === 1) fly = null;
	}
	const face = turning ? -player.a - Math.PI / 2 : 0, dt2 = Math.atan2(Math.sin(face - turn), Math.cos(face - turn));
	if (Math.abs(dt2) > .001) { turn += CALM ? dt2 : dt2 * Math.min(1, dt * 5); dirty = true; } else turn = face;
	// the look: its size and colours glide, the rest dissolves
	const want = layout();
	if (want.up !== hintUp) hint.style.setProperty("--up", (hintUp = want.up) + "px");
	const snap = CALM || !arrived || !geo || (drag && drag.edge);
	if (snap) { if (!geo || Object.keys(want).some(k => want[k] !== geo[k])) dirty = true; geo = want; }
	else for (const k in want) {
		const near = k === "u" ? .002 : .15;
		if (Math.abs(want[k] - geo[k]) > near) { geo[k] = lerp(geo[k], want[k], 1 - Math.pow(.0004, dt)); dirty = true; } else if (geo[k] !== want[k]) { geo[k] = want[k]; dirty = true; }
	}
	const ease = CALM ? 1 : 1 - Math.pow(.0004, dt), to = F.rgb(look.colour);
	if (to.some((v, i) => Math.abs(v - paint.colour[i]) > .6)) { paint.colour = paint.colour.map((v, i) => lerp(v, to[i], ease)); dirty = true; } else paint.colour = to;
	if (Math.abs(paint.thick - look.thick) > .5) { paint.thick = lerp(paint.thick, look.thick, ease); dirty = true; } else if (paint.thick !== look.thick) { paint.thick = look.thick; dirty = true; }
	if (old) { oldAt -= dt / .32; if (oldAt <= 0) old = null; dirty = true; }
	// (a drawn frame's map isn't quite square mid-glide: it's square all the same)
	const square = BORDERS[look.border].drawn && look.w === look.h;
	M = F.measure({ ...look, thick: paint.thick, ...(square ? { w: 1, h: 1 } : {}) }, geo.w, square ? geo.w : geo.h);
	placeButtons();
	// (the tray and the buttons in it move as one)
	const T = M.tray;
	if (!T) tray.x = null;
	else if (tray.x === null || CALM || trayAt < .02) { tray.x = T.x; tray.y = T.y; }
	else if (dist([tray.x, tray.y], [T.x, T.y]) > .1) { const k = 1 - Math.pow(.0004, dt); tray.x = lerp(tray.x, T.x, k); tray.y = lerp(tray.y, T.y, k); dirty = true; }
	for (const b of GLYPHS) {
		if (b === held) continue;
		if (T) {
			const c = T.cells[GLYPHS.indexOf(b)], x = lerp(T.toggle[0], c[0] + tray.x - T.x, trayAt), y = lerp(T.toggle[1], c[1] + tray.y - T.y, trayAt);
			b.in = CALM || b.x === null || b.in > .99 ? 1 : lerp(b.in || 0, 1, 1 - Math.pow(.003, dt));
			b.x = b.in === 1 ? x : lerp(b.x, x, b.in); b.y = b.in === 1 ? y : lerp(b.y, y, b.in);
			if (b.in < 1) dirty = true;
			continue;
		}
		b.in = 0;
		const s = spots[b.slot];
		if (b.x === null || CALM || (drag && drag.edge)) { b.x = s[0]; b.y = s[1]; }
		else if (dist([b.x, b.y], s) > .1) { const k = 1 - Math.pow(.0002, dt); b.x = lerp(b.x, s[0], k); b.y = lerp(b.y, s[1], k); dirty = true; }
	}
	box.classList.toggle("over", hover);
	const showing = scene !== "frames" && (M.tray ? tray.open : hover || held || (scene === "buttons" && always)) ? 1 : 0, opening = M.tray && tray.open ? 1 : 0;
	if (Math.abs(opening - trayAt) > .01) { trayAt = CALM ? opening : lerp(trayAt, opening, 1 - Math.pow(.0006, dt)); dirty = true; } else trayAt = opening;
	if (Math.abs(showing - buttonsAt) > .01) { buttonsAt = lerp(buttonsAt, showing, CALM ? 1 : 1 - Math.pow(.002, dt)); dirty = true; } else buttonsAt = showing;
}
let last = 0, onScreen = true;
function frame(t) {
	const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
	if (onScreen) { step(dt, t); if (dirty) { dirty = false; draw(); if (pointer) tooltip(); } }
	follow();
	if (scene === "frames") showcase();
	// (once every picture it starts with is in, or the map alone on a slow line)
	if (!arrived && (pics["map/all.webp"]?.ready && (!coming || t > 3500) || t > 8000)) arrive();
	drawWorld(dt);
	requestAnimationFrame(frame);
}
new IntersectionObserver(l => { onScreen = l[0].isIntersecting; }).observe(box);
// the picture of your minimap by its settings, further down: as it was when the minimap left the screen
const mineCard = $("minePic");
new IntersectionObserver(l => {
	if (!l[0].isIntersecting || !geo) return;
	// (a change still on its way when it left the screen is finished first)
	const inside = den.on; den.on = false;
	for (let i = 0; i < 40; i++) step(.05, performance.now());
	old = null;
	recipe(); draw(); den.on = inside; dirty = true; mineCard.width = mineCard.height = canvas.width; const c = mineCard.getContext("2d"); c.drawImage(canvas, 0, 0);
	if (!lit.hidden) { c.globalCompositeOperation = "lighter"; c.globalAlpha = .7; c.drawImage(lit, 0, 0, canvas.width, canvas.height); }
}).observe(mineCard);
new ResizeObserver(() => {
	C = box.clientWidth; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = canvas.height = Math.round(C * dpr); geo = null; dirty = true;
}).observe(box);
setInterval(() => { dirty = true; }, 15000);

/* ---- the mouse, touch and keys ---- */
const at = ev => { const r = canvas.getBoundingClientRect(), k = C / r.width || 1; return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; };
const onMap = p => { const [x, y] = unit(p); return M.round ? Math.hypot(x, y) < M.hw : Math.abs(x) < M.hw && Math.abs(y) < M.hh; };
// near enough for its buttons to show: anywhere over the frame and the buttons round it
const near = p => { const [x, y] = unit(p), d = M.past + M.gap + 18; return M.round ? Math.hypot(x, y) < M.hw + d : Math.abs(x) < M.hw + d && Math.abs(y) < M.hh + d; };
let drag = null, held = null;
// (the wheel zooms once you've moved the mouse on the minimap; scrolling down the page past it, it doesn't)
// Until then the page doesn't wait on the minimap to scroll at all.
let armed = false, scrolled = 0, strayed = 0, zoomed = 0;
function arm(on) {
	strayed = 0;
	if (on === armed) return;
	armed = on;
	if (on) canvas.addEventListener("wheel", wheel, { passive: false }); else canvas.removeEventListener("wheel", wheel, { passive: false });
}
addEventListener("scroll", () => { scrolled = performance.now(); arm(false); }, { passive: true });
const touches = new Map();
const onToggle = p => M.tray && dist(unit(p), M.tray.toggle) < 12;
function buttonAt(p) {
	if (buttonsAt < .5) return null;
	const q = unit(p);
	return GLYPHS.find(b => dist(q, [b.x, b.y]) < F.BUTTON + 1) || null;
}
// the minimap's edge under the mouse, to resize it by: which way it goes
function edgeAt(p, touch) {
	const [x, y] = unit(p), tol = (touch ? 11 : 6) / geo.u, past = M.drawn ? M.reach : 0;
	if (M.round) return Math.abs(Math.hypot(x, y) - M.hw - past) < tol ? { all: true, x: Math.sign(x), y: Math.sign(y), a: Math.atan2(y, x) } : null;
	const X = M.hw + past, T = M.hh + (M.under ? past : Math.max(M.up, M.plate && !M.drawn ? F.BAR : 0) + past), B = M.hh + (M.under ? M.up : 0) + past;
	if (Math.abs(x) > X + tol || y < -T - tol || y > B + tol) return null;
	const ex = X - Math.abs(x) < tol ? Math.sign(x) : 0, ey = y + T < tol ? -1 : B - y < tol ? 1 : 0;
	return ex || ey ? { x: ex, y: ey } : null;
}
function cursorFor(p) {
	if (placing) return "crosshair";
	if (onToggle(p)) return "pointer";
	if (buttonAt(p)) return M.tray ? "pointer" : "grab";
	const e = edgeAt(p);
	if (e) {
		if (M.round) return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][Math.round(e.a / (Math.PI / 4) + 8) % 4];
		return e.x && e.y ? (e.x === e.y ? "nwse-resize" : "nesw-resize") : e.x ? "ew-resize" : "ns-resize";
	}
	return onMap(p) ? "grab" : "default";
}
function resize(p) {
	const d = drag, u = d.u, e = F.measure(look, ...F.sizeOf(look)).ext;
	const most = [Math.max(d.w, 408 - e.l - e.r), Math.max(d.h, 408 - e.t - e.b)];
	if (d.edge.all) {
		const from = M.round ? dist(d.p, [geo.cx, geo.cy]) : Math.max(Math.abs(d.p[0] - geo.cx) * Math.abs(d.edge.x), Math.abs(d.p[1] - geo.cy) * Math.abs(d.edge.y));
		const to = M.round ? dist(p, [geo.cx, geo.cy]) : Math.max(Math.abs(p[0] - geo.cx) * Math.abs(d.edge.x), Math.abs(p[1] - geo.cy) * Math.abs(d.edge.y));
		look.w = look.h = Math.round(clamp(Math.min(d.w, d.h) + 2 * (to - from) / u, 180, M.drawn ? Math.max(310, Math.min(d.w, d.h)) : Math.min(...most)));
	} else {
		if (d.edge.x) look.w = Math.round(clamp(d.w + 2 * d.edge.x * (p[0] - d.p[0]) / u, 170, most[0]));
		if (d.edge.y) look.h = Math.round(clamp(d.h + 2 * d.edge.y * (p[1] - d.p[1]) / u, 150, most[1]));
		// (a square again when it's near one)
		if (Math.abs(look.w - look.h) < 7) { if (d.edge.x) look.w = look.h; else look.h = look.w; }
	}
	mine = true; hint.textContent = `${look.w} by ${look.h}`; sync(); dirty = true;
}
function tooltip() {
	let best = null;
	if (!drag && !held && menu.hidden) for (const m of shown) { const d = dist(pointer, m.p); if (d < 15 && (!best || d <= best.d)) best = { m, d }; }
	tip.hidden = !best;
	if (!best) return;
	const b = document.createElement("b"); b.textContent = best.m.name;
	tip.replaceChildren(b, `${say(yardsOf(dist(me(), [best.m.wx, best.m.wy])))} away`);
	tip.style.left = clamp(best.m.p[0] + 14, 0, Math.max(0, C - tip.offsetWidth)) + "px";
	tip.style.top = clamp(best.m.p[1] - tip.offsetHeight - 10, 0, C) + "px";
}
canvas.addEventListener("pointerdown", ev => {
	closeMenu();
	const p = at(ev), touch = ev.pointerType === "touch"; if (ev.button) return;
	if (onToggle(p)) { openTray(!tray.open); return; }
	// (one of the tray's buttons chosen: the tray folds away)
	if (M.tray && buttonAt(p)) { openTray(false); return; }
	if (den.on) {
		const [x, y] = unit(p), a = denArrows();
		if (Math.abs(y - a) < 13 && Math.abs(Math.abs(x) - 70) < 16) { toRoom((den.floor + (x < 0 ? SCARLET.length - 1 : 1)) % SCARLET.length, 0, true); return; }
	}
	const b = placing || ev.ctrlKey ? null : buttonAt(p), e = b || placing || ev.ctrlKey ? null : edgeAt(p, touch);
	if (!b && !e && !onMap(p)) { if (touch) hover = near(p); return; }
	canvas.setPointerCapture(ev.pointerId); touches.set(ev.pointerId, p); if (touch) hover = true;
	if (touches.size === 2) { const [a, z] = [...touches.values()]; held = null; drag = { pinch: dist(a, z), from: wanted }; return; }
	if (b) { held = b; dirty = true; return; }
	if (e) { drag = { edge: e, p, w: look.w, h: look.h, u: geo.u }; return; }
	if (den.on) { drag = { p, den: true, x: den.ox, y: den.oy }; den.tour = false; return; }
	if (ev.ctrlKey || placing) { drop(p); return; }
	drag = { p, x: pan.x, y: pan.y, moved: false };
});
box.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse") hover = near(at(ev)); });
box.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") { hover = false; dirty = true; } });
canvas.addEventListener("pointermove", ev => {
	const p = at(ev); pointer = ev.pointerType === "mouse" ? p : null;
	if (!armed && performance.now() - scrolled > 400 && (strayed += Math.hypot(ev.movementX, ev.movementY)) > 36) arm(true);
	if (touches.has(ev.pointerId)) touches.set(ev.pointerId, p);
	if (held) {
		const q = unit(p); held.x = q[0]; held.y = q[1];
		let best = 0; spots.forEach((s, i) => { if (dist(q, s) < dist(q, spots[best])) best = i; });
		putButton(held, best); dirty = true; return;
	}
	if (drag && drag.edge) { resize(p); return; }
	if (!drag) canvas.style.cursor = cursorFor(p);
	if (drag && drag.den) { den.dragged = true; den.ox = drag.x - (p[0] - drag.p[0]) / geo.u / den.s; den.oy = drag.y - (p[1] - drag.p[1]) / geo.u / den.s; dirty = true; return; }
	if (drag && drag.pinch) { if (touches.size === 2) { const [a, b] = [...touches.values()]; zoomTo(drag.from * drag.pinch / Math.max(20, dist(a, b))); } return; }
	if (drag) {
		if (!drag.moved && dist(p, drag.p) < 4) return;
		drag.moved = true;
		const e = eye(), dx = (p[0] - drag.p[0]) / e.s, dy = (p[1] - drag.p[1]) / e.s;
		const x = drag.x - (dx * e.cos + dy * e.sin), y = drag.y - (-dx * e.sin + dy * e.cos);
		pan.x = clamp(player.x + x, 300, W.w - 300) - player.x; pan.y = clamp(player.y + y, 300, W.h - 300) - player.y;
	}
	dirty = true;
});
function letGo(ev) {
	touches.delete(ev.pointerId);
	if (held) { held = null; hint.textContent = "Each addon button stays where you drop it."; dirty = true; return; }
	if (!drag) return;
	if (drag.pinch || drag.edge || drag.den) { drag = null; return; }
	if (drag.moved) { pan.until = performance.now() + 10000; hint.textContent = "It slides back to you after 10 seconds. Click it to come back sooner."; }
	else pan.until = 0;
	drag = null; dirty = true;
}
canvas.addEventListener("pointerup", letGo);
canvas.addEventListener("pointercancel", letGo);
canvas.addEventListener("pointerleave", () => { pointer = null; tip.hidden = true; dirty = true; arm(false); });
function wheel(ev) {
	if (ev.ctrlKey || !onMap(at(ev))) return;
	if (den.on) {
		if (den.step === (ev.deltaY > 0 ? 2 : 1)) { if (performance.now() - zoomed < 450) { zoomed = performance.now(); ev.preventDefault(); } return; }
		zoomed = performance.now(); ev.preventDefault(); den.tour = false; denStep(ev.deltaY > 0 ? 2 : 1); return;
	}
	// (at either end of the zoom the page scrolls on, but not in the same turn of the wheel)
	const now = performance.now(), end = (ev.deltaY > 0 && wanted >= FAR) || (ev.deltaY < 0 && wanted <= closest());
	if (end && now - zoomed > 450) return;
	zoomed = now; ev.preventDefault();
	if (end) return;
	zoomTo(wanted * Math.exp(clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -120, 120) * .0024));
}
function drop(p) {
	if (den.on) return setPlacing(false);
	const w = toWorld(eye(), p[0], p[1]);
	setPlacing(false);
	if (waypoint && dist(toScreen(eye(), waypoint.x, waypoint.y), p) < 16) return clearWaypoint("Waypoint cleared.");
	setWaypoint(clamp(w[0], 100, W.w - 100), clamp(w[1], 100, W.h - 100));
}
canvas.addEventListener("contextmenu", ev => {
	const p = at(ev); if (!onMap(p)) return;
	ev.preventDefault();
	if (!ev.ctrlKey && !den.on && ev.pointerType !== "touch") openMenu(p);
});
canvas.addEventListener("keydown", ev => {
	const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
	if (by) { const k = yards / YARD * .12; pan.x += (by[0] * Math.cos(turn) + by[1] * Math.sin(turn)) * k; pan.y += (-by[0] * Math.sin(turn) + by[1] * Math.cos(turn)) * k; pan.until = performance.now() + 10000; }
	else if (ev.key === "+" || ev.key === "=") zoomTo(wanted / 1.3);
	else if (ev.key === "-") zoomTo(wanted * 1.3);
	else if (ev.key === "Escape") { pan.until = 0; setPlacing(false); }
	else return;
	ev.preventDefault(); dirty = true;
});

/* ---- the nearest ---- */
function icon(kind) {
	const i = new Image(); i.src = kind === "flight" ? "img/icons/wings-neutral.webp" : `img/folk/${kind}.webp`; i.alt = ""; return i;
}
function openMenu(p) {
	menu.replaceChildren(...FIND.map(kind => {
		const n = nearest(kind), b = document.createElement("button"), s = document.createElement("small");
		b.type = "button"; b.setAttribute("role", "menuitem"); s.textContent = `${n.yards.toLocaleString("en-US")} yd, ${n.time}`;
		b.append(icon(kind), FOLK[kind], s); b.onclick = () => { closeMenu(); find(kind); };
		return b;
	}));
	menu.hidden = false; tip.hidden = true;
	menu.style.left = clamp(p[0], 0, Math.max(0, C - menu.offsetWidth)) + "px"; menu.style.top = clamp(p[1], 0, Math.max(0, C - menu.offsetHeight)) + "px";
	menu.firstChild.focus({ preventScroll: true });
}
function closeMenu() { menu.hidden = true; }
document.addEventListener("pointerdown", ev => { if (!menu.contains(ev.target)) closeMenu(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape") closeMenu(); });
function setPlacing(on) {
	placing = on; $("place").setAttribute("aria-pressed", on); canvas.classList.toggle("placing", on);
	if (on) hint.textContent = "Now pick a spot on the minimap.";
	$("place").textContent = on ? "Now pick a spot on the map" : "Place a waypoint";
}
$("place").onclick = () => setPlacing(!placing);
$("finder").append(...FIND.map(kind => { const b = document.createElement("button"); b.type = "button"; b.append(icon(kind), FOLK[kind]); b.onclick = () => find(kind); return b; }));

/* ---- the settings ---- */
const picks = [];
const shapeOf = () => look.shape === "round" ? "round" : look.w === look.h ? "square" : look.w > look.h ? "wide" : "tall";
const drawnNow = () => BORDERS[look.border].drawn;
function choice(parent, get, value, act, ...inner) {
	const b = document.createElement("button"); b.type = "button"; b.append(...inner); b.onclick = () => { mine = true; act(value); };
	picks.push([b, get, value]); parent.append(b); return b;
}
// a change to the look: what's new in it, the rest as it was
function change(to) {
	const before = [look.shape, look.border, look.rounded, look.bar, shapeOf()].join();
	Object.assign(look, to);
	if ([look.shape, look.border, look.rounded, look.bar, shapeOf()].join() !== before) dissolve();
	sync(); glow(); dirty = true;
}
function setShape(s) { const [w, h] = SIZES[s]; if (scene === "frames") { chosen = true; kept = null; } change({ shape: s === "round" ? "round" : "square", w, h }); }
for (const [k, name] of [["square", "Square"], ["round", "Round"], ["wide", "Wide"], ["tall", "Tall"]]) choice($("shapes"), shapeOf, k, setShape, name);
const barNow = () => look.bar === "curved" && (look.shape !== "round" || drawnNow()) ? "straight" : look.bar;
const bars = [["straight", "Straight"], ["curved", "Curved"], ["text", "Text only"], ["hidden", "Hidden"]].map(([k, name]) => choice($("bars"), barNow, k, v => change({ bar: v }), name));
for (const k of ["dark", "metallic", "jewel", "none"]) choice($("kinds"), () => look.border, k, v => change({ border: v }), BORDERS[k].name);
// the frame that's on, large, the ones before and after it at its sides, and all of them in a row under it
const wrap = i => ORDER[(i + ORDER.length) % ORDER.length], moods = [...document.querySelectorAll(".mood i")];
const others = [$("otherL"), $("otherR")].map(b => ({ b, cv: b.querySelector("canvas"), name: b.querySelector("span"), key: "", kind: "" }));
function showFrame(kind, shape) {
	const [w, h] = SIZES[shape], [near, mid, far] = SHOW[kind].mood;
	change({ shape: shape === "round" ? shape : "square", w, h, border: kind, bar: "straight" });
	if (document.body.dataset.frame !== kind) {
		document.body.dataset.frame = kind;
		// (the light over the world: the next one comes up over the last)
		moods.reverse();
		moods[0].style.background = `radial-gradient(ellipse at 50% 53%, ${near}, ${mid} 42%, ${far} 88%)`; moods[0].classList.add("on"); moods[1].classList.remove("on");
		document.body.style.setProperty("--mood", `radial-gradient(ellipse at 50% 51%, ${near}, ${mid} 46%, ${far} 96%)`);
	}
	$("frameName").textContent = BORDERS[kind].name; $("frameWords").textContent = SHOW[kind].words;
	const i = ORDER.indexOf(kind);
	others.forEach((o, n) => { o.kind = wrap(i + (n ? 1 : -1)); o.name.textContent = BORDERS[o.kind].name; o.b.setAttribute("aria-label", `Show the ${BORDERS[o.kind].name} frame`); if (!CALM) o.cv.animate([{ opacity: 0, transform: `translateX(${n ? 60 : -60}px) scale(.86)` }, {}], { duration: 700, easing: "cubic-bezier(.2, .8, .3, 1)" }); });
	if (!waypoint) fly = { from: me(), to: SHOW[kind].at, t: 0 };
	// (its button in the row, brought to the row's middle where the row is longer than the screen)
	const row = $("allframes"), b = row.children[i];
	row.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - row.clientWidth / 2, behavior: CALM ? "auto" : "smooth" });
	$("framedye").hidden = !BORDERS[kind].dye;
	fitFrame();
}
// the frame as large as fits between the words over it and under it
function fitFrame() {
	if (PHONE.matches) return;
	const show = document.querySelector(".showcase"), top = show.firstElementChild, low = show.querySelector(".now"), from = top.offsetTop + top.offsetHeight, to = low.offsetTop, side = box.parentNode;
	const size = Math.min(to - from - 14, side.offsetWidth * .98), k = size / box.offsetWidth, middle = (from + to) / 2 - (box.offsetTop + box.offsetHeight / 2);
	document.body.style.setProperty("--fit", k.toFixed(4)); document.body.style.setProperty("--lift", Math.round(middle) + "px");
}
addEventListener("resize", () => { if (scene === "frames") fitFrame(); });
for (const o of others) o.b.onclick = () => { mine = chosen = true; kept = null; showFrame(o.kind, shapeOf()); };
for (const k of ORDER) {
	const img = new Image(72, 72), b = choice($("allframes"), () => look.border, k, () => { chosen = true; kept = null; showFrame(k, shapeOf()); }, img);
	img.alt = ""; img.loading = "lazy"; img.src = `img/frames/${k}-thumb.webp`; b.setAttribute("aria-label", BORDERS[k].name); b.title = BORDERS[k].name;
	b.onpointerenter = b.onfocus = () => { pic(`frames/${k}-${look.shape}.webp`); if (look.shape === "round") pic(`frames/${k}-bar.webp`); };
}
// scrolling through it steps from one to the next, until you pick one yourself
function showcase() {
	// (on a phone the last has had its turn before the words start to scroll away)
	const r = $("frames").getBoundingClientRect(), line = innerHeight * (PHONE.matches ? .63 : .5), long = PHONE.matches ? r.height + line - innerHeight : r.height, i = clamp(Math.floor((line - r.top) / long * ORDER.length), 0, ORDER.length - 1);
	if (!chosen && i !== stepAt) { stepAt = i; showFrame(ORDER[i], drawnNow() ? shapeOf() : "round"); }
	for (const o of others) portrait(o);
}
// a frame's own small minimap, at its own place
function portrait(o) {
	const s = o.cv.clientWidth, q = Math.min(2, devicePixelRatio || 1), n = Math.round(s * q), key = [n, o.kind, shapeOf(), look.dyes[o.kind], loaded].join();
	if (!s || key === o.key) return;
	o.key = key; o.cv.width = o.cv.height = n;
	const c = o.cv.getContext("2d"), [lw, lh] = SIZES[shapeOf()], l = { ...look, w: lw, h: lh, border: o.kind, bar: "straight", coords: false, tray: null, bare: true }, [w, h] = F.sizeOf(l), m = F.measure(l, w, h), e = m.ext, u = Math.min(s / (w + e.l + e.r), s / (h + e.t + e.b)), px = u * q, [x, y] = SHOW[o.kind].at, z = Math.min(w, h) * u / (1500 / YARD);
	c.imageSmoothingQuality = "high"; c.setTransform(px, 0, 0, px, (s / 2 + (e.l - e.r) / 2 * u) * q, (s / 2 + (e.t - e.b) / 2 * u) * q);
	F.drawUnder(c, m); c.save(); c.beginPath(); if (m.round) c.arc(0, 0, m.hw, 0, TAU); else c.rect(-m.hw, -m.hh, m.w, m.h); c.clip();
	c.scale(z / u, z / u); c.translate(-x, -y); land(c, x, y, s / 2 / z, s / 2 / z, z * q); c.restore();
	const now = new Date(); F.drawOver(c, m, l, zoneAt([x, y]), (now.getHours() % 12 || 12) + ":" + String(now.getMinutes()).padStart(2, "0"), pic, px);
	c.globalAlpha = .7; F.drawGlow(c, m, l, pic); c.globalAlpha = 1;
}
for (const [k, name] of [["round", "Round"], ["square", "Square"], ["wide", "Wide"], ["tall", "Tall"]]) choice($("frameshape"), shapeOf, k, setShape, name);

for (const [k, name] of [["bottomLeft", "Bottom left"], ["bottomRight", "Bottom right"], ["topLeft", "Top left"], ["topRight", "Top right"]]) choice($("trayCorner"), () => tray.corner, k, v => { tray.corner = v; openTray(true); sync(); }, name);
for (const [k, name] of [["left", "Left"], ["right", "Right"], ["above", "Above"], ["below", "Below"]]) choice($("traySide"), () => tray.side, k, v => { tray.side = v; openTray(true); sync(); }, name);
$("trayOpen").onclick = () => openTray(!tray.open);
const layButtons = () => { tray.on = $("layTray").checked; $("trayset").hidden = !tray.on; $("roundset").hidden = tray.on; if (scene === "buttons") hint.textContent = tray.on ? "Click the + or \u2212 in the minimap's corner." : "Drag the addon buttons into any order."; dirty = true; };
$("layTray").onchange = $("layRound").onchange = layButtons;
SCARLET.forEach(([name], i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.onclick = () => toRoom(i, 0, true); $("wings").append(b); });
function denSync() {
	[...$("wings").children].forEach((b, i) => b.setAttribute("aria-pressed", i === den.floor));
	$("rooms").replaceChildren(...SCARLET[den.floor][1].map(([name], i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.setAttribute("aria-pressed", i === den.room); b.onclick = () => { toRoom(den.floor, i, true); $("rooms").children[i].focus({ preventScroll: true }); }; return b; }));
}
const terrainIn = $("terrain"), levelIn = $("level");
terrainIn.oninput = () => { terrain = +terrainIn.value; $("terrainOut").textContent = terrain; if (wanted < closest()) zoomTo(wanted); dirty = true; };
function levelSync() {
	level = +levelIn.value; $("levelOut").textContent = level;
	$("ranges").replaceChildren(...bands.map(b => { const li = document.createElement("li"), s = document.createElement("small"); li.style.setProperty("--c", dangerOf(b.lo, b.hi)); s.textContent = `${b.lo} to ${b.hi}`; li.append(b.name, s); return li; }));
	const worst = bands.filter(b => b.lo > level + 3).sort((a, b) => a.lo - b.lo)[0];
	$("chat").textContent = worst ? `${worst.name} is level ${worst.lo}-${worst.hi}: well above you (${level}). Careful.` : "Nothing here is well above you any more.";
	dirty = true;
}
levelIn.oninput = levelSync;
$("coords").onchange = ev => { mine = true; change({ coords: ev.target.checked }); };
$("day").onchange = ev => { day = ev.target.checked; dirty = true; };
// your look as the addon's own settings name it
function recipe() {
	const b = BORDERS[look.border], long = Math.max(look.w, look.h), square = look.shape !== "round", bar = barNow();
	const rows = [["Appearance", "Shape", square ? "Square" : "Round"], ["Appearance", "Border", b.name]];
	if (b.framed) rows.push(["Appearance", "Border Colour", look.colour.slice(1).toUpperCase(), look.colour], ["Appearance", "Border Thickness", look.thick]);
	if (b.dye) rows.push(["Appearance", "Border Colour", colourNow().slice(1).toUpperCase(), colourNow()]);
	rows.push(["Appearance", "Minimap Size", long]);
	if (square && look.w !== look.h) rows.push(["Appearance", "Lock Aspect Ratio", `Off, then drag it to ${look.w} by ${look.h}`]);
	if (square && !b.drawn) rows.push(["Appearance", "Rounded Corners", look.rounded ? "On" : "Off"]);
	rows.push(["Appearance", "Zone Bar", { straight: "Straight", curved: "Curved", text: "Text Only", hidden: "Hidden" }[bar]]);
	if (tray.on) rows.push(["Addon Buttons", "Store in Addon Button Tray", "On"], ["Addon Buttons", "Tray Button's Corner", { bottomLeft: "Bottom Left", bottomRight: "Bottom Right", topLeft: "Top Left", topRight: "Top Right" }[tray.corner]], ["Addon Buttons", "Tray Opens To", tray.side[0].toUpperCase() + tray.side.slice(1)]);
	else rows.push(["Addon Buttons", "Distance from the Map's Edge", look.gap]);
	rows.push(["Icons", "Coordinates", look.coords ? "Under the Map" : "Hidden"]);
	rows.push(["Icons", "12 or 24 Hour", day ? "24 Hour" : "12 Hour"]);
	const out = []; let page = "";
	for (const [p, name, value, colour] of rows) {
		if (p !== page) { const h = document.createElement("h3"); h.textContent = page = p; out.push(h, document.createElement("dl")); }
		const dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = name; dd.textContent = value;
		if (colour) { const i = document.createElement("i"); i.style.background = colour; dd.prepend(i); }
		out[out.length - 1].append(dt, dd);
	}
	$("recipe").replaceChildren(...out);
}

/* ---- the colour picker ---- */
const QUICK = [["Gold", "#f5c55a"], ["Silver", "#d3d8e2"], ["Copper", "#b4824b"], ["Bronze", "#634720"], ["Ruby", "#d0011d"], ["Emerald", "#00a55d"], ["Teal", "#00c8c8"], ["Sapphire", "#0f47db"], ["Violet", "#8a2be2"], ["Pink", "#f48cba"]];
const field = $("field"), hue = $("hue"), code = $("code"), thick = $("thick"), hsv = { h: 0, s: 0, v: 1 };
function toHsv([r, g, b]) {
	const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
	const h = !d ? hsv.h : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: d ? h * 60 : hsv.h, s: v ? d / v : 0, v: v / 255 };
}
const fromHsv = ({ h, s, v }) => hex([5, 3, 1].map(n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }));
// a colour picked: a frame with a coloured part has it there, and a border that takes none becomes Metallic
function setColour(c) { mine = true; if (BORDERS[look.border].dye) { change({ dyes: { ...look.dyes, [look.border]: c } }); return; } change({ colour: c, ...(BORDERS[look.border].framed ? {} : { border: "metallic" }) }); }
function pickAt(ev) {
	const r = field.getBoundingClientRect(); hsv.s = clamp((ev.clientX - r.left) / r.width, 0, 1); hsv.v = 1 - clamp((ev.clientY - r.top) / r.height, 0, 1);
	picking = true; setColour(fromHsv(hsv)); picking = false;
}
let picking = false;
field.addEventListener("pointerdown", ev => { field.setPointerCapture(ev.pointerId); pickAt(ev); });
field.addEventListener("pointermove", ev => { if (field.hasPointerCapture(ev.pointerId)) pickAt(ev); });
field.addEventListener("keydown", ev => {
	const by = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[ev.key];
	if (!by) return;
	ev.preventDefault(); hsv.s = clamp(hsv.s + by[0], 0, 1); hsv.v = clamp(hsv.v + by[1], 0, 1);
	picking = true; setColour(fromHsv(hsv)); picking = false;
});
hue.oninput = () => { hsv.h = +hue.value % 360; if (hsv.s < .05) hsv.s = .75; if (hsv.v < .15) hsv.v = .85; picking = true; setColour(fromHsv(hsv)); picking = false; };
code.oninput = () => { const m = /^#?([0-9a-f]{6})$/i.exec(code.value.trim()); if (m) setColour("#" + m[1].toLowerCase()); };
code.onblur = () => { code.value = colourNow().slice(1).toUpperCase(); };
thick.oninput = () => { mine = true; change({ thick: +thick.value, ...(BORDERS[look.border].framed ? {} : { border: "metallic" }) }); };
for (const [row, more] of [[$("quick"), []], [$("framedye"), [["Jade", BORDERS.ornate.dye], ["Turquoise", BORDERS.vintage.dye]]]]) for (const [name, c] of [...more, ...QUICK]) { const b = choice(row, () => BORDERS[look.border].framed || BORDERS[look.border].dye ? colourNow() : "", c, setColour); b.style.setProperty("--c", c); b.setAttribute("aria-label", name); b.title = name; }

function sync() {
	for (const [b, get, v] of picks) b.setAttribute("aria-pressed", get() === v);
	bars[1].disabled = look.shape !== "round" || drawnNow();
	$("rounded").checked = look.rounded; $("rounded").disabled = look.shape === "round" || !!drawnNow();
	if (!picking) Object.assign(hsv, toHsv(F.rgb(colourNow())));
	field.style.setProperty("--hue", `hsl(${hsv.h} 100% 50%)`); field.style.setProperty("--x", hsv.s * 100 + "%"); field.style.setProperty("--y", (1 - hsv.v) * 100 + "%"); field.style.setProperty("--c", colourNow());
	field.setAttribute("aria-valuetext", colourNow());
	hue.value = hsv.h; if (document.activeElement !== code) code.value = colourNow().slice(1).toUpperCase();
	thick.value = look.thick; $("thickOut").textContent = look.thick;
	$("paint").classList.toggle("off", !BORDERS[look.border].framed && !BORDERS[look.border].dye);
	gap.value = look.gap; $("gapOut").textContent = look.gap; $("coords").checked = look.coords;
}
const gap = $("gap");
gap.oninput = () => change({ gap: +gap.value });
$("rounded").onchange = ev => { mine = true; change({ rounded: ev.target.checked }); };
$("turn").onchange = ev => { turning = ev.target.checked; dirty = true; };
$("areas").onchange = ev => { areas = ev.target.checked; dirty = true; };
$("steps").onchange = ev => { footsteps = ev.target.checked; dirty = true; };
$("always").onchange = ev => { always = ev.target.checked; dirty = true; };
day = $("day").checked; terrain = +terrainIn.value; $("terrainOut").textContent = terrain; look.coords = $("coords").checked; levelSync(); denSync(); layButtons();
footsteps = $("steps").checked; always = $("always").checked; turning = $("turn").checked; areas = $("areas").checked;
const peek = $("peek"), hold = on => { peeking = on; peek.classList.toggle("on", on); dirty = true; };
peek.addEventListener("pointerdown", ev => { peek.setPointerCapture(ev.pointerId); hold(true); });
for (const n of ["pointerup", "pointercancel", "blur"]) peek.addEventListener(n, () => hold(false));
peek.addEventListener("keydown", ev => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); hold(true); } });
peek.addEventListener("keyup", () => hold(false));
peek.addEventListener("contextmenu", ev => ev.preventDefault());

/* ---- each part of the story sets the minimap up, until you've picked a look of your own ---- */
const SCENES = {
	start: ["square", FRESH, 1000, "Scroll over it to zoom. Drag it to look around."],
	zoom: ["square", FRESH, 7000, "The white ring is all the game's own minimap shows."],
	terrain: ["square", { rounded: true, border: "metallic", colour: "#d3d8e2", thick: 100, bar: "straight" }, 3600, "The same land, painted or real."],
	shape: ["wide", { rounded: true, border: "metallic", colour: "#d3d8e2", thick: 100, bar: "straight" }, 1700, "Drag its edge to make it any size."],
	borders: ["round", { border: "metallic", colour: "#f5c55a", thick: 150, bar: "straight" }, 1300, "Every colour, live on the minimap."],
	frames: ["round", { border: "runestone", bar: "straight" }, 1500, ""],
	pins: ["square", { rounded: false, border: "jewel", colour: "#0f47db", thick: 125, bar: "straight" }, 1100, "Right-click it, or Ctrl + click a spot."],
	zones: ["wide", { rounded: true, border: "metallic", colour: "#b4824b", thick: 100, bar: "straight" }, 4700, "Drag your level and watch the borders change."],
	dungeon: ["square", { border: "serpent", bar: "straight" }, 1100, "Scroll out for the whole floor, in for the room."],
	buttons: ["round", { border: "jewel", colour: "#00a55d", thick: 100, bar: "curved" }, 1100, "Click the + or \u2212 in the minimap's corner."]
};
function enter(name) {
	if (name === scene) return;
	const from = scene; scene = name; document.body.dataset.part = name; document.body.dataset.side = SIDES[name];
	for (const s of scenes) s.classList.toggle("on", s.dataset.scene === name); const [s, to, y, text] = SCENES[name], [w, h] = SIZES[s];
	look.bare = name === "frames"; room = look.bare ? 300 : !mine && to === FRESH ? 280 : 412;
	if (from === "frames") {
		delete document.body.dataset.frame;
		if (kept) change(kept);
		if (home && !waypoint) { fly = { from: me(), to: home, t: 0 }; player.route = []; player.wait = 2; }
		kept = home = null;
	}
	if (look.bare) {
		if (!home) home = me();
		if (!framesAhead) { framesAhead = true; ahead([...tilesAt(ORDER.map(k => SHOW[k].at)), ...ORDER.flatMap(k => [`frames/${k}-round.webp`, `frames/${k}-bar.webp`])]); }
		player.route = waypoint ? player.route : []; player.wait = waypoint ? 0 : 1e9; stepAt = -1; chosen = mine && !!drawnNow();
		if (chosen) showFrame(look.border, shapeOf()); else { kept = mine ? { ...look, bare: false } : null; showcase(); }
	} else if (!mine) change({ shape: s === "round" ? "round" : "square", w, h, ...to });
	const inside = name === "dungeon";
	if (inside !== den.on) { dissolve(); den.on = inside; den.s = 0; den.next = 0; closeMenu(); }
	if (inside || name === "terrain" || name === "zones" || !waypoint) { zoomTo(inside ? y : startAt(y, mine ? look.w : to.w || w, mine ? look.h : to.h || h)); hint.textContent = text; }
	if (name === "buttons") layButtons();
	dirty = true;
}
// which side the minimap stands on for each part: it glides over, and the words take the other side
const SIDES = { start: "right", zoom: "left", terrain: "right", shape: "left", borders: "right", frames: "centre", pins: "left", zones: "right", dungeon: "left", buttons: "right" };
const scenes = [...document.querySelectorAll("[data-scene]")];
scenes[0].classList.add("on"); document.body.classList.add("live");
// the part at the middle of the window is the one that's on; past either end, the first or the last stays
function follow() {
	const line = innerHeight * (PHONE.matches ? .63 : .49), rects = scenes.map(s => s.getBoundingClientRect());
	const n = line < rects[0].top ? 0 : line >= rects[scenes.length - 1].bottom ? scenes.length - 1 : rects.findIndex(r => line >= r.top && line < r.bottom);
	if (n >= 0) enter(scenes[n].dataset.scene);
}

let framesAhead = PHONE.matches;
const tilesAt = places => [...new Set(places.flatMap(([x, y]) => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [Math.floor(x / W.tile) + i, Math.floor(y / W.tile) + j])).filter(([i, j]) => i >= 0 && j >= 0 && i < W.cols && j < W.rows).map(([i, j]) => `map/${i}_${j}.webp`)))];
document.body.dataset.part = scene; glow(); sync(); recipe(); zoomTo(startAt(1000, look.w, look.h));
requestAnimationFrame(frame);
// what the parts further down use, fetched while nothing else is going on
function ahead(list) {
	if (!list.length) return;
	if (coming < 3) pic(list.shift());
	setTimeout(ahead, 60, list);
}
if (!PHONE.matches) setTimeout(ahead, 4000, ["map/terrain.webp", "dungeon/2.webp", ...["runestone-round", "runestone-round-glow", "runestone-bar", "serpent-round", "serpent-bar", "vintage-round", "vintage-round-dye", "vintage-bar", "vintage-bar-dye", "serpent-square", "serpent-square-glow"].map(n => `frames/${n}.webp`), ...tilesAt([me(), SHOW.runestone.at, SHOW.serpent.at])]);
// for the moving pictures further down
var LAND = { land, pic, route, CALM, stamp, arrow, AREAS };
}
