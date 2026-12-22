// The small moving pictures under "And there's more in it", each drawn only while it's on the screen.
{
const { land, pic, route, CALM, stamp, arrow } = LAND, W = WORLD, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const FONT = '"Segoe UI", system-ui, sans-serif';

// the land round (x, y), `s` pixels to a unit, and a point of it on the picture
function ground(t, x, y, s) {
	const { c, w, h } = t;
	t.at = (px, py) => [w / 2 + (px - x) * s, h / 2 + (py - y) * s];
	c.save(); c.translate(w / 2, h / 2); c.scale(s, s); c.translate(-x, -y);
	land(c, x, y, w / 2 / s, h / 2 / s, s * t.dpr); c.restore();
}
// points along a way at even steps
function along(way, gap) {
	const out = [way[0]]; let left = gap;
	for (let i = 1; i < way.length; i++) {
		let [x, y] = way[i - 1]; const [X, Y] = way[i]; let d = Math.hypot(X - x, Y - y);
		while (d >= left) { x += (X - x) / d * left; y += (Y - y) / d * left; d -= left; left = gap; out.push([x, y]); }
		left -= d;
	}
	return out;
}
const spot = (pts, f) => { const i = clamp(f, 0, pts.length - 1.001), n = Math.floor(i), k = i - n, a = pts[n], b = pts[n + 1]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])]; };
const turnTo = (t, a, dt) => { t.a ??= a; t.a += Math.atan2(Math.sin(a - t.a), Math.cos(a - t.a)) * Math.min(1, dt * 5); return t.a; };
function tag(t, text) {
	const { c } = t; c.font = `600 15px ${FONT}`; const w = c.measureText(text).width + 22;
	c.fillStyle = "rgb(12 13 16 / .84)"; c.beginPath(); c.roundRect(12, 12, w, 30, 5); c.fill();
	c.fillStyle = "#fff"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(text, 23, 27.5);
}

const ROAD = along(route([1436, 1338], [2280, 1415]), 4);
const DRAW = {
	// on foot close in, then riding and further out
	zooms(t, now, dt) {
		const p = now % 11, out = ease(clamp((p - 2.6) / 1.1, 0, 1)) * (1 - ease(clamp((p - 8) / 1.1, 0, 1)));
		t.far = ((t.far ?? 20) + dt * lerp(3, 17, out)) % (ROAD.length * 2);
		const back = t.far > ROAD.length, [x, y, a] = spot(ROAD, back ? ROAD.length * 2 - t.far : t.far);
		ground(t, x, y, Math.exp(lerp(Math.log(1.25), Math.log(.42), out)));
		arrow(t.c, t.w / 2, t.h / 2, turnTo(t, back ? a + Math.PI : a, dt), 50);
		tag(t, out > .5 ? "Riding" : "On foot");
	},
	// an arrow, a ring and a mark, drawn as you watch
	drawn(t, now) {
		const { c } = t, p = CALM ? 5 : now % 9, gone = 1 - clamp((p - 8.2) / .6, 0, 1);
		ground(t, 1790, 1105, .72); c.save(); c.globalAlpha = gone; c.lineCap = c.lineJoin = "round";
		const stroke = (path, w, colour) => { c.lineWidth = w + 3; c.strokeStyle = "rgb(0 0 0 / .55)"; c.stroke(path); c.lineWidth = w; c.strokeStyle = colour; c.stroke(path); };
		const A = t.at(1930, 1250), B = t.at(1890, 1080), D = t.at(1770, 1055), k = ease(clamp(p / 1.6, 0, 1)), way = new Path2D(), q = u => [(1 - u) ** 2 * A[0] + 2 * u * (1 - u) * B[0] + u * u * D[0], (1 - u) ** 2 * A[1] + 2 * u * (1 - u) * B[1] + u * u * D[1]];
		if (k > .02) {
			for (let i = 0; i <= 30; i++) way.lineTo(...q(i / 30 * k));
			const e = q(k), f = q(k - .02), a = Math.atan2(e[1] - f[1], e[0] - f[0]);
			for (const n of [2.5, -2.5]) { way.moveTo(...e); way.lineTo(e[0] + Math.cos(a + n) * 20, e[1] + Math.sin(a + n) * 20); }
			stroke(way, 5, "#ffd21f");
		}
		const r = ease(clamp((p - 1.9) / 1.1, 0, 1)), m = t.at(1690, 1030);
		if (r > .01) { const ring = new Path2D(); ring.arc(...m, 52, -1.4, -1.4 + TAU * r); stroke(ring, 5, "#ff4b3a"); }
		const s = clamp((p - 3.2) / .25, 0, 1);
		if (s > 0) {
			c.globalAlpha = gone * s; c.shadowColor = "rgb(0 0 0 / .8)"; c.shadowBlur = 6; stamp(c, "skull", ...m, 46 * (1.7 - .7 * s)); c.shadowBlur = 0;
		}
		c.restore();
	},
	// dark until you've been there, a piece of the land at a time
	dark(t, now, dt) {
		const { c, w, h } = t, S = .6, X = 1960, Y = 1240;
		ground(t, X, Y, S);
		if (!t.bits || t.bw !== w) {
			t.bw = w; const cols = Math.ceil(w / 5), rows = Math.ceil(h / 5), seeds = [];
			for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) seeds.push({ x: (i + .5 + .36 * Math.sin(i * 7 + j * 3)) / 6 * cols, y: (j + .5 + .36 * Math.cos(i * 5 + j * 9)) / 4 * rows, k: 1, was: 0 });
			t.seeds = seeds; t.mask = document.createElement("canvas"); t.mask.width = cols; t.mask.height = rows; t.data = t.mask.getContext("2d").createImageData(cols, rows);
			t.bits = Uint8Array.from({ length: cols * rows }, (_, n) => { const x = n % cols, y = n / cols | 0; let b = 0, d = 1e9; seeds.forEach((s, i) => { const e = Math.hypot(s.x - x + 1.6 * Math.sin(y / 3), s.y - y + 1.6 * Math.sin(x / 3)); if (e < d) { d = e; b = i; } }); return b; });
		}
		const m = t.mouse || [w * (.5 + .42 * Math.sin(now * .45)), h * (.5 + .38 * Math.sin(now * .73))];
		t.seeds[t.bits[clamp(m[1] / 5 | 0, 0, t.mask.height - 1) * t.mask.width + clamp(m[0] / 5 | 0, 0, t.mask.width - 1)]].was = now + 7;
		for (const s of t.seeds) s.k = lerp(s.k, s.was > now ? 0 : 1, CALM ? 1 : 1 - Math.pow(.02, dt));
		const d = t.data.data; for (let i = 0; i < t.bits.length; i++) { d[i * 4] = 13; d[i * 4 + 1] = 15; d[i * 4 + 2] = 20; d[i * 4 + 3] = 178 * t.seeds[t.bits[i]].k; }
		t.mask.getContext("2d").putImageData(t.data, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(t.mask, 0, 0, w, h);
		arrow(c, m[0], m[1], turnTo(t, t.last ? Math.atan2(m[1] - t.last[1], m[0] - t.last[0]) : 0, Math.hypot(m[0] - (t.last?.[0] ?? 0), m[1] - (t.last?.[1] ?? 0)) > .2 ? dt : 0), 50); t.last = m;
	},
	// where you've been, and what you picked up on the way
	trail(t, now, dt) {
		const { c } = t, n = CALM ? 105 : 20 + now * 5 % 110, [x, y, a] = spot(ROAD, n + 20), mid = spot(ROAD, 95);
		ground(t, mid[0], mid[1], .95);
		c.fillStyle = "#fff4d6"; c.strokeStyle = "rgb(0 0 0 / .6)";
		for (let i = 20; i < n + 18; i += 2.4) { const p = t.at(...spot(ROAD, i)); c.globalAlpha = clamp(1 - (n + 18 - i) / 130, .25, 1); c.beginPath(); c.arc(...p, 2.6, 0, TAU); c.lineWidth = 1.6; c.stroke(); c.fill(); }
		c.globalAlpha = 1;
		for (const [at, dx, dy, what] of [[48, 10, -34, "peacebloom"], [70, -8, 34, "copper"], [92, 14, -36, "silverleaf"], [112, 6, 36, "chest"], [130, 0, -34, "copper"]]) {
			const k = clamp((n + 20 - at) / 3, 0, 1); if (!k) continue;
			const q = spot(ROAD, at); c.save(); c.shadowColor = "rgb(0 0 0 / .8)"; c.shadowBlur = 5; stamp(c, what, ...t.at(q[0] + dx, q[1] + dy), 28 * k); c.restore();
		}
		arrow(c, ...t.at(x, y), turnTo(t, a, dt), 50);
	},
	// a rare on the map; your body off it, the arrow turning to it as the map moves
	rare(t, now) {
		const { c, w, h } = t, v = CALM ? 0 : now * .35, X = 2560 + 90 * Math.sin(v), Y = 1500 + 60 * Math.cos(v * 1.3);
		ground(t, X, Y, .8);
		const p = t.at(2690, 1420), pulse = CALM ? 0 : now % 1.6 / 1.6;
		c.beginPath(); c.arc(...p, 17 + pulse * 20, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = `rgb(255 214 90 / ${1 - pulse})`; c.stroke();
		stamp(c, "rare", ...p, 52); const box = t.at(2440, 1560); stamp(c, "treasure", ...box, 34);
		c.font = `600 14.5px ${FONT}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = "rgb(0 0 0 / .85)"; c.strokeText("Rare", p[0], p[1] + 34); c.fillStyle = "#ffe08a"; c.fillText("Rare", p[0], p[1] + 34);
		arrow(c, w / 2, h / 2, -.6, 50);
		const b = t.at(2170, 1760), a = Math.atan2(b[1] - h / 2, b[0] - w / 2), k = Math.min((w / 2 - 20) / Math.abs(Math.cos(a)), (h / 2 - 20) / Math.abs(Math.sin(a))), q = [w / 2 + Math.cos(a) * k, h / 2 + Math.sin(a) * k];
		arrow(c, ...q, a, 46); stamp(c, "corpse", q[0] - Math.cos(a) * 30, q[1] - Math.sin(a) * 30, 27);
	},
	// a minimap over the game, as solid as each moment wants it
	fades(t, now, dt) {
		const { c, w, h } = t, [text, solid] = [["Standing still", 1], ["Moving", .42], ["In a fight", .7]][CALM ? 0 : now / 2.8 % 3 | 0];
		t.k = lerp(t.k ?? 1, solid, 1 - Math.pow(.01, dt));
		const real = pic("map/terrain.webp"), s = .8; c.fillStyle = "#39422e"; c.fillRect(0, 0, w, h);
		if (real) { c.save(); c.translate(w / 2 - 2250 * s, h / 2 - 2130 * s); c.scale(s, s); c.drawImage(real, 0, 0, W.w, W.h); c.restore(); }
		c.fillStyle = "rgb(10 14 18 / .12)"; c.fillRect(0, 0, w, h);
		const r = h * .36, x = w * .6, y = h / 2; c.save(); c.globalAlpha = t.k;
		c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.fillStyle = "#0d0b08"; c.fill(); c.clip();
		if (!t.map || t.map.width !== Math.round(r * 2 * t.dpr) || !t.map.done) {
			t.map = document.createElement("canvas"); t.map.width = t.map.height = Math.round(r * 2 * t.dpr); t.map.done = pic("map/3_2.webp") && pic("map/all.webp");
			const m = t.map.getContext("2d"), z = .5 * t.dpr; m.beginPath(); m.arc(r * t.dpr, r * t.dpr, r * t.dpr, 0, TAU); m.clip(); m.translate(r * t.dpr, r * t.dpr); m.scale(z, z); m.translate(-1832, -1204); land(m, 1832, 1204, r / .5, r / .5, z);
		}
		c.drawImage(t.map, x - r, y - r, r * 2, r * 2); arrow(c, x, y, -.5, 46); c.restore();
		tag(t, text);
	}
};

const tiles = [...document.querySelectorAll("[data-tile]")].map(cv => ({ cv, c: cv.getContext("2d"), draw: DRAW[cv.dataset.tile], on: false, mouse: null }));
const seen = new IntersectionObserver(l => { for (const e of l) tiles.find(t => t.cv === e.target).on = e.isIntersecting; });
for (const t of tiles) {
	seen.observe(t.cv);
	t.cv.addEventListener("pointermove", ev => { const r = t.cv.getBoundingClientRect(); t.mouse = [ev.clientX - r.left, ev.clientY - r.top]; });
	t.cv.addEventListener("pointerleave", () => { t.mouse = null; });
}
let last = 0;
function frame(ms) {
	const now = ms / 1000, dt = Math.min(.05, now - last); last = now;
	for (const t of tiles) if (t.on) {
		t.dpr = Math.min(2, devicePixelRatio || 1); t.w = t.cv.clientWidth; t.h = t.cv.clientHeight;
		const w = Math.round(t.w * t.dpr), h = Math.round(t.h * t.dpr);
		if (t.cv.width !== w || t.cv.height !== h) { t.cv.width = w; t.cv.height = h; }
		t.c.setTransform(t.dpr, 0, 0, t.dpr, 0, 0); t.c.imageSmoothingQuality = "high"; t.draw(t, now, dt);
	}
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
