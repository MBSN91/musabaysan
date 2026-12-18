// Motion for musabaysan.nl, "kinetic reel". GSAP with ScrollTrigger, ScrollSmoother and SplitText.
// Rules: content is readable without script; reduced motion gets no smoothing, pinning, splitting or
// travel, only final states; hover effects only for fine pointers; one ease-out curve family.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';
import { dotField } from './dotfield';
import { initAbout } from './about';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);

const root = document.documentElement;
const EASE = 'expo.out';
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => [...el.querySelectorAll<T>(s)];
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const desk = () => matchMedia('(min-width: 901px)').matches;

/* ---------- theme ---------- */
const toggle = $<HTMLButtonElement>('[data-theme-toggle]');
const themeMeta = $<HTMLMetaElement>('meta[name="theme-color"]');
const syncTheme = () => {
	const light = root.dataset.theme === 'light';
	toggle?.setAttribute('aria-pressed', String(light));
	themeMeta?.setAttribute('content', light ? '#D8CBB3' : '#1E1E1C');
};
syncTheme();
// The new theme is revealed as a circle growing from the button (View Transitions API, after Magic UI's
// Animated Theme Toggler). Percent coordinates on ::view-transition-new(root): px values land wrong on
// fractional display scales in Chrome. Without the API, or with reduced motion, the theme switches at once.
const flipTheme = () => {
	root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
	try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
	syncTheme();
};
let flipping = false;
toggle?.addEventListener('click', () => {
	const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
	if (flipping) return;
	if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return flipTheme();
	const W = innerWidth, H = innerHeight;
	const b = toggle.getBoundingClientRect();
	const x = b.left + b.width / 2, y = b.top + b.height / 2;
	const r = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
	const at = `${(x / W) * 100}% ${(y / H) * 100}%`;
	const clip = [`circle(0% at ${at})`, `circle(${(r / (Math.hypot(W, H) / Math.SQRT2)) * 100}% at ${at})`];
	flipping = true;
	root.dataset.themeVt = 'active';
	root.style.setProperty('--theme-vt-from', clip[0]);
	const vt = doc.startViewTransition(flipTheme);
	vt.ready.then(() => {
		root.animate({ clipPath: clip }, { duration: 560, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards', pseudoElement: '::view-transition-new(root)' });
	}).catch(() => {});
	vt.finished.finally(() => { flipping = false; delete root.dataset.themeVt; root.style.removeProperty('--theme-vt-from'); }).catch(() => {});
});

/* ---------- rolling numbers ---------- */
type Roll = { el: HTMLElement; cols: { col: HTMLElement; d: number }[] };
const rolls: Roll[] = $$('[data-roll]').map((el) => {
	const text = el.textContent ?? '';
	if (!motion) return { el, cols: [] };
	const cols: Roll['cols'] = [];
	const vis = document.createElement('span');
	vis.className = 'rnum';
	vis.setAttribute('aria-hidden', 'true');
	for (const ch of text) {
		if (/\d/.test(ch)) {
			const col = document.createElement('span');
			col.className = 'rcol';
			col.innerHTML = Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join('');
			vis.appendChild(col);
			cols.push({ col, d: Number(ch) });
		} else {
			const s = document.createElement('span');
			s.className = 'rch';
			s.textContent = ch;
			vis.appendChild(s);
		}
	}
	el.innerHTML = `<span class="sr">${text}</span>`;
	el.appendChild(vis);
	return { el, cols };
});
const rollTarget = (d: number) => -((10 + d) * 5);
// Rolls rest on their real value; they only spin through the digits as they come into view.
rolls.forEach((r) => r.cols.forEach(({ col, d }) => gsap.set(col, { yPercent: rollTarget(d) })));
const playRoll = (r: Roll, delay = 0) =>
	r.cols.forEach(({ col, d }, i) => gsap.fromTo(col, { yPercent: 0 }, { yPercent: rollTarget(d), duration: 1.6, ease: 'expo.inOut', delay: delay + i * 0.08 }));
const rollOnView = (r: Roll, trigger: Element = r.el, start = 'top 88%') =>
	ScrollTrigger.create({ trigger, start, once: true, onEnter: () => playRoll(r, 0.15) });

/* ---------- display type fitted to its box (layout, not motion) ---------- */
const fitType = () => $$('[data-fit]').forEach((el) => {
	const text = $('[data-fit-text]', el) ?? el;
	el.style.fontSize = '';
	const avail = el.clientWidth;
	const w = text.getBoundingClientRect().width;
	if (!avail || !w) return;
	const size = parseFloat(getComputedStyle(el).fontSize);
	el.style.fontSize = `${Math.floor((size * avail * 0.995) / w * 100) / 100}px`;
});
fitType();
document.fonts?.ready.then(fitType);
let fitTimer = 0;
// Phones fire resize whenever the browser bar slides in or out while scrolling. Refreshing every trigger then
// re-measured the pins mid-scroll and the page jumped back (the stutter on iPhone, 7 Dec 2026), so only a
// change in width (rotation, a real window resize) refits and refreshes.
let lastW = innerWidth;
ScrollTrigger.config({ ignoreMobileResize: true });
window.addEventListener('resize', () => {
	if (innerWidth === lastW) return;
	lastW = innerWidth;
	clearTimeout(fitTimer);
	fitTimer = window.setTimeout(() => { fitType(); ScrollTrigger.refresh(); }, 150);
});

/* ---------- page change: the logo loader (scripts/loader.js, inlined in Site.astro so it runs before this bundle) ---------- */
// Two blue halves close on the diagonal through the S, the S turns until the next page is fetched, then the browser
// goes there; that page slides the blue panel up. The old curtain's case-name label is gone: the logo sits in its
// place. The loader also resets itself on a back/forward-cache restore.
type Loader = { leave: (href: string) => void; arrive: () => void };
const ld = (window as unknown as { __ld?: Loader }).__ld;
const leave = (href: string) => (ld ? ld.leave(href) : void (location.href = href));
ld?.arrive();

/* ---------- smooth scrolling ---------- */
// A page can opt out with a [data-no-smoother] element (the helix test pins with position: sticky,
// which ScrollSmoother's transform would break; the helix smooths its own scroll).
// Not on touch screens: even with smoothTouch off, ScrollSmoother proxies the scroll, so every pin is moved by a
// transform written on the scroll event. On iOS that lands a frame or more behind the native scroll, so the pinned
// hero and timeline slid with the page and snapped back (the stutter on iPhone, 7 Dec 2026). Without it, pins
// use position: fixed, which the browser keeps in step with the finger.
const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
const smoother = motion && !touch && !document.querySelector('[data-no-smoother]')
	? ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.1, effects: true, smoothTouch: false })
	: null;

document.addEventListener('click', (e) => {
	const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
	if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
	const url = new URL(a.href, location.href);
	if (url.origin !== location.origin || a.target === '_blank' || a.hasAttribute('download')) return;
	if (url.pathname === location.pathname && url.hash) {
		const target = $(url.hash);
		if (smoother && target) {
			e.preventDefault();
			smoother.scrollTo(target, true, 'top top');
			history.pushState(null, '', url.hash);
		}
		return;
	}
	if (!motion || url.pathname === location.pathname) return;
	e.preventDefault();
	leave(url.href);
});

/* ---------- cursor and magnetic controls ---------- */
if (motion && fine) {
	const cursor = $('.cursor');
	const label = $('.cursor__label');
	if (cursor && label) {
		root.classList.add('has-cursor');
		const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
		const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
		let mode = '';
		const setMode = (m: string) => {
			if (m === mode) return;
			mode = m;
			gsap.to(cursor, { scale: m === 'view' ? 1 : m === 'link' ? 0.32 : 0.15, duration: 0.45, ease: EASE, overwrite: 'auto' });
			gsap.to(label, { opacity: m === 'view' ? 1 : 0, duration: 0.25, overwrite: 'auto' });
		};
		gsap.set(cursor, { x: -100, y: -100 });
		window.addEventListener('pointermove', (e) => {
			xTo(e.clientX); yTo(e.clientY);
			const t = e.target as Element;
			cursor.classList.toggle('on-panel', !!t.closest('[data-panel]'));
			setMode(t.closest('[data-cursor="view"]') ? 'view' : t.closest('a, button') ? 'link' : '');
		}, { passive: true });
		document.addEventListener('pointerleave', () => gsap.to(cursor, { scale: 0, duration: 0.3 }));
		document.addEventListener('pointerenter', () => { mode = '-'; setMode(''); });
	}
	$$('[data-magnetic]').forEach((el) => {
		const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
		const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
		el.addEventListener('pointermove', (e) => {
			const r = el.getBoundingClientRect();
			xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
			yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
		});
		el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
	});
	$$('[data-tilt]').forEach((zone) => {
		const target = $('[data-tilt-target]', zone);
		if (!target) return;
		const rx = gsap.quickTo(target, 'rotationX', { duration: 0.8, ease: 'power3' });
		const ry = gsap.quickTo(target, 'rotationY', { duration: 0.8, ease: 'power3' });
		zone.addEventListener('pointermove', (e) => {
			const r = zone.getBoundingClientRect();
			ry(((e.clientX - r.left) / r.width - 0.5) * 16);
			rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
		});
		zone.addEventListener('pointerleave', () => { rx(0); ry(0); });
	});
}

/* ---------- sketch to shipped (case pages) ---------- */
type Plot = { el: HTMLElement; tl: gsap.core.Timeline | null; st: ScrollTrigger | null };
const plots: Plot[] = $$('[data-plot]').map((el) => ({ el, tl: null, st: null }));
const setState = (p: Plot, state: 'sketch' | 'shipped') => {
	p.el.dataset.state = state;
	p.el.querySelectorAll<HTMLButtonElement>('[data-to]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.to === state)));
};
function buildPlot(p: Plot, mode: 'load' | 'scroll' | 'manual') {
	const wire = $('.device__wire', p.el);
	const shot = $('.device__shot', p.el);
	const scan = $('.device__scan', p.el);
	const notes = $$('.note', p.el);
	const sketchOnly = p.el.hasAttribute('data-sketch-only');
	const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
	if (shot) tl.set(shot, { clipPath: 'inset(0% 0% 100% 0%)' }, 0);
	tl.set(wire, { clipPath: 'inset(0% 0% 100% 0%)', opacity: 1 }, 0)
		.set(scan, { opacity: 1 }, 0)
		.set(notes, { opacity: 0 }, 0)
		.addLabel('start')
		.to(wire, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 }, 'start')
		.fromTo(scan, { top: '0%' }, { top: '100%', duration: 1 }, 'start')
		.to(notes, { opacity: 1, duration: 0.15, stagger: 0.12 }, 'start+=0.35')
		.addLabel('sketch');
	if (shot) {
		tl.fromTo(scan, { top: '0%' }, { top: '100%', duration: 1, immediateRender: false }, 'sketch+=0.25')
			.to(shot, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 }, 'sketch+=0.25')
			.to(wire, { opacity: 0, duration: 0.4 }, 'sketch+=1.05');
	}
	tl.to(scan, { opacity: 0, duration: 0.1 }).addLabel('shipped');
	if (!sketchOnly) tl.eventCallback('onUpdate', () => setState(p, tl.time() < tl.labels.sketch + 0.6 ? 'sketch' : 'shipped'));
	p.tl = tl;
	if (mode === 'manual') {
		tl.time(0);
	} else if (mode === 'load') {
		tl.time(0);
		gsap.delayedCall(root.classList.contains('arriving') ? 1 : 0.35, () => tl.tweenTo(sketchOnly ? 'sketch' : 'shipped', { duration: 3.2, ease: 'power1.inOut' }));
	} else if (sketchOnly) {
		tl.time(0);
		p.st = ScrollTrigger.create({ trigger: p.el, start: 'top 85%', end: 'center 60%', scrub: 0.6, animation: tl.tweenFromTo('start', 'sketch', { paused: true }) });
	} else {
		tl.time(tl.labels.sketch);
		p.st = ScrollTrigger.create({ trigger: p.el, start: 'top 80%', end: 'center 55%', scrub: 0.6, animation: tl.tweenFromTo('sketch', 'shipped', { paused: true }) });
	}
}
plots.forEach((p) => {
	$$<HTMLButtonElement>('[data-to]', p.el).forEach((b) => b.addEventListener('click', () => {
		const to = b.dataset.to as 'sketch' | 'shipped';
		if (p.st) { p.st.kill(); p.st = null; }
		if (p.tl) p.tl.tweenTo(to, { duration: 0.9, ease: 'power2.inOut' });
		else setState(p, to);
	}));
});

/* ---------- case index (CaseIndex.astro): the hovered row's cover follows the pointer, a bar in the case's colour runs
   under the row. Fine pointers with motion only; touch and reduced motion see the static rows (covers inline on a phone). ---------- */
const cx = $('[data-case-index]');
const cxFloat = $('[data-cx-float]');
if (cx && cxFloat && motion && fine) {
	const xTo = gsap.quickTo(cxFloat, 'x', { duration: 0.45, ease: 'power3' });
	const yTo = gsap.quickTo(cxFloat, 'y', { duration: 0.45, ease: 'power3' });
	// The float sits 40 px right of the pointer until its right edge would reach the status column (16 px short of the
	// leftmost status cell), then swings to the left of the pointer; it swings back 60 px earlier, so it never flickers.
	const sts = $$('.cx__st', cx);
	let side = 1;
	const at = (e: PointerEvent) => {
		const r = cx.getBoundingClientRect(), w = cxFloat.offsetWidth;
		const wall = Math.min(...sts.map((s) => s.getBoundingClientRect().left)) - r.left - 16;
		const px = e.clientX - r.left;
		if (side === 1 && px + 40 + w > wall) side = -1;
		else if (side === -1 && px + 40 + w < wall - 60) side = 1;
		const x = side === 1 ? px + 40 : px - 40 - w;
		return [Math.max(0, Math.min(x, wall - w)), e.clientY - r.top - cxFloat.offsetHeight / 2];
	};
	const hide = () => gsap.to(cxFloat, { autoAlpha: 0, scale: 0.85, duration: 0.3, overwrite: 'auto' });
	gsap.set(cxFloat, { autoAlpha: 0, scale: 0.85 });
	let shown: Element | null = null;
	$$<HTMLAnchorElement>('a.cx__in', cx).forEach((a) => {
		const bar = $('.cx__bar', a);
		const mini = $('.cx__mini', a);
		const words = $$('.cx__name, .cx__line', a);
		a.addEventListener('pointerenter', (e) => {
			if (mini && shown !== mini) { cxFloat.replaceChildren(mini.cloneNode(true)); shown = mini; }
			if (gsap.getProperty(cxFloat, 'autoAlpha') === 0) { const [x, y] = at(e); gsap.set(cxFloat, { x, y }); }
			gsap.to(cxFloat, { autoAlpha: 1, scale: 1, duration: 0.4, ease: EASE, overwrite: 'auto' });
			gsap.to(words, { x: 12, duration: 0.5, ease: EASE, overwrite: 'auto' });
			if (bar) gsap.fromTo(bar, { transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.6, ease: EASE, overwrite: 'auto' });
		});
		a.addEventListener('pointerleave', () => {
			gsap.to(words, { x: 0, duration: 0.5, ease: EASE, overwrite: 'auto' });
			if (bar) gsap.to(bar, { scaleX: 0, transformOrigin: '100% 50%', duration: 0.4, ease: 'expo.in', overwrite: 'auto' });
		});
	});
	// rows without a link (this case, coming soon) have no cover to show: the float goes, so their outcome line stays readable
	$$('div.cx__in', cx).forEach((d) => d.addEventListener('pointerenter', hide));
	$('.cx__list', cx)?.addEventListener('pointerleave', hide);
	cx.addEventListener('pointermove', (e) => { const [x, y] = at(e); xTo(x); yTo(y); }, { passive: true });
}

/* ---------- films in case sections (Shot.astro): play while in view; reduced motion keeps the first frame with controls ---------- */
const films = $$<HTMLVideoElement>('[data-film]');
if (!motion) films.forEach((v) => { v.controls = true; });
else if (films.length) {
	const io = new IntersectionObserver((es) => es.forEach((e) => {
		const v = e.target as HTMLVideoElement;
		if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
	}), { threshold: 0.35 });
	films.forEach((v) => io.observe(v));
}

/* ---------- private case unlock (concept L2): check the password without leaving the page; a right one swells
   the dot field to solid accent, then the full case opens. Without script or with reduced motion the form posts as usual. ---------- */
const lockFxEl = $<HTMLCanvasElement>('[data-lock-fx]');
// the dots light up under the pointer and send a ring out with every typed letter; kept faint over the text
const lockFx = lockFxEl ? dotField(lockFxEl, { pitch: 7, reach: 46, halo: '#1E1E1C', host: lockFxEl.parentElement!, weight: (x, _y, w) => Math.min(1, Math.max(0.12, (x / w - 0.42) / 0.3)) }) : null;
const lockForm = $<HTMLFormElement>('[data-lock-form]');
if (lockFx && lockForm) {
	const pw = $<HTMLInputElement>('input[type=password]', lockForm);
	pw?.addEventListener('input', () => lockFx.rippleFrom(pw, 0.55));
}
if (lockForm && motion) {
	const dots = $('[data-lock-dots]');
	const input = $<HTMLInputElement>('input[type=password]', lockForm);
	const err = $('[data-lock-error]', lockForm);
	let busy = false;
	lockForm.addEventListener('submit', async (e) => {
		e.preventDefault();
		if (busy) return;
		busy = true;
		try {
			const res = await fetch(lockForm.action, { method: 'POST', body: new FormData(lockForm), credentials: 'same-origin' });
			if (res.ok && /\/full\/?$/.test(new URL(res.url).pathname)) {
				// stats (components/Umami.astro): only that the case opened, never the password
				document.dispatchEvent(new CustomEvent('mb:unlocked', { detail: String(new FormData(lockForm).get('slug') || '') }));
				if (lockFxEl) gsap.to(lockFxEl, { opacity: 0, duration: 0.3 });
				if (dots) await gsap.to(dots, { '--r': '5.2px', '--fade': '-40%', opacity: 1, duration: 0.8, ease: 'power2.in' });
				location.href = res.url;
				return;
			}
			if (err) err.hidden = false;
			input?.setAttribute('aria-invalid', 'true');
			input?.setAttribute('aria-describedby', 'lock-error');
			if (input) gsap.fromTo(input, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.35)' });
			input?.select();
		} catch {
			lockForm.submit();
		} finally {
			busy = false;
		}
	});
}

/* ---------- reduced motion: final states only ---------- */
if (!motion) {
	plots.forEach((p) => { if (!p.el.hasAttribute('data-sketch-only')) setState(p, 'shipped'); });
	initAbout(false);
} else {
	const start = () => {
		const arriving = root.classList.contains('arriving');

		/* statement: words light up as you read */
		const words = $('[data-words]');
		if (words) {
			const s = SplitText.create(words, { type: 'words' });
			gsap.fromTo(s.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: words, start: 'top 82%', end: 'bottom 48%', scrub: true } });
		}

		/* headings: four moves, not one entrance everywhere */
		// rise: letters come up out of their line (Selected work, About)
		$$('[data-split]').forEach((el) => {
			const s = SplitText.create(el, { type: 'lines,chars', mask: 'lines' });
			gsap.from(s.chars, { yPercent: 110, duration: 1, ease: EASE, stagger: 0.022, scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
		});
		// wipe: the heading is uncovered left to right with the scroll (How I work, sites, case sections)
		$$('[data-wipe]').forEach((el) => {
			gsap.fromTo(el, { clipPath: 'inset(-15% 100% -15% 0%)' }, { clipPath: 'inset(-15% 0% -15% 0%)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 60%', scrub: true } });
		});
		// grow: letters grow up from the baseline one by one (2013 to now)
		$$('[data-grow]').forEach((el) => {
			const s = SplitText.create(el, { type: 'chars' });
			gsap.fromTo(s.chars, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, ease: 'none', stagger: 0.06, scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 55%', scrub: true } });
		});
		// unstretch: the closing line arrives stretched and settles, the hero move in reverse (Say hi.)
		$$('[data-unstretch]').forEach((el) => {
			const s = SplitText.create($('[data-fit-text]', el) ?? el, { type: 'chars' });
			fitType();
			gsap.fromTo(s.chars, { scaleY: 2.6, yPercent: -30, transformOrigin: '50% 100%' }, { scaleY: 1, yPercent: 0, ease: 'none', stagger: { each: 0.03, from: 'center' }, scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 45%', scrub: true } });
		});

		/* chapters: the panel opens from a card to full bleed, the phone swings in, then the reel plays */
		const mm = gsap.matchMedia();
		mm.add({ desk: '(min-width: 901px)', mobile: '(max-width: 900px)' }, (ctx) => {
			const { desk: isDesk } = ctx.conditions as { desk: boolean };
			$$('[data-chapter]').forEach((ch) => {
				const panel = $('[data-panel]', ch)!;
				const text = $('[data-chapter-text]', ch);
				const phone = $('[data-phone]', ch);
				const pic = $('[data-pic]', ch);
				const shots = $$('[data-shot]', ch);
				const wire = $('[data-wire]', ch);
				const flip = ch.classList.contains('chapter--flip');
				const band = $('[data-band]', ch);
				const enter = { trigger: ch, start: 'top bottom', end: isDesk ? 'top top' : 'top 15%', scrub: true };
				gsap.fromTo(panel, { clipPath: isDesk ? 'inset(12% 9% 12% 9% round 32px)' : 'inset(4% 4% 4% 4% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: enter });
				if (text) gsap.fromTo(text, { y: 120 }, { y: 0, ease: 'none', scrollTrigger: enter });
				if (phone) gsap.fromTo(phone, { rotationY: flip ? 44 : -44, rotationX: 24, yPercent: 24, scale: 0.86 }, { rotationY: flip ? 14 : -14, rotationX: 6, yPercent: 0, scale: 1, ease: 'none', scrollTrigger: enter });
				if (pic) gsap.fromTo(pic, { rotationY: -30, rotationX: 18, scale: 0.8, yPercent: 16 }, { rotationY: -8, rotationX: 4, scale: 1, yPercent: 0, ease: 'none', scrollTrigger: enter });
				if (band) gsap.fromTo(band, { yPercent: 80 }, { yPercent: 0, ease: 'none', scrollTrigger: enter });

				const tl = gsap.timeline({ defaults: { ease: 'none' } });
				if (shots.length > 1) {
					gsap.set(shots.slice(1), { yPercent: 100 });
					shots.slice(1).forEach((s, i) => {
						tl.to(s, { yPercent: 0, duration: 1, ease: 'power2.inOut' }, i * 1.25)
							.to(phone, { rotationY: (flip ? 1 : -1) * (i % 2 ? 14 : 4), rotationZ: i % 2 ? 1.5 : -1.5, duration: 1, ease: 'power2.inOut' }, i * 1.25);
					});
				}
				if (wire) tl.fromTo(wire, { clipPath: 'inset(0% 0% 62% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 2 }, 0);
				if (pic) tl.to(pic, { rotationY: 6, duration: 1.5 }, 0);
				// the project's name or number drifts across the panel while it is pinned
				if (band) tl.fromTo(band, { xPercent: 3 }, { xPercent: -14, duration: Math.max(tl.duration(), 1.5) }, 0);
				const long = ch.hasAttribute('data-long');
				ScrollTrigger.create({
					trigger: ch, start: isDesk ? 'top top' : 'top 40%',
					end: () => (isDesk ? `+=${Math.round(innerHeight * (long ? 1.4 : 0.7))}` : 'bottom 30%'),
					pin: isDesk, scrub: 0.6, animation: tl, invalidateOnRefresh: true,
				});
			});
		});

		/* rolling numbers */
		rolls.filter((r) => !r.el.closest('[data-case-cover]')).forEach((r) => rollOnView(r));
		$$('[data-metric]').forEach((m) => {
			const strike = $('s', m);
			if (strike) gsap.fromTo(strike, { '--strike': 0 }, { '--strike': 1, duration: 0.7, ease: EASE, scrollTrigger: { trigger: m, start: 'top 75%', once: true } });
		});

		/* how I work: the big words drift in from alternate sides */
		$$('[data-drift]').forEach((w, i) => {
			gsap.fromTo(w, { xPercent: i % 2 ? -28 : 28 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: w, start: 'top bottom', end: 'top 35%', scrub: true } });
		});

		/* 2013 to now: pinned arc (direction A "Arc, deeper", 9 Dec 2026). The years orbit the arc with the scroll and
		   each stop opens its CV entry beside it: period and company fade up, the role rises out of its mask, the
		   proof lines come in one after another, then the figure counts up. One scrubbed timeline drives the dial,
		   the entries and the bar's progress line; stop i is fully in place at time i, which is where the scroll
		   snaps, so a stop never rests half built. (No new tween per scroll event: that stuttered under
		   ScrollSmoother.) The first stop builds as the section scrolls in. */
		const arc = $('[data-arc]');
		if (arc) {
			const sec = arc.closest('section') as HTMLElement;
			const wheel = $('[data-arc-wheel]', arc)!;
			const marks = $$('[data-arc-mark]', arc);
			const stepEls = $$('[data-arc-step]', arc);
			const n = stepEls.length;
			const spacing = parseFloat(getComputedStyle(arc).getPropertyValue('--spacing')) || 20; // same angle as the CSS marks
			const per = () => innerHeight * 0.8;
			// the stage fills the screen under the section title while pinned
			const fit = () => { arc.style.height = ''; arc.style.height = Math.max(360, innerHeight - (arc.offsetTop - sec.offsetTop) - 24) + 'px'; };
			fit();
			ScrollTrigger.addEventListener('refreshInit', fit);
			let active = -1;
			const state = { p: 0 };
			const paint = () => {
				const p = state.p;
				wheel.style.transform = `rotate(${(-p * spacing).toFixed(3)}deg)`;
				marks.forEach((m, i) => {
					const d = Math.min(Math.abs(p - i), 2);
					const num = m.lastElementChild as HTMLElement;
					num.style.transform = `translateY(-50%) scale(${(d < 1 ? 1 - 0.4 * d : 0.6).toFixed(3)})`;
					num.style.opacity = (d < 1 ? 1 - 0.72 * d : 0.28 * (2 - d)).toFixed(3);
				});
				const next = Math.max(0, Math.min(n - 1, Math.round(p)));
				if (next === active) return;
				active = next;
				marks.forEach((m, i) => m.classList.toggle('is-on', i === active));
			};
			paint();
			// the figure: numbers count up, words just stand
			const figs = stepEls.map((el) => {
				const f = $('[data-arc-num]', el)!;
				const v = parseFloat(f.dataset.arcNum ?? '');
				const fmt = (x: number) => (f.dataset.pre ?? '') + Math.round(x).toLocaleString('en-US') + (f.dataset.suf ?? '');
				return { f, v: Number.isFinite(v) ? v : null, fmt };
			});
			const parts = (el: HTMLElement) => ({
				head: $$('[data-arc-in]', el), role: $('[data-arc-role]', el)!, points: $$('[data-arc-point]', el), chip: $('[data-arc-chip]', el)!,
			});
			// builds stop i's entrance into tl at `at`; the from-states are written at once when `hide` is true
			const enter = (tl: gsap.core.Timeline, i: number, at: number, hide: boolean) => {
				const { head, role, points, chip } = parts(stepEls[i]);
				const { f, v, fmt } = figs[i];
				const ir = { immediateRender: hide };
				tl.fromTo(head, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.18, stagger: 0.04, ease: 'power3.out', ...ir }, at);
				tl.fromTo(role, { yPercent: 105 }, { yPercent: 0, duration: 0.26, ease: 'power3.out', ...ir }, at + 0.04);
				tl.fromTo(points, { y: 22, opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' }, { y: 0, opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.22, stagger: 0.07, ease: 'power3.out', ...ir }, at + 0.1);
				const tChip = at + 0.12 + 0.07 * points.length;
				tl.fromTo(chip, { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.16, ease: 'power2.out', ...ir }, tChip);
				if (v !== null) {
					const o = { v: 0 };
					if (hide) f.textContent = fmt(0);
					tl.fromTo(o, { v: 0 }, { v, duration: Math.min(0.3, 0.96 - (tChip - at)), ease: 'power2.out', immediateRender: false, onUpdate: () => { f.textContent = fmt(o.v); } }, tChip);
				}
			};
			// the bar's accent foot follows the stops here (the generic section progress is skipped for this section)
			const fill = $('[data-secbar-fill]', sec);
			const tl = gsap.timeline({ scrollTrigger: {
				trigger: sec, start: 'top top', end: () => `+=${per() * (n - 1)}`, pin: true, scrub: 0.4, invalidateOnRefresh: true,
				snap: { snapTo: 1 / Math.max(1, n - 1), inertia: false, duration: { min: 0.2, max: 0.6 }, delay: 0.12, ease: 'power2.inOut' },
			} });
			if (fill) tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: n - 1 }, 0);
			for (let i = 0; i < n - 1; i++) {
				// stop i leaves up and out, the dial turns, stop i + 1 builds; all inside (i, i + 1)
				tl.fromTo(stepEls[i], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -18, duration: 0.18, ease: 'power2.in', immediateRender: false }, i + 0.06);
				tl.to(state, { p: i + 1, duration: 0.42, ease: 'power2.inOut', onUpdate: paint }, i + 0.12);
				tl.fromTo(stepEls[i + 1], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, immediateRender: true }, i + 0.3);
				enter(tl, i + 1, i + 0.3, true);
			}
			tl.set({}, {}, n - 1); // the last stop rests at the very end
			// the first stop builds as the section comes up to the top
			const intro = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 75%', end: 'top 5%', scrub: 0.4 } });
			enter(intro, 0, 0, true);
			const st = tl.scrollTrigger!;
			$$<HTMLButtonElement>('[data-arc-go]', arc).forEach((btn) => btn.addEventListener('click', () => {
				const y = st.start + (Number(btn.dataset.arcGo) / Math.max(1, n - 1)) * (st.end - st.start) + 1;
				if (smoother) smoother.scrollTo(y, true); else window.scrollTo({ top: y, behavior: 'smooth' });
			}));
		}

		/* about: the portrait opens up */
		const portrait = $('[data-portrait]');
		if (portrait) {
			const img = $('img', portrait);
			gsap.fromTo(portrait, { clipPath: 'inset(18% 14% 18% 14% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', ease: 'none', scrollTrigger: { trigger: portrait, start: 'top bottom', end: 'center center', scrub: true } });
			if (img) gsap.fromTo(img, { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: portrait, start: 'top bottom', end: 'bottom top', scrub: true } });
		}
		/* about: the record, the tracks, the rows that turn over (scripts/about.ts) */
		initAbout(true);

		/* case pages: devices in the story plot as they scroll in */
		plots.filter((p) => !p.el.closest('[data-case-cover]')).forEach((p) => buildPlot(p, 'scroll'));

		/* case cover: arrive after the curtain, then one pinned beat where the name stretches away
		   and the work takes the stage (ATHLIQ ships from sketch, adidas finishes plotting, Happy Italy lays flat) */
		const cover = $('[data-case-cover]');
		if (cover) {
			const mast = $('[data-mast]', cover)!;
			const mastText = $('[data-fit-text]', mast) ?? mast;
			const star = $('[data-star]', cover)!;
			const tilt = $('[data-star-tilt]', cover)!;
			const lineEls = $$('[data-lines] > *', cover);
			const struck = $('[data-struck]', cover);
			const d0 = arriving ? 0.75 : 0.2;
			const hasRoll = !!$('[data-roll]', mast);
			const chars: Element[] = hasRoll ? [mastText] : SplitText.create(mastText, { type: 'chars', charsClass: 'hc' }).chars;
			fitType(); // splitting drops kerning, so fit again
			gsap.set(mast, { visibility: 'visible', perspective: 900 });
			gsap.from(chars, { yPercent: 110, rotationX: -80, opacity: 0, transformOrigin: '50% 100%', duration: 1.1, ease: EASE, stagger: 0.035, delay: d0 });
			if (struck) gsap.fromTo($('s', struck), { '--strike': 0 }, { '--strike': 1, duration: 0.8, ease: EASE, delay: d0 + 0.6 });
			// the resting tilt comes from the CSS; read it before the load-in so the scroll beat starts from it
			const tiltRest = { rotationX: +gsap.getProperty(tilt, 'rotationX'), rotationY: +gsap.getProperty(tilt, 'rotationY'), rotationZ: +gsap.getProperty(tilt, 'rotationZ') };
			gsap.from(tilt, { yPercent: 30, rotationX: 40, opacity: 0, duration: 1.5, ease: EASE, delay: d0 + 0.2 });
			gsap.from(lineEls, { y: 32, opacity: 0, duration: 1, ease: EASE, stagger: 0.08, delay: d0 + 0.45 });
			rolls.filter((r) => r.el.closest('[data-case-cover]')).forEach((r, i) => playRoll(r, d0 + 0.3 + i * 0.1));

			const plot = plots.find((p) => p.el.closest('[data-case-cover]'));
			if (plot) buildPlot(plot, 'manual');
			const ptl = plot?.tl ?? null;
			const sketchOnly = !!plot?.el.hasAttribute('data-sketch-only');
			const from = ptl ? ptl.labels.sketch : 0;
			const to = ptl && !sketchOnly ? ptl.labels.shipped : from;
			let intro: gsap.core.Tween | null = ptl ? ptl.tweenTo(from, { duration: 1.8, ease: 'power1.inOut', delay: d0 + 0.35 }) : null;
			const proxy = { p: 0 };
			// adidas: the bulk scan runs on the redrawn screen, a stopwatch to 1:30 while three rows tick off
			const timer = $('[data-timer]', cover);
			const ticks = $$('[data-tick]', cover);
			const ticked = ticks.map(() => true);
			const scan = (p: number) => {
				if (!timer) return;
				const s = Math.round(90 * Math.min(1, p / 0.9));
				timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
				ticks.forEach((t, i) => {
					const on = p >= 0.2 + i * 0.25;
					if (on === ticked[i]) return;
					ticked[i] = on;
					gsap.to(t, { scale: on ? 1 : 0, duration: on ? 0.45 : 0.2, ease: on ? 'back.out(2.4)' : 'power2.in' });
				});
			};
			if (timer) { gsap.set(ticks, { scale: 0 }); ticked.fill(false); scan(0); }
			const drive = () => {
				scan(proxy.p);
				if (!ptl) return;
				if (proxy.p > 0.001 && intro) { intro.kill(); intro = null; }
				if (!intro) ptl.time(from + (to - from) * proxy.p);
			};

			mm.add({ desk: '(min-width: 901px)', mobile: '(max-width: 900px)' }, (ctx) => {
				const { desk: isDesk } = ctx.conditions as { desk: boolean };
				if (!isDesk) {
					ScrollTrigger.create({ trigger: cover, start: 'top top', end: 'bottom 30%', scrub: 0.6, onUpdate: (self) => { proxy.p = self.progress; drive(); } });
					return;
				}
				const dx = () => cover.clientWidth / 2 - (star.offsetLeft + star.offsetWidth / 2);
				const dy = () => cover.clientHeight / 2 - (star.offsetTop + star.offsetHeight / 2);
				const beat = gsap.timeline({
					defaults: { ease: 'none' },
					scrollTrigger: { trigger: cover, start: 'top top', end: () => `+=${Math.round(innerHeight * 0.9)}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
				});
				// the letters stretch from the centre out, but the word fades as one, so it never reads with a hole
				// in it (centre letter gone first read as "ADI LUB")
				// explicit start values: the centre letter's tween starts at 0 and would otherwise record its
				// position mid-intro (it stayed sunk below the line)
				beat.fromTo(chars, { scaleY: 1, yPercent: 0 }, { scaleY: 2.4, yPercent: -24, transformOrigin: '50% 100%', immediateRender: false, stagger: { each: 0.02, from: 'center' }, duration: 0.7 }, 0)
					.to(mastText, { opacity: 0, duration: 0.55, ease: 'power1.in' }, 0.1)
					.fromTo(lineEls, { opacity: 1, y: 0 }, { opacity: 0, y: 28, duration: 0.35, stagger: 0.05, immediateRender: false }, 0)
					.fromTo(star, { x: 0, y: 0, scale: 1 }, { x: dx, y: dy, scale: sketchOnly ? 1.1 : 1.14, duration: 1, immediateRender: false }, 0)
					.fromTo(tilt, tiltRest, { rotationX: 0, rotationY: 0, rotationZ: 0, duration: 1, immediateRender: false }, 0)
					.fromTo(proxy, { p: 0 }, { p: 1, duration: 0.85, onUpdate: drive }, 0.15);
				if (struck) beat.fromTo(struck, { opacity: 1, yPercent: 0 }, { opacity: 0, yPercent: -60, duration: 0.5, immediateRender: false }, 0);
			});
		}

		/* section bars: the rule draws in, ticks land on the frame lines, the bar holds the top while you
		   are in its section and the next one takes over; the accent foot fills with your progress */
		$$('[data-secbar]').forEach((bar) => {
			const sec = bar.parentElement!;
			const spacer = sec.parentElement?.classList.contains('pin-spacer') ? sec.parentElement : null;
			const span = spacer ?? sec;
			const rule = $('[data-secbar-rule]', bar);
			const fill = $('[data-secbar-fill]', bar);
			const labels = $$('[data-secbar-label]', bar);
			const ticks = $$('.secbar__tick', bar);
			// ScrollSmoother moves the page with a transform, which stops position: sticky; pin instead.
			// A section that pins itself (the timeline) already carries its bar.
			// Without the smoother (touch screens) the bar is sticky, except in a section that pins itself: when that
			// pin lets go, a sticky bar slides down to the section's foot and covered the last timeline step.
			if (smoother || spacer) bar.classList.add('secbar--pinned');
			if (smoother && !spacer && !bar.closest('.end')) {
				ScrollTrigger.create({ trigger: sec, start: 'top top', end: () => `bottom top+=${bar.offsetHeight}`, pin: bar, pinSpacing: false, refreshPriority: -1 });
			}
			// over a colour chapter the bar takes the chapter's colours, like the footer's bar
			$$('[data-chapter]', sec).forEach((ch) => {
				const zone = ch.parentElement?.classList.contains('pin-spacer') ? ch.parentElement : ch;
				const on = (yes: boolean) => {
					if (!yes) { bar.removeAttribute('data-on-panel'); return; }
					const cs = getComputedStyle(ch);
					bar.style.setProperty('--bar-panel', cs.getPropertyValue('--panel').trim());
					bar.style.setProperty('--bar-ink', cs.getPropertyValue('--on-panel').trim());
					bar.setAttribute('data-on-panel', '');
				};
				ScrollTrigger.create({ trigger: zone, start: () => `top top+=${bar.offsetHeight}`, end: () => `bottom top+=${bar.offsetHeight}`, refreshPriority: -1, onToggle: (self) => on(self.isActive) });
			});
			if (rule) gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: span, start: 'top bottom', end: 'top 55%', scrub: true } });
			gsap.from(ticks, { scale: 0, rotation: -90, duration: 0.6, ease: EASE, stagger: 0.08, scrollTrigger: { trigger: span, start: 'top 70%', once: true } });
			gsap.from(labels, { yPercent: 120, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.08, scrollTrigger: { trigger: span, start: 'top 70%', once: true } });
			// the timeline's foot follows its stops instead (the arc block above)
			if (fill && !$('[data-arc]', sec)) gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: span, start: 'top top', end: 'bottom top', scrub: true, refreshPriority: -1 } });
		});

		ScrollTrigger.refresh();
	};
	const fonts = document.fonts?.ready ?? Promise.resolve();
	// on the first page of a visit, after the loader has handed over (window.__intro, scripts/loader.js)
	const intro = (window as unknown as { __intro?: Promise<void> }).__intro ?? Promise.resolve();
	Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(() => intro).then(start);
}

// Pause work when the tab is hidden.
document.addEventListener('visibilitychange', () => (document.hidden ? gsap.globalTimeline.pause() : gsap.globalTimeline.resume()));
