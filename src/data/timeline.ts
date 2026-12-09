// The stops of the "2013 to now" timeline on the home page (direction A "Arc, deeper", Musa's pick of 9 Dec 2026,
// decision note ~/Vaults/Memory/decisions/2026-12-09-timeline-arc-deeper.md). Not in the CMS: the CMS replaces
// `home` wholesale and its years schema has only year/title/text. The section bar and title still come from the CMS
// (home.years.bar). The title lives here since 9 Dec 2026 (Musa: not "2013 to now" but something like "my history");
// the CMS still holds the old title, which this one overrides. Edit the stops here.
// Every line comes from Musa's CV or facts he confirmed. Never: the RFID bulk-scanning story, "four teams",
// "only/sole", internal app names, "BSc". No em dashes.
// year is the label on the arc; when is the period; points are the proof lines (2 to 4); num is the one figure that
// counts up (value) or stands as words (text); label says what the figure is.
export const title = 'How I got here';

export type StopNum = { value?: number; text?: string; pre?: string; suf?: string };
export type Stop = { year: string; when: string; org: string; role: string; points: string[]; num: StopNum; label: string };

export const stops: Stop[] = [
	{
		year: '2013', when: 'Sep 2013 to now', org: 'MBSN', role: 'Freelance designer',
		points: [
			'Campaigns for print and digital: POS, product photography, social ads and motion.',
			'Research, UX and UI for small businesses, and the front-end code to go with it.',
			'Studied Communication & Multimedia Design at Avans next to the studio, graduated in 2018.',
		],
		num: { value: 13, suf: ' years' }, label: 'own studio, still running',
	},
	{
		year: '2020', when: 'Jan 2020 to Jul 2021', org: 'Happy Italy', role: 'UX Designer',
		points: [
			'Redesigned and built the website: three separate ordering links became one Order button.',
			'Designed the ordering and loyalty app, tested with guests.',
			'Set up a design system and handed it to the developers.',
		],
		num: { text: '3 → 1' }, label: 'ordering links became one button',
	},
	{
		year: '2021', when: 'Aug 2021', org: 'adidas', role: 'Contractor, store apps',
		points: [
			'Research and workshops on bringing the separate store apps into one app.',
			'Five prototypes of the merged app in ProtoPie.',
		],
		num: { text: '7 → 1' }, label: 'store apps brought into one',
	},
	{
		year: '2022', when: 'Jul 2022', org: 'adidas', role: 'Manager UX Design',
		points: [
			'One app for store work on iPhone and iPad.',
			'The employee-app design system, with developers and retail UX designers.',
		],
		// TODO(Musa): the 2026 usage figure of the store app is still to come from Musa. Until then this stop
		// ships with the 30,000+ the rest of the site uses; replace value (and label if needed) when he sends it.
		num: { value: 30000, suf: '+' }, label: 'store employees use the app',
	},
	{
		year: '2023', when: '2023', org: 'adidas', role: 'Research with store staff',
		points: [
			'Led feedback sessions, card sorts and online tests with colleagues from the UX team.',
			'93% of 60 store staff said the product filters I designed help them serve customers.',
		],
		num: { value: 43, pre: '+' }, label: 'NPS on my product filters',
	},
	{
		year: '2025', when: '2025 to now', org: 'ATHLIQ', role: 'My own product',
		points: [
			'Trainer app, web portal and backend, designed and built with Claude Code.',
			"Clay-style characters made in ComfyUI explain each member's progress.",
		],
		num: { text: 'In testing' }, label: 'on TestFlight and Play testing',
	},
	{
		year: 'Now', when: '2026', org: 'adidas', role: 'Digital Experience Designer',
		points: [
			'Mapped the member journey in stores; the broken flows it exposed were fixed within weeks.',
			'Organised a two-day hackathon where squads built working prototypes with AI.',
			'Run my own team of AI agents for research, prototyping and documentation; AI in my work since the first ChatGPT.',
		],
		num: { value: 1300 }, label: 'stores in 45 countries',
	},
];

/** The figure as it reads when it has finished counting (also the text without script). */
export const fmtNum = (n: StopNum, v = n.value ?? 0) => n.text ?? (n.pre ?? '') + Math.round(v).toLocaleString('en-US') + (n.suf ?? '');
