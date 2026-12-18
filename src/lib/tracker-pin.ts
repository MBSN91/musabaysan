// Integrity pin for the Umami tracker served first-party at /v/s.js (src/pages/v/s.js.ts), the same pin as Barbershop
// Dongen (review t_5d9ba0a7 S2, OWASP A08). The script runs same-origin on every page, next to the private-case
// password form and the case cookie, so only the exact Umami 3.5.1 script.js is served; any other body (a changed or
// compromised stats server, an Umami upgrade) gives the empty script and the site simply stops counting.
// Upgrading Umami = update this hash to `curl -s https://stats.musabaysan.nl/script.js | sha256sum`, then run
// `node tests/test_tracker_pin.mjs`.
// node:crypto, not crypto.subtle: the Netlify function may run on Node 18, which has no global crypto.
import { createHash } from 'node:crypto';

export const UMAMI_SCRIPT_SHA256 = '8c5e17520ac5466715840b532e861f07813f2eda6273ad1a3aaedbfde68eefa3'; // umami 3.5.1

export const sha256Hex = (body: string): string => createHash('sha256').update(body, 'utf8').digest('hex');

export const matchesPin = (body: string, pin = UMAMI_SCRIPT_SHA256): boolean => sha256Hex(body) === pin;
