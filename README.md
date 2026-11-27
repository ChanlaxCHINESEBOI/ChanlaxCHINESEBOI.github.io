# BobbyBoJangles Challenge List

An independent, mobile-friendly Geometry Dash challenge rankings website with a clean Pointercrate-inspired layout. **Owner: Ch4nlax** · **Discord: xgj7**.

This download is a **complete static website**, not a live hosted URL. It can be hosted using GitHub Pages, Cloudflare Pages, Netlify or any static web host. No npm, build process, backend server or database is required.

## What's included

- Your provided BobbyBoJangles logo in the top-left header (click to return to rankings), contact page and browser/site icons.
- Site name, page metadata and an image for social link previews.
- Google Sheets-powered challenge rankings, with level details, video links, search and filters.
- Statistics, BBJ rules, and a **Contact** tab featuring **Ch4nlax** and a **Copy username** button for **xgj7** on Discord.
- A light/dark-mode switch that remembers the visitor's theme preference.
- 30-second maximum challenge length and Top 3 verification video rules (manual moderation required).
- No made-up demo rankings in the release version.

**New to GitHub? Read [`SETTINGS_GUIDE.md`](SETTINGS_GUIDE.md) for step-by-step publishing and editing instructions.**

## Publish on GitHub Pages

1. In your GitHub account, create a **new public repository** for this website, e.g. `bobbybojangles-challenge-list`. Don't put the site into an unrelated repository.
2. Open the ZIP and upload **all the files inside the website folder** directly into the repository root: `index.html`, `app.js`, `styles.css`, `site-config.js`, images, the favicon files, `site.webmanifest` and `.nojekyll`. Make sure `index.html` is in the root, not inside another subfolder.
3. Commit the files.
4. Go to **Settings → Pages → Build and deployment**. Set **Source: Deploy from a branch**, select the `main` branch and `/ (root)` folder, then Save.
5. Use the URL shown in the Pages settings when deployment completes.

For the best chance of your custom favicon showing in **Google search results**, use a custom domain or a GitHub Pages domain where this website is the *host-level* site (such as a repository named exactly `your-username.github.io`). Google shows at most one favicon per hostname, so subfolder project sites can be less predictable. The favicon files and HTML tags are already included. **Google decides when/if it indexes and displays your icon**; making it available is not a guarantee. Search indexing can take days or weeks.

After you have a public URL, consider changing the `og:image` and `twitter:image` entries in `index.html` to the full absolute URL of `social-preview.png` so social share previews work more reliably. You can also add a canonical URL once you know your domain.

## Connect your Google Sheet

`site-config.js` is already set to this spreadsheet:

`https://docs.google.com/spreadsheets/d/15370WG7zVBZFkweZmiTJG-AFRXr4xZ6XX56ciEG7aws/edit?gid=0`

The live site reads the **public viewing copy** of your sheet from tab GID `0` using the Google Visualization endpoint. This does not grant strangers edit permission.

To let it load, open the spreadsheet and select **Share → General access → Anyone with the link → Viewer**. If Google still blocks public access to the visualization endpoint, use the sheet's **File → Share → Publish to web** option for only the non-sensitive list data you intend to make public. Do not expose private information.

The spreadsheet needs at minimum a `Name` or `Challenge` column. These additional columns are supported:

| Heading | What it controls |
| --- | --- |
| `Rank` | Position on the list |
| `Name` or `Challenge` | Challenge title (required) |
| `Creator` | Level maker |
| `Verifier` | Verifier |
| `Video` | Full YouTube/video URL |
| `ID` | Geometry Dash level ID |
| `Difficulty` | Difficulty label |
| `Status` | `main`, `extended` or `legacy` (optional) |
| `Description` | Details |
| `Records` | Completion notes |
| `Points` | Optional points |
| `Thumbnail` | Optional image URL |

Rank defaults to row position if omitted. If `Status` is blank, the list uses ranks 1–75 as Main, 76–150 as Extended and 151+ as Legacy; adjust in `site-config.js` if your list has different divisions.

Changes to the spreadsheet appear on site reload/refresh and are rechecked every five minutes while the site is open. Only editors who are permitted in the Google Sheet can edit the rankings. Anyone visiting the website can view them, but not edit.

**Important:** This release has `enableDemoIfSheetUnavailable: false`. If the Sheet cannot be loaded, the site shows an error and no fake levels, rather than pretending demo entries are the official rankings.

## Changing details

- **Site name, owner, Discord username, sheet and ranking boundaries:** edit `site-config.js` (see `SETTINGS_GUIDE.md` for every setting).
- **Replace logo:** replace `site-logo.png` (header/contact), the various `favicon*.png`/`.ico` image files, and `social-preview.png` (sharing image). The provided 44×44 logo was scaled to create these assets.
- **BBJ rules:** edit the rule cards in `index.html`.
- **Colors and themes:** edit the variable sections at the top of `styles.css`.
- **Discord contact:** the Copy button shares the `discordUsername` in `site-config.js`. A Discord username is not automatically a valid public profile URL, so the site does not invent one.

The site does not automatically accept level submissions, validate 30-second runtimes or verify video evidence. Those rules are intended for manual moderation.

This is an independent community project, not affiliated with Pointercrate or RobTop Games.
