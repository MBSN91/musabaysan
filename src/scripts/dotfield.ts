// Interactive halftone (locked cases, concept L2): a canvas over a dot grid lights the dots near the pointer
// in the accent colour and lets them fade, after Devsloka UI's Profile Card pixel field, but round dots on the
// halftone pitch. A tap or a typed letter sends a ring out through the dots. The canvas draws only the effect;
// the resting dots stay CSS, so nothing changes without script, and reduced motion gets no canvas at all.

export type DotFieldOptions = {
	/** grid pitch in px; must match the CSS dots underneath (mask-size / background-size) */
	pitch?: number;
	/** largest dot radius a fully lit cell reaches */
	maxR?: number;
	/** pointer radius in px */
	reach?: number;
	/** how long a lit dot takes to fade, ms */
	life?: number;
	/** 0..1 weight per point, e.g. to keep the effect off text on the left */
	weight?: (x: number, y: number, w: number, h: number) => number;
	/** element that receives pointer events (defaults to the canvas's parent) */
	host?: HTMLElement;
	/** dark ring under each lit dot, so the accent still reads over light halftone (the case covers are white) */
	halo?: string;
};

export type DotField = {
	ripple: (x: number, y: number, strength?: number) => void;
	rippleFrom: (el: Element, strength?: number) => void;
	destroy: () => void;
};

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function dotField(canvas: HTMLCanvasElement, opts: DotFieldOptions = {}): DotField | null {
	const ctx = canvas.getContext('2d');
	const host = opts.host ?? canvas.parentElement;
	if (!ctx || !host || reducedMotion()) return null;
	const pitch = opts.pitch ?? 7;
	const maxR = opts.maxR ?? pitch * 0.46;
	const reach = opts.reach ?? 30;
	const life = opts.life ?? 750;
	const weight = opts.weight ?? (() => 1);
	const halo = opts.halo;

	let w = 0, h = 0, cols = 0, rows = 0, colour = '#2F6BFF';
	let lit = new Map<number, { t: number; k: number }>(); // cell -> lit at, strength
	const rings: { x: number; y: number; t: number; k: number }[] = [];
	let last: { x: number; y: number } | null = null;
	let raf = 0, visible = true;

	const resize = () => {
		const dpr = Math.min(2, devicePixelRatio || 1);
		w = canvas.clientWidth; h = canvas.clientHeight;
		canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		cols = Math.ceil(w / pitch); rows = Math.ceil(h / pitch);
		colour = getComputedStyle(canvas).color || colour;
		lit = new Map();
		kick();
	};

	const light = (c: number, r: number, now: number, k: number) => {
		if (c < 0 || r < 0 || c >= cols || r >= rows) return;
		const key = r * cols + c;
		const old = lit.get(key);
		if (!old || k >= old.k * (1 - (now - old.t) / life)) lit.set(key, { t: now, k });
	};

	const paint = (x: number, y: number, now: number) => {
		const c0 = Math.floor((x - reach) / pitch), c1 = Math.ceil((x + reach) / pitch);
		const r0 = Math.floor((y - reach) / pitch), r1 = Math.ceil((y + reach) / pitch);
		for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
			const d = Math.hypot(c * pitch + pitch / 2 - x, r * pitch + pitch / 2 - y);
			if (d <= reach) light(c, r, now, 1 - (d / reach) * 0.65);
		}
	};

	const draw = (now: number) => {
		ctx.clearRect(0, 0, w, h);
		// rings: a band of cells around a growing radius
		for (let i = rings.length - 1; i >= 0; i--) {
			const g = rings[i];
			const age = (now - g.t) / 900;
			if (age >= 1) { rings.splice(i, 1); continue; }
			const R = age * Math.max(w, h) * 0.9, band = pitch * 2.2;
			const c0 = Math.max(0, Math.floor((g.x - R - band) / pitch)), c1 = Math.min(cols - 1, Math.ceil((g.x + R + band) / pitch));
			const r0 = Math.max(0, Math.floor((g.y - R - band) / pitch)), r1 = Math.min(rows - 1, Math.ceil((g.y + R + band) / pitch));
			for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
				const d = Math.abs(Math.hypot(c * pitch + pitch / 2 - g.x, r * pitch + pitch / 2 - g.y) - R);
				if (d < band) light(c, r, now, g.k * (1 - age) * (1 - d / band));
			}
		}
		const cells: [number, number, number][] = [];
		for (const [key, v] of lit) {
			const f = 1 - (now - v.t) / life;
			if (f <= 0) { lit.delete(key); continue; }
			const c = key % cols, r = (key - c) / cols;
			const x = c * pitch + pitch / 2, y = r * pitch + pitch / 2;
			const e = f * f * v.k * weight(x, y, w, h);
			if (e < 0.02) continue;
			cells.push([x, y, e]);
		}
		const dot = (x: number, y: number, r: number) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); };
		if (halo) {
			ctx.fillStyle = halo;
			ctx.beginPath();
			for (const [x, y, e] of cells) dot(x, y, 1.4 + (maxR + 0.4) * e);
			ctx.fill();
		}
		ctx.fillStyle = colour;
		for (const [x, y, e] of cells) {
			ctx.globalAlpha = Math.min(1, 0.25 + e);
			ctx.beginPath();
			dot(x, y, 0.6 + (maxR - 0.6) * e);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	};

	// the loop only runs while something is lit, so a resting card costs nothing
	const loop = (now: number) => {
		draw(now);
		raf = lit.size || rings.length ? requestAnimationFrame(loop) : 0;
	};
	function kick() { if (!raf && visible) raf = requestAnimationFrame(loop); }

	const local = (e: PointerEvent) => {
		const b = canvas.getBoundingClientRect();
		// the canvas may be scaled by a transform (helix grid): map client px to canvas px
		return { x: ((e.clientX - b.left) / b.width) * w, y: ((e.clientY - b.top) / b.height) * h };
	};
	const onMove = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
		const p = local(e), now = performance.now(), from = last ?? p;
		const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (pitch / 2)));
		for (let i = 1; i <= steps; i++) paint(from.x + ((p.x - from.x) * i) / steps, from.y + ((p.y - from.y) * i) / steps, now);
		last = p; kick();
	};
	const onLeave = () => { last = null; };
	const onDown = (e: PointerEvent) => { const p = local(e); ripple(p.x, p.y, 0.9); };

	function ripple(x: number, y: number, k = 1) { rings.push({ x, y, t: performance.now(), k }); kick(); }
	const rippleFrom = (el: Element, k = 0.7) => {
		const a = el.getBoundingClientRect(), b = canvas.getBoundingClientRect();
		const sx = w / (b.width || 1), sy = h / (b.height || 1);
		ripple((a.right - b.left - 24) * sx, (a.top + a.height / 2 - b.top) * sy, k);
	};

	const ro = new ResizeObserver(resize);
	ro.observe(canvas);
	const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (!visible) { cancelAnimationFrame(raf); raf = 0; } else kick(); });
	io.observe(canvas);
	host.addEventListener('pointermove', onMove);
	host.addEventListener('pointerleave', onLeave);
	host.addEventListener('pointerdown', onDown);

	return {
		ripple, rippleFrom,
		destroy() {
			cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
			host.removeEventListener('pointermove', onMove);
			host.removeEventListener('pointerleave', onLeave);
			host.removeEventListener('pointerdown', onDown);
		},
	};
}
