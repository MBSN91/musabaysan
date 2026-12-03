// Cases that are "coming soon": shown on the home page with a Coming soon label, but no case page is built
// and nothing links to one, so /work/<slug>/ falls through to the /work/* redirect in public/_redirects.
// ATHLIQ: Musa, 3 Dec 2026 ("It should not be reachable and readable page").
export const soonSlugs: string[] = ['athliq'];
export const isSoon = (slug: string) => soonSlugs.includes(slug);
