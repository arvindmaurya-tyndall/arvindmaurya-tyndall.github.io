# Arvind Kumar Maurya, personal research website

A static site with no server code, database, forms, cookies or third-party scripts. The one outside request is the Flag Counter image in the Contact section (visitors by country; statistics at https://s05.flagcounter.com/more/IA0R), loaded on the published site only. Everything the page shows comes from one file: `docs/assets/js/content.js`.

## Folder layout

```
docs/                  the published website (served by GitHub Pages)
  index.html
  assets/css/site.css
  assets/js/content.js all text, records, links and figure credits
  assets/js/app.js     builds the page from content.js
  assets/js/das.js     hero DAS simulation
  assets/js/demos.js   interactive research illustrations and the DAS section demo
  assets/fonts/        IBM Plex (SIL Open Font Licence)
  figures/             images
  media/               experiment videos (mp4) and their poster frames
  _headers             security headers for Netlify / Cloudflare Pages
  favicon.svg, favicon-48.png, apple-touch-icon.png   site icons
  404.html             page-not-found page
editor/                local editor for content.js (not published)
tools/index.template.html   the page markup with empty record containers
tools/prerender.js     writes the records from content.js into docs/index.html
.github/workflows/prerender.yml   runs prerender.js on GitHub after each push
```

## Search engines and the static copy

`docs/index.html` holds a full copy of every record (publications, patents, talks, collaborations, profile), so search engines and readers without JavaScript see the whole page. When JavaScript runs, `app.js` clears that copy and rebuilds it from `content.js`, so visitors always see the current content.

The copy is produced from `tools/index.template.html`. Edit markup there, not in `docs/index.html`, which is overwritten. After you push a change to `content.js`, the GitHub workflow rebuilds `docs/index.html` and commits it within a few minutes (check the Actions tab). To run it yourself: `cd tools && npm install && npx playwright install chromium && node prerender.js`.

When content changes, also update `<lastmod>` in `docs/sitemap.xml`.

## Updating content

1. Open `editor/index.html` in your browser (double-click it). It loads the current content automatically.
2. Edit fields, add or remove entries, or reorder them with the arrows. New entries are added at the top of each list.
3. Click "Download content.js" and replace `docs/assets/js/content.js` with the downloaded file.
4. Open `docs/index.html` to check, then publish (below).

If the editor shows "Could not load content.js", use "Open content.js" and pick the file from `docs/assets/js/`.

Notes:
- Records (journals, proceedings, patents, presentations) are sorted by `date` automatically. Use `YYYY-MM` or `YYYY`.
- A † after a name marks equal contribution. "A. K. Maurya" is shown in bold automatically.
- A talk that is also published in proceedings belongs in `proceedings` only. The page also drops any presentation whose title matches a proceedings entry.
- `related` in a research area lists the DOIs of matching journal or proceedings records (or the exact title when there is no DOI) and `patent:NUMBER` for patents. They appear as Related work in the left column, which stays in view while the demos scroll past.
- `collaborations` lists labs from the affiliations on joint papers: `name`, `url` (lab or department page), `place`, `note`, `people` (each with `name`, `scholar` as a Google Scholar https link, optional `note`) and `works`.
- `vernier` is the two-cavity nano and micro displacement model (Opt. Lett. 49, 3588, 2024).
- `otdr` is the phase-sensitive OTDR model in the Distributed acoustic sensing section. It is placed in the page template, not chosen in `content.js`; its lede, three stage lines and application chips are the `das` entry in `content.js`.
- `profile` is the fibre-tip Fabry-Perot imaging model (J. Phys. D 58, 325102, 2025) and `pulse` is the virtual-Vernier pulse patch model (J. Lightwave Technol. 44(23), 10487, 2026).
- `demo` in a research area can be `vernier`, `acoustic`, `minnaert`, `profile`, `pulse`, `vortex`, `traffic`, several of these separated by commas (for example `vortex,traffic`), or left empty.
- Links must start with `https://`. Other links are ignored by the site on purpose.
- You can also edit `content.js` directly in any text editor; it is plain JSON after `window.SITE_CONTENT =`.

## Adding figures

Put the image in `docs/figures/` and add an entry under the research area's `figures` with `src` (for example `figures/my-figure.jpg`), `caption`, `credit` and `link`.

Videos work the same way: put the mp4 (H.264) and a poster image in `docs/media/` and add an entry under the area's `videos` with `src`, `poster`, `caption`, `credit` and `link`. Keep each file small, ideally under 5 MB.

Only use figures you are allowed to reuse. At the time of building:
- Optics Express 2026 (Optica Open Access Publishing Agreement) and APL Engineering Physics 2026 (CC BY-NC 4.0) allow non-commercial reuse with attribution.
- The Optics Letters 2024 Supplement 1 is CC BY 4.0. The main Optics Letters article is not open access.
- IEEE and ACS articles here are not open access, so their figures are not used. Their content is represented by original illustrations instead. The J. Phys. D (IOP) figures are used under IOP's policy allowing authors to post their accepted manuscript on a personal website. Check the publisher's author-reuse policy before adding any others.

Keep images under about 300 KB (JPEG, around 1400 px wide).

## Figure previews

The page shows small previews of the figures and loads the full image only when a figure is opened. Previews live in `docs/figures/thumbs/` with the same file name as the figure and the extension `.webp` (480 px wide; the portrait is 320 px). A figure without a preview still works, it just loads the full image. If you replace a figure, replace or delete its preview too. To make one: `cwebp -q 80 -resize 480 0 docs/figures/NAME.jpg -o docs/figures/thumbs/NAME.webp`.

The simulations load only when you scroll near them, and the videos load only when played.

## Publishing

The live site is https://arvindmaurya-tyndall.github.io, served by GitHub Pages from the `docs` folder of the repository `arvindmaurya-tyndall/arvindmaurya-tyndall.github.io`.

To update it after editing:
- On github.com: open the repository, go to `docs/assets/js/`, click `content.js`, then the pencil icon (or "Add file" > "Upload files" to replace it). Commit, and the site updates within a minute or two.
- Or with git: replace the file locally, then `git add -A && git commit -m "Update" && git push`.

New figures go in `docs/figures/` the same way.

GitHub Pages ignores `_headers`, but the page carries its own Content-Security-Policy in a meta tag. If you later move to Netlify or Cloudflare Pages, publish the `docs` folder and the extra headers apply automatically.

## Security

What is in place:
- No backend, login, forms or database, so there is nothing on the site to break into.
- A strict Content-Security-Policy: only scripts, styles, fonts and images from the site itself can load. No inline scripts.
- Content is inserted as plain text, never as HTML, and only `https:` and `mailto:` links are allowed.
- Clickjacking, MIME sniffing and referrer leakage are blocked through `_headers` (on hosts that support it).
- The email address is assembled in the browser on click, which deters simple address harvesters.
- Fonts are self-hosted, so visitors are not tracked by a font CDN.

No website can be guaranteed hack-proof. The realistic risk for a static site is someone getting into the hosting or GitHub account, so:
- Turn on two-factor authentication for the hosting provider, GitHub and your domain registrar.
- Do not commit passwords or private documents to the repository.
- Keep a copy of this folder as a backup.

## Google Search Console

`docs/google404131413185e6b3.html` proves ownership of the site to Google. Do not delete or rename it.
