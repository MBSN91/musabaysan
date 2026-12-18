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
// A record turns the way one does on a deck (Musa, 9 Dec 2026: "start slow and end slow like the playback of the
// vinyl does"). At speed it makes a turn in 1.8 s, which is 33 1/3 a minute. From a standstill it takes SPIN_UP s
// to get there, gently at first; when the sound stops it coasts for SPIN_DOWN s, losing most of its speed early
// and creeping the last bit. A change of mind midway goes on from the speed it has, in a share of that time.
const SPIN_UP = 2.4;
const SPIN_DOWN = 3.2;
// Asked to play and still silent after WAIT ms: the pill at the control asks for one more tap. While the player
// says it is loading or starting, the pill waits on, up to PATIENCE ms in all.
const WAIT = 2800;
const PATIENCE = 9000;

// what the pill at a control says: nothing, "Loading", "Tap again" (see look below), "Playing", or "Open in
// Spotify" once the control is a plain link again
type Mode = 'off' | 'load' | 'ask' | 'on' | 'out';
type Track = {
	id: string; big: boolean; ctl: HTMLAnchorElement; pill: HTMLElement | null; word: HTMLElement | null; mode: Mode;
	spin: gsap.core.Tween | null; eq: gsap.core.Tween | null; on: boolean;
	// whether its record is being driven: from the tap on (like a deck that is switched on), not only once the sound is there
	turning: boolean;
	// its own Spotify player: on its way, there, or given up on
	made: Promise<void> | null; c: Controller | null; dead: boolean;
	// tapped before its player was there; stopped midway by the visitor (the next tap goes on from there); played to its end
	wanted: boolean; held: boolean; ended: boolean;
	// asked to play and not heard yet: since when, whether the player still says it is at it, how often that ended
	// in silence, the timer for it, whether one more tap is being asked for; and when the sound came and when
	// that tap was asked for
	asked: boolean; since: number; trying: boolean; hurried: boolean; tries: number; watch: number; asking: boolean; onAt: number; askAt: number;
	// silent twice: its control is a plain link to Spotify again
	out: boolean;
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

	/* records: one winds up to speed from the tap on and coasts to a stop when its sound ends (turn below); the
	   big one also comes further out while its track plays */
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
			id: a.dataset.track ?? '', big: !!fav, ctl: a, pill, word: pill ? $('[data-playing-word]', pill) : null, mode: 'off', spin, eq, on: false, turning: false,
			made: null, c: null, dead: false, wanted: false, held: false, ended: false,
			asked: false, since: 0, trying: false, hurried: false, tries: 0, watch: 0, asking: false, onAt: 0, askAt: 0, out: false,
		};
	});
	const WORDS = { load: 'Loading', ask: 'Tap again', on: 'Playing', out: 'Open in Spotify' };
	// The deck: driven, a record winds up to its speed; let go, it coasts to a stop. The sound itself cannot wind
	// up or down with it: Spotify's player has no control for its speed.
	const turn = (t: Track, go: boolean) => {
		const spin = t.spin;
		if (!spin || t.turning === go) return;
		t.turning = go;
		const speed = spin.timeScale(); // 0 standing still .. 1 at speed
		if (go) { spin.play(); gsap.to(spin, { timeScale: 1, duration: Math.max(0.3, SPIN_UP * (1 - speed)), ease: 'power1.inOut', overwrite: true }); }
		else gsap.to(spin, { timeScale: 0, duration: Math.max(0.3, SPIN_DOWN * speed), ease: 'power1.out', overwrite: true, onComplete: () => { spin.pause(); } });
	};
	const mark = (t: Track, mode: Mode) => {
		if (t.mode === mode) return;
		t.mode = mode;
		// a record is driven while its track loads or plays: it starts at the tap, so it is about at speed when the
		// sound comes, and it coasts when the sound stops or when the pill has to ask for another tap
		turn(t, mode === 'load' || mode === 'on');
		if (!t.pill) return;
		if (mode !== 'off') { t.pill.dataset.mode = mode; if (t.word) t.word.textContent = WORDS[mode]; }
		gsap.to(t.pill, { autoAlpha: mode === 'off' ? 0 : 1, duration: 0.25, overwrite: true });
	};
	const setOn = (t: Track, on: boolean, mode: Mode = on ? 'on' : 'off') => {
		mark(t, mode);
		if (t.on === on) return;
		t.on = on;
		if (t.ctl.hasAttribute('aria-pressed')) t.ctl.setAttribute('aria-pressed', String(on));
		if (t.big && lpIn) { entered = true; gsap.to(lpIn, { xPercent: on ? OUT : 0, autoAlpha: 1, duration: D(0.7), ease: 'power3.out', overwrite: true }); }
		if (on) t.eq?.play(); else t.eq?.pause(); // the bars in the pill move only while there is sound
		// stats (components/Umami.astro): the track's public Spotify id, once per track and page load
		if (on && t.id) document.dispatchEvent(new CustomEvent('mb:track-play', { detail: t.id }));
	};

	/* Spotify's own players make the sound and are never shown (Musa's pick of 8 Dec 2026, the way his earlier
	   portfolio played its track). There is one per track, made well before the section scrolls into view:
	   Safari only starts a track from a tap when its player is already there with the track in it, so this is
	   what makes one tap enough. Nothing opens on the page while a track plays (Musa took the strip with the
	   time and the link to Spotify out again on 9 Dec 2026): the record turns, and the pill at its control says
	   what is going on. Records and pills follow what the players report; a line that only screen readers get
	   says the same in words. */
	let current: Track | null = null; // the track that was picked last: one at a time
	const status = $('[data-about-status]');
	const say = (text: string) => { if (status && status.textContent !== text) status.textContent = text; };
	const quiet = (t: Track) => { t.asked = false; t.asking = false; t.wanted = false; clearTimeout(t.watch); };
	// asked and not heard yet: what the pill at the control says meanwhile
	const waiting = (t: Track): Mode => (!t.asked ? 'off' : t.asking ? 'ask' : 'load');
	// A control goes back to what it is without scripts: a plain link to its track on Spotify. Its pill says so
	// when the visitor is waiting for this track, so the next tap is no surprise. A player that was asked and
	// never started is left alone (pausing it makes Spotify's frame throw "no list was loaded"); should its sound
	// still arrive, report stops it.
	const unhook = (t: Track, tell: boolean) => {
		quiet(t); if (t.on) t.c?.pause();
		setOn(t, false, tell || t.out ? 'out' : 'off');
		t.ctl.removeAttribute('role'); t.ctl.removeAttribute('aria-pressed');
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
	// Blocked or offline: the controls go back to being plain links to Spotify.
	const fail = () => {
		if (failed) return;
		failed = true;
		const waited = current && (current.asked || current.wanted) ? current : null;
		tracks.forEach((x) => unhook(x, x === waited));
		if (waited) say("Spotify's player did not load here. The track opens in Spotify.");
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
				// silent here, and the pill asks for one more tap (look).
				if (t.wanted && current === t) { t.wanted = false; c.play(); expect(t); }
				done();
			});
			c.addListener('playback_update', (e) => report(t, e));
		});
	})));
	// One after the other, the favourite first: all of them at once (eight since 9 Dec 2026) is a lot to load. A track that is tapped
	// before its turn is made at once.
	let warmed = false;
	const warm = (first?: Track) => {
		if (failed) return;
		if (first) make(first).catch(fail);
		if (warmed) return;
		warmed = true;
		void (async () => { try { for (const t of tracks) await make(t); } catch { fail(); } })();
	};

	// Asked to play: sound should follow within a moment. If it does not, the pill at the control asks for one
	// more tap (a track tapped before its player was there starts on the next tap, also in Safari). Silent
	// again: the control is a plain link to the track again and its pill says "Open in Spotify". Spotify's own
	// player is never brought out.
	const look = (t: Track) => {
		if (current !== t || !t.asked || t.on) return;
		if (t.trying && performance.now() - t.since < PATIENCE) { t.watch = window.setTimeout(() => look(t), 700); return; }
		t.tries += 1;
		if (t.tries > 1) {
			t.out = true;
			unhook(t, true);
			say('No sound here. The track opens in Spotify.');
			return;
		}
		t.askAt = performance.now(); t.asking = true;
		say('Tap once more to start');
		mark(t, 'ask');
		if (motion && t.pill) gsap.fromTo(t.pill, { autoAlpha: 0.3 }, { autoAlpha: 1, duration: 0.5, ease: 'power1.out', repeat: 2 });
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
		if (current !== t || t.out || failed) { // not the chosen track: it has to be silent (a start that came after another track was picked)
			if (on) t.c?.pause();
			return;
		}
		t.ended = ended;
		if (on) {
			if (!t.on) t.onAt = performance.now();
			quiet(t); t.tries = 0;
		} else if (t.asked) {
			t.trying = !isPaused || isBuffering;
			// loaded, paused and not even trying: no need to sit out the whole wait
			if (!t.trying && duration > 0 && !t.hurried) { t.hurried = true; clearTimeout(t.watch); t.watch = window.setTimeout(() => look(t), 600); }
		}
		if (on) say('Now playing');
		else if (!t.asked) say(ended ? (duration < 31000 ? 'End of the preview' : 'Played to the end') : 'Paused');
		setOn(t, on, on ? 'on' : waiting(t));
	};
	const play = (t: Track) => {
		if (failed || t.out) return;
		// one track at a time: the others stop, and start from the top the next time
		tracks.forEach((o) => { if (o !== t) { if (o.c && (o.on || o.asked)) o.c.pause(); quiet(o); o.held = false; setOn(o, false, o.out ? 'out' : 'off'); } });
		if (current !== t) { current = t; t.ended = false; t.tries = 0; }
		if (t.on) { // playing: stop it here (unless this tap answers "tap again" just as the sound came)
			if (t.askAt && t.onAt - t.askAt < 6000 && performance.now() - t.onAt < 900) return;
			t.held = true; quiet(t); t.c?.pause();
			return;
		}
		t.asked = true; t.asking = false;
		say('Loading'); mark(t, 'load');
		if (t.dead) { fail(); return; }
		if (!t.c) { t.wanted = true; warm(t); return; } // its player is still on its way
		if (t.held && !t.ended) t.c.resume(); else t.c.play();
		t.held = false;
		expect(t);
	};
	tracks.forEach((t) => {
		t.ctl.setAttribute('role', 'button');
		t.ctl.setAttribute('aria-pressed', 'false');
		t.ctl.addEventListener('click', (e) => {
			if (failed || t.out || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a plain link to Spotify
			e.preventDefault();
			play(t);
		});
		t.ctl.addEventListener('keydown', (e) => { if (e.key === ' ' && !failed && !t.out) { e.preventDefault(); play(t); } });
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
