// The menu at the top: every part of the page, with the one you're in lit up.
{
const top = document.querySelector(".top"), open = document.getElementById("menuOpen"), panel = document.getElementById("parts");
const links = [...top.querySelectorAll("nav a[href^='#']")], ids = [...new Set(links.map(a => a.hash))];
const places = ids.map(h => document.querySelector(h)).filter(Boolean).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
const show = on => { panel.hidden = !on; open.setAttribute("aria-expanded", on); };
open.addEventListener("click", () => show(panel.hidden));
panel.addEventListener("click", ev => { if (ev.target.closest("a")) show(false); });
document.addEventListener("pointerdown", ev => { if (!panel.hidden && !top.contains(ev.target)) show(false); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !panel.hidden) { show(false); open.focus(); } });
top.addEventListener("focusout", ev => { if (ev.relatedTarget && !top.contains(ev.relatedTarget)) show(false); });
// a link to somewhere far off fades the page out and in there, rather than racing past everything between
document.addEventListener("click", ev => {
	const a = ev.target.closest("a[href^='#']"), to = a && document.querySelector(a.hash);
	if (!to || ev.ctrlKey || ev.metaKey || ev.shiftKey || LAND.CALM) return;
	ev.preventDefault();
	if (Math.abs(to.getBoundingClientRect().top) < innerHeight * 1.4) {
		if (location.hash !== a.hash) history.pushState(null, "", a.hash);
		return to.scrollIntoView({ behavior: "smooth", block: "start" });
	}
	const list = document.body.classList;
	list.add("hop");
	setTimeout(() => {
		list.add("snap"); to.scrollIntoView({ behavior: "instant", block: "start" });
		if (location.hash !== a.hash) history.pushState(null, "", a.hash);
		if (!to.hasAttribute("tabindex")) to.tabIndex = -1;
		to.focus({ preventScroll: true });
		setTimeout(() => list.remove("snap", "hop"), 90);
	}, 170);
});
let was = null, due = false;
function light() {
	due = false;
	const line = innerHeight * (innerWidth <= 860 ? .63 : .49), end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
	const here = end ? places[places.length - 1] : places.filter(p => p.getBoundingClientRect().top <= line).pop(), id = here ? "#" + here.id : "";
	// (two that stand side by side are both where you are)
	const by = id === "#alongside" && Math.abs(here.getBoundingClientRect().top - document.querySelector("#controls h2").getBoundingClientRect().top) < 10 ? "#controls" : id;
	if (id === was) return;
	was = id;
	for (const a of links) if (a.hash === id || a.hash === by) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
	open.classList.toggle("in", !!id && !links.some(a => (a.hash === id || a.hash === by) && !panel.contains(a)));
}
for (const n of ["scroll", "resize"]) addEventListener(n, () => { if (!due) { due = true; requestAnimationFrame(light); } }, { passive: true });
light();
}
