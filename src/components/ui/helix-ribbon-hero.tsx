/**
 * HelixRibbonHero, adapted for musabaysan.nl (from Kedhar's 21st.dev component, 3 Dec 2026).
 * The home hero since 7 Dec 2026 (src/pages/index.astro), approved by Musa.
 *
 * The headline lands letter by letter beside a small portrait. Scrolling pulls the two lines apart while
 * a ribbon of real work, bent around a helix, rises through the screen. When it has gone, the six cases
 * drop into a captioned grid, and each card opens its case.
 *
 * Changes against the original: the site's tokens instead of the red field and Anton/Inter Tight (black
 * ground, ink and accent from the site tokens, Russo One for the headline, Tomorrow for the rest, both self-hosted, no
 * Google Fonts); the headline metrics come from props (measured for Russo One), not Anton's; mixed-case
 * lines get room for descenders; no own nav (the site bar lies over the top of the stage); grid cards are links once
 * they have landed, with a note in place of the counter for cases that are not open.
 */
import * as React from 'react';

export type HelixProject = {
	/** Image, 3:2. */
	src: string;
	title: string;
	/** Opens the case. Leave out for a card that is not a link (coming soon). */
	href?: string;
	/** Shown right of the caption instead of the counter (e.g. "Coming soon", "Private case"). */
	note?: string;
	/**
	 * locked: the cover shows only as a grid of dots with a lock (password-protected case).
	 * soon: a tape with tapeText runs across the dimmed cover (no case page yet).
	 */
	state?: 'locked' | 'soon';
	tapeText?: string;
};

export interface HelixRibbonHeroProps {
	height?: string;
	screens?: number;
	greeting: string;
	name: string;
	portrait: string;
	portraitAlt: string;
	/** Up to twelve ride the ribbon; the first six fill the closing grid. */
	projects: HelixProject[];
	count?: string;
	/** Heading above the closing grid (e.g. "Case studies"). */
	gridTitle?: string;
	bio?: string;
	cta?: { label: string; href: string };
	/** An element that lies over the top of the stage (the site bar): the headline starts below it. */
	clearTopSelector?: string;
	/** Where this matches, the stage is position: sticky instead of a ScrollTrigger pin (touch screens: no smoother). */
	stickyQuery?: string;
	/** Second, outlined button next to the CTA (e.g. a CV download). */
	cta2?: { label: string; href: string; download?: string };
	scrollHint?: string;
	background?: string;
	foreground?: string;
	accent?: string;
	headFont?: string;
	bodyFont?: string;
	/** Cap height and baseline (line-height 1 box) of headFont, as fractions of the font size. */
	headCap?: number;
	headBase?: number;
	/** Gap between the two lines, in cap heights. */
	lineGap?: number;
	/**
	 * A cut-out of the person standing in the helix: the ribbon spins around them and their lenses
	 * reflect the work. Replaces the small portrait beside the headline. ratio = height / width;
	 * lenses are ellipses in fractions of the image.
	 */
	figure?: {
		src: string; srcSet?: string; alt: string; ratio: number; lenses?: { cx: number; cy: number; rx: number; ry: number }[];
		/**
		 * A short move on load that ends in `src` (the hand slides the sunglasses down). The photo is hidden where
		 * the pose changes (mask) and a patch takes its place: `first` is the start pose, `sets` are sprite sheets of
		 * the frames in between (cols per row, count cells, the slide ends at cell `slide`). box = the patch's place in
		 * fractions of the image. All of it is cut to fit `src` by a script outside the repo (src/data/hero-act.json):
		 * rebuild it when the photo changes. Not played under reduced motion.
		 */
		act?: { first: string; mask: string; box: number[]; cols: number; count: number; slide: number; sets: { src: string; fallback?: string; w: number; cw: number; ch: number }[] };
	};
	className?: string;
}

// #region motion
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

export const PHASE = {
	bio: [0, 0.06],
	split: [0.08, 0.36],
	helix: [0.02, 0.62],
	grid: [0.53, 0.63],
	gridStagger: 0.026,
	gridScroll: [0.8, 1],
	calmOut: [0.04, 0.2],
	calmIn: [0.42, 0.58],
};
export const HELIX = { perTurn: 7, slices: 4, pitch: 1.34, tiltZ: -17, tiltX: -9 };

export function headline(p: number) {
	const t = easeInOut(seg(p, PHASE.split[0], PHASE.split[1]));
	return { l1: t, l2: -t, gone: t >= 1 };
}
export function helix(p: number) {
	const t = seg(p, PHASE.helix[0], PHASE.helix[1]);
	return { rise: easeSine(t) * 0.35 + t * 0.65, spin: -0.85 * Math.PI + t * 2.1 * Math.PI, t };
}
export function gridCard(p: number, i: number) {
	const a = PHASE.grid[0] + i * PHASE.gridStagger;
	return easeOut(seg(p, a, a + (PHASE.grid[1] - PHASE.grid[0])));
}
export function gridScroll(p: number) {
	return easeInOut(seg(p, PHASE.gridScroll[0], PHASE.gridScroll[1]));
}
// #endregion

const CSS = [
	'.hrh-root{position:relative;width:100%;isolation:isolate;-webkit-text-size-adjust:100%;text-size-adjust:100%}',
	'.hrh-root img{max-width:none;display:block}',
	'.hrh-stage{position:relative;height:var(--hrh-h);color:var(--hrh-fg);background:var(--hrh-bg);--hrh-g:var(--m,clamp(16px,2.2vw,32px));font-family:var(--hrh-body)}',
	// Touch screens (no ScrollSmoother there): the stage sticks natively, and its box is a little taller than the
	// large viewport, because some browsers report that shorter than the screen with their bars away (Brave iOS: 42px).
	'.hrh-root[data-pin=sticky] .hrh-stage{position:sticky;top:0;height:calc(var(--hrh-h) + var(--hrh-extra,0px))}',
	// two clip layers (behind and in front of the figure); the frame inside is the layout box: the SMALL viewport,
	// so everything that must be seen fits above the browser bars at load and never re-lays out when they move
	'.hrh-layer{position:absolute;inset:0;overflow:hidden}',
	'.hrh-frame{position:absolute;left:0;top:0;width:100%;height:100%;height:min(100%,100svh)}',
	// the figure stands on the bottom of what is visible: sticky to the viewport's bottom edge, so it rides the
	// browser bar as it slides (no gap under it, never covered by it). Without bars it sits on the stage's bottom.
	'.hrh-rail{position:absolute;inset:0;display:flex;align-items:flex-end;pointer-events:none}',
	'.hrh-view{position:absolute;inset:0;perspective-origin:50% 50%}',
	'.hrh-scene,.hrh-head{position:absolute;left:50%;top:50%;width:0;height:0}',
	'.hrh-scene{transform-style:preserve-3d}',
	'.hrh-screw,.hrh-group{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}',
	'.hrh-slice{position:absolute;left:0;top:0;transform-origin:0 0;background-repeat:no-repeat;backface-visibility:hidden}',
	'.hrh-line{position:absolute;left:0;top:0;white-space:nowrap;font-family:var(--hrh-head);font-weight:400;line-height:1;letter-spacing:-0.015em}',
	'.hrh-ch{display:inline-block}',
	'.hrh-port{position:absolute;left:0;top:0;overflow:hidden;border-radius:12px;background:var(--ground-2,#131313)}',
	'.hrh-root:not([data-ready=true]) .hrh-head,.hrh-root:not([data-ready=true]) .hrh-view,.hrh-root:not([data-ready=true]) .hrh-count,.hrh-root:not([data-ready=true]) .hrh-fade{visibility:hidden}',
	'.hrh-root[data-ready=true] .hrh-ch{animation:hrh-rise .7s cubic-bezier(.16,1,.3,1) both}',
	'.hrh-root[data-ready=true] .hrh-port{animation:hrh-port .8s cubic-bezier(.16,1,.3,1) .32s both}',
	'.hrh-port img{width:100%;height:100%;object-fit:cover}',
	'.hrh-root[data-figure]:not([data-narrow]) .hrh-bio{max-width:23em}',
	'.hrh-me{position:sticky;bottom:0;flex:none;transform-origin:50% 100%;pointer-events:none}',
	'.hrh-me-in{position:absolute;inset:0}',
	// the blue light behind him, up and to the left, where the rim light on his hair comes from
	'.hrh-me-glow{position:absolute;left:-8%;top:-24%;width:92%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 50% 50%,rgb(47 107 255/.85) 0,rgb(47 107 255/.42) 16%,rgb(47 107 255/.14) 38%,rgb(47 107 255/0) 68%);filter:blur(6px);pointer-events:none}',
	'.hrh-me-in img{position:relative}',
	'.hrh-me img{width:100%;height:100%;object-fit:contain;object-position:50% 100%}',
	'.hrh-root[data-ready=true] .hrh-me-in{animation:hrh-me 1.1s cubic-bezier(.16,1,.3,1) .25s both}',
	// The move on load (figure.act). While it runs the photo is hidden where the pose changes (a soft mask, so no
	// edge shows) and a patch lies there: an <img> of the start pose, then the frames in between on the canvas.
	'.hrh-act{position:absolute;visibility:hidden;pointer-events:none}',
	'.hrh-act canvas,.hrh-me .hrh-act img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:fill}',
	'.hrh-root[data-act] .hrh-act{visibility:visible}',
	// (no child combinator in this sheet: React escapes ">" in a server-rendered <style>, which breaks hydration)
	'.hrh-root[data-act=on] .hrh-me-pic{-webkit-mask-image:var(--hrh-act-mask);mask-image:var(--hrh-act-mask);-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}',
	'@keyframes hrh-me{from{transform:translateY(24%);filter:blur(10px);opacity:0}to{transform:none;filter:blur(0);opacity:1}}',
	'.hrh-lens{position:absolute;overflow:hidden;border-radius:50%;mix-blend-mode:screen;opacity:0}',
	'.hrh-glare{position:absolute;inset:0;border-radius:50%;background:radial-gradient(120% 90% at 30% 20%,rgba(255,255,255,.35),transparent 45%)}',
	'.hrh-lens-strip{position:absolute;left:0;top:12%;height:76%;display:flex;gap:6%;width:400%;filter:saturate(.7) brightness(.9) blur(.4px)}',
	'.hrh-lens-strip img{height:100%;width:auto;aspect-ratio:3/2;border-radius:6%;object-fit:cover}',
	'.hrh-root[data-ready=true] .hrh-fade{animation:hrh-fade .7s ease-out .55s both}',
	'.hrh-foot{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding:var(--hrh-g)}',
	'.hrh-bio{margin:0;max-width:30em;font-size:var(--lead,clamp(16px,1.3vw,20px));font-weight:500;line-height:1.45;color:var(--soft,#a6a6a6)}',
	'.hrh-end{display:flex;flex-direction:column;align-items:flex-end;gap:16px}',
	'.hrh-hint{font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;line-height:1;white-space:nowrap;color:var(--soft,#a6a6a6)}',
	'.hrh-ctas{display:flex;flex-wrap:wrap;gap:12px}',
	'.hrh-cta.hrh-cta--ghost{background:var(--hrh-bg);color:var(--hrh-fg);box-shadow:inset 0 0 0 2px currentColor}',
	'.hrh-cta{display:inline-flex;align-items:center;height:56px;padding:0 28px;border-radius:999px;background:var(--hrh-ac);color:var(--on-hi,#000);font-weight:600;text-decoration:none;white-space:nowrap}',
	'.hrh-count{position:absolute;left:0;top:0;z-index:3;font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;line-height:1;white-space:nowrap;color:var(--hrh-ac-text,var(--hrh-ac))}',
	'.hrh-grid{position:absolute;inset:0;z-index:5;pointer-events:none}',
	'.hrh-gridtitle{position:absolute;left:0;top:0;margin:0;font-family:var(--hrh-head);font-weight:400;font-size:clamp(2.25rem,1rem + 4vw,4.5rem);line-height:.95;letter-spacing:-.01em;text-transform:none;visibility:hidden;will-change:transform,opacity}',
	'.hrh-card{position:absolute;left:0;top:0;opacity:0;visibility:hidden;color:inherit;text-decoration:none}',
	'.hrh-card-img{position:relative;overflow:hidden;border-radius:12px;background:var(--ground-2,#131313);outline:1px solid var(--line,transparent);outline-offset:-1px}',
	'.hrh-card-img img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;transition:transform .5s cubic-bezier(.16,1,.3,1)}',
	'.hrh-cap{display:flex;justify-content:space-between;gap:12px;padding-top:12px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;line-height:1}',
	'.hrh-cap span:last-child{color:var(--hrh-ac-text,var(--hrh-ac))}',
	'a.hrh-card:focus-visible{outline:2px solid var(--hrh-ac);outline-offset:6px;border-radius:12px}',
	'@media (hover:hover) and (pointer:fine){a.hrh-card:hover .hrh-card-img img{transform:scale(1.04)}a.hrh-card:hover .hrh-cap span:first-child{text-decoration:underline;text-underline-offset:.2em}}',
	'.hrh-card-img--locked{background:#141413}',
	'.hrh-card-img--locked img.hrh-dots{filter:grayscale(1) contrast(2.4) brightness(1.25);-webkit-mask-image:radial-gradient(circle at center,#000 var(--hrh-r),transparent calc(var(--hrh-r) + .6px));mask-image:radial-gradient(circle at center,#000 var(--hrh-r),transparent calc(var(--hrh-r) + .6px));-webkit-mask-size:7px 7px;mask-size:7px 7px;transition:opacity .45s cubic-bezier(.16,1,.3,1)}',
	'.hrh-card-img--locked img.hrh-dots-sm{--hrh-r:1.15px}',
	'.hrh-card-img--locked img.hrh-dots-lg{--hrh-r:2.1px;opacity:0}',
	'.hrh-dotfx{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;color:var(--accent,#2F6BFF)}',
	'.hrh-lock{position:absolute;left:50%;top:50%;width:min(64px,24%);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:var(--hrh-ac);display:grid;place-items:center}',
	'.hrh-lock svg{width:42%;height:42%;overflow:visible}',
	'.hrh-lock path,.hrh-lock rect{fill:none;stroke:var(--on-hi,#000);stroke-width:2.4;stroke-linecap:round}',
	'.hrh-lock .hrh-shackle-open{opacity:0}',
	'.hrh-lock path{transition:opacity .25s ease}',
	'@media (hover:hover) and (pointer:fine){a.hrh-card:hover .hrh-dots-sm{opacity:0}a.hrh-card:hover .hrh-dots-lg{opacity:1}a.hrh-card:hover .hrh-shackle{opacity:0}a.hrh-card:hover .hrh-shackle-open{opacity:1}a.hrh-card:hover .hrh-card-img--locked img{transform:none}}',
	'.hrh-card-img--soon img{filter:brightness(.5) saturate(.8)}',
	'.hrh-tape{position:absolute;left:-12%;right:-12%;top:50%;height:clamp(26px,13%,40px);margin-top:calc(clamp(26px,13%,40px) / -2);background:var(--hrh-ac);color:var(--on-hi,#000);transform:rotate(-9deg);overflow:hidden;display:flex;align-items:center}',
	'.hrh-tape-run{display:flex;flex:none;white-space:nowrap;font-family:var(--hrh-head);font-size:clamp(11px,1.2vw,17px);line-height:1;text-transform:uppercase}',
	'.hrh-tape-run span{padding-right:1.6em}',
	'@keyframes hrh-rise{from{transform:translateY(60%);filter:blur(12px);opacity:0}60%{opacity:1}to{transform:none;filter:blur(0);opacity:1}}',
	'@keyframes hrh-port{from{clip-path:inset(0 0 100% 0);filter:blur(8px)}to{clip-path:inset(0 0 0 0);filter:blur(0)}}',
	'@keyframes hrh-fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
	'.hrh-root[data-narrow] .hrh-foot{flex-direction:column;align-items:flex-start;gap:18px}',
	'.hrh-root[data-narrow] .hrh-hint{display:none}',
	'.hrh-root[data-narrow] .hrh-cta{height:48px;padding:0 22px}',
	'.hrh-root[data-narrow] .hrh-cap{flex-direction:column;gap:6px;padding-top:10px;font-size:11px;line-height:1.1}',
	'@media (prefers-reduced-motion:reduce){.hrh-root[data-ready=true] .hrh-me-in,.hrh-root[data-ready=true] .hrh-ch,.hrh-root[data-ready=true] .hrh-port,.hrh-root[data-ready=true] .hrh-fade{animation:none}}',
].join('\n');

const px = (v: number) => v.toFixed(2) + 'px';
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function HelixRibbonHero({
	// lvh: the stage's box covers the screen with the browser bars away; the layout inside uses the small viewport
	height = '100lvh',
	screens = 5,
	greeting,
	name,
	portrait,
	portraitAlt,
	projects,
	count,
	gridTitle,
	bio,
	cta,
	cta2,
	clearTopSelector,
	stickyQuery = '(hover: none), (pointer: coarse)',
	scrollHint = 'Scroll',
	background = 'var(--ground, #000000)',
	foreground = 'var(--ink, #FFFFFF)',
	accent = 'var(--hi, #2F6BFF)',
	headFont = '"Russo One", "Tomorrow", system-ui, sans-serif',
	bodyFont = '"Tomorrow", system-ui, sans-serif',
	headCap = 0.7,
	headBase = 0.82,
	lineGap = 0.34,
	figure,
	className,
}: HelixRibbonHeroProps) {
	const rootRef = React.useRef<HTMLElement | null>(null);
	const stageRef = React.useRef<HTMLDivElement | null>(null);
	const viewRef = React.useRef<HTMLDivElement | null>(null);
	const groupRef = React.useRef<HTMLDivElement | null>(null);
	const screwRef = React.useRef<HTMLDivElement | null>(null);
	// with a figure the ribbon is drawn twice: the half behind the figure and the half in front of it
	const viewBackRef = React.useRef<HTMLDivElement | null>(null);
	const groupBackRef = React.useRef<HTMLDivElement | null>(null);
	const screwBackRef = React.useRef<HTMLDivElement | null>(null);
	const l1Ref = React.useRef<HTMLDivElement | null>(null);
	const l2Ref = React.useRef<HTMLDivElement | null>(null);
	const portRef = React.useRef<HTMLDivElement | null>(null);
	const countRef = React.useRef<HTMLDivElement | null>(null);
	const meRef = React.useRef<HTMLDivElement | null>(null);
	const footRef = React.useRef<HTMLDivElement | null>(null);
	const gridRef = React.useRef<HTMLDivElement | null>(null);
	const gridTitleRef = React.useRef<HTMLHeadingElement | null>(null);
	const frameRef = React.useRef<HTMLDivElement | null>(null);
	const ribbon = projects.slice(0, 12).reverse();
	const tiles = projects.slice(0, 6);
	const [ready, setReady] = React.useState(false);
	const [reduced, setReduced] = React.useState(false);
	// the move on load plays only when its start patch and mask are in before the hero shows, and only once
	const [act, setAct] = React.useState(false);
	const actPlayed = React.useRef(false);

	React.useEffect(() => {
		const calm = prefersReduced();
		setReduced(calm);
		let live = true, gone = false, armed = false;
		const go = () => { if (!live || gone) return; gone = true; setAct(armed); setReady(true); };
		let t = 0;
		const fonts = document.fonts;
		const type = fonts ? Promise.all([fonts.load('400 100px ' + headFont), fonts.load('600 13px ' + bodyFont)]).catch(() => undefined) : Promise.resolve();
		const pre = (src: string) => { const im = new Image(); im.src = src; return im.decode(); };
		const a = figure?.act;
		const arm = a && !calm ? Promise.all([pre(a.first), pre(a.mask)]).then(() => { armed = true; }, () => undefined) : Promise.resolve();
		// on the first page of a visit the hero waits for the site's logo loader to hand over (scripts/loader.js)
		const intro = (window as unknown as { __intro?: Promise<void> }).__intro ?? Promise.resolve();
		intro.then(() => {
			if (!live) return;
			t = window.setTimeout(go, 2500);
			Promise.all([type, arm]).then(go);
		});
		return () => { live = false; window.clearTimeout(t); };
	}, []);

	// locked cards: the halftone answers the pointer (scripts/dotfield.ts); loaded only in the browser
	React.useEffect(() => {
		const grid = gridRef.current;
		if (!grid) return;
		let dead = false;
		const fields: { destroy: () => void }[] = [];
		import('../../scripts/dotfield').then(({ dotField }) => {
			if (dead) return;
			grid.querySelectorAll<HTMLCanvasElement>('.hrh-dotfx').forEach((c) => {
				const f = dotField(c, { pitch: 7, reach: 34, life: 900, halo: '#1E1E1C', host: c.closest('.hrh-card') as HTMLElement });
				if (f) fields.push(f);
			});
		});
		return () => { dead = true; fields.forEach((f) => f.destroy()); };
	}, []);

	React.useEffect(() => {
		const root = rootRef.current, stage = stageRef.current, view = viewRef.current, group = groupRef.current, screw = screwRef.current;
		const l1 = l1Ref.current, l2 = l2Ref.current, port = portRef.current, countEl = countRef.current, foot = footRef.current, grid = gridRef.current;
		const frame = frameRef.current;
		if (!ready || !root || !stage || !frame || !view || !group || !screw || !l1 || !l2 || !port || !countEl || !foot || !grid) return;
		const sticky = !!window.matchMedia && window.matchMedia(stickyQuery).matches;
		if (sticky) { root.setAttribute('data-pin', 'sticky'); root.style.setProperty('--hrh-extra', '64px'); }
		else { root.removeAttribute('data-pin'); root.style.removeProperty('--hrh-extra'); }
		const frames = Array.from(stage.querySelectorAll<HTMLElement>('.hrh-frame'));
		// the move on load: start pose until the frames are in and he has risen (set before the figure first paints)
		const A = act && !reduced && !actPlayed.current && meRef.current ? figure?.act ?? null : null;
		const t0 = performance.now();
		const actS = { lens: A ? 0 : 1 };
		if (A) root.setAttribute('data-act', 'on'); else root.removeAttribute('data-act');
		const slices = Array.from(screw.children) as HTMLDivElement[];
		const viewB = viewBackRef.current, groupB = groupBackRef.current, screwB = screwBackRef.current;
		const slicesB = screwB ? (Array.from(screwB.children) as HTMLDivElement[]) : [];
		const twin = slicesB.length === slices.length && !!groupB && !!viewB;
		const views = twin ? [view, viewB!] : [view];
		const groups = twin ? [group, groupB!] : [group];
		const screws = twin ? [screw, screwB!] : [screw];
		const side = new Int8Array(slices.length); // 1 = this slice is drawn in front of the figure
		const cards = Array.from(grid.querySelectorAll(':scope > .hrh-card')) as HTMLElement[];
		const n = ribbon.length;
		const S = HELIX.slices;
		const L = { axis: -1e9, me: { k: 1, w: 0, h: 0, x: 0, y: 0 }, W: 0, H: 0, R: 0, cw: 0, ch: 0, pitch: 0, dTheta: 0, persp: 0, zHead: 0, cols: 3, slot: [] as { x: number; y: number }[], tw: 0, th: 0, gridH: 0, top: 0, g: 0, titleH: 0, gx0: 0 };

		const layout = () => {
			const W = frame.clientWidth, H = frame.clientHeight;
			if (!W || !H) return;
			L.W = W; L.H = H;
			// the narrow composition (text block on top, figure under it): phones, and portrait screens such as a
			// tablet held upright, where the wide composition would lay the intro text over the figure
			const mobile = W < 720 || W < H * 0.85;
			if (mobile) root.setAttribute('data-narrow', ''); else root.removeAttribute('data-narrow');
			const g = parseFloat(getComputedStyle(foot).paddingLeft) || 24;
			L.g = g;
			// helix
			const U = Math.max(Math.min(W, H * 1.6), H * 0.62);
			L.cw = U * 0.4; L.ch = L.cw / 1.5;
			L.dTheta = (Math.PI * 2) / HELIX.perTurn;
			L.R = L.cw / L.dTheta;
			L.pitch = L.ch * HELIX.pitch;
			L.persp = U * 1.05;
			views.forEach((v) => (v.style.perspective = px(L.persp)));
			const sw = 2 * L.R * Math.sin(L.dTheta / S / 2);
			const dy = (L.pitch * (L.dTheta / S)) / (Math.PI * 2);
			const skew = (Math.atan2(dy, sw) * 180) / Math.PI;
			for (let k = 0; k < slices.length; k++) {
				const back = k % 2;
				const i = Math.floor(k / (2 * S));
				const j = Math.floor(k / 2) % S;
				const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S);
				const y = -(L.pitch * a) / (Math.PI * 2);
				for (const el of twin ? [slices[k], slicesB[k]] : [slices[k]]) {
				el.style.width = px(sw + 2);
				el.style.height = px(L.ch);
				el.style.backgroundSize = px(sw * S) + ' ' + px(L.ch);
				el.style.backgroundPosition = px(1 - (back ? S - 1 - j : j) * sw) + ' 0px';
				el.style.transform = 'rotateY(' + ((a * 180) / Math.PI).toFixed(3) + 'deg) translate3d(' + px(-sw / 2 - 1) + ',' + px(y - L.ch / 2 + dy / 2) + ',' + px(L.R) + ') skewY(' + (-skew).toFixed(3) + 'deg)' + (back ? ' translateX(' + px(sw + 2) + ') rotateY(180deg)' : '');
				}
			}
			side.fill(-1);
			// headline, measured at 100px and fitted; enlarged by what the perspective takes away
			L.zHead = 0;
			const s = L.persp / (L.persp - L.zHead);
			l1.style.fontSize = '100px'; l2.style.fontSize = '100px';
			const w1 = l1.offsetWidth, w2 = l2.offsetWidth;
			const cap = headCap, base = headBase;
			const lead1 = l1.querySelector('[data-lead]') as HTMLElement | null;
			const o2 = lead1 ? lead1.offsetWidth / 100 : 0.5;
			const me = meRef.current;
			const pw = me ? 0 : cap * 0.8, gap = me ? 0 : 0.06, lg = cap * lineGap;
			const bw = Math.max(w1 / 100 + gap + pw, o2 + w2 / 100);
			const bh = cap * 2 + lg;
			const f = Math.min(((mobile ? 0.9 : 0.8) * W) / bw, ((me ? (mobile ? 0.22 : 0.3) : mobile ? 0.36 : 0.47) * H) / bh);
			const capH = cap * f;
			const left = -(bw * f) / 2 + (mobile ? 0 : W * 0.015);
			// the site bar lies over the top of the stage at load: the headline starts below it
			const clear = clearTopSelector ? ((document.querySelector(clearTopSelector) as HTMLElement | null)?.offsetHeight ?? 0) : 0;
			const topY = me ? -H / 2 + Math.max(H * (mobile ? 0.13 : 0.11), clear + H * (mobile ? 0.04 : 0.03)) : H * (mobile ? -0.08 : -0.06) - (bh * f) / 2;
			if (me && figure) {
				const k = 1;
				const hS = H * (mobile ? 0.5 : 0.66), wS = hS / figure.ratio;
				// desktop: right of the bio; phone: centred, the bio moves up under the headline
				const cx = mobile ? 0 : W * 0.1;
				L.axis = cx;
				// y: how far the figure's box drops below the bottom edge it stands on
				L.me = { k, w: wS, h: hS, x: W / 2 + cx - wS / 2, y: hS * 0.03 };
				me.style.width = px(L.me.w); me.style.height = px(L.me.h);
			}
			const place = (el: HTMLElement, x: number, capTop: number) => {
				el.style.fontSize = px(f / s);
				el.dataset.x = String(x / s);
				el.dataset.y = String((capTop - base * f + capH) / s);
			};
			place(l1, left, topY);
			place(l2, left + o2 * f, topY + capH + lg * f);
			port.style.width = px((pw * f) / s);
			port.style.height = px(capH / s);
			port.dataset.x = String((left + (w1 / 100 + gap) * f) / s);
			port.dataset.y = String(topY / s);
			const chh = countEl.offsetHeight;
			const baseline2 = topY + capH * 2 + lg * f;
			countEl.style.left = px(W / 2 + left);
			countEl.style.top = px(H / 2 + baseline2 + (mobile ? 22 : f * 0.3) - (mobile ? 0 : chh * 0));
			const bioEl = foot.querySelector<HTMLElement>('.hrh-bio');
			// (top, not transform: the bio's fade-in animation owns its transform)
			if (bioEl) { bioEl.style.position = 'relative'; bioEl.style.top = '0px'; bioEl.style.top = me && mobile ? px(H / 2 + baseline2 + 22 + chh + 20 - (foot.offsetTop + bioEl.offsetTop)) : ''; }
			// phone: the buttons follow the intro text (at the bottom they sat on his face), and the figure takes
			// the room that is left under them, so his hair never runs into the text on short screens
			const endEl = foot.querySelector<HTMLElement>('.hrh-end');
			if (endEl) { endEl.style.position = 'relative'; endEl.style.top = me && mobile && bioEl ? bioEl.style.top : ''; }
			if (me && figure && mobile && bioEl) {
				const gap = parseFloat(getComputedStyle(foot).rowGap) || 0;
				const bioBottom = H / 2 + baseline2 + 22 + chh + 20 + bioEl.offsetHeight + (endEl && endEl.offsetHeight ? gap + endEl.offsetHeight : 0);
				const hS = Math.max(H * 0.3, Math.min(L.me.h, (H - bioBottom - 6) / 0.95));
				const wS = hS / figure.ratio;
				L.me = { k: 1, w: wS, h: hS, x: W / 2 - wS / 2, y: hS * 0.03 };
				me.style.width = px(wS); me.style.height = px(hS);
			}
			// grid
			const cols = mobile ? 2 : 3;
			const gx = mobile ? 12 : Math.round(g * 0.6);
			const gy = mobile ? 22 : Math.round(g * 0.8);
			L.cols = cols;
			L.tw = (W - 2 * g - (cols - 1) * gx) / cols;
			L.th = L.tw / 1.5;
			const capRow = mobile ? 48 : 26;
			const rows = Math.ceil(tiles.length / cols);
			L.top = mobile ? 16 : g * 0.6;
			// the heading sits above the first row and lands with it
			const gt = gridTitleRef.current;
			L.titleH = gt ? gt.offsetHeight + (mobile ? 20 : Math.round(g * 0.7)) : 0;
			// short screens (small phones, laptops): the cards shrink until heading and all rows fit the screen
			const fitTh = (H - L.top - g - L.titleH - rows * capRow - (rows - 1) * gy) / rows;
			if (fitTh < L.th && fitTh > 48) { L.th = fitTh; L.tw = fitTh * 1.5; }
			L.gridH = L.titleH + rows * (L.th + capRow) + (rows - 1) * gy;
			L.gx0 = (W - (cols * L.tw + (cols - 1) * gx)) / 2;
			L.slot = tiles.map((_, i) => ({ x: L.gx0 + (i % cols) * (L.tw + gx), y: L.titleH + Math.floor(i / cols) * (L.th + capRow + gy) }));
			cards.forEach((c) => {
				const img = c.firstElementChild as HTMLElement;
				img.style.width = px(L.tw); img.style.height = px(L.th);
				c.style.width = px(L.tw);
			});
			draw(true);
		};

		let cur = 0, goal = 0;
		const shade = new Float32Array(slices.length).fill(-1);
		const draw = (force?: boolean) => {
			const p = cur;
			const { W, H } = L;
			if (!W) return;
			const calm = reduced;
			const hd = headline(p);
			const out = calm ? 1 - seg(p, PHASE.calmOut[0], PHASE.calmOut[1]) : 1;
			const shift = W * 0.95;
			const z = L.zHead;
			const s = L.persp / (L.persp - z);
			const setHead = (el: HTMLElement, dx: number) => {
				el.style.transform = 'translate3d(' + px(Number(el.dataset.x) + dx / s) + ',' + px(Number(el.dataset.y)) + ',' + px(z) + ')';
				el.style.opacity = calm ? String(out) : hd.gone ? '0' : '1';
			};
			setHead(l1, calm ? 0 : hd.l1 * shift);
			setHead(port, calm ? 0 : hd.l1 * shift);
			setHead(l2, calm ? 0 : hd.l2 * shift);
			const bioT = calm ? 1 - out : seg(p, PHASE.bio[0], PHASE.bio[1]);
			foot.style.opacity = String(1 - bioT);
			foot.style.transform = 'translateY(' + px(bioT * 40) + ')';
			foot.style.visibility = bioT >= 1 ? 'hidden' : '';
			const cT = calm ? 1 - out : seg(p, PHASE.split[0], PHASE.split[0] + 0.08);
			countEl.style.opacity = String(1 - cT);
			countEl.style.transform = 'translateX(' + px(-cT * 30) + ')';

			const hx = helix(p);
			const me = meRef.current;
			if (me) {
				const zoom = calm ? 1 : 1 + 0.07 * easeInOut(seg(p, 0, 0.5));
				const sink = calm ? 0 : easeInOut(seg(p, 0.36, 0.52));
				me.style.transform = 'translate3d(' + px(L.me.x) + ',' + px(L.me.y + sink * L.me.h * 1.05) + ',0) scale(' + zoom.toFixed(4) + ')';
				me.style.opacity = calm ? String(out) : String(1 - seg(p, 0.44, 0.52));
				me.style.visibility = (calm ? out <= 0 : p >= 0.52) ? 'hidden' : '';
				// the lenses catch the ribbon while it passes
				const glow = calm ? 0 : Math.sin(Math.PI * clamp01(hx.t)) ;
				me.querySelectorAll<HTMLElement>('.hrh-lens').forEach((lens) => {
					// (not during the move on load: the lenses are somewhere else then)
					lens.style.opacity = ((0.1 + 0.45 * glow) * actS.lens).toFixed(3);
					const strip = lens.firstElementChild as HTMLElement;
					strip.style.transform = 'translate3d(' + (-((hx.spin / (Math.PI * 2)) * 50) % 50).toFixed(3) + '%,0,0) scaleX(-1)';
				});
			}
			if (calm || hx.t <= 0 || hx.t >= 1) groups.forEach((gr) => (gr.style.visibility = 'hidden'));
			else {
				groups.forEach((gr) => (gr.style.visibility = 'visible'));
				const span = (L.pitch * ((n - 1) * L.dTheta)) / (Math.PI * 2);
				const reach = H / 2 + span / 2 + L.ch * 1.6;
				const rise = reach - hx.rise * 2 * reach;
				const phi = hx.spin;
				const screwY = -(L.pitch * phi) / (Math.PI * 2);
				const centre = -(span / 2) + screwY;
				// with a figure the helix turns around them (its axis runs through the figure)
				const ax = L.axis > -1e8 ? L.axis : -W * 0.04;
				const gt = 'translate3d(' + px(ax) + ',' + px(rise - centre) + ',' + px(-L.R) + ') rotateZ(' + HELIX.tiltZ + 'deg) rotateX(' + HELIX.tiltX + 'deg)';
				const stf = 'rotateY(' + ((phi * 180) / Math.PI).toFixed(3) + 'deg) translateY(' + px(screwY) + ')';
				groups.forEach((gr) => (gr.style.transform = gt));
				screws.forEach((sc) => (sc.style.transform = stf));
				// Each slice has a face (even k) and an inside (odd k). The near half of the helix shows faces, the
				// far half insides; hidden here by hand because WebKit does not always honour backface-visibility.
				// With a figure, the near half goes in the copy in front of it, the far half in the copy behind.
				for (let k = 0; k < slices.length; k++) {
					const i = Math.floor(k / (2 * S));
					const j = Math.floor(k / 2) % S;
					const near = Math.cos(i * L.dTheta + (j + 0.5) * (L.dTheta / S) + phi) > 0 ? 1 : 0;
					if (near !== side[k]) {
						side[k] = near;
						const shown = near === (k % 2 ? 0 : 1);
						slices[k].style.visibility = shown && (near || !twin) ? '' : 'hidden';
						if (twin) slicesB[k].style.visibility = shown && !near ? '' : 'hidden';
					}
				}
				for (let k = 0; k < slices.length; k++) {
					const i = Math.floor(k / (2 * S));
					const j = Math.floor(k / 2) % S;
					const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S) + phi;
					const c = k % 2 ? -Math.cos(a) : Math.cos(a);
					if (c < -0.05) continue;
					const b = 0.55 + 0.45 * Math.max(0, c);
					if (force || Math.abs(b - shade[k]) > 0.015) { shade[k] = b; slices[k].style.filter = 'brightness(' + b.toFixed(3) + ')'; if (twin) slicesB[k].style.filter = slices[k].style.filter; }
				}
			}

			const scrollY = gridScroll(p);
			const avail = H - L.top - L.g;
			const landY = H * 0.4;
			const endY = L.gridH <= avail ? L.top + (avail - L.gridH) / 2 : H - L.g - L.gridH;
			const baseY = landY + (endY - landY) * scrollY;
			const gt = gridTitleRef.current;
			if (gt) {
				const tt = calm ? seg(p, PHASE.calmIn[0], PHASE.calmIn[1]) : gridCard(p, 0);
				gt.style.visibility = tt > 0 ? 'visible' : 'hidden';
				gt.style.opacity = String(Math.min(1, tt * 1.5));
				gt.style.transform = 'translate(' + px(L.gx0) + ',' + px(baseY + (1 - tt) * 40) + ')';
			}
			for (let i = 0; i < cards.length; i++) {
				const el = cards[i];
				const slot = L.slot[i];
				const t = calm ? seg(p, PHASE.calmIn[0], PHASE.calmIn[1]) : gridCard(p, i);
				// a card is a link only once it has landed
				el.style.pointerEvents = t >= 1 ? 'auto' : 'none';
				el.tabIndex = t >= 1 ? 0 : -1;
				if (t <= 0) { el.style.opacity = '0'; el.style.visibility = 'hidden'; continue; }
				el.style.visibility = 'visible';
				const img = el.firstElementChild as HTMLElement;
				const capEl = el.lastElementChild as HTMLElement;
				if (calm) {
					el.style.opacity = String(t);
					el.style.transform = 'translate(' + px(slot.x) + ',' + px(baseY + slot.y) + ')';
					img.style.width = px(L.tw); img.style.height = px(L.th);
					capEl.style.opacity = '1';
					continue;
				}
				const k = 1 - t;
				const grow = 1 + 0.4 * k;
				const w = L.tw * grow, h = L.th * grow;
				const row = Math.floor(i / L.cols), col = i % L.cols;
				const sx = slot.x - (w - L.tw) / 2, sy = baseY + slot.y;
				let fromX = sx, fromY = sy;
				if (row > 0) fromY = H + h * 0.1;
				else if (col === 0) fromX = -w * 1.05;
				else if (col === L.cols - 1) fromX = W + w * 0.05;
				else fromY = -h * 1.05;
				img.style.width = px(w); img.style.height = px(h);
				el.style.width = px(w);
				el.style.opacity = String(Math.min(1, t * 3));
				img.style.filter = k > 0.01 ? 'blur(' + (k * 7).toFixed(2) + 'px)' : '';
				el.style.transform = 'translate(' + px(sx + (fromX - sx) * k) + ',' + px(sy + (fromY - sy) * k) + ') perspective(' + px(L.persp) + ') rotateX(' + (k * 16).toFixed(2) + 'deg)';
				capEl.style.opacity = String(seg(t, 0.8, 1));
			}
		};

		// The stage is pinned by ScrollTrigger, not position: sticky: the site's ScrollSmoother moves the page
		// with a transform, which breaks sticky. Progress comes from the same trigger.
		// GSAP is loaded in the browser only: Netlify prerenders on Node 18, which cannot import
		// gsap/ScrollTrigger (CommonJS) by name during the static render.
		let st: { progress: number; kill: () => void } | null = null;
		const tapes: { kill: () => void }[] = [];
		let dead = false;
		let actTimers: number[] = [];
		Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, s]) => {
			if (dead) return;
			const ST = s.ScrollTrigger;
			g.gsap.registerPlugin(ST);
			const me = meRef.current;
			const patch = me?.querySelector<HTMLElement>('.hrh-act'), cv = patch?.querySelector('canvas'), first = patch?.querySelector('img');
			const ctx = cv?.getContext('2d');
			if (A && me && patch && cv && first && ctx) {
				const gsap = g.gsap;
				const done = () => { actPlayed.current = true; root.removeAttribute('data-act'); tapes.push(gsap.to(actS, { lens: 1, duration: 0.6, ease: 'power1.out' })); };
				const dpr = window.devicePixelRatio || 1;
				// frames for the size he is drawn at: the small sheet on phones, the large one on big or dense screens
				const set = A.sets.find((x) => (me.offsetWidth * dpr >= 1000 ? x.w > 640 : x.w <= 640)) ?? A.sets[0];
				const sheet = new Image();
				const load = (src: string) => { sheet.src = src; return sheet.decode(); };
				const wait = (ms: number, v: boolean) => new Promise<boolean>((res) => actTimers.push(window.setTimeout(() => res(v), ms)));
				const sheetIn = load(set.src).catch(() => (set.fallback ? load(set.fallback) : Promise.reject(new Error('no frames')))).then(() => true, () => false);
				// he rises first (the CSS entrance: 0.25 s delay, 1.1 s, settled by about 1 s) and holds long enough for the
				// glasses-on pose to register; slow frames just keep the glasses on longer
				Promise.all([Promise.race([sheetIn, wait(8000, false)]), wait(Math.max(0, 1500 - (performance.now() - t0)), true)]).then(([ok]) => {
					if (dead) return;
					const tl = gsap.timeline({ onComplete: done });
					tapes.push(tl);
					if (!ok) {
						// no frames (offline, blocked): the start pose cross-fades into the photo
						tl.add(() => root.setAttribute('data-act', 'out')).to(first, { opacity: 0, duration: 0.45, ease: 'power1.inOut' });
						return;
					}
					cv.width = Math.min(set.cw, Math.round(patch.offsetWidth * dpr));
					cv.height = Math.round((cv.width * set.ch) / set.cw);
					ctx.imageSmoothingQuality = 'high';
					const clock = { i: 0 };
					let shown = -1;
					const show = () => {
						const k = Math.max(0, Math.min(A.count - 1, Math.round(clock.i)));
						if (k === shown) return;
						shown = k;
						ctx.clearRect(0, 0, cv.width, cv.height);
						ctx.drawImage(sheet, (k % A.cols) * set.cw, Math.floor(k / A.cols) * set.ch, set.cw, set.ch, 0, 0, cv.width, cv.height);
					};
					show();
					// the slide eases in and out; then the fingers settle, the last cells fade into the photo, and the
					// canvas gives way to the real photo underneath (a short focus pull, the frames are a little softer)
					tl.to(first, { opacity: 0, duration: 0.12, ease: 'none' }, 0)
						.to(clock, { i: A.slide, duration: 0.8, ease: 'power2.inOut', onUpdate: show }, 0)
						.to(clock, { i: A.count - 1, duration: 0.3, ease: 'none', onUpdate: show })
						.add(() => root.setAttribute('data-act', 'out'), '+=0.06')
						.to(cv, { opacity: 0, duration: 0.22, ease: 'power1.out' });
				});
			}
			st = ST.create(sticky
				? { trigger: root, start: 'top top', end: () => '+=' + Math.max(1, root.offsetHeight - stage.offsetHeight) }
				: { trigger: root, start: 'top top', end: 'bottom bottom', pin: stage, pinSpacing: false });
			ST.refresh();
			// coming-soon tape: one seamless loop (the run holds the text twice over), still under reduced motion
			if (!reduced) root.querySelectorAll('.hrh-tape-run').forEach((run) => tapes.push(g.gsap.to(run, { xPercent: -50, duration: 14, ease: 'none', repeat: -1 })));
		});
		const target = () => (st ? clamp01(st.progress) : 0);
		let raf = 0;
		let last = performance.now();
		let visible = true;
		const tick = (now: number) => {
			const dt = Math.min(64, now - last);
			last = now;
			goal = target();
			if (reduced) cur = goal;
			else {
				cur += (goal - cur) * (1 - Math.exp(-dt / 110));
				if (Math.abs(goal - cur) < 0.00005) cur = goal;
			}
			draw();
			raf = visible ? requestAnimationFrame(tick) : 0;
		};
		const io = new IntersectionObserver((es) => {
			visible = es[es.length - 1].isIntersecting;
			if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
		});
		io.observe(root);
		const ro = new ResizeObserver(() => layout());
		ro.observe(frame);
		// Sticky mode trusts the browser's viewport units, with two guards for browsers that report them wrong:
		// a small viewport taller than what is visible at load (fit the frame to what is visible), and a large
		// viewport shorter than the screen with the bars away (grow the clip box). Both are rare and one-off.
		let lastW = window.innerWidth;
		const fitViewport = () => {
			if (!sticky) return;
			if (window.innerWidth !== lastW) { lastW = window.innerWidth; frames.forEach((fr) => (fr.style.height = '')); stage.style.height = ''; }
			if (window.scrollY < 2 && window.innerHeight < frame.clientHeight - 2) frames.forEach((fr) => (fr.style.height = px(window.innerHeight)));
			if (window.innerHeight > stage.offsetHeight) stage.style.height = px(window.innerHeight);
		};
		fitViewport();
		window.addEventListener('resize', fitViewport);
		window.visualViewport?.addEventListener('resize', fitViewport);
		// measure again once every font is in (Safari can report the fallback width first)
		document.fonts?.ready.then(() => !dead && layout());
		layout();
		cur = target();
		draw(true);
		root.setAttribute('data-ready', 'true');
		raf = requestAnimationFrame(tick);
		return () => {
			dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); st?.kill(); tapes.forEach((tw) => tw.kill());
			actTimers.forEach((id) => window.clearTimeout(id)); actTimers = [];
			root.querySelectorAll<HTMLElement>('.hrh-act canvas,.hrh-act img').forEach((el) => (el.style.opacity = ''));
			window.removeEventListener('resize', fitViewport);
			window.visualViewport?.removeEventListener('resize', fitViewport);
		};
	}, [ready, reduced, act, greeting, name, ribbon.length, tiles.length, clearTopSelector, stickyQuery]);

	const letters = (text: string, delay0: number) =>
		Array.from(text).map((c, i) => (
			<span key={i} className="hrh-ch" style={{ animationDelay: delay0 + i * 0.045 + 's' }}>
				{c === ' ' ? <span style={{ display: 'inline-block', width: '0.26em' }} /> : c}
			</span>
		));
	const firstWord = greeting.split(' ')[0];
	const restWords = greeting.slice(firstWord.length);
	const vars = { '--hrh-bg': background, '--hrh-fg': foreground, '--hrh-ac': accent, '--hrh-ac-text': 'var(--hi-text, ' + accent + ')', '--hrh-head': headFont, '--hrh-body': bodyFont, '--hrh-h': height, '--hrh-act-mask': figure?.act ? 'url(' + figure.act.mask + ')' : undefined } as React.CSSProperties;

	type DivRef = React.MutableRefObject<HTMLDivElement | null>;
	const helixView = (vRef: DivRef, gRef: DivRef, sRef: DivRef) => (
		<div ref={vRef} className="hrh-view">
			<div className="hrh-scene">
				<div ref={gRef} className="hrh-group" aria-hidden="true" style={{ visibility: 'hidden' }}>
					<div ref={sRef} className="hrh-screw">
						{ribbon.flatMap((pr, i) =>
							Array.from({ length: HELIX.slices * 2 }, (_, j) => (
								<div key={i + '-' + j} className="hrh-slice" style={{ backgroundImage: 'url(' + JSON.stringify(pr.src) + ')' }} />
							)),
						)}
					</div>
				</div>
			</div>
		</div>
	);

	return (
		<section ref={rootRef} className={'hrh-root' + (className ? ' ' + className : '')} data-figure={figure ? '' : undefined} style={{ height: 'calc(' + height + ' * ' + (screens + 1) + ')', ...vars }} aria-label={greeting + ' ' + name}>
			<style>{CSS}</style>
			{/* nav target "Work": scrolling here lands the story on its closing grid */}
			<span id="work" aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: 'calc(' + height + ' + var(--hrh-extra, 0px))', width: 1, height: 1 }} />
			<div ref={stageRef} className="hrh-stage" style={{ width: '100%' }}>
				<div className="hrh-layer"><div className="hrh-frame">
				{/* the headline is plain 2D, under the ribbon: WebKit can paint a 3D-placed line flat at its unprojected size */}
				<div className="hrh-head">
					<h1 ref={l1Ref} className="hrh-line" style={{ margin: 0 }} aria-label={greeting + ' ' + name}>
						<span data-lead="" style={{ display: 'inline-block' }}>{letters(firstWord + ' ', 0.08)}</span>
						{letters(restWords.trimStart(), 0.08 + (firstWord.length + 1) * 0.045)}
					</h1>
					<div ref={portRef} className="hrh-port" style={figure ? { display: 'none' } : undefined}>
						{!figure && <img src={portrait} alt={portraitAlt} width={480} height={600} draggable={false} />}
					</div>
					<div ref={l2Ref} className="hrh-line" aria-hidden="true">{letters(name, 0.3)}</div>
				</div>
				{/* the figure is a flat layer between two copies of the ribbon (back half, front half), so the cases
				    turn around it; flat because WebKit paints 3D-placed layers at their unprojected size */}
				{figure && helixView(viewBackRef, groupBackRef, screwBackRef)}
				</div></div>
				{figure && (
					<div className="hrh-rail"><div ref={meRef} className="hrh-me">
						<div className="hrh-me-in">
							<div className="hrh-me-glow" aria-hidden="true" />
							<img className="hrh-me-pic" src={figure.src} srcSet={figure.srcSet} sizes="(max-width: 719px) 640px, 66vh" alt={figure.alt} draggable={false} />
							{figure.act && (
								<div className="hrh-act" aria-hidden="true" style={{ left: figure.act.box[0] * 100 + '%', top: figure.act.box[1] * 100 + '%', width: figure.act.box[2] * 100 + '%', height: figure.act.box[3] * 100 + '%' }}>
									<canvas />
									<img src={figure.act.first} alt="" draggable={false} />
								</div>
							)}
							{(figure.lenses ?? []).map((l, i) => (
								<div key={i} className="hrh-lens" aria-hidden="true" style={{ left: (l.cx - l.rx) * 100 + '%', top: (l.cy - l.ry) * 100 + '%', width: l.rx * 200 + '%', height: l.ry * 200 + '%' }}>
									<div className="hrh-lens-strip">
										{[...tiles, ...tiles].map((pr, j) => <img key={j} src={pr.src} alt="" loading="lazy" />)}
									</div>
									<div className="hrh-glare" />
								</div>
							))}
						</div>
					</div></div>
				)}
				<div className="hrh-layer"><div ref={frameRef} className="hrh-frame">
				{helixView(viewRef, groupRef, screwRef)}

				{count && (
					<div ref={countRef} className="hrh-count"><span className="hrh-fade" style={{ display: 'block' }}>{count}</span></div>
				)}

				<div ref={gridRef} className="hrh-grid">
					{gridTitle && <h2 ref={gridTitleRef} className="hrh-gridtitle">{gridTitle}</h2>}
					{tiles.map((pr, i) => {
						const inner = (
							<>
								{pr.state === 'locked' ? (
									<div className="hrh-card-img hrh-card-img--locked">
										<img className="hrh-dots hrh-dots-sm" src={pr.src} alt="" width={960} height={640} loading="lazy" draggable={false} />
										<img className="hrh-dots hrh-dots-lg" src={pr.src} alt="" width={960} height={640} loading="lazy" draggable={false} />
										<canvas className="hrh-dotfx" aria-hidden="true" />
										<span className="hrh-lock" aria-hidden="true">
											<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path className="hrh-shackle" d="M8 11V8a4 4 0 0 1 8 0v3" /><path className="hrh-shackle-open" d="M8 11V8a4 4 0 0 1 7.7-1.5" /></svg>
										</span>
									</div>
								) : pr.state === 'soon' ? (
									<div className="hrh-card-img hrh-card-img--soon">
										<img src={pr.src} alt="" width={960} height={640} loading="lazy" draggable={false} />
										<div className="hrh-tape" aria-hidden="true">
											<div className="hrh-tape-run">{Array.from({ length: 8 }, (_, k) => <span key={k}>{pr.tapeText ?? 'Coming soon'}</span>)}</div>
										</div>
									</div>
								) : (
									<div className="hrh-card-img"><img src={pr.src} alt="" width={960} height={640} loading="lazy" draggable={false} /></div>
								)}
								<div className="hrh-cap" style={{ opacity: 0 }}>
									<span>{pr.title}</span>
									<span>{pr.note ?? i + 1 + '/' + tiles.length}</span>
								</div>
							</>
						);
						return pr.href ? (
							<a key={i} className="hrh-card" href={pr.href} tabIndex={-1}>{inner}</a>
						) : (
							<div key={i} className="hrh-card" aria-label={pr.title + (pr.note ? ', ' + pr.note : '')}>{inner}</div>
						);
					})}
				</div>

				<div ref={footRef} className="hrh-foot">
					{bio && <p className="hrh-bio hrh-fade">{bio}</p>}
					<div className="hrh-end hrh-fade">
						<span className="hrh-hint">{scrollHint}</span>
						{(cta || cta2) && (
							<div className="hrh-ctas">
								{cta2 && <a className="hrh-cta hrh-cta--ghost" href={cta2.href} download={cta2.download}>{cta2.label}</a>}
								{cta && <a className="hrh-cta" href={cta.href}>{cta.label}</a>}
							</div>
						)}
					</div>
				</div>
				</div></div>
			</div>
		</section>
	);
}
