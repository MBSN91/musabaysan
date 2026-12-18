// Unit test for the Umami payload cleaner (src/lib/analytics.ts), shared by the browser's before-send and the
// /v/api/send proxy. Bundled with the site's own esbuild, then run in node:
//   node tests/test_analytics.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = createRequire(path.join(SITE, 'package.json'))('esbuild');
const dir = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'mb-analytics-'));
const out = path.join(dir, 'analytics.mjs');
await esbuild.build({ entryPoints: [path.join(SITE, 'src/lib/analytics.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error' });
const { clean, cleanPath, cleanReferrer, notAPage, EVENTS, UMAMI_WEBSITE_ID: W } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

let n = 0;
const t = (name, fn) => {
	fn();
	n++;
	console.log('ok', name);
};
const HEX = 'ab'.repeat(32);
const PASSWORD = 'correct horse battery staple';
const base = { website: W, hostname: 'www.musabaysan.nl', screen: '1440x900', language: 'en-GB', title: 'Musa Baysan' };
const known = { cases: new Set(['athliq', 'happy-italy-app', 'adidas-store-app']), tracks: new Set(['60eOMEt3WNVX1m1jmApmnX']) };
const hasSecret = (o) => {
	const s = JSON.stringify(o);
	return s.includes(PASSWORD) || /[0-9a-f]{64}/i.test(s) || /mb_case|mb_open|cookie/i.test(s);
};

t('a page view keeps path, screen, language, title; drops id, salt, tag, cookies and unknown fields', () => {
	const r = clean('event', { ...base, url: 'https://www.musabaysan.nl/', referrer: '', id: 'someone', salt: '2026-12', tag: 'x', cookie: 'mb_case=' + HEX, password: PASSWORD });
	assert.deepEqual(r, { website: W, hostname: 'www.musabaysan.nl', url: '/', screen: '1440x900', language: 'en-GB', title: 'Musa Baysan' });
});

t('/work/<slug>/full/ is sent as a path; hash, ?wrong=1 and other query parameters are not', () => {
	assert.equal(clean('event', { ...base, url: 'https://www.musabaysan.nl/work/athliq/full/' }).url, '/work/athliq/full/');
	assert.equal(clean('event', { ...base, url: '/work/athliq/?wrong=1#unlock' }).url, '/work/athliq/');
	assert.equal(cleanPath('/?utm_source=linkedin&utm_campaign=cv&password=' + encodeURIComponent(PASSWORD) + '&q=x&token=' + HEX + '#about'), '/?utm_source=linkedin&utm_campaign=cv');
	assert.equal(cleanPath('/?utm_source=a%40b.nl'), '/');
	assert.equal(cleanPath('/?utm_content=' + HEX), '/');
	assert.equal(cleanPath(`/x/${HEX}/y`), '/x/:id/y');
	assert.equal(cleanPath('/work/81c8d8d0-07d9-422f-939d-315c88050c75/'), '/work/:id/');
});

t('/api/unlock, /v/... and private case images are never a page', () => {
	for (const u of ['/api/unlock', '/api/unlock?slug=athliq', '/v/api/send', '/v/s.js', '/work/athliq/img/story-1.webp', '/API/unlock']) {
		assert.equal(clean('event', { ...base, url: u }), null, u);
		assert.equal(clean('performance', { ...base, url: u, lcp: 1000 }), null, u);
	}
	assert.equal(notAPage('/work/athliq/'), false);
	assert.equal(notAPage('/work/athliq/full/'), false);
});

t('referrer: another site as its origin only; our own hosts as a path without query', () => {
	assert.equal(cleanReferrer('https://www.linkedin.com/in/someone/?trk=' + HEX), 'https://www.linkedin.com/');
	assert.equal(cleanReferrer('https://mail.google.com/mail/u/0/#inbox/' + HEX), 'https://mail.google.com/');
	assert.equal(cleanReferrer('https://www.musabaysan.nl/work/athliq/?wrong=1#unlock'), '/work/athliq/');
	assert.equal(cleanReferrer('https://deploy-preview-12--mbsn.netlify.app/work/athliq/full/'), '/work/athliq/full/');
	assert.equal(cleanReferrer('/work/athliq/?wrong=1'), '/work/athliq/');
	assert.equal(cleanReferrer('android-app://com.linkedin.android/'), '');
	assert.equal(cleanReferrer('javascript:alert(1)'), '');
	assert.equal(cleanReferrer('not a url'), '');
	const r = clean('event', { ...base, url: '/', referrer: 'https://www.google.com/search?q=musa+baysan+password' });
	assert.equal(r.referrer, 'https://www.google.com/');
});

t('only the documented events pass, each with exactly its fields and allowed values', () => {
	assert.deepEqual(Object.keys(EVENTS).sort(), ['case-open', 'cv-download', 'email-click', 'linkedin-click', 'theme-switch', 'track-play', 'unlock-ok', 'unlock-try']);
	const ev = (name, data, k) => clean('event', { ...base, url: '/', name, data }, k);
	assert.deepEqual(ev('cv-download').name, 'cv-download');
	assert.equal(ev('cv-download').data, undefined);
	assert.equal(ev('cv-download', { file: 'cv.pdf' }).data, undefined); // extra fields are dropped
	assert.deepEqual(ev('email-click', { from: 'hero' }).data, { from: 'hero' });
	assert.equal(ev('email-click', { from: 'hello@musabaysan.nl' }), null);
	assert.equal(ev('email-click'), null); // a required field missing drops the event
	assert.deepEqual(ev('case-open', { case: 'athliq', from: 'next' }, known).data, { case: 'athliq', from: 'next' });
	assert.equal(ev('case-open', { case: 'not-a-case', from: 'next' }, known), null);
	assert.equal(ev('case-open', { case: 'athliq', from: 'somewhere' }), null);
	assert.equal(ev('case-open', { case: '../etc', from: 'home' }), null);
	assert.deepEqual(ev('unlock-try', { case: 'athliq', password: PASSWORD }).data, { case: 'athliq' });
	assert.deepEqual(ev('unlock-ok', { case: 'athliq' }).data, { case: 'athliq' });
	assert.equal(ev('unlock-try', { case: PASSWORD }), null);
	assert.deepEqual(ev('track-play', { track: '60eOMEt3WNVX1m1jmApmnX' }, known).data, { track: '60eOMEt3WNVX1m1jmApmnX' });
	assert.equal(ev('track-play', { track: '2UZCw8CCbmOHxfWNOJmik4' }, known), null); // not on the site
	assert.equal(ev('track-play', { track: HEX }), null);
	assert.deepEqual(ev('theme-switch', { to: 'light' }).data, { to: 'light' });
	assert.equal(ev('theme-switch', { to: 'blue' }), null);
	for (const bad of ['signup', 'password', 'identify', '', 42, '__proto__', 'constructor', 'toString']) assert.equal(ev(bad), null, String(bad));
});

t('Web Vitals: only the five numbers in Umami range pass, rounded; nothing else of the send', () => {
	const r = clean('performance', { ...base, url: '/work/athliq/full/?wrong=1', referrer: 'https://x.com/a', lcp: 1234.5678, inp: 56.04, cls: 0.123456, fcp: 800, ttfb: 120.26, duration: 9999, name: 'x', data: { password: PASSWORD } });
	assert.deepEqual(r, { website: W, hostname: 'www.musabaysan.nl', url: '/work/athliq/full/', screen: '1440x900', language: 'en-GB', title: 'Musa Baysan', lcp: 1234.6, inp: 56, cls: 0.1235, fcp: 800, ttfb: 120.3 });
	const p = clean('performance', { ...base, url: '/', lcp: -1, inp: 70000, cls: 101, fcp: NaN, ttfb: '100' });
	assert.equal(p, null); // nothing valid left
	assert.deepEqual(clean('performance', { ...base, url: '/', lcp: 60000, cls: 0, inp: Infinity }), { ...base, website: W, url: '/', lcp: 60000, cls: 0 });
});

t('other send types, other websites and bad hosts are dropped', () => {
	assert.equal(clean('identify', { ...base, url: '/', data: { email: 'a@b.nl' } }), null);
	assert.equal(clean('error', { ...base, url: '/', message: PASSWORD }), null);
	assert.equal(clean('event', { ...base, website: '81c8d8d0-07d9-422f-939d-315c88050c75', url: '/' }), null);
	assert.equal(clean('event', { ...base, hostname: 'evil.com/<x>', url: '/' }), null);
	assert.equal(clean('event', null), null);
	assert.equal(clean('event', 'x'), null);
});

t('the page title loses hex runs and is capped', () => {
	assert.equal(clean('event', { ...base, url: '/', title: 'Case ' + HEX }).title, 'Case');
	assert.equal(clean('event', { ...base, url: '/', title: 'x'.repeat(500) }).title.length, 120);
});

t('nothing secret survives a hostile payload', () => {
	const hostile = { ...base, url: `/work/athliq/full/?password=${encodeURIComponent(PASSWORD)}&utm_source=${HEX}#${PASSWORD}`, referrer: `https://evil.test/${HEX}?p=${PASSWORD}`, title: PASSWORD.slice(0, 5) + HEX, name: 'unlock-try', data: { case: 'athliq', password: PASSWORD, cookie: 'mb_case=' + HEX }, cookie: 'mb_open=1', id: HEX };
	const r = clean('event', hostile, known);
	assert.equal(hasSecret(r), false, JSON.stringify(r));
	assert.deepEqual(r.data, { case: 'athliq' });
	assert.equal(r.url, '/work/athliq/full/');
	assert.equal(r.referrer, 'https://evil.test/');
});

console.log(`\n${n} tests passed`);
