// About section: the record behind the portrait, tracks played by Spotify's players (never shown), rows that turn over,
// statements that open, the shelf (shelf.ts) and the photo strip. Called once from site.ts, with or without motion.
// Every move is a GSAP tween of a transform, opacity or height.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initBike, initFamily, initRig, initShelf } from './shelf';

// Spotify's iFrame API (developer.spotify.com/documentation/embeds/references/iframe-api), the part used here
type Playback = { data: { playingURI?: string; isPaused: boolean; isBuffering: boolean; position: number; duration: number } };
type Controller = { play(): void; pause(): void; resume(): void; addListener(event: string, fn: (e: Playback) => void): void };
type SpotifyApi = { createController(el: Element, options: Record<string, unknown>, ready: (c: Controller) => void): void };
declare global { interface Window { onSpotifyIframeApiReady?: (api: SpotifyApi) => void } }

const API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';
const URI = 'spotify:track:';
// The big record, in % of its own width from where it rests: fully behind the portrait, and out while its track
// plays. Out is as far as the page has room (a little past the column's edge), so about half of its label, the
// track's cover, shows next to the portrait.
const HIDE = -36;
const OUT = 14;
// Asked to play and still silent after WAIT ms: the strip asks for one more tap. While the player says it is
// loading or starting, the strip waits on, up to PATIENCE ms in all.
const WAIT = 2800;
const PATIENCE = 9000;

// what the pill at a control says: nothing, "Loading", "Tap again" (see look below) or "Playing"
type Mode = 'off' | 'load' | 'ask' | 'on';
type Track = {
	id: string; dock: string; big: boolean; ctl: HTMLAnchorElement; pill: HTMLElement | null; word: HTMLElement | null; mode: Mode;
	spin: gsap.core.Tween | null; eq: gsap.core.Tween | null; on: boolean;
	// its own Spotify player: on its way, there, or given up on
	made: Promise<void> | null; c: Controller | null; dead: boolean;
	// tapped before its player was there; stopped midway by the visitor (the next tap goes on from there)
	wanted: boolean; held: boolean;
	// where it was at the player's last report (ms), its length, when that report came, whether it runs, whether it played to its end
	ms: number; len: number; at: number; live: boolean; ended: boolean;
	// asked to play and not heard yet: since when, whether the player still says it is at it, how often that ended
	// in silence, the timer for it; and when the sound came and when one more tap was asked for
	asked: boolean; since: number; trying: boolean; hurried: boolean; tries: number; watch: number; onAt: number; askAt: number;
};
// the strip under a block: state, time, bar, link to the track, the note under it; and the track it shows
type Dock = {
	el: HTMLElement; note: HTMLElement | null; noteText: string;
	np: HTMLElement | null; state: HTMLElement | null; pos: HTMLElement | null; dur: HTMLElement | null; fill: HTMLElement | null; link: HTMLAnchorElement | null;
	track: Track | null; open: boolean;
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

	/* when I'm not designing: the two shelves (their height follows the width of their column), and under them
	   Musa's wife and daughter, the bike and the sim rig */
	const fam = $('[data-fam]'), bike = $('[data-bike]'), rig = $('[data-rig]');
	$$('[data-shelf]').forEach((shelf) => initShelf(shelf, motion, settle));
	if (fam) initFamily(fam, motion);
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
		return {
			id: a.dataset.track ?? '', dock: a.dataset.dock ?? '', big: !!fav, ctl: a, pill, word: pill ? $('[data-playing-word]', pill) : null, mode: 'off', spin, eq, on: false,
			made: null, c: null, dead: false, wanted: false, held: false, ms: 0, len: 0, at: 0, live: false, ended: false,
			asked: false, since: 0, trying: false, hurried: false, tries: 0, watch: 0, onAt: 0, askAt: 0,
		};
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

	/* Spotify's own players make the sound and are never shown (Musa's pick of 8 Dec 2026, the way his earlier
	   portfolio played its track). There is one per track, made well before the section scrolls into view:
	   Safari only starts a track from a tap when its player is already there with the track in it, so this is
	   what makes one tap enough. A strip opens under the block whose track plays and shows how far along it is.
	   Records and strip follow what the players report. */
	const docks = new Map<string, Dock>();
	$$('[data-dock-el]').forEach((el) => {
		const note = $('[data-dock-note]', el);
		docks.set(el.dataset.dockEl ?? '', {
			el, note, noteText: note?.textContent ?? '', np: $('[data-np]', el), state: $('[data-np-state]', el),
			pos: $('[data-np-pos]', el), dur: $('[data-np-dur]', el), fill: $('[data-np-fill]', el), link: $<HTMLAnchorElement>('[data-np-link]', el),
			track: null, open: false,
		});
	});
	// the strip of a track, while that strip is open and shows this track
	const dockOf = (t: Track) => { const d = docks.get(t.dock); return d && d.open && d.track === t ? d : null; };
	const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
	const say = (d: Dock, text: string, ask = false) => {
		if (d.state && d.state.textContent !== text) d.state.textContent = text;
		d.np?.toggleAttribute('data-ask', ask);
	};
	const note = (d: Dock, text = d.noteText) => { if (d.note && d.note.textContent !== text) d.note.textContent = text; };
	// A player reports about once a second; between two reports the strip counts on by itself.
	const paint = (d: Dock) => {
		const t = d.track;
		const now = !t ? 0 : t.live ? Math.min(t.len, t.ms + performance.now() - t.at) : t.ms;
		if (d.fill) d.fill.style.transform = `scaleX(${t && t.len ? now / t.len : 0})`;
		const text = clock(now);
		if (d.pos && d.pos.textContent !== text) d.pos.textContent = text;
	};
	gsap.ticker.add(() => docks.forEach((d) => { if (d.open && d.track?.live) paint(d); }));
	const quiet = (t: Track) => { t.live = false; t.asked = false; t.wanted = false; clearTimeout(t.watch); };
	// asked and not heard yet: the pill at the control says what the strip says
	const waiting = (t: Track, d: Dock): Mode => (!t.asked ? 'off' : d.np?.hasAttribute('data-ask') ? 'ask' : 'load');
	const show = (d: Dock, open: boolean) => { if (d.open !== open) { d.open = open; fold(d.el, open); } };

	let api: Promise<SpotifyApi> | null = null;
	let failed = false;
	const loadApi = () => (api ??= new Promise<SpotifyApi>((resolve, reject) => {
		window.onSpotifyIframeApiReady = resolve;
		const s = document.createElement('script');
		s.src = API_SRC; s.async = true; s.onerror = () => reject(new Error('Spotify did not load'));
		document.head.append(s);
		window.setTimeout(() => reject(new Error('Spotify took too long')), 10000);
	}));
	// Blocked or offline: the controls go back to being plain links to Spotify, and an open strip says so.
	const fail = () => {
		if (failed) return;
		failed = true;
		tracks.forEach((x) => { quiet(x); setOn(x, false); x.ctl.removeAttribute('role'); x.ctl.removeAttribute('aria-pressed'); });
		docks.forEach((d) => {
			d.np?.setAttribute('hidden', ''); d.link?.setAttribute('hidden', '');
			if (d.note && d.track) {
				const a = document.createElement('a');
				a.href = d.track.ctl.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open the track in Spotify';
				d.note.replaceChildren("Spotify's player did not load here. ", a, '.');
			}
			if (d.open) fold(d.el, true); // the dock is shorter now
		});
	};

	// The players live in one box on the body, out of sight (styles/about.css). Spotify's script puts a frame
	// in place of the element it is given.
	let box: HTMLElement | null = null;
	const make = (t: Track) => (t.made ??= loadApi().then((spotify) => new Promise<void>((done) => {
		if (!box) {
			box = document.createElement('div');
			box.className = 'about-players'; box.inert = true; box.setAttribute('aria-hidden', 'true');
			document.body.append(box);
		}
		const late = window.setTimeout(() => { t.dead = true; if (t.wanted) fail(); done(); }, 15000); // its script came, the player never did
		spotify.createController(box.appendChild(document.createElement('div')), { uri: URI + t.id, width: '100%', height: 152, theme: 'dark' }, (c) => {
			c.addListener('ready', () => {
				if (t.c) return;
				clearTimeout(late);
				t.c = c; t.dead = false;
				// tapped before its player was there: it starts now. A browser that wants the tap itself stays
				// silent here, and the strip asks for one more tap (look).
				if (t.wanted && dockOf(t)) { t.wanted = false; c.play(); expect(t); }
				done();
			});
			c.addListener('playback_update', (e) => report(t, e));
		});
	})));
	// One after the other, the favourite first: five players at once is a lot to load. A track that is tapped
	// before its turn is made at once.
	let warmed = false;
	const warm = (first?: Track) => {
		if (failed) return;
		if (first) make(first).catch(fail);
		if (warmed) return;
		warmed = true;
		void (async () => { try { for (const t of tracks) await make(t); } catch { fail(); } })();
	};

	// Asked to play: sound should follow within a moment. If it does not, the strip and the pill ask for one
	// more tap (a track tapped before its player was there starts on the next tap, also in Safari). Silent
	// again: the strip says so and points to the link. Spotify's own player is never brought out.
	const look = (t: Track) => {
		const d = dockOf(t);
		if (!d || !t.asked || t.on) return;
		if (t.trying && performance.now() - t.since < PATIENCE) { t.watch = window.setTimeout(() => look(t), 700); return; }
		t.tries += 1;
		if (t.tries > 1) {
			t.asked = false;
			say(d, 'No sound here');
			note(d, 'This browser kept the sound back. Listen on Spotify opens the track there.');
			mark(t, 'off');
			return;
		}
		t.askAt = performance.now();
		say(d, 'Tap once more to start', true);
		mark(t, 'ask'); // also where the finger is: on a phone the strip can be below the screen's edge
		if (motion) gsap.fromTo([d.state, t.pill].filter(Boolean), { autoAlpha: 0.3 }, { autoAlpha: 1, duration: 0.5, ease: 'power1.out', repeat: 2 });
	};
	const expect = (t: Track) => {
		t.asked = true; t.since = performance.now(); t.trying = true; t.hurried = false;
		clearTimeout(t.watch);
		t.watch = window.setTimeout(() => look(t), WAIT);
	};
	const report = (t: Track, e: Playback) => {
		const { isPaused, isBuffering, position, duration } = e.data;
		// at the end of a track, or of the preview, a player stays "not paused" at the full length and goes quiet;
		// "not paused" at zero is not sound yet (Safari reports that for a moment before it starts, or stays there)
		const ended = duration > 0 && position >= duration - 250;
		const on = !isPaused && !ended && position > 0;
		const d = dockOf(t);
		if (!d) { // not the chosen track: it has to be silent (a start that came after another track was picked)
			if (on) t.c?.pause();
			return;
		}
		t.ended = ended;
		t.len = duration; t.ms = ended ? 0 : position; t.at = performance.now(); t.live = on && !isBuffering;
		if (d.dur) d.dur.textContent = clock(duration);
		paint(d);
		if (on) {
			if (!t.on) t.onAt = t.at;
			t.asked = false; t.tries = 0; clearTimeout(t.watch);
			note(d);
		} else if (t.asked) {
			t.trying = !isPaused || isBuffering;
			// loaded, paused and not even trying: no need to sit out the whole wait
			if (!t.trying && duration > 0 && !t.hurried) { t.hurried = true; clearTimeout(t.watch); t.watch = window.setTimeout(() => look(t), 600); }
		}
		if (on) say(d, 'Now playing');
		else if (!t.asked && d.state?.textContent !== 'No sound here') say(d, ended ? (duration < 31000 ? 'End of the preview' : 'Played to the end') : 'Paused');
		setOn(t, on, on ? 'on' : waiting(t, d));
	};
	const play = (t: Track) => {
		const d = docks.get(t.dock);
		if (!d || failed) return;
		// one track at a time: the others stop, and start from the top the next time
		tracks.forEach((o) => { if (o !== t) { if (o.c && (o.on || o.asked)) o.c.pause(); quiet(o); o.held = false; setOn(o, false); } });
		docks.forEach((o) => { if (o !== d) show(o, false); });
		show(d, true);
		if (d.track !== t) { // the strip turns to this track
			d.track = t;
			t.ms = 0; t.ended = false; t.tries = 0;
			if (d.link) d.link.href = t.ctl.href;
			if (d.dur) d.dur.textContent = clock(t.len);
		}
		if (t.on) { // playing: stop it here (unless this tap answers "tap once more" just as the sound came)
			if (t.askAt && t.onAt - t.askAt < 6000 && performance.now() - t.onAt < 900) return;
			t.held = true; quiet(t); t.c?.pause();
			return;
		}
		say(d, 'Loading'); note(d); mark(t, 'load');
		if (t.dead) { fail(); return; }
		if (!t.c) { t.wanted = true; t.asked = true; paint(d); warm(t); return; } // its player is still on its way
		if (t.held && !t.ended) t.c.resume(); else { t.ms = 0; t.c.play(); }
		t.held = false;
		paint(d);
		expect(t);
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
	// the players are made five screens before the section comes up (they take a few seconds, longer on a phone
	// network), or when a link to the section is pressed
	if (tracks.length) {
		ScrollTrigger.create({ trigger: sec, start: 'top 600%', once: true, onEnter: () => warm() });
		document.querySelectorAll<HTMLAnchorElement>('a[href$="#about"]').forEach((a) => a.addEventListener('pointerdown', () => warm(), { once: true }));
	}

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
