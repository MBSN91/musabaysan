# Umami on musabaysan.nl

Self-hosted Umami 3.5.1 at stats.musabaysan.nl (`~/analytics/umami`, website id `eaa23c31-f47f-4945-acee-52e68bfe7e0d`),
running next to Seline for about two weeks before deciding which one stays. Same setup as Barbershop Dongen.

## How it is wired

| Piece | File | What it does |
|---|---|---|
| Tag | `src/components/Umami.astro` (in `Site.astro`, under the Seline line) | Loads `/v/s.js` with `data-do-not-track`, `data-exclude-hash`, `data-performance`, a before-send that runs `clean()`, and the click/submit listeners for the events below |
| Tracker | `src/pages/v/s.js.ts` + `src/lib/tracker-pin.ts` | Serves the stats server's `script.js` only when its sha256 equals the pin, else `/* stats unavailable */` |
| Collect | `src/pages/v/api/send.ts` | Runs `clean()` again on every payload, drops other hosts, DNT and GPC, tags previews `preview`, forwards the visitor address as `X-Forwarded-For` (CF-Connecting-IP on the live domain, Netlify's address on previews) |
| Rules | `src/lib/analytics.ts` | `clean()`, the event list, `track()` |
| Tests | `tests/test_analytics.mjs`, `tests/test_tracker_pin.mjs`, `tests/test_send_proxy.mjs` | `node tests/<file>` |

Only `Site.astro` pages load it. The CMS admin is a separate app and `public/lab` boards are plain files.
Page views: a page change (the logo loader) is a real navigation, so every page counts once on load; `#work` and
`#about` jumps only change the hash and do not count.

## What is sent, and what never is

Sent: page path (`/work/<slug>/full/` included), `utm_*` parameters, the referring site's origin only (own pages as a
path), screen size, browser language, page title, Web Vitals (LCP, INP, CLS, FCP, TTFB as numbers), and the events.

Never: the case password or anything typed, cookies (the tracker sends none, the proxy forwards none), the hash, any
other query parameter (`?wrong=1` included), `/api/unlock`, `/v/...` or private case image paths, identify and error
sends. No cookie is set and nothing is written to storage.

## Events

| Event | Fields | Question it answers |
|---|---|---|
| `cv-download` | none | Do people come for the CV? |
| `email-click` | `from`: hero, footer | Does a visit end in contact? |
| `linkedin-click` | none | The other way to reach out |
| `case-open` | `case`, `from`: home, prev, next, index | Which cases pull people in; does the case index keep them reading? |
| `unlock-try` | `case` (once per page load) | How many try the private cases |
| `unlock-ok` | `case` | How many of them get in |
| `track-play` | `track` (public Spotify id) | Does anyone play the music |
| `theme-switch` | `to`: light, dark | Is the light theme used |

## Speed (Web Vitals)

Umami 3.5.1 stores them as `website_event` rows with `event_type = 5` and the columns `lcp`, `inp`, `cls`, `fcp`,
`ttfb`, and shows them under Website, Performance (p50/p75/p95 per page). Those rows carry no hostname and no tag,
so `/v/api/send` forwards vitals only from `musabaysan.nl` / `www.musabaysan.nl`; a preview or local run gets
`{"vitals":"not stored off the live site"}` and nothing is stored. The dashboard's Performance page is then live
traffic only. For your own queries, the visit join below also keeps anything else out:

```sql
select url_path, count(*), percentile_cont(0.75) within group (order by lcp) as lcp_p75
from website_event p
where p.website_id = 'eaa23c31-f47f-4945-acee-52e68bfe7e0d' and p.event_type = 5
  and exists (select 1 from website_event v where v.visit_id = p.visit_id and v.event_type = 1
              and v.hostname in ('musabaysan.nl', 'www.musabaysan.nl'))
group by 1;
```


## Upgrading Umami

A new Umami image changes `script.js`: update `UMAMI_SCRIPT_SHA256` in `src/lib/tracker-pin.ts` to
`curl -s https://stats.musabaysan.nl/script.js | sha256sum` and run `node tests/test_tracker_pin.mjs`, or the site
silently stops counting (it serves the empty script).

## After go-live, check

- `curl -s https://www.musabaysan.nl/v/s.js | sha256sum` equals the pin.
- `curl -s https://www.musabaysan.nl/ | grep -c seline.js` is 1, and the Umami tag is there once.
- One real visit shows `/v/api/send` 200 and a row with hostname `www.musabaysan.nl`, no tag, country NL (this is
  the first test of the CF-Connecting-IP path).

## Removing it

Revert the Umami commits on the branch (or delete the `<Umami />` line in `Site.astro` for a quick off switch);
Seline is untouched by all of them.
