// What's in the air round each drawn frame: snow for Runestone, falling leaves for Forest Ent, petals for Bloodthorn and so on.
{
const cv = document.getElementById("air"), c = cv.getContext("2d"), body = document.body.dataset, TAU = Math.PI * 2;
const sprite = (size, paint) => { const s = document.createElement("canvas"); s.width = s.height = size; const q = s.getContext("2d"); q.translate(size / 2, size / 2); paint(q, size / 2); return s; };
const soft = (...stops) => (q, r) => { const g = q.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); q.fillStyle = g; q.fillRect(-r, -r, r * 2, r * 2); };
// a leaf or a petal, lit down one side
const leaf = (from, to, vein, fat) => sprite(64, (q, r) => {
	const g = q.createLinearGradient(-r * fat, 0, r * fat, 0); g.addColorStop(0, from); g.addColorStop(1, to);
	q.beginPath(); q.moveTo(0, -r * .86); q.bezierCurveTo(r * fat, -r * .45, r * fat, r * .5, 0, r * .8); q.bezierCurveTo(-r * fat, r * .5, -r * fat, -r * .45, 0, -r * .86); q.fillStyle = g; q.fill();
	if (vein) { q.beginPath(); q.moveTo(0, -r * .7); q.lineTo(0, r * .95); q.lineWidth = 2.4; q.strokeStyle = vein; q.stroke(); }
});
const mote = (core, near, far) => sprite(64, soft([0, core], [.18, near], [.46, far], [1, "transparent"]));
// how each kind looks and moves: across and up a second, how much it sways, its size, whether it turns or twinkles
const KINDS = {
	runestone: { art: sprite(64, soft([0, "#fff"], [.3, "rgb(226 240 255 / .85)"], [1, "transparent"])), x: 26, y: 62, sway: 26, size: 11 },
	serpent: { art: sprite(64, soft([0, "#fffbe0"], [.16, "#ffd566"], [.42, "rgb(255 170 40 / .28)"], [1, "transparent"])), x: 12, y: -20, sway: 34, size: 20, blink: true },
	kraken: { art: sprite(64, (q, r) => {
		soft([0, "rgb(170 150 255 / .05)"], [.72, "rgb(170 160 255 / .12)"], [.84, "rgb(205 215 255 / .55)"], [.9, "rgb(190 170 255 / .3)"], [.94, "transparent"])(q, r);
		q.beginPath(); q.arc(0, 0, r * .66, 3.5, 4.5); q.lineWidth = 4; q.lineCap = "round"; q.strokeStyle = "rgb(255 255 255 / .8)"; q.stroke();
	}), x: 0, y: -74, sway: 16, size: 19 },
	ornate: { art: mote("#fffdf4", "rgb(255 244 214 / .8)", "rgb(240 224 180 / .22)"), x: 8, y: -14, sway: 26, size: 15, blink: true },
	vintage: { art: mote("#fff6e0", "rgb(226 205 160 / .7)", "rgb(200 176 130 / .2)"), x: 16, y: 10, sway: 22, size: 13, blink: true },
	ent: { art: leaf("#c8862c", "#6f8f2e", "rgb(60 40 10 / .55)", .62), x: 24, y: 46, sway: 46, size: 19, turn: 1 },
	skeletal: { art: mote("#f0ffff", "rgb(120 230 240 / .8)", "rgb(70 190 215 / .22)"), x: 4, y: -40, sway: 38, size: 20, blink: true },
	bloodthorn: { art: leaf("#e2354a", "#8f1226", null, .9), x: 20, y: 40, sway: 50, size: 15, turn: 1.4 },
	clockwork: { art: mote("#fff3d0", "#ffb648", "rgb(255 130 30 / .3)"), x: 14, y: -62, sway: 22, size: 12, blink: true },
	scarab: { art: mote("#fff2c4", "rgb(255 208 110 / .9)", "rgb(240 170 60 / .25)"), x: 92, y: 9, sway: 18, size: 9 },
	watcher: { art: mote("#ffe0b0", "#ff6a3a", "rgb(200 40 40 / .3)"), x: -8, y: -30, sway: 34, size: 15, blink: true }
};
const bits = Array.from({ length: 110 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: i % 11 ? .25 + Math.random() * .6 : 1.2 + Math.random(), s: Math.random() * TAU }));
let kind = null, shown = 0, last = 0;
function frame(ms) {
	requestAnimationFrame(frame);
	const dt = Math.min(.05, (ms - last) / 1000), want = body.frame || null; last = ms;
	// (one kind clears before the next comes in)
	shown += Math.sign((want && want === kind ? 1 : 0) - shown) * dt * 1.7; shown = Math.max(0, Math.min(1, shown));
	if (!shown) kind = want;
	cv.classList.toggle("on", !!kind);
	if (!kind) return;
	const w = innerWidth, h = innerHeight, k = KINDS[kind], n = w < 861 ? 46 : bits.length;
	if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
	c.clearRect(0, 0, w, h);
	for (let i = 0; i < n; i++) {
		const b = bits[i], size = k.size * b.z * (b.z > 1.1 ? 1.5 : 1), pad = 60;
		b.x += (k.x + Math.sin(ms / 1400 + b.s) * k.sway) * b.z * dt / w; b.y += k.y * b.z * dt / h;
		const x = ((b.x % 1 + 1) % 1) * (w + pad * 2) - pad, y = ((b.y % 1 + 1) % 1) * (h + pad * 2) - pad;
		c.globalAlpha = shown * (b.z > 1.1 ? .28 : .35 + b.z * .6) * (k.blink ? .55 + .45 * Math.sin(ms / 600 + b.s * 5) : 1);
		if (k.turn) {
			// (it tumbles as it falls)
			const a = b.s + ms / 1500 * k.turn * (i % 2 ? 1 : -1), flip = .35 + .65 * Math.abs(Math.cos(ms / 1100 + b.s * 3));
			c.setTransform(Math.cos(a) * flip, Math.sin(a) * flip, -Math.sin(a), Math.cos(a), x, y); c.drawImage(k.art, -size / 2, -size / 2, size, size); c.setTransform(1, 0, 0, 1, 0, 0);
		} else c.drawImage(k.art, x - size / 2, y - size / 2, size, size);
	}
}
if (!LAND.CALM) requestAnimationFrame(frame);
}
