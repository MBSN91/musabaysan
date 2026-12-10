// The home hero's ribbon and closing grid (components/ui/helix-ribbon-hero.tsx, approved by Musa 7 Dec 2026).
// The first six fill the closing grid, which is the way into the cases; all twelve ride the ribbon.
// Images in public/img/helix/, 3:2: the case covers captured from the live site, plus the ATHLIQ and
// Websites cards drawn in the site's fonts. adidas appears only as its redrawn cover.
import type { HelixProject } from '../components/ui/helix-ribbon-hero';

const I = '/img/helix/';
export const helixProjects: HelixProject[] = [
	{ src: I + 'adidas-store-app.webp', title: 'adidas store app', href: '/work/adidas-store-app/', note: 'Private case', state: 'locked' },
	{ src: I + 'adiclub-in-stores.webp', title: 'adiClub in stores', href: '/work/adiclub-in-stores/', note: 'Private case', state: 'locked' },
	{ src: I + 'happy-italy-app.webp', title: 'Happy Italy app', href: '/work/happy-italy-app/' },
	{ src: I + 'happy-italy-website.webp', title: 'Happy Italy website', href: '/work/happy-italy-website/' },
	{ src: I + 'athliq.webp', title: 'ATHLIQ', note: 'Case coming soon', state: 'soon', tapeText: 'Case coming soon' },
	{ src: I + 'websites.webp', title: 'Websites', note: 'Own studio' },
	{ src: I + 'r-glowtect.webp', title: 'Glowtect' },
	{ src: I + 'r-happy-system.webp', title: 'Happy Italy design system' },
	{ src: I + 'r-suits.webp', title: 'Made-to-measure suits' },
	{ src: I + 'r-barbershop.webp', title: 'Barbershop Dongen' },
	{ src: I + 'r-happy-web-menu.webp', title: 'Happy Italy menu' },
	{ src: I + 'r-connecting.webp', title: 'Connecting People' },
];
