// Cases that are "coming soon": shown on the home page with a Coming soon label, but no case page is built
// and nothing links to one, so /work/<slug>/ falls through to the /work/* redirect in public/_redirects.
// ATHLIQ was here from 3 Dec 2026 and became a private case on 9 Dec 2026 (src/data/locked.json).
export const soonSlugs: string[] = [];
export const isSoon = (slug: string) => soonSlugs.includes(slug);
