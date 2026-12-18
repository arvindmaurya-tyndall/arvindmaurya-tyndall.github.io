# Edit log and standing decisions

This is a record for future edits. The live site is https://arvindmaurya-tyndall.github.io/ and GitHub Pages serves the `docs/` folder of this repository. All page content lives in `docs/assets/js/content.js`. When you change CSS or JS, bump the `?v=` number in `docs/index.html`.

## Standing decisions

- Publications: a talk that also has a proceedings paper is listed under proceedings only, and `app.js` drops any presentation whose title matches a proceedings entry. The ISHMT-ASTFE 2023 talk "Photonic crystal fiber interferometer for flow sensing and measurement" is an oral presentation only. Keep it under presentations.
- The FiO 2026 poster stays as it is.
- Demo captions are generic. They don't cite a paper or author ("Maurya et al." and similar). They describe the physics and give the numbers.
- Don't copy figures from IEEE all-rights-reserved papers, such as the JLT 2026 pulse patch paper, onto the site.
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
- The ACS Applied Optical Materials 2025 paper has no research area. It is listed under publications only.

## Design

- Light sections use soft gradients that start and end on the same tone (#f6f7f4), so neighbouring sections blend. Dark sections use navy gradients.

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
- Local Lighthouse 12.8 medians for the v30 build: mobile 94 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance, accessibility, best practices, SEO). First mobile load is about 265 kB in 12 requests, down from about 3.1 MB in 27.
- Tested in Chromium and Firefox at 1280, 820, 390 and 320 px. Safari could not be tested in the build environment.
