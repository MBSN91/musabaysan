// About section: the record behind the portrait, tracks played by Spotify's own player, rows that turn over,
// statements that open, the shelf (shelf.ts) and the photo strip. Called once from site.ts, with or without motion.
// Every move is a GSAP tween of a transform, opacity or height.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initBike, initRig, initShelf } from './shelf';

// Spotify's iFrame API (developer.spotify.com/documentation/embeds/references/iframe-api), the part used here
type Playback = { data: { playingURI?: string; isPaused: boolean; isBuffering: boolean; position: number; duration: number } };
type Controller = { play(): void; pause(): void; togglePlay(): void; loadUri(uri: string): void; addListener(event: string, fn: (e: Playback) => void): void };
type SpotifyApi = { createController(el: Element, options: Record<string, unknown>, ready: (c: Controller) => void): void };
declare global { interface Window { onSpotifyIframeApiReady?: (api: SpotifyApi) => void } }

const API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';
const URI = 'spotify:track:';
// The big record, in % of its own width from where it rests: fully behind the portrait, and out while its track plays.
const HIDE = -36;
const OUT = 12;

type Track = { id: string; dock: string; big: boolean; ctl: HTMLAnchorElement; pill: HTMLElement | null; spin: gsap.core.Tween | null; eq: gsap.core.Tween | null; on: boolean };
type Dock = { el: HTMLElement; host: HTMLElement; note: HTMLElement | null; c: Controller | null; making: boolean; track: Track | null; loaded: string; open: boolean };

export function initAbout(motion: boolean) {
	const sec = document.querySelector<HTMLElement>('[data-about]');
	if (!sec) return;
	const $ = <T extends HTMLElement = HTMLElement>(s: string, el: ParentNode = sec) => el.querySelector<T>(s);
	const $$ = <T extends HTMLElement = HTMLElement>(s: string, el: ParentNode = sec) => [...el.querySelectorAll<T>(s)];
	const D = (d: number) => (motion ? d : 0);

	// A block that changes the page's height: what is measured below it (section bars, the footer) is measured again.
	let settleTimer = 0;
	const settle = () => { clearTimeout(settleTimer); settleTimer = window.setTimeout(() => ScrollTrigger.refresh(), 80); };
	const fold = (body: HTMLElement, open: boolean) => {
		if (open) body.style.visibility = 'visible';
		gsap.to(body, { height: open ? 'auto' : 0, duration: D(0.42), ease: 'power2.out', overwrite: true, onComplete: () => { if (!open) body.style.visibility = 'hidden'; settle(); } });
	};

	/* my path, what I believe: a line opens under its button */
	$$<HTMLButtonElement>('[data-fold]').forEach((btn) => {
		const body = document.getElementById(btn.getAttribute('aria-controls') ?? '');
		const mark = $('i', btn);
		if (!body) return;
		btn.addEventListener('click', () => {
			const open = btn.getAttribute('aria-expanded') !== 'true';
			btn.setAttribute('aria-expanded', String(open));
			fold(body, open);
			if (mark) gsap.to(mark, { rotation: open ? 45 : 0, duration: D(0.3), ease: 'power2.out' });
		});
	});

	/* when I'm not designing: the shelf (its height follows the width of its column), the bike and the sim rig */
	const shelf = $('[data-shelf]'), bike = $('[data-bike]'), rig = $('[data-rig]');
	if (shelf) initShelf(shelf, motion, settle);
	if (bike) initBike(bike, motion);
	if (rig) initRig(rig, motion);

	/* working with me: a row turns over to its answer */
	// The face that is turned away is hidden by hand at the halfway point. backface-visibility alone is not
	// enough: WebKit flattens the 3D inside a button and then paints every answer upside down over its row.
	$$<HTMLButtonElement>('[data-flip]').forEach((btn) => {
		const inner = $('[data-flip-in]', btn), front = $('[data-flip-front]', btn), back = $('[data-flip-back]', btn);
		if (!inner || !front || !back) return;
		const faces = () => {
			const turned = Math.abs(Number(gsap.getProperty(inner, 'rotationX'))) > 90;
			front.style.visibility = turned ? 'hidden' : 'visible';
			back.style.visibility = turned ? 'visible' : 'hidden';
		};
		btn.addEventListener('click', () => {
			const on = btn.getAttribute('aria-pressed') !== 'true';
			btn.setAttribute('aria-pressed', String(on));
			front.setAttribute('aria-hidden', String(on));
			back.setAttribute('aria-hidden', String(!on));
			gsap.to(inner, { rotationX: on ? 180 : 0, duration: D(0.6), ease: 'power3.inOut', overwrite: true, onUpdate: faces, onComplete: faces });
		});
	});

	/* records: one eases up to speed while its track plays and coasts to a stop; the big one also comes further out */
	const lp = $('[data-lp]');
	const lpIn = $('[data-lp-in]');
	let entered = !motion;
	const tracks: Track[] = $$<HTMLAnchorElement>('a[data-track]').map((a) => {
		const fav = a.closest<HTMLElement>('[data-fav]');
		const disc = $('[data-disc]', fav ? lp ?? a : a);
		const pill = $('[data-playing]', fav ?? a);
		const bars = pill ? $$('i', pill) : [];
		const spin = motion && disc ? gsap.to(disc, { rotation: '+=360', duration: 1.8, ease: 'none', repeat: -1, paused: true }) : null;
		spin?.timeScale(0);
		const eq = motion && bars.length ? gsap.to(bars, { scaleY: 1, duration: 0.32, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: 0.11, paused: true }) : null;
		return { id: a.dataset.track ?? '', dock: a.dataset.dock ?? '', big: !!fav, ctl: a, pill, spin, eq, on: false };
	});
	const setOn = (t: Track, on: boolean) => {
		if (t.on === on) return;
		t.on = on;
		if (t.ctl.hasAttribute('aria-pressed')) t.ctl.setAttribute('aria-pressed', String(on));
		if (t.pill) gsap.to(t.pill, { autoAlpha: on ? 1 : 0, duration: 0.25, overwrite: true });
		if (t.big && lpIn) { entered = true; gsap.to(lpIn, { xPercent: on ? OUT : 0, autoAlpha: 1, duration: D(0.7), ease: 'power3.out', overwrite: true }); }
		const spin = t.spin;
		if (!spin) return;
		if (on) { spin.play(); t.eq?.play(); gsap.to(spin, { timeScale: 1, duration: 0.8, ease: 'power2.out', overwrite: true }); }
		else { gsap.to(spin, { timeScale: 0, duration: 1.3, ease: 'power2.out', overwrite: true, onComplete: () => { spin.pause(); } }); t.eq?.pause(); }
	};

	/* Spotify's own player, under the block whose track plays. Its script loads on the first tap, not before:
	   a visitor who never plays a track gets nothing from Spotify. The records follow what the player reports. */
	const docks = new Map<string, Dock>();
	$$('[data-dock-el]').forEach((el) => {
		const host = $('[data-player]', el);
		if (host) docks.set(el.dataset.dockEl ?? '', { el, host, note: $('[data-dock-note]', el), c: null, making: false, track: null, loaded: '', open: false });
	});
	let api: Promise<SpotifyApi> | null = null;
	let failed = false;
	const loadApi = () => (api ??= new Promise<SpotifyApi>((resolve, reject) => {
		window.onSpotifyIframeApiReady = resolve;
		const s = document.createElement('script');
		s.src = API_SRC; s.async = true; s.onerror = () => reject(new Error('Spotify did not load'));
		document.head.append(s);
		window.setTimeout(() => reject(new Error('Spotify took too long')), 10000);
	}));
	const show = (d: Dock, open: boolean) => { if (d.open !== open) { d.open = open; fold(d.el, open); } };
	// Blocked or offline: the controls go back to being plain links to Spotify, and the dock says so.
	const fail = (d: Dock, t: Track) => {
		failed = true;
		tracks.forEach((x) => { setOn(x, false); x.ctl.removeAttribute('role'); x.ctl.removeAttribute('aria-pressed'); });
		d.host.parentElement?.setAttribute('hidden', '');
		if (d.note) {
			const a = document.createElement('a');
			a.href = t.ctl.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open the track in Spotify';
			d.note.replaceChildren("Spotify's player did not load here. ", a, '.');
		}
	};
	const play = (t: Track) => {
		const d = docks.get(t.dock);
		if (!d) return;
		const el = d.el;
		docks.forEach((o) => { if (o !== d) { o.c?.pause(); if (o.track) setOn(o.track, false); show(o, false); } }); // one track at a time
		show(d, true);
		if (d.track === t && d.c) { d.c.togglePlay(); return; }
		if (d.track) setOn(d.track, false);
		d.track = t;
		if (d.c) { d.loaded = t.id; d.c.loadUri(URI + t.id); d.c.play(); return; }
		if (d.making) return; // the player is on its way; it takes the latest pick when it is ready
		d.making = true;
		d.loaded = t.id;
		loadApi().then((spotify) => spotify.createController(d.host, { uri: URI + t.id, width: '100%', height: 152, theme: 'dark' }, (c) => {
			d.c = c;
			el.setAttribute('data-ready', ''); // the placeholder box steps back: the player brings its own rounded card
			c.addListener('ready', () => {
				if (d.track && d.loaded !== d.track.id) { d.loaded = d.track.id; c.loadUri(URI + d.track.id); }
				c.play(); // Safari may hold this until a tap inside the player; the record waits for the player either way
			});
			// while the player changes tracks it still reports the one before: that must not spin the new record
			c.addListener('playback_update', (e) => {
				if (!d.track) return;
				const uri = e.data.playingURI;
				setOn(d.track, d.open && !e.data.isPaused && (!uri || uri.endsWith(d.track.id)));
			});
		})).catch(() => fail(d, t));
	};
	tracks.forEach((t) => {
		t.ctl.setAttribute('role', 'button');
		t.ctl.setAttribute('aria-pressed', 'false');
		t.ctl.addEventListener('click', (e) => {
			if (failed || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a plain link to Spotify
			e.preventDefault();
			play(t);
		});
		t.ctl.addEventListener('keydown', (e) => { if (e.key === ' ' && !failed) { e.preventDefault(); play(t); } });
	});
	const favourite = tracks.find((t) => t.big);
	if (lp && favourite) lp.addEventListener('click', () => favourite.ctl.click());

	/* the record rolls out from behind the portrait, once, when the portrait has opened */
	const cover = $('[data-cover]'), sleeve = $('[data-sleeve]'), portrait = $('[data-portrait]');
	if (motion && lpIn && sleeve) {
		const plate = $('.record', lpIn);
		gsap.set(lpIn, { xPercent: HIDE, autoAlpha: 0 });
		ScrollTrigger.create({ trigger: sleeve, start: 'center 55%', once: true, onEnter: () => {
			if (entered) return;
			entered = true;
			gsap.set(lpIn, { autoAlpha: 1 });
			gsap.to(lpIn, { xPercent: 0, duration: 1.2, ease: 'power3.out' });
			if (plate) gsap.fromTo(plate, { rotation: -140 }, { rotation: 0, duration: 1.2, ease: 'power3.out' });
		} });
	}
	/* The portrait's shadow on the record is cast by a box the size of the open portrait (styles/about.css), so it
	   may only show while the portrait is fully open. site.ts opens the portrait's clip over this same stretch of
	   scroll, and closes it again on the way back up: the shadow follows the last few percent of it, both ways.
	   (Switched on once and left on, the box showed as an empty card behind the half-open portrait.) */
	if (cover && lpIn) {
		const shade = (self: { progress: number }) => cover.style.setProperty('--shade', String(gsap.utils.clamp(0, 1, (self.progress - 0.94) / 0.06)));
		if (motion && portrait) ScrollTrigger.create({ trigger: portrait, start: 'top bottom', end: 'center center', onUpdate: shade, onRefresh: shade });
		else cover.style.setProperty('--shade', '1');
	}

	/* when I'm not designing: the rows drift and hold still under a pointer or a finger */
	if (motion) $$('[data-mq]').forEach((strip) => {
		const drifts = $$('[data-mq-row]', strip).map((row) => {
			const left = row.dataset.dir !== '1';
			return gsap.fromTo(row, { xPercent: left ? 0 : -50 }, { xPercent: left ? -50 : 0, duration: 46, ease: 'none', repeat: -1 });
		});
		const pace = (v: number) => drifts.forEach((tw) => gsap.to(tw, { timeScale: v, duration: 0.5, ease: 'power2.out', overwrite: true }));
		strip.addEventListener('pointerenter', () => pace(0));
		strip.addEventListener('pointerleave', () => pace(1));
	});
}
