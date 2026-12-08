// About section: the record behind the portrait, tracks played by Spotify's player behind our own strip, rows that turn over,
// statements that open, the shelf (shelf.ts) and the photo strip. Called once from site.ts, with or without motion.
// Every move is a GSAP tween of a transform, opacity or height.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initBike, initRig, initShelf } from './shelf';

// Spotify's iFrame API (developer.spotify.com/documentation/embeds/references/iframe-api), the part used here
type Playback = { data: { playingURI?: string; isPaused: boolean; isBuffering: boolean; position: number; duration: number } };
type Controller = { play(): void; pause(): void; resume(): void; loadUri(uri: string): void; addListener(event: string, fn: (e: Playback) => void): void };
type SpotifyApi = { createController(el: Element, options: Record<string, unknown>, ready: (c: Controller) => void): void };
declare global { interface Window { onSpotifyIframeApiReady?: (api: SpotifyApi) => void } }

const API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';
const URI = 'spotify:track:';
// The big record, in % of its own width from where it rests: fully behind the portrait, and out while its track plays.
const HIDE = -36;
const OUT = 12;
// Asked to play and still silent after WAIT ms: the strip asks for one more tap. While the player says it is
// loading or starting, the strip waits on, up to PATIENCE ms in all.
const WAIT = 2800;
const PATIENCE = 9000;

// what the pill at a control says: nothing, "Loading", "Tap again" (see look below) or "Playing"
type Mode = 'off' | 'load' | 'ask' | 'on';
type Track = { id: string; dock: string; big: boolean; ctl: HTMLAnchorElement; pill: HTMLElement | null; word: HTMLElement | null; mode: Mode; spin: gsap.core.Tween | null; eq: gsap.core.Tween | null; on: boolean };
type Dock = {
	el: HTMLElement; host: HTMLElement; frame: HTMLElement | null; note: HTMLElement | null;
	// the strip: cover, state, title, artist, time, bar, link to the track
	np: HTMLElement | null; art: HTMLImageElement | null; state: HTMLElement | null; title: HTMLElement | null; artist: HTMLElement | null;
	pos: HTMLElement | null; dur: HTMLElement | null; fill: HTMLElement | null; link: HTMLAnchorElement | null;
	c: Controller | null; making: boolean; ready: boolean; track: Track | null; loaded: string; open: boolean;
	// where the track was at the player's last report (ms), its length, when that report came, and whether it runs
	ms: number; len: number; at: number; live: boolean; ended: boolean;
	// asked to play and not heard yet (since when, and whether the player still says it is at it), how often that
	// ended in silence, the timer for it, and Spotify's player shown instead of the strip
	asked: boolean; since: number; trying: boolean; hurried: boolean; tries: number; watch: number; theirs: boolean;
};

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
		return { id: a.dataset.track ?? '', dock: a.dataset.dock ?? '', big: !!fav, ctl: a, pill, word: pill ? $('[data-playing-word]', pill) : null, mode: 'off', spin, eq, on: false };
	});
	const WORDS = { load: 'Loading', ask: 'Tap again', on: 'Playing' };
	const mark = (t: Track, mode: Mode) => {
		if (!t.pill || t.mode === mode) return;
		t.mode = mode;
		if (mode !== 'off') { t.pill.dataset.mode = mode; if (t.word) t.word.textContent = WORDS[mode]; }
		gsap.to(t.pill, { autoAlpha: mode === 'off' ? 0 : 1, duration: 0.25, overwrite: true });
	};
	const setOn = (t: Track, on: boolean, mode: Mode = on ? 'on' : 'off') => {
		mark(t, mode);
		if (t.on === on) return;
		t.on = on;
		if (t.ctl.hasAttribute('aria-pressed')) t.ctl.setAttribute('aria-pressed', String(on));
		if (t.big && lpIn) { entered = true; gsap.to(lpIn, { xPercent: on ? OUT : 0, autoAlpha: 1, duration: D(0.7), ease: 'power3.out', overwrite: true }); }
		const spin = t.spin;
		if (!spin) return;
		if (on) { spin.play(); t.eq?.play(); gsap.to(spin, { timeScale: 1, duration: 0.8, ease: 'power2.out', overwrite: true }); }
		else { gsap.to(spin, { timeScale: 0, duration: 1.3, ease: 'power2.out', overwrite: true, onComplete: () => { spin.pause(); } }); t.eq?.pause(); }
	};

	/* Spotify's own player makes the sound. It sits out of sight behind our strip (the cover, the track, how far
	   along), which opens under the block whose track plays. Its script loads on the first tap, not before: a
	   visitor who never plays a track gets nothing from Spotify. Records and strip follow what the player reports. */
	const docks = new Map<string, Dock>();
	$$('[data-dock-el]').forEach((el) => {
		const host = $('[data-player]', el);
		if (!host) return;
		docks.set(el.dataset.dockEl ?? '', {
			el, host, frame: $('[data-frame]', el), note: $('[data-dock-note]', el),
			np: $('[data-np]', el), art: $<HTMLImageElement>('[data-np-art]', el), state: $('[data-np-state]', el), title: $('[data-np-title]', el), artist: $('[data-np-artist]', el),
			pos: $('[data-np-pos]', el), dur: $('[data-np-dur]', el), fill: $('[data-np-fill]', el), link: $<HTMLAnchorElement>('[data-np-link]', el),
			c: null, making: false, ready: false, track: null, loaded: '', open: false,
			ms: 0, len: 0, at: 0, live: false, ended: false, asked: false, since: 0, trying: false, hurried: false, tries: 0, watch: 0, theirs: false,
		});
	});
	const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
	const say = (d: Dock, text: string, ask = false) => {
		if (d.state && d.state.textContent !== text) d.state.textContent = text;
		d.np?.toggleAttribute('data-ask', ask);
	};
	// The player reports about once a second; between two reports the strip counts on by itself.
	const paint = (d: Dock) => {
		const now = d.live ? Math.min(d.len, d.ms + performance.now() - d.at) : d.ms;
		if (d.fill) d.fill.style.transform = `scaleX(${d.len ? now / d.len : 0})`;
		const text = clock(now);
		if (d.pos && d.pos.textContent !== text) d.pos.textContent = text;
	};
	gsap.ticker.add(() => docks.forEach((d) => { if (d.live) paint(d); }));
	const quiet = (d: Dock) => { d.live = false; d.asked = false; clearTimeout(d.watch); };
	// asked and not heard yet: the pill at the control says what the strip says
	const waiting = (d: Dock): Mode => (!d.asked ? 'off' : d.np?.hasAttribute('data-ask') ? 'ask' : 'load');
	// the strip takes the cover, title and artist of the control that was tapped
	const dress = (d: Dock, t: Track) => {
		const { title = '', artist = '', art = '' } = t.ctl.dataset;
		if (d.title) d.title.textContent = title;
		if (d.artist) d.artist.textContent = artist;
		if (d.link) d.link.href = t.ctl.href;
		if (d.art) { d.art.hidden = !art; if (art && d.art.getAttribute('src') !== art) d.art.src = art; } // the cover before it stays until the new one has loaded
		quiet(d);
		d.ms = 0; d.len = 0; d.ended = false; d.tries = 0;
		paint(d);
		if (d.dur) d.dur.textContent = '0:00';
		say(d, 'Loading');
		d.asked = true; // from the tap on, also while the player itself is still on its way
		mark(t, 'load');
	};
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
		quiet(d);
		tracks.forEach((x) => { setOn(x, false); x.ctl.removeAttribute('role'); x.ctl.removeAttribute('aria-pressed'); });
		d.np?.setAttribute('hidden', ''); d.frame?.setAttribute('hidden', ''); d.link?.setAttribute('hidden', '');
		if (d.note) {
			const a = document.createElement('a');
			a.href = t.ctl.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open the track in Spotify';
			d.note.replaceChildren("Spotify's player did not load here. ", a, '.');
		}
		if (d.open) fold(d.el, true); // the dock is shorter now
	};
	// Twice asked and twice silent: the browser only starts sound from a tap inside Spotify's player, so that
	// player takes the strip's place. The records go on following what it reports.
	const theirs = (d: Dock) => {
		d.theirs = true;
		quiet(d);
		d.el.setAttribute('data-theirs', '');
		if (d.track) mark(d.track, 'off');
		d.frame?.removeAttribute('inert'); d.frame?.removeAttribute('aria-hidden');
		if (d.note) d.note.textContent = "This browser only starts sound from Spotify's own player. Press play there.";
		if (d.open) fold(d.el, true); // the dock is taller now
	};
	// Asked to play: sound should follow. Safari starts no sound from a tap whose track still had to load (the
	// tap that brings the player, and every tap on another track), but does from the next tap. So after a silent
	// moment the strip asks for one more tap; while the player says it is loading or starting, it waits on.
	const look = (d: Dock) => {
		if (!d.asked || !d.track || d.track.on) return;
		if (d.trying && performance.now() - d.since < PATIENCE) { d.watch = window.setTimeout(() => look(d), 700); return; }
		d.tries += 1;
		if (d.tries > 1) { theirs(d); return; }
		say(d, 'Tap once more to start', true);
		mark(d.track, 'ask'); // also where the finger is: on a phone the strip can be below the screen's edge
		if (motion) gsap.fromTo([d.state, d.track.pill].filter(Boolean), { autoAlpha: 0.3 }, { autoAlpha: 1, duration: 0.5, ease: 'power1.out', repeat: 2 });
	};
	const expect = (d: Dock) => {
		if (d.theirs) return;
		d.asked = true; d.since = performance.now(); d.trying = true; d.hurried = false;
		clearTimeout(d.watch);
		d.watch = window.setTimeout(() => look(d), WAIT);
	};
	const play = (t: Track) => {
		const d = docks.get(t.dock);
		if (!d) return;
		docks.forEach((o) => { if (o !== d) { o.c?.pause(); quiet(o); if (o.track) setOn(o.track, false); show(o, false); } }); // one track at a time
		show(d, true);
		if (d.track === t && d.c) { // the same track again: stop it, or go on (from the start when it had played to the end)
			if (t.on) { quiet(d); d.c.pause(); }
			else { if (d.ended || d.np?.hasAttribute('data-ask')) say(d, 'Loading'); if (d.ended) d.c.play(); else d.c.resume(); expect(d); mark(t, 'load'); }
			return;
		}
		if (d.track) setOn(d.track, false);
		d.track = t;
		dress(d, t);
		if (d.c) { d.loaded = t.id; d.c.loadUri(URI + t.id); d.c.play(); expect(d); return; }
		if (d.making) return; // the player is on its way; it takes the latest pick when it is ready
		d.making = true;
		d.loaded = t.id;
		window.setTimeout(() => { if (!d.ready && !failed) fail(d, d.track ?? t); }, 15000); // its script came, the player never did
		loadApi().then((spotify) => spotify.createController(d.host, { uri: URI + t.id, width: '100%', height: 152, theme: 'dark' }, (c) => {
			d.c = c;
			c.addListener('ready', () => {
				d.ready = true;
				if (d.track && d.loaded !== d.track.id) { d.loaded = d.track.id; c.loadUri(URI + d.track.id); }
				c.play();
				expect(d);
			});
			c.addListener('playback_update', (e) => {
				const now = d.track;
				if (!now) return;
				const { playingURI: uri, isPaused, isBuffering, position, duration } = e.data;
				// while the player changes tracks it still reports the one before: that must not spin the new record
				if (uri && !uri.endsWith(now.id)) { setOn(now, false, waiting(d)); return; }
				// at the end of a track, or of the preview, the player stays "not paused" at the full length and goes quiet
				d.ended = duration > 0 && position >= duration - 250;
				// "not paused" at zero is not sound yet: Safari reports that for a moment and then stays paused
				const on = d.open && !isPaused && !d.ended && position > 0;
				d.len = duration; d.ms = d.ended ? 0 : position; d.at = performance.now(); d.live = on && !isBuffering;
				if (d.dur) d.dur.textContent = clock(duration);
				paint(d);
				if (on) { d.asked = false; d.tries = 0; clearTimeout(d.watch); }
				else if (d.asked) {
					d.trying = !isPaused || isBuffering;
					// loaded, paused and not even trying: no need to sit out the whole wait
					if (!d.trying && duration > 0 && !d.hurried) { d.hurried = true; clearTimeout(d.watch); d.watch = window.setTimeout(() => look(d), 600); }
				}
				if (on || !d.asked) say(d, on ? 'Now playing' : d.ended ? (duration < 31000 ? 'End of the preview' : 'Played to the end') : 'Paused');
				setOn(now, on, on ? 'on' : waiting(d));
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
