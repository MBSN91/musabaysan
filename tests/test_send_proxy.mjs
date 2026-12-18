// Unit test for the collect proxy (src/pages/v/api/send.ts): what it forwards to stats.musabaysan.nl and when it
// forwards nothing. The site's data modules are replaced by small stubs (content.ts uses import.meta.glob).
//   node tests/test_send_proxy.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = createRequire(path.join(SITE, 'package.json'))('esbuild');
const dir = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'mb-send-'));
const out = path.join(dir, 'send.mjs');
const stubs = {
	name: 'stubs',
	setup(b) {
		b.onResolve({ filter: /data\/(content|about)$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
		b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({
			contents: a.path.endsWith('content')
				? 'export const cases = [{ slug: "athliq" }, { slug: "happy-italy-app" }];'
				: 'export const more = { favourite: { id: "60eOMEt3WNVX1m1jmApmnX" }, rotation: [{ id: "2UZCw8CCbmOHxfWNOJmik4" }] };',
			loader: 'js',
		}));
	},
};
await esbuild.build({ entryPoints: [path.join(SITE, 'src/pages/v/api/send.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node18', outfile: out, logLevel: 'error', plugins: [stubs] });
const { POST } = await import(pathToFileURL(out).href);
const W = 'eaa23c31-f47f-4945-acee-52e68bfe7e0d'; // musabaysan.nl in ~/analytics/umami/websites.json

let sent = [];
globalThis.fetch = async (url, init) => {
	sent.push({ url, headers: init.headers, body: JSON.parse(init.body) });
	return new Response(JSON.stringify({ cache: 'abc.def-ghi_jkl', sessionId: 'leak', visitId: 'leak' }), { status: 200 });
};

let ipN = 1;
const call = async ({ host = 'www.musabaysan.nl', headers = {}, body }) => {
	sent = [];
	const request = new Request(`https://${host}/v/api/send`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 Test', cookie: 'mb_case=secret; mb_open=1', 'x-nf-client-connection-ip': `198.51.100.${ipN++}`, ...headers },
		body: typeof body === 'string' ? body : JSON.stringify(body),
	});
	const res = await POST({ request, url: new URL(request.url), get clientAddress() { throw new Error('no'); } });
	return { res: await res.json(), status: res.status, cc: res.headers.get('cache-control'), sent };
};
const view = (host, extra = {}) => ({ type: 'event', payload: { website: W, hostname: host, url: '/work/athliq/full/?wrong=1#x', referrer: 'https://www.linkedin.com/feed/?x=1', title: 'ATHLIQ', ...extra } });

let n = 0;
const t = async (name, fn) => {
	await fn();
	n++;
	console.log('ok', name);
};

await t('live host: cleaned payload, no tag, visitor from CF-Connecting-IP as X-Forwarded-For, no cookie, only cache back', async () => {
	const r = await call({ body: view('www.musabaysan.nl'), headers: { 'cf-connecting-ip': '203.0.113.9', 'x-nf-client-connection-ip': '172.68.1.1' } });
	assert.equal(r.sent.length, 1);
	assert.equal(r.sent[0].url, 'https://stats.musabaysan.nl/api/send');
	assert.deepEqual(r.sent[0].body, { type: 'event', payload: { website: W, hostname: 'www.musabaysan.nl', url: '/work/athliq/full/', referrer: 'https://www.linkedin.com/', title: 'ATHLIQ' } });
	assert.equal(r.sent[0].headers['X-Forwarded-For'], '203.0.113.9');
	assert.equal(Object.keys(r.sent[0].headers).some((k) => /cookie/i.test(k)), false);
	assert.deepEqual(r.res, { cache: 'abc.def-ghi_jkl' });
	assert.equal(r.cc, 'no-store');
});

await t('preview host: tagged preview, visitor from Netlify (CF-Connecting-IP ignored off the live domain)', async () => {
	const host = 'deploy-preview-7--mbsn.netlify.app';
	const r = await call({ host, body: view(host), headers: { 'cf-connecting-ip': '203.0.113.66', 'x-nf-client-connection-ip': '192.0.2.44' } });
	assert.equal(r.sent[0].body.payload.tag, 'preview');
	assert.equal(r.sent[0].headers['X-Forwarded-For'], '192.0.2.44');
	const b = await call({ host: 'portfolio-v2--mbsn.netlify.app', body: view('portfolio-v2--mbsn.netlify.app') });
	assert.equal(b.sent[0].body.payload.tag, 'preview');
});

await t('Web Vitals from a preview or local run are never forwarded (Umami stores them without host or tag)', async () => {
	for (const host of ['portfolio-v2--mbsn.netlify.app', 'deploy-preview-7--mbsn.netlify.app', 'mbsn.netlify.app']) {
		const r = await call({ host, body: { type: 'performance', payload: { website: W, hostname: host, url: '/', lcp: 2100, cls: 0.02 } } });
		assert.equal(r.sent.length, 0, host);
		assert.deepEqual(r.res, { vitals: 'not stored off the live site' });
	}
	// a page view from the same preview still goes on, tagged
	assert.equal((await call({ host: 'mbsn.netlify.app', body: view('mbsn.netlify.app') })).sent[0].body.payload.tag, 'preview');
});

await t('Web Vitals from the live site are forwarded as type performance with the numbers only, untagged', async () => {
	const r = await call({ body: { type: 'performance', payload: { website: W, hostname: 'www.musabaysan.nl', url: '/', lcp: 2100.44, inp: 80, cls: 0.02, fcp: 900, ttfb: 150, duration: 10000, referrer: 'https://x.test/a' } } });
	assert.deepEqual(r.sent[0].body, { type: 'performance', payload: { website: W, hostname: 'www.musabaysan.nl', url: '/', lcp: 2100.4, inp: 80, cls: 0.02, fcp: 900, ttfb: 150 } });
});

await t('nothing is forwarded: other host, page on another host, DNT, GPC, junk, identify, /api/unlock', async () => {
	assert.equal((await call({ host: 'evil.netlify.app', body: view('evil.netlify.app') })).sent.length, 0);
	assert.equal((await call({ body: view('barbershop-dongen.nl') })).sent.length, 0);
	const d = await call({ body: view('www.musabaysan.nl'), headers: { dnt: '1' } });
	assert.equal(d.sent.length, 0);
	assert.deepEqual(d.res, { disabled: true });
	assert.equal((await call({ body: view('www.musabaysan.nl'), headers: { 'sec-gpc': '1' } })).sent.length, 0);
	assert.equal((await call({ body: 'not json' })).sent.length, 0);
	assert.equal((await call({ body: { type: 'identify', payload: { website: W, hostname: 'www.musabaysan.nl', url: '/', data: { email: 'a@b.nl' } } } })).sent.length, 0);
	assert.equal((await call({ body: view('www.musabaysan.nl', { url: '/api/unlock' }) })).sent.length, 0);
	assert.equal((await call({ body: view('www.musabaysan.nl', { name: 'track-play', data: { track: 'AAAAAAAAAAAAAAAAAAAAAA' } }) })).sent.length, 0); // not a track on the site
});

await t('events: known case and track pass with their fields only', async () => {
	const r = await call({ body: view('www.musabaysan.nl', { name: 'unlock-try', data: { case: 'athliq', password: 'hunter2' } }) });
	assert.deepEqual(r.sent[0].body.payload.data, { case: 'athliq' });
	const p = await call({ body: view('www.musabaysan.nl', { name: 'track-play', data: { track: '2UZCw8CCbmOHxfWNOJmik4' } }) });
	assert.deepEqual(p.sent[0].body.payload.data, { track: '2UZCw8CCbmOHxfWNOJmik4' });
});

await t('a flood from one address stops after 120 a minute', async () => {
	let passed = 0;
	for (let i = 0; i < 130; i++) {
		sent = [];
		const request = new Request('https://www.musabaysan.nl/v/api/send', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.200' }, body: JSON.stringify(view('www.musabaysan.nl')) });
		await POST({ request, url: new URL(request.url) });
		passed += sent.length;
	}
	assert.equal(passed, 120);
});

rmSync(dir, { recursive: true, force: true });
console.log(`\n${n} tests passed`);
