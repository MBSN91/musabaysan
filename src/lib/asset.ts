// A public file's URL with a short content hash (/img/x.webp?v=1a2b3c4d), so a replaced image gets a new URL.
// Why: /img/* is cached for a while by Cloudflare and by browsers (public/_headers). A photo replaced under the
// same name kept being served in its old version on the live site (the lime hero photo, a day after the blue one
// went in). Build time only: call it from Astro frontmatter of prerendered pages, never from a browser script.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const seen = new Map<string, string>();

export function v(path: string): string {
	if (!path.startsWith('/') || path.includes('?')) return path;
	let out = seen.get(path);
	if (out === undefined) {
		const file = process.cwd() + '/public' + path; // the build runs from the repo root
		out = existsSync(file) ? path + '?v=' + createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8) : path;
		seen.set(path, out);
	}
	return out;
}
