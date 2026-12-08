// The personal blocks of the About section: the favourite track on the record behind the portrait, "Working with
// me", "On rotation", "What I believe" and the photo strip. Not in the CMS: edit here. The letter itself (title,
// portrait, paragraphs) still comes from the CMS through content.ts.
// Tracks: the id is the part after /track/ in a Spotify link. Title and artist are written as Spotify gives them.
// Photos: files in public/img/about/, any width, about 500 px high. The strip shows only when there are photos.
// Shelf ("When I'm not designing"): Musa's favourite games and series or movies. Not books.
// A game or series shows its official cover (Musa's decision of 8 Dec 2026): img is a file in public/img/about/,
// made by ~/.hermes/plans/drafts/about-20261207/src/shelf/covers.py; band is the platform strip above a game's
// cover, tone the spine's [colour, text colour]. The art belongs to its owners; the page says so under the shelf.
// Without img, kind picks one of our own drawn covers (src/art/shelf/<kind>.svg) and its colours (styles/shelf.css).
// title is what it is (on the spine, and read out), note says what kind of thing it is.
// t = spine width and h = height in px on a desktop screen, w = cover width as a share of the height: for an
// official cover, w x h must give the picture's own shape (minus 34 px of height when there is a band).
// Musa's wife and daughter, the mountain bike and the sim rig stand under the shelf as drawings and are not in
// this list (components/About.astro). Family is not a shelf item: Musa, 8 Dec 2026, "wife and daughter, not a book".
export type Track = { id: string; title: string; artist: string };
export type AboutPhoto = { img: string; alt: string; w: number; h: number };
export type ShelfItem = { kind: 'album' | 'game' | 'film'; title: string; note?: string; img?: string; band?: string; tone?: [colour: string, text: string]; t: number; h: number; w: number };

export const more: {
	favourite?: Track;
	rotation: Track[];
	working: [title: string, text: string][];
	beliefs: [statement: string, text: string][];
	shelf: ShelfItem[];
	photos: AboutPhoto[];
} = {
	favourite: { id: '60eOMEt3WNVX1m1jmApmnX', title: 'Live in the Moment', artist: 'Portugal. The Man' },
	rotation: [
		{ id: '2UZCw8CCbmOHxfWNOJmik4', title: 'Una Mattina - Symphonic Version', artist: 'Imperial Orchestra, Alexander Dulin' },
		{ id: '6ipyu0Am4avjFkBcFAhVAz', title: 'Bul Beni', artist: 'Ezhel' },
		{ id: '3lDYfIb9QHWdHcIIlkJeue', title: 'Nevada - Slowed + Reverb', artist: 'Vicetone, Cozi Zuehlsdorff' },
		{ id: '6TqLxSmpVTdpw9aVLjWgvX', title: 'Down Down - Edit', artist: 'Noisecontrollers' },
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
	shelf: [
		{ kind: 'game', title: 'GTA VI', note: 'Game, on Xbox', img: '/img/about/gta-vi.webp', band: 'XBOX SERIES X', tone: ['#107C10', '#FFFFFF'], t: 54, h: 330, w: 0.812 },
		{ kind: 'film', title: 'Attack on Titan', note: 'Series', img: '/img/about/attack-on-titan.webp', tone: ['#15110E', '#D8CBB3'], t: 56, h: 344, w: 0.667 },
	],
	photos: [],
};
