// Cases that are "coming soon": shown on the home page with a Coming soon label, but no case page is built
// and nothing links to one, so /work/<slug>/ falls through to the /work/* redirect in public/_redirects.
// ATHLIQ: Musa, 3 Dec 2026 ("It should not be reachable and readable page"), and again on 10 Dec 2026 ("lets keep the
// athliq case on coming soon, but lets keep the case youve build"). Its story stays in the CMS, and the slug stays in
// locked.json too, so the build keeps its images out of public/. Coming soon wins over locked: no page, no unlock,
// no full story and no images, not even with the password (the routes below check isSoon first).
export const soonSlugs: string[] = ['athliq'];
export const isSoon = (slug: string) => soonSlugs.includes(slug);
