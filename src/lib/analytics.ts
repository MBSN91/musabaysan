// Umami visit counts and speed for musabaysan.nl (self-hosted at stats.musabaysan.nl, next to Seline for a two week
// comparison from Dec 2026). Served from the site's own paths so ad blockers keep counting:
//   /v/s.js      the Umami 3.5.1 tracker, pinned by sha256      (src/pages/v/s.js.ts, src/lib/tracker-pin.ts)
//   /v/api/send  the tracker's collect call                       (src/pages/v/api/send.ts, which runs every payload
//                through clean() again before it goes on, so nothing below depends on the browser behaving)
// Cookieless: Umami tells visitors apart by a hash of address + browser + a salt that changes daily, made on its own
// server. The tracker sends no cookie (credentials omit), sets none and writes no storage.
//
// What may reach Umami: the page path (/work/<slug>/full/ included; token-like parts become :id, /api and /v paths
// are never a page), utm_* parameters, the referring site's origin only, screen size, browser language, the page
// title, Web Vitals numbers (LCP, INP, CLS, FCP, TTFB) and the few events below with their fixed fields. Never the
// case password, anything typed, a cookie, the hash, or another query parameter. This module is shared by the
// browser (before-send) and the server (the proxy).
//
// Events (keep this list short; each one answers a question about the portfolio):
//   cv-download     the Download CV button                       is the CV what people come for?
//   email-click     a mailto link            from: hero|footer   does the page end in contact?
//   linkedin-click  the LinkedIn link                            same, the other way to reach out
//   case-open       a link to a case page    case, from: home|prev|next|index
//                                                                 which cases pull people in, and does the case index
//                                                                 at the end of a case keep them reading?
//   unlock-try      the private-case password form was sent      case (once per page load, never the password)
//   unlock-ok       the password was right and the case opens    case
//   track-play      a Spotify track started playing on the page  track (Spotify track id, public)
//   theme-switch    the light/dark toggle                        to: light|dark

export const UMAMI_WEBSITE_ID = 'eaa23c31-f47f-4945-acee-52e68bfe7e0d'; // public id, ~/analytics/umami/websites.json
export const UMAMI_SCRIPT = '/v/s.js'; // the tracker posts to <script dir>/api/send = /v/api/send

type Field = 'case' | 'from' | 'track' | 'to';
export const EVENTS: Record<string, Field[]> = {
	'cv-download': [],
	'email-click': ['from'],
	'linkedin-click': [],
	'case-open': ['case', 'from'],
	'unlock-try': ['case'],
	'unlock-ok': ['case'],
	'track-play': ['track'],
	'theme-switch': ['to'],
};
export type EventName = keyof typeof EVENTS;

const FROM: Record<string, Set<string>> = {
	'email-click': new Set(['hero', 'footer']),
	'case-open': new Set(['home', 'prev', 'next', 'index']),
};
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+){0,7}$/;
const TRACK = /^[A-Za-z0-9]{22}$/;
// a path part that looks like a token or an id: long runs of letters/digits (a 64-hex value, a uuid)
const TOKENISH = /^(?=.*\d)[A-Za-z0-9_-]{16,}$|^[0-9a-f-]{20,}$/i;
const HEX_RUN = /[0-9a-f]{24,}/i;
const OWN_HOST = /(^|\.)musabaysan\.nl$|^([a-z0-9-]+--)?mbsn\.netlify\.app$|^localhost$|^127\.0\.0\.1$/i;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** Path (+ utm_* query only) of a page address. Hash and every other query parameter are dropped. */
export function cleanPath(raw: string): string {
	let u: URL;
	try {
		u = new URL(raw, 'https://site.invalid');
	} catch {
		return '/';
	}
	const clean = u.pathname
		.split('/')
		.map((seg) => (TOKENISH.test(seg) || HEX_RUN.test(seg) ? ':id' : seg.slice(0, 60)))
		.join('/')
		.slice(0, 200);
	const q = new URLSearchParams();
	for (const [k, v] of u.searchParams) {
		if (/^utm_(source|medium|campaign|term|content)$/.test(k) && !HEX_RUN.test(v) && !v.includes('@')) q.append(k, v.slice(0, 60));
	}
	const qs = q.toString();
	return clean + (qs ? '?' + qs : '');
}

/** Not a page: the unlock endpoint, the stats proxy, private case images. A send for these is dropped. */
export const notAPage = (path: string) => /^\/(api|v)(\/|$)/i.test(path) || /^\/work\/[^/]+\/img(\/|$)/i.test(path);

/** The referrer: our own pages as a clean path, another site as its origin only (no path, no query). */
export function cleanReferrer(raw: string): string {
	if (!raw) return '';
	if (raw.startsWith('/')) return cleanPath(raw).split('?')[0];
	try {
		const u = new URL(raw);
		if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
		if (OWN_HOST.test(u.hostname)) return cleanPath(u.pathname).split('?')[0];
		return u.origin + '/';
	} catch {
		return '';
	}
}

export interface UmamiPayload {
	website: string;
	hostname: string;
	url: string;
	referrer?: string;
	title?: string;
	screen?: string;
	language?: string;
	name?: string;
	data?: Partial<Record<Field, string>>;
	tag?: string;
	lcp?: number;
	inp?: number;
	cls?: number;
	fcp?: number;
	ttfb?: number;
}

/** Server-side lists to check event values against (the browser checks the shape only). */
export interface Known {
	cases?: Set<string>;
	tracks?: Set<string>;
}

const VITALS = ['lcp', 'inp', 'cls', 'fcp', 'ttfb'] as const;

/** One Web Vitals number inside the range Umami accepts (ms up to 60 s, CLS up to 100), else undefined. */
function vital(k: (typeof VITALS)[number], v: unknown): number | undefined {
	if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return undefined;
	if (k === 'cls') return v <= 100 ? Math.round(v * 10000) / 10000 : undefined;
	return v <= 60000 ? Math.round(v * 10) / 10 : undefined;
}

function eventData(name: string, d: unknown, known?: Known): Partial<Record<Field, string>> | null {
	const o = d && typeof d === 'object' ? (d as Record<string, unknown>) : {};
	const out: Partial<Record<Field, string>> = {};
	for (const f of EVENTS[name]) {
		const v = o[f];
		if (typeof v !== 'string') return null;
		const ok =
			f === 'case' ? SLUG.test(v) && v.length <= 40 && (!known?.cases || known.cases.has(v))
			: f === 'track' ? TRACK.test(v) && (!known?.tracks || known.tracks.has(v))
			: f === 'to' ? v === 'light' || v === 'dark'
			: FROM[name]?.has(v) ?? false;
		if (!ok) return null;
		out[f] = v;
	}
	return out;
}

/**
 * Exactly what may go to Umami, or null (dropped). A page view, one of EVENTS with its fixed fields, or a Web
 * Vitals send ('performance') with only the five numbers. Identify and error sends are dropped.
 */
export function clean(type: unknown, p: unknown, known?: Known): UmamiPayload | null {
	if ((type !== 'event' && type !== 'performance') || !p || typeof p !== 'object') return null;
	const o = p as Record<string, unknown>;
	if (o.website !== UMAMI_WEBSITE_ID) return null;
	const hostname = str(o.hostname, 100).toLowerCase();
	if (!/^[a-z0-9.-]{1,100}$/.test(hostname)) return null;
	const url = cleanPath(str(o.url, 2000) || '/');
	if (notAPage(url.split('?')[0])) return null;
	const out: UmamiPayload = { website: UMAMI_WEBSITE_ID, hostname, url };
	const title = str(o.title, 120).replace(/[0-9a-f]{24,}/gi, '').trim();
	if (title) out.title = title;
	const screen = str(o.screen, 11);
	if (/^\d{2,5}x\d{2,5}$/.test(screen)) out.screen = screen;
	const language = str(o.language, 35);
	if (/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,3}$/.test(language)) out.language = language;

	if (type === 'performance') {
		let any = false;
		for (const k of VITALS) {
			const v = vital(k, o[k]);
			if (v !== undefined) { out[k] = v; any = true; }
		}
		return any ? out : null;
	}

	const referrer = cleanReferrer(str(o.referrer, 2000));
	if (referrer) out.referrer = referrer;
	if (o.name !== undefined) {
		if (typeof o.name !== 'string' || !Object.prototype.hasOwnProperty.call(EVENTS, o.name)) return null;
		const data = eventData(o.name, o.data, known);
		if (!data) return null;
		out.name = o.name;
		if (Object.keys(data).length) out.data = data;
	}
	return out;
}

// ---- browser side ----

declare global {
	interface Window {
		umami?: { track: (name: string, data?: Record<string, string>) => unknown };
	}
}

const sentOnce = new Set<string>();

/**
 * One event. `once` (default): at most one per page load for the same event and fields (a visitor who taps the same
 * track three times counts once). Waits for the tracker when it is still loading; does nothing when it is blocked or
 * failed. Never throws.
 */
export function track(name: EventName, data?: Partial<Record<Field, string>>, once = true) {
	try {
		if (typeof window === 'undefined') return;
		const key = name + JSON.stringify(data ?? {});
		if (once) {
			if (sentOnce.has(key)) return;
			sentOnce.add(key);
		}
		const go = () => {
			try {
				window.umami?.track(name, data as Record<string, string> | undefined);
			} catch {
				/* analytics never breaks the page */
			}
		};
		if (window.umami) return go();
		document.querySelector(`script[src="${UMAMI_SCRIPT}"]`)?.addEventListener('load', go, { once: true });
	} catch {
		/* ignore */
	}
}
