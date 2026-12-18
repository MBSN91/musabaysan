import type { APIRoute } from 'astro';
import { clean, type Known } from '../../../lib/analytics';
import { cases } from '../../../data/content';
import { more } from '../../../data/about';

export const prerender = false;

// POST /v/api/send: the Umami tracker's collect call, from the site's own domain (src/lib/analytics.ts).
// Every payload is cleaned again here (clean(): page path and utm_* only, referrer origin only, the fixed event list
// with fixed fields, Web Vitals numbers only), so what the browser sent does not matter. Only page loads on this
// site's own hosts are passed on; a Netlify preview or a local run is tagged so it never mixes with the live numbers.
// The visitor's address goes to Umami only as X-Forwarded-For (Umami hashes it with the browser into an anonymous
// visitor, looks up the country, and stores no address). No cookie is read, forwarded or set. Do Not Track and
// Global Privacy Control end it here.
const UPSTREAM = 'https://stats.musabaysan.nl/api/send';
const PROD = new Set(['musabaysan.nl', 'www.musabaysan.nl']);
const KNOWN: Known = {
	cases: new Set(cases.map((c) => c.slug)),
	tracks: new Set([more.favourite?.id, ...more.rotation.map((t) => t.id)].filter((x): x is string => !!x)),
};

const answer = (body: unknown = {}) =>
	new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** 'prod', a tag for a preview / local run, or null (not ours: dropped). */
function hostKind(host: string): 'prod' | 'preview' | 'dev' | null {
	if (PROD.has(host)) return 'prod';
	if (/^([a-z0-9-]+--)?mbsn\.netlify\.app$/.test(host)) return 'preview';
	if ((host === 'localhost' || host === '127.0.0.1') && !process.env.AWS_LAMBDA_FUNCTION_NAME && !process.env.NETLIFY) return 'dev';
	return null;
}

const IP = /^[0-9a-f:.]{3,45}$/i;
/** The visitor. On the live domain Cloudflare sits in front of Netlify, so Netlify's connection address is a
 *  Cloudflare edge and the visitor is in CF-Connecting-IP; a preview on netlify.app is reached directly. */
function visitorIp(h: Headers, kind: string, clientAddress: string | undefined): string {
	const cf = (h.get('cf-connecting-ip') ?? '').trim();
	if (kind === 'prod' && IP.test(cf)) return cf;
	const nf = (h.get('x-nf-client-connection-ip') ?? clientAddress ?? '').trim();
	return IP.test(nf) ? nf : '';
}

// a small per-instance budget: 120 sends a minute per address (a page view, a vitals send and a few events each)
const budget = new Map<string, { n: number; at: number }>();
function spend(ip: string): boolean {
	const now = Date.now();
	const b = budget.get(ip);
	if (!b || now - b.at > 60_000) {
		if (budget.size > 5000) budget.clear();
		budget.set(ip, { n: 1, at: now });
		return false;
	}
	return ++b.n > 120;
}

export const POST: APIRoute = async (ctx) => {
	const h = ctx.request.headers;
	if (h.get('dnt') === '1' || h.get('sec-gpc') === '1') return answer({ disabled: true });
	const host = ctx.url.hostname.toLowerCase();
	const kind = hostKind(host);
	if (!kind) return answer();
	let clientAddress: string | undefined;
	try {
		clientAddress = ctx.clientAddress;
	} catch {
		/* not available in every runtime */
	}
	const ip = visitorIp(h, kind, clientAddress);
	if (spend(ip || 'none')) return answer();
	const text = (await ctx.request.text().catch(() => '')).slice(0, 8192);
	let msg: { type?: unknown; payload?: unknown } | null = null;
	try {
		msg = JSON.parse(text);
	} catch {
		return answer();
	}
	const payload = clean(msg?.type, msg?.payload, KNOWN);
	// the page must be on the host this request came to (no posting other sites' visits through us)
	if (!payload || payload.hostname !== host) return answer();
	// Web Vitals only from the live site: Umami 3.5.1 stores them (event_type 5) without hostname or tag, so a
	// preview's vitals would mix into the live Performance report. Page views and events from a preview are tagged.
	if (msg?.type === 'performance' && kind !== 'prod') return answer({ vitals: 'not stored off the live site' });
	if (kind !== 'prod') payload.tag = kind;

	const headers: Record<string, string> = {
		'Content-Type': 'application/json',
		'User-Agent': (h.get('user-agent') ?? '').slice(0, 400),
	};
	if (ip) headers['X-Forwarded-For'] = ip;
	const cache = h.get('x-umami-cache') ?? '';
	if (/^[\w.-]{10,2000}$/.test(cache)) headers['x-umami-cache'] = cache;
	try {
		const res = await fetch(UPSTREAM, {
			method: 'POST',
			headers,
			body: JSON.stringify({ type: msg?.type, payload }),
			signal: AbortSignal.timeout(4000),
		});
		const body = (await res.json().catch(() => ({}))) as { cache?: unknown; disabled?: unknown };
		// only what the tracker reads: its session cache and the do-not-track answer
		return answer({
			...(typeof body.cache === 'string' ? { cache: body.cache } : {}),
			...(body.disabled === true ? { disabled: true } : {}),
		});
	} catch {
		return answer(); // stats server asleep or slow: the page never notices
	}
};

export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
