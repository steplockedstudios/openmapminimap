// EllesmereUI's, DaylightUI's and FlareUI's minimaps, drawn after their own settings, with this map in each.
// All three are the one map: zoom or drag any of them and the others go too.
{
const { land, pic, route, CALM, stamp, arrow, AREAS } = LAND, W = WORLD, YARD = W.yard, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const SANS = '"Segoe UI", system-ui, sans-serif', SERIF = FRAME.SERIF, WIDE = 290, HIGH = 308, NEAR = 500, FAR = 10000;
const slider = document.getElementById("zoomAll"), out = document.getElementById("zoomAllOut");
const HOME = [1700 + W.tile, 1700 + W.tile], view = { x: 0, y: 0, yards: 1100, want: 1100, back: 0, free: 0 };
// a walk down the road and back
const WAY = route(HOME, [1826 + W.tile, 1530 + W.tile]), far = [0];
WAY.forEach((p, i) => { if (i) far[i] = far[i - 1] + Math.hypot(p[0] - WAY[i - 1][0], p[1] - WAY[i - 1][1]); });
let walked = 0, me = [...WAY[0], 0], facing = 0;
function walk(dt) {
	walked = (walked + dt * 9) % (far[far.length - 1] * 2);
	const back = walked > far[far.length - 1], d = back ? far[far.length - 1] * 2 - walked : walked;
	let i = 1; while (i < far.length - 1 && far[i] < d) i++;
	const a = WAY[i - 1], b = WAY[i], k = (d - far[i - 1]) / (far[i] - far[i - 1] || 1), t = Math.atan2(b[1] - a[1], b[0] - a[0]) + (back ? Math.PI : 0);
	facing += Math.atan2(Math.sin(t - facing), Math.cos(t - facing)) * Math.min(1, dt * 5);
	me = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
}
// the map in a square `side` across with its middle at (cx, cy), `px` of the screen's own pixels to a unit
function map(c, cx, cy, side, px) {
	const s = side / (view.yards / YARD), x = me[0] + view.x, y = me[1] + view.y, r = side / 2 / s, h = side / 2, small = 1 - .4 * clamp((view.yards - 3500) / 3000, 0, 1);
	c.save(); c.beginPath(); c.rect(cx - h, cy - h, side, side); c.clip(); c.fillStyle = "#85857f"; c.fillRect(cx - h, cy - h, side, side);
	c.save(); c.translate(cx, cy); c.scale(s, s); c.translate(-x, -y); land(c, x, y, r, r, s * px);
	c.fillStyle = "rgb(38 126 238 / .27)"; c.strokeStyle = "rgb(128 200 255 / .85)"; c.lineWidth = 1.1 / s; for (const a of AREAS) { c.fill(a); c.stroke(a); }
	c.restore();
	const at = (X, Y) => [cx + (X - x) * s, cy + (Y - y) * s];
	for (const [, X, Y] of W.dungeons) stamp(c, "dungeon", ...at(X, Y), 20 * small);
	for (const [X, Y] of W.quests) stamp(c, "quest", ...at(X, Y), 16 * small);
	for (const [, X, Y, , side, who] of W.towns) if (who.includes("flight")) stamp(c, { h: "wings-horde", a: "wings-alliance", x: "wings-neutral" }[side], ...at(X, Y), 17 * small);
	const w = at(2205, 2160); stamp(c, "waypoint", ...w, 17 * small);
	arrow(c, ...at(...me), facing, 30 * small); c.restore();
}
const text = (c, t, x, y, font, colour, align, outline) => {
	c.font = font; c.textAlign = align; c.textBaseline = "middle"; c.lineJoin = "round";
	c.lineWidth = outline ? 2.6 : 0; if (outline) { c.strokeStyle = "rgb(0 0 0 / .92)"; c.strokeText(t, x, y); } else { c.fillStyle = "rgb(0 0 0 / .85)"; c.fillText(t, x + .8, y + .9); }
	c.fillStyle = colour; c.fillText(t, x, y);
};
const shadow = (c, x, y, w, h, r) => { c.save(); c.shadowColor = "rgb(0 0 0 / .6)"; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = "#08080a"; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.restore(); };
function zone() { let best = ["", 1e9]; for (const [n, seeds] of W.zones) for (const s of seeds) { const d = Math.hypot(me[0] - s[0], me[1] - s[1]); if (d < best[1]) best = [n, d]; } return best[0]; }
function where(name) { const z = W.levels.find(l => l[1] === name) || W.levels[0], n = (v, a, b) => clamp((v - a) / b * 100, 0, 100).toFixed(1); return `${n(me[0], z[4], z[6])}, ${n(me[1], z[5], z[7])}`; }
const clock = full => { const d = new Date(), m = String(d.getMinutes()).padStart(2, "0"); return full ? String(d.getHours()).padStart(2, "0") + ":" + m : (d.getHours() % 12 || 12) + ":" + m; };

const DRAW = {
	// a square map in a line of black, the time at its top and the zone at its bottom
	ellesmere(c, px) {
		const S = 256, x = (WIDE - S) / 2, y = (HIGH - S) / 2;
		shadow(c, x - 1, y - 1, S + 2, S + 2, 0); map(c, WIDE / 2, HIGH / 2, S, px);
		c.strokeStyle = "#000"; c.lineWidth = 1.4; c.strokeRect(x - .7, y - .7, S + 1.4, S + 1.4);
		text(c, clock() + (new Date().getHours() < 12 ? " AM" : " PM"), WIDE / 2, y + 13, `600 14.5px ${SANS}`, "#fff", "center", true);
		text(c, zone(), WIDE / 2, y + S - 13, `600 14.5px ${SANS}`, "#fff", "center", true);
		stamp(c, "tracking", x + 14, y + 15, 21);
	},
	// a dark panel in a soft-cornered edge, what you carry in a row below the map
	daylight(c, px) {
		const S = 234, B = 8, P = 5, R = 20, w = S + 2 * (B + P), h = S + R + 2 * B + 3 * P, x = (WIDE - w) / 2, y = (HIGH - h) / 2, name = zone();
		shadow(c, x, y, w, h, 7);
		c.fillStyle = "#060607"; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill();
		const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#332f24"); g.addColorStop(.12, "#1f1c14"); g.addColorStop(1, "#17150f");
		c.fillStyle = g; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 5); c.fill();
		c.fillStyle = "#060607"; c.fillRect(x + B - 1.5, y + B - 1.5, w - 2 * B + 3, h - 2 * B + 3); c.fillStyle = "#141417"; c.fillRect(x + B, y + B, w - 2 * B, h - 2 * B);
		const my = y + B + P + S / 2; map(c, WIDE / 2, my, S, px); c.strokeStyle = "#060607"; c.lineWidth = 2; c.strokeRect(WIDE / 2 - S / 2, my - S / 2, S, S);
		const f = n => `600 ${n}px Bahnschrift, ${SANS}`;
		text(c, name, WIDE / 2, my - S / 2 + 13, f(13), "#f2b852", "center", true); text(c, where(name), WIDE / 2, my - S / 2 + 27, f(12), "#fff", "center", true);
		text(c, clock(true), WIDE / 2, my + S / 2 - 12, f(13), "#fff", "center", true);
		const cell = S / 4, ty = y + h - B - P - R / 2 + .5;
		[["", "1,204", "g"], ["", "96", "%"], ["Bags ", "23", ""], ["", "60", " fps"]].forEach(([a, n, b], i) => {
			c.font = f(11); const wide = c.measureText(a + n + b).width; let tx = WIDE / 2 - S / 2 + (i + .5) * cell - wide / 2;
			for (const [t, colour] of [[a, "#c2b59e"], [n, "#69ccf0"], [b, "#c2b59e"]]) if (t) { text(c, t, tx, ty, f(11), colour, "left"); tx += c.measureText(t).width; }
		});
	},
	// a square map in the game's heavy bronze, its header on the land and the sundial in its corner
	flare(c, px) {
		const S = 252, x = (WIDE - S) / 2, y = (HIGH - S) / 2, crop = 4, name = zone(), p = pic("icons/bronze.webp");
		shadow(c, x + 4, y + 4, S - 8, S - 8, 6); map(c, WIDE / 2, HIGH / 2, S - 2 * crop, px);
		const hy = y + 7, hx = x + 10, hw = S - 20;
		c.fillStyle = "rgb(12 8 5 / .74)"; c.beginPath(); c.roundRect(hx + 21, hy, hw - 42, 19, 3); c.fill();
		stamp(c, "tracking", hx + 9.5, hy + 9.5, 20); stamp(c, "calendar", hx + hw - 9.5, hy + 9.5, 20);
		text(c, name, hx + 27, hy + 10, `700 12.5px ${SERIF}`, "#ffd100", "left"); text(c, clock(), hx + hw - 26, hy + 10, `700 14px ${SERIF}`, "#fff", "right");
		text(c, where(name), WIDE / 2, y + S - 15, `700 13px ${SERIF}`, "#ffd100", "center", true);
		if (p) {
			// (the frame's picture, its corners as they are and its sides stretched)
			const l = x - 9, t = y - 11, w = S + 16, h = S + 19, n = 56, u = n / 2, e = p.width - 2 * n;
			for (const [sx, sw, dx, dw] of [[0, n, 0, u], [n, e, u, w - 2 * u], [n + e, n, w - u, u]]) for (const [sy, sh, dy, dh] of [[0, n, 0, u], [n, e, u, h - 2 * u], [n + e, n, h - u, u]]) if (sx !== n || sy !== n) c.drawImage(p, sx, sy, sw, sh, l + dx, t + dy, dw, dh);
		}
		stamp(c, "day", x + 7, y + S - 7, 30); stamp(c, "cycle", x + 7, y + S - 7, 38);
	}
};

const suites = [...document.querySelectorAll("[data-suite]")].map(cv => ({ cv, c: cv.getContext("2d"), draw: DRAW[cv.dataset.suite], on: false }));
const seen = new IntersectionObserver(l => { for (const e of l) suites.find(s => s.cv === e.target).on = e.isIntersecting; });
const toSlider = y => Math.log(y / NEAR) / Math.log(FAR / NEAR) * 100;
function zoom(y) { view.want = clamp(y, NEAR, FAR); view.free = performance.now() + 9000; }
slider.oninput = () => zoom(NEAR * Math.pow(FAR / NEAR, slider.value / 100));
// (as with the big one: the wheel is theirs only once the mouse has moved on one of them)
let armed = null, scrolled = 0, strayed = 0, turned = 0, drag = null;
function arm(cv) {
	strayed = 0;
	if (cv === armed) return;
	if (armed) armed.removeEventListener("wheel", wheel, { passive: false });
	armed = cv;
	if (cv) cv.addEventListener("wheel", wheel, { passive: false });
}
function wheel(ev) {
	if (ev.ctrlKey) return;
	const now = performance.now(), end = (ev.deltaY > 0 && view.want >= FAR) || (ev.deltaY < 0 && view.want <= NEAR);
	if (end && now - turned > 450) return;
	turned = now; ev.preventDefault();
	if (!end) zoom(view.want * Math.exp(clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -120, 120) * .0024));
}
addEventListener("scroll", () => { arm(null); scrolled = performance.now(); }, { passive: true });
for (const s of suites) {
	seen.observe(s.cv);
	const scale = () => WIDE / s.cv.clientWidth;
	s.cv.addEventListener("pointerdown", ev => { if (ev.button) return; s.cv.setPointerCapture(ev.pointerId); drag = { x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y }; view.free = performance.now() + 9000; });
	s.cv.addEventListener("pointermove", ev => {
		if (armed !== s.cv && performance.now() - scrolled > 400 && (strayed += Math.hypot(ev.movementX, ev.movementY)) > 36) arm(s.cv);
		if (!drag) return;
		const k = view.yards / YARD / 250 * scale(); view.x = clamp(me[0] + drag.vx - (ev.clientX - drag.x) * k, 300, W.w - 300) - me[0]; view.y = clamp(me[1] + drag.vy - (ev.clientY - drag.y) * k, 300, W.h - 300) - me[1];
	});
	for (const n of ["pointerup", "pointercancel"]) s.cv.addEventListener(n, () => { drag = null; view.back = performance.now() + 5000; });
	s.cv.addEventListener("pointerleave", () => arm(null));
}
let last = 0;
function frame(ms) {
	requestAnimationFrame(frame);
	const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms;
	if (!suites.some(s => s.on)) return;
	if (!CALM) walk(dt);
	// (left alone they go far out and come back in by themselves)
	if (!CALM && ms > view.free) view.want = Math.exp(lerp(Math.log(900), Math.log(7500), .5 - .5 * Math.cos((ms - view.free) / 1000 / 9 * TAU)));
	view.yards = CALM ? view.want : Math.exp(lerp(Math.log(view.yards), Math.log(view.want), 1 - Math.pow(.02, dt)));
	if (!drag && ms > view.back) { const k = CALM ? 0 : Math.pow(.02, dt); view.x *= k; view.y *= k; }
	if (document.activeElement !== slider || ms > view.free) slider.value = toSlider(view.yards);
	const text = (Math.round(view.yards / 50) * 50).toLocaleString("en-US") + " yards across"; if (out.textContent !== text) out.textContent = text;
	for (const s of suites) if (s.on) {
		const q = Math.min(2, devicePixelRatio || 1), w = s.cv.clientWidth, n = Math.round(w * q), h = Math.round(s.cv.clientHeight * q), k = n / WIDE;
		if (s.cv.width !== n || s.cv.height !== h) { s.cv.width = n; s.cv.height = h; }
		s.c.setTransform(1, 0, 0, 1, 0, 0); s.c.clearRect(0, 0, n, h); s.c.setTransform(k, 0, 0, k, 0, 0); s.c.imageSmoothingQuality = "high"; s.draw(s.c, k);
	}
}
requestAnimationFrame(frame);
}
