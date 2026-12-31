# Edit log and standing decisions

This is a record for future edits. The live site is https://arvindmaurya-tyndall.github.io/ and GitHub Pages serves the `docs/` folder of this repository. All page content lives in `docs/assets/js/content.js`. When you change CSS or JS, bump the `?v=` number in `docs/index.html`.

## Standing decisions

- Publications: a talk that also has a proceedings paper is listed under proceedings only, and `app.js` drops any presentation whose title matches a proceedings entry. The ISHMT-ASTFE 2023 talk "Photonic crystal fiber interferometer for flow sensing and measurement" is an oral presentation only. Keep it under presentations.
- The FiO 2026 poster stays as it is.
- Demo captions are generic. They don't cite a paper or author ("Maurya et al." and similar). They describe the physics and give the numbers.
- Don't copy figures from IEEE all-rights-reserved papers, such as the JLT 2026 pulse patch paper, onto the site.
- CV sync: the CV is served at docs/cv/Arvind-Kumar-Maurya-CV.pdf, built from 'Arvind Kumar Maurya CV 2026-12.docx' in the Arvind CV folder. Any change to publications, patents, positions, awards or service in content.js must also go into the CV docx, be re-exported to PDF and copied here in the same commit. The CV shows the Tyndall email only.
- 31 Dec 2026: removed from the CV docx (C:\LabUser\Arvind\Arvind Personal Documents\IIT Bhubaneswar\Arvind CV\Arvind Kumar Maurya CV 2026-12.docx on the Tyndall PC) and re-exported: the ISRO project demonstration bullet, the MSc project and supervisor details, and the Yokohama National University collaboration bullet. The Yokohama collaboration stays on the website.
- DAS hero detection view: viridis on an even indigo background, drawn from the unaveraged z (zRow); picks still use the averaged z.
- Writing style: plain and direct, no em dashes, sentence-case headings. No AI credits on the site.

## Collaborations section

The labs come from the affiliations on joint papers and patents. Names link to Google Scholar and lab names link to the lab or department website.

- Nanophotonics and Plasmonics Laboratory, IIT Bhubaneswar (PhD group, https://nanoplasmo.wixsite.com/rjgroup): Rajan Jha (Professor, PhD supervisor), Kalipada Chatterjee (Postdoc, DTU), Pratik Mishra (Postdoc, IISc Bangalore), Pintu Gorai (Postdoc, IIT Madras), Ritesh Kumar (Assistant Professor, SPNREC Araria), Sumit Dass (Assistant Professor, KIIT University)
- Thermal and Fluid Transport Laboratory, IIT Patna: Rishi Raj (Professor), Md Quamar Alam, Avinash Upadhyay, Soumya Kanti Hazra
- Applied Fluids Group, IIT Bhubaneswar: Venugopal Arumuru (Professor)
- School of Mechanical Sciences, IIT Bhubaneswar: Gaurav Bartarya (Professor)
- School of Infrastructure, IIT Bhubaneswar: Pratik R. Jaiswal, Umesh Chandra Sahoo (Professor)
- VSB – Technical University of Ostrava: Jan Nedoma (Professor)
- Department of Physics, University of Aveiro: Carlos Marques (Professor, also VSB)
- Mizuno Group, Yokohama National University: Yosuke Mizuno (Professor)
- Karuna Kar Nanda (IISc) was removed from collaborations at the owner's request. He still appears in the ACS Applied Optical Materials author list.
- No title is shown yet for Md Quamar Alam, Avinash Upadhyay, Soumya Kanti Hazra or Pratik R. Jaiswal.

## Research areas

- Each area has a `related` list: DOIs, exact titles for records without a DOI, or `patent:NUMBER`. It appears as Related work in the left column, which stays in view on desktop.
- Demo `profile` models fibre-tip Fabry-Perot imaging. The tip is 500 µm above the sample, the stage does a raster scan, and each 256-pixel spectrum is spline-fitted. FSR from consecutive dips gives L = λiλi+1/2n·FSR, and the height is z = 500 µm − L. The sample is a 500 × 500 µm calibration grid with Ra 3.35 µm nominal and 3.30 µm measured.
- Demo `pulse` models the PDMS patch with a 440 µm air gap and a gold-coated facet. The measured FSR is 2.98 nm and the virtual reference is 2.74 nm, so δ = 0.24 nm and M ≈ 11.4. The traces mark S, T, DN and DW. The cavity change in the drawing is enlarged, and the direction it changes is a drawing choice.
- Demo `vernier` models the reconfigurable two-cavity interferometer for nano and micro displacement (Opt. Lett. 49, 3588, 2024, doi 10.1364/OL.531327, listed in the first research area's related work). Two air-gap fibre-tip cavities sit in series through circulators and the spectrum is R_C = R_R + R_S. Nanoscale mode: FSR_R 1.450 nm, FSR_S 1.356 nm (L_S 885.87 µm), δ 0.094 nm, envelope period about 20.9 nm, M ≈ 15.4, about 27 pm/nm against 1.75 pm/nm for one cavity, 10 nm and 100 nm steps up to 1000 nm. Microscale mode: the reference cavity is lengthened, not bypassed, so δ approaches FSR_S, the envelope fades and the length comes from the fringe spacing (1 to 1000 µm, 0.2 µm). Buttons: Automatic, Nanoscale, Microscale. Sliders: target shift or cavity length, and detuning δ (off in microscale mode). The 10 mm reference gap, the 175 pm interrogator resolution used for the fade and the noise levels are illustrative choices, not values from the paper. The Opt. Lett. main article is all rights reserved, so no figure or text is copied from it.
- Demo `profile` has a Scan speed control: Slow (default), Normal and Fast. Slow follows the first 24 points at 4 per second with the stage, spectrum and dip-finding steps shown, speeds up over the next 96 points, then fills line by line, so the whole 64 × 64 map takes about 77 s. Normal is 32 points per second and Fast 256 (the old default).
- The ACS Applied Optical Materials 2025 paper has no research area. It is listed under publications only.

## Distributed acoustic sensing section

- The section (`#das`, heading "Distributed acoustic sensing") holds the demo `otdr`, a simulated phase-sensitive OTDR. The two DAS parts of the page have separate jobs: the hero panel (das.js) shows what a cable hears (ship, whale call, earthquake), and this section shows how one measurement is made and what sets the spatial resolution. The section text is written as a general description, like the research areas, not as instructions. Caption: "Taps closer than the gauge length plus pulse width merge into one event." `window.DAS.trigger` is still in das.js but nothing calls it now.
- One canvas with four bands: the cable with the travelling pulse and the disturbance marker, backscatter intensity for two pulses (fading channels marked), the waterfall (newest row at the bottom, same colour scale as the hero) and the phase change over the gauge length for the newest row. The three stage lines Send, Scatter and Listen (`das.steps` in content.js) light up in turn.
- Sources: One tap (2 Hz on a 2 m section) and Two taps (2 Hz and 3 Hz, each on a 2 m section), both in a 400 m window. Sliders: separation 2 to 60 m (default 6 m, active only for Two taps), position, gauge length 2 to 50 m, cable length 1 to 100 km. The waterfall footer says whether the two taps are resolved: they count as resolved when the separation is larger than gauge + pulse width (5.1 m), otherwise "responses overlap". The vessel, whale and earthquake sources were removed from this section in v32 because the hero panel already shows them.
- Numbers in the readout: n = 1.468; a 50 ns pulse is 10.2 m long in the fibre and gives a 5.1 m spatial width; sampling at 100 MS/s gives 1.02 m channels; pulse rate up to c/2nL (2.04 kHz at 50 km) and acoustic band half of that; channels = L/1.02 m (48,967 at 50 km); resolution ≈ gauge + pulse width (15.1 m at 10 m gauge, a rule of thumb); arrival time t = 2nz/c; 1 rad ≈ λ/(4πnξ) = 108 nm of stretch over the gauge, with ξ = 0.78 at 1550 nm.
- Illustrative choices, not measurements: strain amplitudes, noise and fading levels, waterfall row intervals (rows are decimated, not one per pulse), and the slowed pulse flight. The canvas says simulated.
- Section height is about 717 px at 1280 px wide, 1088 px at 390 px and 1230 px at 320 px (it was about 950 px and 1850 px before the rebuild). The field chips sit on one scrolling line on phones. Lede, stage lines and chips are in `das` in content.js; the caption is in the template and in demos.js (keep both the same).
- Reserved heights: `#das .demo`, `.demo[data-demo=vernier]` and `.demo[data-demo=profile]` each share one min-height per width range between the placeholder and the live demo (block near the end of site.css). Update those if a demo changes height.

## Contact and records

- The contact email is the Tyndall address (`contact.emailUser` and `contact.emailDomain` in content.js). It is still assembled in the browser after the visitor clicks "Show email address".
- The Project Associate entry carries the duty note (single-photon counting and correlation unit). The fellowship is listed as "UGC Senior Research Fellowship".

## Design

- v38 palette: coral accent #ff8a80 (darker #b3362f on light backgrounds), plum-navy dark sections (#130f1a, #1b1524, #261d31), blush light sections (#faf7f6, #f4eeec) and teal #4fd1e0 kept as the second colour. The CSS variable is still called --amber. Light sections use soft gradients that start and end on the same tone (#faf6f5), so neighbouring sections blend. The colours inside the data plots (waterfall colour scale, sea in the hero scene) were left as they were. The favicon still uses the old navy and amber.

## Tabs

- v37: the page shows one section at a time. app.js adds a Home tab and the `tabs` class on `<html>`, then hides every section except the one named in the address (`#research`, `#contact`, or an id inside a section such as `#r-computational`). Back and Forward and the hero buttons switch tabs.
- Above 1100 px the links form a fixed list on the left (216 px). From 821 to 1100 px they stay in the top bar, and at 820 px and below they sit in the menu.
- Without JavaScript, and in the prerender, every section is shown and the page scrolls as before.
- The reserved demo heights were measured for full-width sections. With the side list, demos are narrower above 1100 px, so a placeholder can differ slightly from the live demo height.

## v40

- Patent statuses were checked on InPASS (Application Status) on 30 December 2026: 202531039626 first examination report issued (request for examination 14/05/2025, published 20/06/2025); 202431039103 and 202331053335 reply to examination report filed, in amended examination; 202331051062 at hearing stage. Recheck them before quoting.
- Home shows a Latest list: the three newest dated records from journals, proceedings, presentations and patents, linking to their tab. It is built in app.js, so it is not in the static copy.
- From 821 to 1100 px the tabs sit behind the menu button, as on phones.
- Favicon and PNG icons use the plum background (#1b1524) and the coral line.
- Tested in Edge, Firefox and WebKit (Safari's engine) at 1280, 900 and 390 px. WebKit was tested on a local http copy with upgrade-insecure-requests removed, because that directive sends local http requests to https.

## Security (v39)

- GitHub Pages ignores `_headers`, so `frame-ancestors` and `X-Frame-Options` never reach visitors. app.js hides the page when it is shown inside another site's frame and tries to open it at the top level instead.
- The page CSP meta tag adds `upgrade-insecure-requests`; `404.html` has it too.
- The prerender workflow can push to this repository, so its inputs are pinned: actions by full commit SHA (checkout and setup-node v4.4.0), Playwright at exactly 1.55.1 (it pins playwright-core itself), and `npm install --ignore-scripts`. Update these on purpose, not automatically.
- Tab addresses are matched only against the page's own section ids (no inherited object properties), so addresses such as `#constructor` open Home.

## Indexing

- `docs/index.html` is generated. Markup edits go in `tools/index.template.html`, then run `node tools/prerender.js` (or let the GitHub workflow do it after a push).
- The page ships with the records already in the HTML. app.js clears each container before rendering, so nothing is duplicated.
- The noscript note says only the simulations need JavaScript.
- Favicon: navy square with an amber fringe and a teal dot (favicon.svg, 48 px and 180 px PNGs).
- Update `lastmod` in sitemap.xml when content changes. Bump the `?v=` number in the template when CSS or JS changes.

## Performance and accessibility

- Scripts load with `defer` from the head. `demos.js` is not part of the first load: app.js fetches it (path in the `data-demos` attribute) when a demo comes within 800 px of the viewport. Until then each demo is a `.demo.pending` box holding its caption, with a reserved height per demo in site.css. If a demo changes height, update that reserved height.
- Figures show a WebP preview from `docs/figures/thumbs/{name}.webp` (480 px wide, 320 px for portrait) and open the original in the lightbox. A figure with no preview falls back to the original. See the Figure previews section in README.md.
- Videos use `preload="none"` with small posters. The hero waterfall pauses when it is off screen or the tab is hidden.
- Only the sans 400 and 600 fonts are preloaded. All font weights are kept.
- The CSP in `docs/_headers` and the page meta tag has `connect-src 'self'` so that speed-test tools can fetch robots.txt. Keep it.
- Left out on purpose: minified or bundled files (the source stays editable), `content-visibility`, structured data for individual papers and `citation_*` tags.
- Accessibility: contrast, touch target sizes, lightbox focus trap, Escape closes the menu, `aria-pressed` on demo buttons, live status lines, reflow at 320 px, 72 px anchor offset under the fixed header.
- Local Lighthouse 12.8 medians for the v30 build (before the DAS section rebuild): mobile 94 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance, accessibility, best practices, SEO). First mobile load is about 265 kB in 12 requests, down from about 3.1 MB in 27.
- v31 build (DAS section demo, slower profile scan): one local Lighthouse run gave mobile 96 / 100 / 100 / 100 and desktop 99 / 100 / 100 / 100. On wide screens the DAS section sits close to the first screen, so demos.js now loads early there; on phones it still loads on scroll.
- Reduced motion: when the device has animations switched off (Windows "Animation effects", macOS and iOS "Reduce motion"), the simulations show still frames. A "Play animations" button then appears in the hero panel and starts them for that browser tab (kept in sessionStorage, no cookie). It is hidden on devices with animations on.
- Tested in Chromium and Firefox at 1280, 820, 390 and 320 px. Safari could not be tested in the build environment.

## DAS panel: all lab event types with sound (das.js v43, das-audio.js v43, site.css v42)
- Events: subsea ship, whale call, earthquake, swell; onshore car, walking, running, longboard, fence climbing, cable handling, manhole, construction. Several can run at once.
- Channels are non-uniform: 60 onshore (about 17 m) and 180 subsea (about 61 m), so the road strip is a quarter of the width.
- Each event has a sound toggle. All sounds go through one mix bus (gain 1/sqrt(active voices)) and a compressor, so overlapping sounds merge without clipping. Audio starts only from a click and pauses when the panel is off screen.

## DAS panel: anchor drop, sound balance, event selection (das.js v44, das-audio.js v44)
- Anchor drop is illustrative only: random position, distance and wave speed each time. Do not put real or unpublished field values in the code or captions.
- Per-sound level trims (TRIM in das-audio.js) set from measured RMS; mix of all sounds peaks about -6 dBFS with no clipping.
- While a sound is on, its event repeats. A short event replaces a running ship unless the ship sound is on; starting a ship turns off sounds of short events.

## DAS panel: dolphin, humpback, airgun, trawling; swell surf (das.js v45, das-audio.js v45)
- New subsea signatures: dolphin clicks, humpback song, seismic airgun survey, bottom trawling. All parameters random and illustrative.
- Swell now adds surf noise near the shore once per period, so it shows in Detection; the swell itself stays below the detection band.

## DAS sound: small-speaker fix (das-audio.js v46)
- Low sounds (quake, anchor, footsteps, ship, airgun, construction) get a harmonic path (EXCITE in das-audio.js) so laptop speakers carry them. Whale call pitched up a little.
