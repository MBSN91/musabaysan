// A shelf in "When I'm not designing": game cases on one, DVD cases on the other, standing on their spines.
// Picked, a case comes off its shelf and turns its cover to you, and the others make room. The move is taken
// from beUI's Bookshelf, a React component Musa pointed to; here it is rebuilt on the site's own GSAP, with
// cases in place of books. Each shelf runs by itself (initShelf is called once per shelf).
// Every move is a GSAP tween of a transform or of opacity. Without motion nothing turns: a cover shows flat in
// place of its spine (styles/shelf.css, [data-flat]).
// No wrapper does the turning. The spine and the cover each carry the whole turn in their own transform, written
// from one angle (paint). With a wrapper turned 90 degrees and the cover turned back inside it, WebKit paints
// nothing: it drops whatever sits inside an element that stands edge-on, also when the child itself faces you.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const GAP = 5; // px between two spines (styles/shelf.css: --sgap)
const OPEN_GAP = 20; // px on each side of the object that is out
const PULL = 40; // how far it comes toward you, past the spines
const LAG = 0.08; // out: it pulls forward, then turns a beat later. Back: it turns, then pushes in a beat later.
const SIDE = 0.5; // how dark a face is when it is turned side-on
const TILT = 6; // degrees the open cover leans toward the mouse
const EASE = 'expo.out';

// All shelves share one scale, so a DVD case stays a little taller than an Xbox case, as in a real cupboard
const rows: { root: HTMLElement; widest: number }[] = [];
let fit = 0;

type Item = { li: HTMLElement; btn: HTMLButtonElement; pull: HTMLElement; tilt: HTMLElement; shadow: HTMLElement; spine: HTMLElement; cover: HTMLElement; spineShade: HTMLElement; coverShade: HTMLElement; t: number; h: number; c: number; turn: { a: number }; out: boolean };

export function initShelf(root: HTMLElement, motion: boolean, resized: () => void) {
	const px = (el: HTMLElement, name: string) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
	const items: Item[] = [];
	root.querySelectorAll<HTMLElement>('[data-shelf-item]').forEach((li) => {
		const q = (s: string) => li.querySelector<HTMLElement>(s);
		const btn = li.querySelector<HTMLButtonElement>('[data-shelf-btn]'), pull = q('[data-pull]'), tilt = q('[data-tilt]'), shadow = q('[data-shadow]'), spine = q('[data-face="spine"]'), cover = q('[data-face="cover"]'), spineShade = q('[data-shade-spine]'), coverShade = q('[data-shade-cover]');
		if (btn && pull && tilt && shadow && spine && cover && spineShade && coverShade) items.push({ li, btn, pull, tilt, shadow, spine, cover, spineShade, coverShade, t: px(li, '--t'), h: px(li, '--h'), c: px(li, '--c'), turn: { a: 0 }, out: false });
	});
	const list = root.querySelector<HTMLElement>('.shelf__list'), cap = root.querySelector<HTMLElement>('[data-shelf-cap]');
	if (!items.length || !list) return;

	let open = -1;
	let touched = false;
	root.style.setProperty('--H', Math.max(...items.map((it) => it.h)) + 'px');
	root.toggleAttribute('data-flat', !motion);
	root.setAttribute('data-ready', '');
	// with scripts the button carries the name, so the picture's own title is not read out a second time
	items.forEach((it) => it.pull.setAttribute('aria-hidden', 'true'));

	// Where every object stands, from the left, with object k out (-1: none)
	const layout = (k: number) => {
		const slots: number[] = [];
		let x = 0;
		items.forEach((it, i) => {
			if (i) x += i === k || i - 1 === k ? OPEN_GAP : GAP;
			slots.push(x);
			x += i === k ? it.c : it.t;
		});
		return { slots, width: x };
	};
	// A row scales to its column, measured with its widest cover out, so nothing changes size as cases open.
	// The tightest row sets the scale for all of them.
	rows.push({ root, widest: Math.max(...items.map((_, k) => layout(k).width)) });
	const fitRow = () => {
		const f = Math.min(1, ...rows.map((r) => r.root.clientWidth / (r.widest + 28)));
		if (!f) return;
		rows.forEach((r) => r.root.style.setProperty('--fit', f.toFixed(4))); // also a shelf that has only just joined
		if (Math.abs(f - fit) < 0.001) return;
		fit = f;
		resized();
	};
	fitRow();
	new ResizeObserver(fitRow).observe(root);

	const place = (animate: boolean) => {
		const L = layout(open);
		const d = animate && motion ? 1 : 0;
		// the neighbours make room while the open object turns, so they share its lag
		items.forEach((it, i) => gsap.to(it.li, { x: -L.width / 2 + L.slots[i], duration: 0.5 * d, delay: open >= 0 ? LAG * d : 0, ease: EASE, overwrite: true }));
	};
	// One angle draws an object: 0 is spine to you, -90 is cover to you.
	const n3 = (v: number) => Math.round(v * 1000) / 1000;
	const paint = (it: Item) => {
		const a = it.turn.a, p = -a / 90;
		const s = n3(((it.c - it.t) / 2) * p); // moves the turning object so its cover ends inside its place, level with the spines
		// it turns around its own middle: half a spine in, half a cover deep
		const turn = `translate3d(${s}px,0,${s}px) translate3d(${it.t / 2}px,0,${-it.c / 2}px) rotateY(${n3(a)}deg) translate3d(${-it.t / 2}px,0,${it.c / 2}px)`;
		it.spine.style.transform = turn;
		it.cover.style.transform = `${turn} translateX(${it.t}px) rotateY(90deg)`; // the cover runs back from the spine's right edge
		// each face darkens as it turns side-on and lights up as it comes round
		it.spineShade.style.opacity = String(n3(SIDE * p));
		it.coverShade.style.opacity = String(n3(SIDE * (1 - p)));
		// Paint order follows the turn: more than half turned toward you, an object is in front of its neighbours
		// (the one coming out over the one going back). Side-on again, it is back between them.
		it.li.style.zIndex = a < -45 ? (it.out ? '3' : '2') : '1';
	};
	const show = (it: Item, out: boolean, animate: boolean) => {
		it.out = out;
		it.li.classList.toggle('is-open', out);
		it.btn.setAttribute('aria-pressed', String(out));
		if (!motion) { it.li.style.zIndex = out ? '3' : '1'; return; }
		const d = animate ? 1 : 0;
		gsap.to(it.turn, { a: out ? -90 : 0, duration: 0.5 * d, delay: out ? LAG * d : 0, ease: EASE, overwrite: true, onUpdate: () => paint(it), onComplete: () => paint(it) });
		gsap.to(it.pull, { y: 0, z: out ? PULL : 0, rotationX: 0, duration: 0.42 * d, delay: out ? 0 : LAG * d, ease: EASE, overwrite: true });
		gsap.to(it.shadow, { opacity: out ? 1 : 0, scaleX: out ? 1 : 0.6, duration: 0.42 * d, ease: EASE, overwrite: true });
	};
	const pick = (k: number, animate = true) => {
		if (k === open) return;
		const was = open;
		open = k;
		if (was >= 0) show(items[was], false, animate);
		if (k >= 0) show(items[k], true, animate);
		place(animate);
		say();
	};
	// under the shelf: the case that is out, in words (its title and Musa's remark), or what to do
	const say = () => { if (cap) cap.textContent = open >= 0 ? items[open].btn.dataset.cap ?? '' : 'Pull one out.'; };

	items.forEach((it, i) => {
		let leanX: ((v: number) => unknown) | null = null, leanY: ((v: number) => unknown) | null = null;
		if (motion) {
			paint(it);
			gsap.set(it.tilt, { transformOrigin: `${it.c / 2}px 50% 0px` });
			gsap.set(it.shadow, { scaleX: 0.6 });
			leanX = gsap.quickTo(it.tilt, 'rotationX', { duration: 0.5, ease: 'power3.out' });
			leanY = gsap.quickTo(it.tilt, 'rotationY', { duration: 0.5, ease: 'power3.out' });
		}
		const level = () => { leanX?.(0); leanY?.(0); };
		it.btn.addEventListener('click', () => { touched = true; level(); pick(i === open ? -1 : i); });
		// a mouse resting on a spine hooks it by the top: it lifts and tips out a little
		it.btn.addEventListener('pointerenter', (e) => {
			if (!motion || e.pointerType !== 'mouse' || i === open) return;
			gsap.to(it.pull, { y: -8, z: 10, rotationX: -5, duration: 0.42, ease: EASE, overwrite: true });
		});
		it.btn.addEventListener('pointerleave', () => {
			level();
			if (motion && i !== open) gsap.to(it.pull, { y: 0, z: 0, rotationX: 0, duration: 0.42, ease: EASE, overwrite: true });
		});
		// the cover that is out leans toward the mouse. The flat button lies over it, so its box is the cover's.
		it.btn.addEventListener('pointermove', (e) => {
			if (!leanX || !leanY || e.pointerType !== 'mouse' || i !== open) return;
			const r = it.btn.getBoundingClientRect();
			if (!r.width || !r.height) return;
			leanY((gsap.utils.clamp(0, 1, (e.clientX - r.left) / r.width) - 0.5) * 2 * TILT);
			leanX((0.5 - gsap.utils.clamp(0, 1, (e.clientY - r.top) / r.height)) * 2 * TILT);
		});
	});

	// arrows walk the shelf; with something out, the next one comes out as you go. Escape puts it back.
	list.addEventListener('keydown', (e) => {
		const i = items.findIndex((it) => it.btn === e.target);
		if (i < 0) return;
		let n = i;
		if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = i + 1;
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = i - 1;
		else if (e.key === 'Home') n = 0;
		else if (e.key === 'End') n = items.length - 1;
		else if (e.key === 'Escape' && open >= 0) { e.preventDefault(); touched = true; pick(-1); return; }
		else return;
		e.preventDefault();
		touched = true;
		n = gsap.utils.clamp(0, items.length - 1, n);
		items[n].btn.focus({ preventScroll: true });
		if (open >= 0) pick(n);
	});

	place(false);
	say();
	// Cover pictures load lazily, but a closed cover stands edge-on to the page and may never count as in view:
	// they are asked for when the shelf is a screen and a half away.
	const prime = () => root.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
	// the first one comes out by itself when the shelf scrolls into view, which also shows what a tap does
	if (motion) {
		ScrollTrigger.create({ trigger: root, start: 'top 250%', once: true, onEnter: prime });
		ScrollTrigger.create({ trigger: root, start: 'top 70%', once: true, onEnter: () => { if (!touched && open < 0) pick(0); } });
	} else { prime(); pick(0, false); }
}

// The mountain bike under the shelf. It rolls the last bit into its place when it scrolls into view, with the
// wheels turning as far as the ground it covers, and pops a wheelie when tapped. Without motion it stands still
// and has no button.
export function initBike(el: HTMLElement, motion: boolean) {
	const art = el.querySelector<HTMLElement>('[data-bike-art]'), body = el.querySelector<SVGGElement>('[data-bike-body]'), btn = el.querySelector<HTMLButtonElement>('[data-bike-btn]');
	const wheels = [...el.querySelectorAll<SVGGElement>('[data-wheel]')];
	if (!motion || !art || !body || !btn || !wheels.length) return;
	const DRAWN = 340, R = 62, ROLL = 40; // the drawing's width and wheel radius in its own px; px rolled on arrival
	wheels.forEach((w) => gsap.set(w, { svgOrigin: w.dataset.wheel ?? '0 0' }));
	gsap.set(body, { svgOrigin: body.dataset.bikeBody ?? '0 0' }); // a wheelie turns the bike around its rear hub
	const spin = (deg: number, duration: number) => gsap.to(wheels, { rotation: `-=${deg}`, duration, ease: 'power2.out', overwrite: 'auto' });

	gsap.set(art, { x: ROLL });
	ScrollTrigger.create({ trigger: el, start: 'top 82%', once: true, onEnter: () => {
		const scale = (art.getBoundingClientRect().width || DRAWN) / DRAWN;
		gsap.to(art, { x: 0, duration: 1.1, ease: 'power2.out' });
		spin(((ROLL / (R * scale)) * 180) / Math.PI, 1.1);
	} });

	let busy = false;
	btn.hidden = false;
	btn.addEventListener('click', () => {
		if (busy) return;
		busy = true;
		spin(540, 1.6);
		gsap.timeline({ onComplete: () => { busy = false; } })
			.to(body, { rotation: 10, duration: 0.32, ease: 'power2.out' })
			.to(body, { rotation: 0, duration: 0.62, ease: 'bounce.out' }, '+=0.22');
	});
	// a mouse resting on it gives the wheels a push
	btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !busy) spin(150, 1); });
}

// Musa's wife and daughter, next to the bike. They walk in when the line scrolls into view, and a tap makes the
// daughter jump while her mother holds her hand. Without motion they stand still and have no button.
// The two arms that hold hands are one line (mother's shoulder, the hands, daughter's shoulder) that is redrawn
// while the daughter is in the air; under the mother's part runs a line in the page's colour (art.py, family()).
export function initFamily(el: HTMLElement, motion: boolean) {
	const art = el.querySelector<HTMLElement>('[data-fam-art]'), btn = el.querySelector<HTMLButtonElement>('[data-fam-btn]');
	const kid = el.querySelector<SVGGElement>('[data-fam-kid]'), mum = el.querySelector<SVGGElement>('[data-fam-mum]');
	const hold = el.querySelector<SVGPathElement>('[data-fam-hold]'), halo = el.querySelector<SVGPathElement>('[data-fam-halo]');
	if (!motion || !art || !btn || !kid || !mum || !hold || !halo) return;
	const [shoulder, hands, small] = (hold.dataset.famHold ?? '').split(' ').map((p) => p.split(',').map(Number));
	const from = halo.dataset.famHalo ?? '0 0';
	if (!small || small.length < 2) return;
	const air = { y: 0 }; // how high the daughter is, in the drawing's px
	const paint = () => {
		const y = air.y;
		gsap.set(kid, { y: -y });
		const hy = (hands[1] - y * 0.94).toFixed(1); // the hands go up with her, the mother's shoulder stays
		hold.setAttribute('d', `M${shoulder[0]} ${shoulder[1]}L${hands[0]} ${hy}L${small[0]} ${(small[1] - y).toFixed(1)}`);
		halo.setAttribute('d', `M${from}L${hands[0]} ${hy}`);
	};
	const jump = (tl: gsap.core.Timeline, y: number, up: number, down: number) => tl.to(air, { y, duration: up, ease: 'power2.out', onUpdate: paint }).to(air, { y: 0, duration: down, ease: 'power2.in', onUpdate: paint });

	let busy = true;
	const done = () => { busy = false; };
	gsap.set(art, { x: 26 });
	ScrollTrigger.create({ trigger: el, start: 'top 82%', once: true, onEnter: () => {
		gsap.to(art, { x: 0, duration: 1.1, ease: 'power2.out' });
		const tl = gsap.timeline({ delay: 0.15, onComplete: done }); // two skips on the way in
		jump(tl, 7, 0.16, 0.16); jump(tl, 5, 0.14, 0.16);
	} });

	btn.hidden = false;
	btn.addEventListener('click', () => {
		if (busy) return;
		busy = true;
		const tl = gsap.timeline({ onComplete: done });
		jump(tl, 24, 0.26, 0.24); jump(tl, 8, 0.13, 0.13);
		gsap.timeline().to(mum, { y: -2.5, duration: 0.2, ease: 'power2.out' }).to(mum, { y: 0, duration: 0.3, ease: 'power2.inOut' }); // she takes the weight
	});
	// a mouse resting on them gets a small skip
	btn.addEventListener('pointerenter', (e) => {
		if (e.pointerType !== 'mouse' || busy) return;
		jump(gsap.timeline(), 6, 0.15, 0.17);
	});
}

// The sim rig next to the bike. When it scrolls into view the wheel sweeps left, right and back to straight, the
// way a direct-drive wheel finds its centre when it is switched on. A tap takes a corner: the wheel turns in and
// out, the throttle lifts and goes down again, the rig shakes over the kerb. Without motion it stands still
// and has no button.
// The wheel is seen from the side, so its rim is an ellipse; its spokes and the stripe at twelve o'clock are
// redrawn for every angle, with the maths art.py used to draw them straight.
export function initRig(el: HTMLElement, motion: boolean) {
	const art = el.querySelector<HTMLElement>('[data-rig-art]'), btn = el.querySelector<HTMLButtonElement>('[data-rig-btn]');
	const wheel = el.querySelector<SVGGElement>('[data-steer]'), spokes = el.querySelector<SVGPathElement>('[data-steer-spokes]'), mark = el.querySelector<SVGPathElement>('[data-steer-mark]'), pedal = el.querySelector<SVGGElement>('[data-pedal]');
	if (!motion || !art || !btn || !wheel || !spokes || !mark || !pedal) return;
	const [R, K] = (wheel.dataset.steer ?? '31 0.32').split(' ').map(Number); // rim radius, and how much the view squashes it
	const at = (deg: number, r = R) => { const t = (deg * Math.PI) / 180; return `${(r * Math.sin(t) * K).toFixed(1)} ${(-r * Math.cos(t)).toFixed(1)}`; };
	const steer = { a: 0 };
	const paint = () => {
		const a = steer.a;
		spokes.setAttribute('d', `M${at(a - 90, 27)}L${at(a + 90, 27)}M0 0L${at(a + 180, 27)}`);
		mark.setAttribute('d', 'M' + [-24, -16, -8, 0, 8, 16, 24].map((d) => at(a + d)).join('L'));
	};
	const turn = (tl: gsap.core.Timeline, a: number, duration: number, ease = 'power2.inOut') => tl.to(steer, { a, duration, ease, onUpdate: paint });
	gsap.set(pedal, { svgOrigin: pedal.dataset.pedal ?? '0 0' });

	let busy = true;
	const done = () => { busy = false; };
	ScrollTrigger.create({ trigger: el, start: 'top 82%', once: true, onEnter: () => {
		const tl = gsap.timeline({ delay: 0.3, onComplete: done });
		turn(tl, -150, 0.5); turn(tl, 150, 0.8); turn(tl, 0, 0.5, 'power2.out');
	} });

	btn.hidden = false;
	btn.addEventListener('click', () => {
		if (busy) return;
		busy = true;
		const tl = gsap.timeline({ onComplete: done });
		turn(tl, -105, 0.38, 'power2.out'); turn(tl, 80, 0.55); turn(tl, -24, 0.34); turn(tl, 0, 0.4, 'power2.out');
		// the driver sits to the right, so pressing the throttle turns it to the left (a negative angle)
		gsap.timeline().to(pedal, { rotation: -13, duration: 0.18, ease: 'power2.out' }).to(pedal, { rotation: -2, duration: 0.2, ease: 'power2.inOut' }, 0.3)
			.to(pedal, { rotation: -13, duration: 0.25, ease: 'power2.in' }, 0.82).to(pedal, { rotation: 0, duration: 0.4, ease: 'power2.out' }, 1.35);
		gsap.fromTo(art, { x: 0 }, { x: 1.6, duration: 0.045, repeat: 9, yoyo: true, ease: 'none', delay: 0.42 });
	});
	// a mouse resting on it gives the wheel a nudge
	btn.addEventListener('pointerenter', (e) => {
		if (e.pointerType !== 'mouse' || busy) return;
		const tl = gsap.timeline();
		turn(tl, -22, 0.22, 'power2.out'); turn(tl, 0, 0.5, 'power2.out');
	});
}
