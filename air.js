// What's in the air round each drawn frame: snow for Runestone, gold dust for Serpent, bubbles for Kraken.
{
const cv = document.getElementById("air"), c = cv.getContext("2d"), body = document.body.dataset, TAU = Math.PI * 2;
const sprite = (size, paint) => { const s = document.createElement("canvas"); s.width = s.height = size; const q = s.getContext("2d"); q.translate(size / 2, size / 2); paint(q, size / 2); return s; };
const soft = (...stops) => (q, r) => { const g = q.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); q.fillStyle = g; q.fillRect(-r, -r, r * 2, r * 2); };
// how each kind looks and moves: across and up a second, how much it sways, its size
const KINDS = {
	runestone: { art: sprite(64, soft([0, "#fff"], [.3, "rgb(226 240 255 / .85)"], [1, "transparent"])), x: 26, y: 62, sway: 26, size: 11 },
	serpent: { art: sprite(64, soft([0, "#fffbe0"], [.16, "#ffd566"], [.42, "rgb(255 170 40 / .28)"], [1, "transparent"])), x: 12, y: -20, sway: 34, size: 20, blink: true },
	kraken: { art: sprite(64, (q, r) => {
		soft([0, "rgb(170 150 255 / .05)"], [.72, "rgb(170 160 255 / .12)"], [.84, "rgb(205 215 255 / .55)"], [.9, "rgb(190 170 255 / .3)"], [.94, "transparent"])(q, r);
		q.beginPath(); q.arc(0, 0, r * .66, 3.5, 4.5); q.lineWidth = 4; q.lineCap = "round"; q.strokeStyle = "rgb(255 255 255 / .8)"; q.stroke();
	}), x: 0, y: -74, sway: 16, size: 19 }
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
		c.drawImage(k.art, x - size / 2, y - size / 2, size, size);
	}
}
if (!LAND.CALM) requestAnimationFrame(frame);
}
