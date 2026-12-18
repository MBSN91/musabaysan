import type { APIRoute } from 'astro';
import { matchesPin } from '../../lib/tracker-pin';

export const prerender = false;

// GET /v/s.js: the Umami tracker from stats.musabaysan.nl, served from the site's own domain (src/lib/analytics.ts).
// Only a body whose sha256 matches the pin in src/lib/tracker-pin.ts is served; anything else gives an empty script.
// When the stats server is unreachable (the laptop sleeps) the page also gets the empty script, never an error: the
// site works the same without it. Browsers keep it an hour, Cloudflare and Netlify a day.
const UPSTREAM = 'https://stats.musabaysan.nl/script.js';
let memo: { body: string; at: number } | null = null;

const js = (body: string, cache: string) =>
	new Response(body, {
		status: 200,
		headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' },
	});
const LONG = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';
const SHORT = 'public, max-age=300, s-maxage=300';

export const GET: APIRoute = async () => {
	if (memo && Date.now() - memo.at < 3600_000) return js(memo.body, LONG);
	try {
		const res = await fetch(UPSTREAM, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'musabaysan.nl stats proxy' } });
		const body = res.ok ? await res.text() : '';
		if (body && body.length < 100_000 && matchesPin(body)) {
			memo = { body, at: Date.now() };
			return js(body, LONG);
		}
	} catch {
		/* fall through */
	}
	// memo only ever holds a body that matched the pin
	if (memo) return js(memo.body, SHORT);
	return js('/* stats unavailable */', SHORT);
};
