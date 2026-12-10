/* musabaysan.nl loader (Musa's pick of 10 Dec 2026, "B. But the ending of a."): the Split opening and the Turn ending,
   and the S turns until the page is ready ("if it didn't load yet, the s should turn until it does. Easing effect.").
   Board and decision: ~/.hermes/plans/drafts/logo-loader, ~/Vaults/Memory/decisions/2026-12-10-logo-loader-split-with-turn-ending.md.

   Inlined in Site.astro right after its markup and written without GSAP, so it runs before the site bundle arrives:
   on a slow connection the S already turns while the script, fonts and images are still coming in.
   - First load (html.intro, once per visit, set in the head): the halves of the S slide together on the 45° line, the
     letters fade up outward from it, the S turns until fonts and window load are in (at most 6 s), eases to rest on a
     half turn, and the logo flies into the bar while the screen fades. window.__intro resolves as the screen fades, so
     the hero and case covers start their own entrance then.
   - Page change (window.__ld.leave, called by site.ts): two blue halves close on the diagonal through the S, the page
     is fetched from the click on, the S turns until the fetch is in (at least one half turn, at most 8 s), eases to
     rest, then the browser navigates. The next page (html.arriving) slides the blue panel up (window.__ld.arrive).
   Only transform and opacity (and clip-path on the halves). The S turns around its symmetry point (172.65, 64.3 in
   the logo's viewBox), where every half turn is its rest pose. Reduced motion never gets here (no html.intro or
   .arriving; site.ts navigates plainly). */
(function () {
	var d = document.documentElement, W = window;
	var OX = 172.65, OY = 64.3, LW = 261, LH = 102;
	var V = 300, RAMP = 0.5; // steady spin: half a turn in 0.6 s, reached with an ease-in over 0.5 s
	var done;
	W.__intro = new Promise(function (r) { done = r; });
	if (!d.classList.contains('intro')) done();

	var E = {
		lin: function (t) { return t; },
		expoOut: function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
		expoInOut: function (t) { return t === 0 || t === 1 ? t : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2; },
		p3InOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
	};
	var gen = 0; // a bfcache restore bumps it, which stops every running tween and spin
	function tween(dur, ease, fn, delay) {
		var g = gen;
		return new Promise(function (res) {
			var t0 = null;
			function step(now) {
				if (g !== gen) return;
				if (t0 === null) t0 = now + (delay || 0) * 1000;
				var p = Math.max(0, Math.min(1, (now - t0) / (dur * 1000)));
				fn(ease(p));
				if (p < 1) requestAnimationFrame(step); else res();
			}
			requestAnimationFrame(step);
		});
	}
	function wait(s) { return new Promise(function (r) { setTimeout(r, s * 1000); }); }
	function polys(svg) { return [].slice.call(svg.querySelectorAll('polygon')); }

	/* The S as a spinner. start(): eases into a steady turn. settle(): from the current angle and speed to the next
	   half turn at least 60° ahead, never a snap. Started but not yet moving (a fast load): one half turn,
	   power3.inOut. Moving: a curve that leaves at the current speed and only slows until it lands at rest (cubic
	   Hermite, 0.5 to 1.2 s scaled to the angle left). */
	function spinner(S) {
		var r = 0, v = 0, on = false, t0 = 0, last = 0, g = gen;
		function paint() {
			var tr = 'rotate(' + (r % 360).toFixed(2) + ' ' + OX + ' ' + OY + ')';
			S.forEach(function (el) { el.setAttribute('transform', tr); });
		}
		function frame(now) {
			if (g !== gen || !on) return;
			var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
			last = now;
			var e = Math.max(0, Math.min(1, (now - t0) / 1000 / RAMP));
			v = V * e * e;
			r += v * dt;
			paint();
			requestAnimationFrame(frame);
		}
		return {
			start: function () { on = true; t0 = last = performance.now(); requestAnimationFrame(frame); },
			settle: function () {
				on = false;
				var k = Math.max(180, Math.ceil((r + 0.01) / 180) * 180);
				if (k - r < 60) k += 180;
				var r0 = r, D = k - r0;
				// m is the start speed in units of the average speed. 1.5 leaves at the spin's speed with no jolt and
				// only slows from there (below 1.5 it would first speed up, above 3 it would overshoot the rest pose);
				// that gives 0.5 to 1.2 s for the 60 to 240 degrees that can be left.
				var dur = v < 1 ? 0.7 : Math.min(1.2, Math.max(0.5, (1.5 * D) / v));
				var m = (v * dur) / D;
				if (m > 3) { dur = (3 * D) / v; m = 3; }
				var ease = v < 1 ? E.p3InOut : function (t) { return (t * t * t - 2 * t * t + t) * m + 3 * t * t - 2 * t * t * t; };
				return tween(dur, ease, function (p) { r = r0 + D * p; paint(); }).then(function () { r = k; paint(); });
			},
			angle: function () { return r; },
		};
	}
	W.__ldDebug = { spins: [] }; // test hook: the Playwright checks read the S angle from here

	/* ---------- first load ---------- */
	var unFirst = function () {};
	// The intro's end state at once: a tab opened in the background (or hidden mid-intro) has its rAF paused while
	// the CSS safety fade runs on, so it would come back to a half-finished intro.
	function endFirst() {
		unFirst();
		gen++;
		d.classList.remove('intro');
		var box = document.querySelector('[data-ld-first]');
		if (box) box.style.display = 'none';
		var bar = document.querySelector('.bar__logo');
		if (bar) bar.style.opacity = '';
		done();
	}
	function first() {
		var box = document.querySelector('[data-ld-first]');
		if (!box) return done();
		var lg = box.querySelector('.ld__logo'), svg = lg.querySelector('svg'), bg = box.querySelector('.ld__bg');
		var s1 = svg.querySelector('[data-s="1"]'), s2 = svg.querySelector('[data-s="2"]');
		var rest = polys(svg).filter(function (el) { return !el.hasAttribute('data-s'); });
		var cx = rest.map(function (el) { var b = el.getBBox(); return b.x + b.width / 2; });
		var set = function (el, x, y, o) { el.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); el.style.opacity = o; };
		set(s1, -44, -44, 0); set(s2, 44, 44, 0);
		rest.forEach(function (el) { set(el, 0, 8, 0); });
		svg.style.opacity = 1;
		var spin = spinner([s1, s2]);
		W.__ldDebug.spins.push(spin);
		tween(0.8, E.expoOut, function (p) { var a = -44 * (1 - p); set(s1, a, a, p); set(s2, -a, -a, p); }, 0.05);
		rest.forEach(function (el, i) {
			tween(0.6, E.expoOut, function (p) { set(el, 0, 8 * (1 - p), p); }, 0.55 + (Math.abs(cx[i] - OX) / 170) * 0.3);
		});
		var loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(function (r) { addEventListener('load', r, { once: true }); });
		var fonts = document.fonts ? document.fonts.ready : Promise.resolve();
		// A key or a tap ends the wait at once (settle, then fly): the screen never holds anyone up.
		var skip, skipped = new Promise(function (r) { skip = r; });
		var ready = Promise.race([Promise.all([loaded, fonts]), wait(6), skipped]);
		var onKey = function () { skip(); };
		addEventListener('keydown', onKey, true);
		box.addEventListener('pointerdown', onKey);
		// Until the logo flies, the page under the opaque screen cannot take focus (WCAG 2.4.11): an inline line at
		// the top of #smooth-wrapper (Site.astro) makes it inert as it is parsed. The first Tab lands on the skip link,
		// which sits above the screen, and also ends the wait.
		unFirst = function () {
			W.__ldFlying = true;
			var w = document.getElementById('smooth-wrapper');
			if (w) w.inert = false;
			removeEventListener('keydown', onKey, true);
			box.removeEventListener('pointerdown', onKey);
		};
		var g = gen;
		Promise.race([wait(1.0), skipped])
			.then(function () { if (g !== gen) throw 0; spin.start(); return ready; })
			.then(function () { if (g !== gen) throw 0; return spin.settle(); })
			.then(function () { if (g !== gen) throw 0; unFirst(); fly(box, lg, bg); })
			.catch(function () {});
	}
	function fly(box, lg, bg) {
		var bar = document.querySelector('.bar__logo'), bs = bar && bar.querySelector('svg');
		var a = lg.getBoundingClientRect(), b = bs ? bs.getBoundingClientRect() : null;
		var onScreen = !!b && b.width > 0 && b.bottom > 0 && b.top < innerHeight;
		if (onScreen) {
			getComputedStyle(lg).color; // flush, so the colour change below transitions
			lg.style.transition = 'color 0.9s';
			lg.style.color = getComputedStyle(bar).color;
			var dx = b.left - a.left, dy = b.top - a.top, s = b.width / a.width;
			lg.style.transformOrigin = '0 0';
			tween(0.9, E.expoInOut, function (p) {
				lg.style.transform = 'translate(' + (dx * p).toFixed(2) + 'px,' + (dy * p).toFixed(2) + 'px) scale(' + (1 + (s - 1) * p).toFixed(4) + ')';
			}).then(function () { bar.style.opacity = '1'; lg.style.visibility = 'hidden'; });
		} else {
			// reloaded further down the page: the bar is out of view, so the logo just fades
			tween(0.6, E.expoOut, function (p) { lg.style.opacity = 1 - p; lg.style.transform = 'scale(' + (1 - 0.15 * p) + ')'; });
		}
		wait(0.35).then(function () {
			done();
			riseNav();
			return tween(0.6, E.lin, function (p) { bg.style.opacity = 1 - p; });
		}).then(function () {
			d.classList.remove('intro');
			if (bar) bar.style.opacity = '';
			box.style.display = 'none';
		});
	}
	function riseNav() {
		var items = document.querySelectorAll('.bar__nav > *');
		[].forEach.call(items, function (el, i) {
			if (el.animate) el.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: 120 + i * 60, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
		});
	}

	/* ---------- page change ---------- */
	var leaving = false;
	function leave(href) {
		if (leaving) return;
		leaving = true;
		var g = gen, went = false;
		var go = function () {
			if (went || g !== gen) return;
			went = true;
			W.__ldDebug.goAt = performance.timeOrigin + performance.now();
			try { sessionStorage.setItem('curtain', '1'); } catch (e) {}
			location.href = href;
			// no page change after all (stop pressed, a 204, a download): show this page again
			var t = setTimeout(reset, 6000);
			addEventListener('pagehide', function () { clearTimeout(t); }, { once: true });
		};
		// The next page starts loading at the click; a network error navigates at once (the browser shows why).
		// cache: 'reload' always asks the server and stores the answer; HTML pages may be kept 10 s by the browser
		// (public/_headers), so the navigation right after reuses this response instead of a second round trip while
		// the S rests. A <link rel=prefetch> was revalidated anyway in Chromium and loads at the lowest priority.
		var fetched = fetch(href, { credentials: 'same-origin', priority: 'high', cache: 'reload' })
			.then(function (r) { return r.arrayBuffer(); })
			.then(function () {}, function () { go(); });
		var ready = Promise.race([fetched, wait(8)]);
		var solid = document.querySelector('[data-ld-solid]');
		if (!solid) return void ready.then(go);
		var svg = solid.querySelector('svg');
		var rc = svg.getBoundingClientRect();
		var c = rc.left + (OX * rc.width) / LW + rc.top + (OY * rc.height) / LH; // the seam: x + y = c, through the S
		var w = innerWidth, h = innerHeight, e = 20, dd = Math.max(w, h) * 1.05;
		var half = function (clip) {
			var p = solid.cloneNode(true);
			p.removeAttribute('data-ld-solid');
			p.classList.add('ld__half');
			p.style.clipPath = 'polygon(' + clip + ')';
			p.style.visibility = 'visible';
			solid.parentNode.appendChild(p);
			return p;
		};
		var A = half(-e + 'px ' + -e + 'px, ' + (c + e) + 'px ' + -e + 'px, ' + (c - h - e) + 'px ' + (h + e) + 'px, ' + -e + 'px ' + (h + e) + 'px');
		var B = half((c + e) + 'px ' + -e + 'px, ' + (w + h + e) + 'px ' + -e + 'px, ' + (w + h + e) + 'px ' + (h + e) + 'px, ' + (c - h - e) + 'px ' + (h + e) + 'px');
		var S = [svg.querySelector('[data-s="1"]'), svg.querySelector('[data-s="2"]')];
		var spin = spinner(S);
		W.__ldDebug.spins.push(spin);
		tween(0.75, E.expoInOut, function (p) {
			var t = (dd * (1 - p)).toFixed(2);
			A.style.transform = 'translate(-' + t + 'px,-' + t + 'px)';
			B.style.transform = 'translate(' + t + 'px,' + t + 'px)';
		}).then(function () {
			if (g !== gen) throw 0;
			// one solid panel at lock: two halves leave a hairline on the seam
			solid.style.visibility = 'visible';
			solid.style.pointerEvents = 'auto';
			A.remove(); B.remove();
			spin.start();
			return ready;
		}).then(function () {
			if (g !== gen) throw 0;
			return spin.settle();
		}).then(go).catch(function () {});
	}

	/* ---------- arriving after a page change ---------- */
	function arrive() {
		if (!d.classList.contains('arriving')) return;
		try { sessionStorage.removeItem('curtain'); } catch (e) {}
		var solid = document.querySelector('[data-ld-solid]');
		if (!solid) return d.classList.remove('arriving');
		var lg = solid.querySelector('.ld__logo');
		tween(0.9, E.expoInOut, function (p) {
			solid.style.transform = 'translateY(' + (-100 * p).toFixed(3) + '%)';
			lg.style.transform = 'translateY(' + (-40 * p).toFixed(2) + 'px)';
		}, 0.15).then(function () {
			d.classList.remove('arriving');
			solid.style.transform = '';
			lg.style.transform = '';
		});
	}

	/* back/forward cache: a page restored mid-change shows itself, not a frozen panel */
	function reset() {
		gen++;
		leaving = false;
		d.classList.remove('arriving', 'intro');
		[].forEach.call(document.querySelectorAll('.ld__half'), function (n) { n.remove(); });
		var solid = document.querySelector('[data-ld-solid]');
		if (solid) {
			solid.style.visibility = ''; solid.style.transform = ''; solid.style.pointerEvents = '';
			[].forEach.call(solid.querySelectorAll('[data-s]'), function (el) { el.removeAttribute('transform'); });
		}
		var box = document.querySelector('[data-ld-first]');
		if (box) box.style.display = 'none';
		var bar = document.querySelector('.bar__logo');
		if (bar) bar.style.opacity = '';
		try { sessionStorage.removeItem('curtain'); } catch (e) {}
		unFirst();
		done();
	}
	addEventListener('pageshow', function (ev) { if (ev.persisted) reset(); });

	W.__ld = { leave: leave, arrive: arrive };
	if (d.classList.contains('intro')) {
		if (document.visibilityState === 'hidden') endFirst();
		else {
			first();
			document.addEventListener('visibilitychange', function () {
				if (document.visibilityState === 'hidden' && d.classList.contains('intro')) endFirst();
			});
		}
	}
})();
