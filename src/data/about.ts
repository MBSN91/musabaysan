// The personal blocks of the About section: the favourite track on the record behind the portrait, "Working with
// me", "On rotation", "What I believe" and the photo strip. Not in the CMS: edit here. The letter itself (title,
// portrait, paragraphs) still comes from the CMS through content.ts.
// Tracks: the id is the part after /track/ in a Spotify link. Title and artist are written as Spotify gives them.
// Photos: files in public/img/about/, any width, about 500 px high. The strip shows only when there are photos.
// Shelves ("When I'm not designing"): Musa's favourite games on one, his favourite series and movies on the other
// (his lists of 8 Dec 2026). Not books: a game stands in an Xbox case (PC for a game that is not on Xbox), a series
// or movie in a DVD case (styles/shelf.css draws the cases, scripts/shelf.ts moves them).
// Every item shows its official cover (Musa's decision of 8 Dec 2026): img is a file in public/img/about/, cut to
// the picture area of its case by ~/.hermes/plans/drafts/about-20261207/src/shelf/covers.py. The art belongs to
// its owners; the credit line under the shelves was removed on Musa's ask (10 Dec 2026). The platform on a case is plain text, never the platform's logo.
// title is what stands on the spine and is read out; note is Musa's own remark and shows under the shelf when the
// case is out; sticker is a short one on the case itself; tone is the spine's colour, taken from the cover.
// Without img, kind picks one of our own drawn covers (src/art/shelf/<kind>.svg).
// Sizes are px on a desktop screen and belong to the case (shelf.css has the same numbers for the picture area):
// t = spine width, h = height, w = cover width as a share of the height. An item may bring its own.
// Musa's wife and daughter, the mountain bike and the sim rig stand under the shelves as drawings and are not in
// these lists (components/About.astro). Family is not a shelf item: Musa, 8 Dec 2026, "wife and daughter, not a book".
export type Track = { id: string; title: string; artist: string };
export type AboutPhoto = { img: string; alt: string; w: number; h: number };
export type Case = { t: number; h: number; w: number };
export type ShelfItem = Partial<Case> & { title: string; note?: string; sticker?: string; img?: string; platform?: 'xbox' | 'pc'; tone?: string };
export type Shelf = Case & { name: string; kind: 'game' | 'film'; items: ShelfItem[] };
const XBOX: Case = { t: 34, h: 330, w: 262 / 330 };
const DVD: Case = { t: 32, h: 344, w: 237 / 344 }; // PC games come in the same case

export const more: {
	favourite?: Track;
	rotation: Track[];
	working: [title: string, text: string][];
	beliefs: [statement: string, text: string][];
	shelves: Shelf[];
	photos: AboutPhoto[];
} = {
	favourite: { id: '60eOMEt3WNVX1m1jmApmnX', title: 'Live in the Moment', artist: 'Portugal. The Man' },
	rotation: [
		{ id: '2UZCw8CCbmOHxfWNOJmik4', title: 'Una Mattina - Symphonic Version', artist: 'Imperial Orchestra, Alexander Dulin' },
		{ id: '6ipyu0Am4avjFkBcFAhVAz', title: 'Bul Beni', artist: 'Ezhel' },
		{ id: '3lDYfIb9QHWdHcIIlkJeue', title: 'Nevada - Slowed + Reverb', artist: 'Vicetone, Cozi Zuehlsdorff' },
		{ id: '6TqLxSmpVTdpw9aVLjWgvX', title: 'Down Down - Edit', artist: 'Noisecontrollers' },
		{ id: '5DYMuWtQyr1J9Af0SMrDz8', title: 'Live Forever', artist: 'Headhunterz' },
		{ id: '2Foc5Q5nqNiosCNqttzHof', title: 'Get Lucky (Radio Edit)', artist: 'Daft Punk, Pharrell Williams, Nile Rodgers' },
		{ id: '5FjH6ebBxskgZqCRhLuXpR', title: 'Pirates of the Caribbean - Epic Love Theme ("Marry Me") - Epic Version', artist: 'Pianistec' },
	],
	working: [
		['I go where the product is used', 'Stores, tills, gym floors. I test with the people who use it, where they use it. Their workarounds show what to fix first.'],
		['I bring a prototype, not a deck', 'I work close to the code and prototype in it, so an idea reaches real people fast.'],
		['I speak up for users and for the numbers', 'Design also has to hit the business KPIs. I look for the balance and make sure product and development back the direction.'],
		['Nothing is solo', "The work is a team's work. I pull developers and product in early and share what I learn along the way."],
		['I put AI agents to work', 'Agents help me in research, prototyping and documentation. The judgement stays with people.'],
	],
	beliefs: [
		['The best insights come from watching people use what we made.', 'A dashboard shows what happened. Standing next to someone shows why.'],
		['Design has two clients: the person using it and the business behind it.', 'When it only works for one of them, it does not last.'],
		['A working prototype settles what a meeting cannot.', "Put something real in people's hands early. Opinions get shorter when everyone can try it."],
		["The setting changes, the job doesn't.", 'A restaurant table, a store till, a gym floor: find out what people actually do and make the next step obvious.'],
		['Nothing good is made solo.', 'Researchers, developers, product owners and the people on the floor all shape the result.'],
	],
	shelves: [
		{ name: 'Favourite games', kind: 'game', ...XBOX, items: [
			{ title: 'GTA VI', platform: 'xbox', img: '/img/about/gta-vi.webp', tone: '#3A1638' },
			{ title: 'Old School RuneScape', note: 'maxed account', sticker: 'Maxed account', platform: 'pc', ...DVD, img: '/img/about/old-school-runescape.webp', tone: '#1D3346' },
			{ title: 'Hades', platform: 'xbox', img: '/img/about/hades.webp', tone: '#4A1712' },
			{ title: 'The Witcher 3', platform: 'xbox', img: '/img/about/the-witcher-3.webp', tone: '#23282C' },
			{ title: 'Elden Ring', platform: 'xbox', img: '/img/about/elden-ring.webp', tone: '#16302B' },
			{ title: 'Halo', note: 'The Master Chief Collection', platform: 'xbox', img: '/img/about/halo.webp', tone: '#2B3320' },
		] },
		{ name: 'Favourite series and movies', kind: 'film', ...DVD, items: [
			{ title: 'Succession', img: '/img/about/succession.webp', tone: '#33241C' },
			{ title: 'Game of Thrones', img: '/img/about/game-of-thrones.webp', tone: '#26282A' },
			{ title: 'James Bond', note: 'the Daniel Craig films', img: '/img/about/james-bond.webp', tone: '#12343A' },
			{ title: 'Better Call Saul', img: '/img/about/better-call-saul.webp', tone: '#2B2622' },
			{ title: 'Attack on Titan', img: '/img/about/attack-on-titan.webp', tone: '#4A2412' },
			{ title: 'Dragon Ball Super', img: '/img/about/dragon-ball-super.webp', tone: '#15335A' },
			{ title: 'Interstellar', img: '/img/about/interstellar.webp', tone: '#25303A' },
			{ title: 'Inception', img: '/img/about/inception.webp', tone: '#14303F' },
		] },
	],
	photos: [],
};
