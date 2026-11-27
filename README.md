# BBJ Challenge List — website

A clean, Pointercrate-inspired Geometry Dash challenge ranking with **light and dark modes** and a built-in connection to your Google Sheet. The site is plain HTML/CSS/JavaScript and works on GitHub Pages without extra tools.

## What is included

- Light theme (default), dark theme (click the moon/sun button), and saved preference for future visits on the same browser.
- Main, Extended, Legacy, and All rankings, plus search and level detail pages.
- Creator/verifier credits, level IDs, optional verification videos, records, and summary statistics.
- BBJ community rules, including **30-second maximum challenge duration** and **mandatory video proof for the Top 3**.
- Google Sheets data updates when viewers refresh or every 5 minutes while a page is open.
- Mobile layout, blue geometric side decoration on wider screens, and small-screen navigation.

## 1. Edit the list using Google Sheets

The site is already configured in `site-config.js` to read this spreadsheet and tab:

`https://docs.google.com/spreadsheets/d/15370WG7zVBZFkweZmiTJG-AFRXr4xZ6XX56ciEG7aws/edit?gid=0`

To allow public read-only access, open the spreadsheet and choose **Share → General access → Anyone with the link → Viewer**. If the website still cannot access it, you might need **File → Share → Publish to web** for the relevant tab. Do not make private information public.

Only people you grant editing permission in Google Sheets can edit rankings. Site visitors cannot change the spreadsheet through the website.

Recommended headings (capitalization does not matter):

| Column | Purpose |
| --- | --- |
| `Rank` | Challenge position; sorts the list ascending |
| `Name` or `Challenge` | Level title (**required**) |
| `Creator` | Level creator |
| `Verifier` | Verifying player |
| `Video` | Public verification video URL |
| `ID` | Geometry Dash level ID |
| `Difficulty` | Difficulty label |
| `Status` | `main`, `extended` or `legacy` (optional) |
| `Description` | Extra level information |
| `Records` | Completion notes |
| `Points` | Optional points |
| `Thumbnail` | Optional image URL |

If no `Status` is given, ranks 1–75 are Main, ranks 76–150 are Extended, and 151+ are Legacy. Change those rank boundaries in `site-config.js`.

When the sheet cannot be read, the starter website shows **labelled sample entries** so you can inspect the design. These are not your real rankings. Set `enableDemoIfSheetUnavailable: false` in `site-config.js` to avoid sample entries once you publish.

## 2. Customize it

- **Website name, description, ranking ranges, spreadsheet URL:** edit `site-config.js`.
- **BBJ rules:** edit the text inside the nine `.guideline-card` blocks of `index.html`.
- **Colors and spacing:** edit `styles.css`. Light and dark theme color values are at the top.
- **Theme:** visitors can switch at any time with the moon/sun button, and the choice is remembered in local storage. Light is the initial setting.

The 30-second rule and Top 3 proof rule are **published guidelines**, not automatic submission checks. The starter doesn't accept submissions or verify record videos itself.

## 3. Publish it for free

**GitHub Pages**

1. Create a GitHub repository for the site.
2. Upload `index.html`, `styles.css`, `app.js`, `site-config.js`, and `favicon.svg` into the **root** of the repository.
3. Open **Settings → Pages** in GitHub.
4. Select **Deploy from a branch** → `main` → `/ (root)` → Save.
5. Open your GitHub Pages address after deployment. To update the site later, commit the edited files.

You can also deploy this folder with a static hosting service such as Cloudflare Pages or Netlify. No build command is required.

## 4. Common questions

**How do I add or move levels?** Edit the Google Sheet. The site updates automatically when reopened or on refresh, and rechecks every 5 minutes while open.

**Can viewers edit the levels?** No. This website only *reads* the public sheet. Google Sheets permissions control editing.

**Why am I seeing example challenges?** The spreadsheet data could not be read (or did not contain recognised level rows). Check sharing, the selected `gid`, and the `Name` column.

**Can we require videos and limit levels to 30 seconds?** Both are written into the Rules page. Manual moderation remains necessary; there is no automated video-duration or level-duration verification system.

**Is it the Pointercrate website?** No. It is a separate BBJ community project, inspired by Pointercrate's clean page organisation and blue/white style. Not affiliated with Pointercrate or RobTop Games.
