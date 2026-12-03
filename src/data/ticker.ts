// Work in the hero ticker (concept C, picked by Musa on 3 Dec 2026): small pieces of real work ride between
// the ticker's words. Thumb i follows ticker line i (lines come from the CMS home global); extra thumbs go
// at the end of the set. Images are 248 px high (2x the desktop thumb) and load after the page has painted.
// adidas appears only as the redrawn wireframe, never as a real screen.
export type TickerThumb = { img?: string; wire?: string; w: number; h: number; label: string };

export const tickerThumbs: TickerThumb[] = [
	{ wire: 'adidas-bulkscan', w: 112, h: 248, label: 'adidas store app, redrawn' },
	{ img: '/img/ticker/happy.webp', w: 426, h: 248, label: 'Happy Italy, ordering and loyalty app' },
	{ img: '/img/ticker/athliq.webp', w: 112, h: 248, label: 'ATHLIQ, the client’s day' },
	{ img: '/img/ticker/suits.webp', w: 413, h: 248, label: 'Made-to-measure suits, website' },
	{ img: '/img/ticker/glowtect.webp', w: 397, h: 248, label: 'Glowtect, B2B web shop' },
];
