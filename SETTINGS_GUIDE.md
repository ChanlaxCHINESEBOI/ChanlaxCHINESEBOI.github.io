# BobbyBoJangles Challenge List — Easy Settings Guide

You do **not** need to know how to code to update the challenge rankings. The levels come from your Google Sheet. Most other site settings live in **one small file**, `site-config.js`.

## 1. Publish your website on GitHub Pages

Your connected GitHub username is `ChanlaxCHINESEBOI`.

**Suggested repository name:** `ChanlaxCHINESEBOI.github.io`. This is a dedicated repository that can put the website at `https://ChanlaxCHINESEBOI.github.io/` when GitHub Pages is enabled. Use this only if you don't already have a user homepage repository. Alternatively, use `bobbybojangles-challenge-list`, which will normally appear at `https://ChanlaxCHINESEBOI.github.io/bobbybojangles-challenge-list/`.

1. Sign into GitHub and open https://github.com/new.
2. Enter the chosen repository name, set visibility to **Public**, and click **Create repository**. It's easiest to leave **Add a README file** unchecked (this ZIP already includes a README).
3. Download and **extract** the website ZIP. Upload the **contents** of the folder, not the ZIP itself and not a nested folder: `index.html`, `styles.css`, `app.js`, `site-config.js`, images, icon files, `.nojekyll`, etc.
4. In the new repository, choose **Add file → Upload files**, drag in the extracted files, and select **Commit changes**. Be sure `index.html` is visible in the repository's top level.
5. Open **Settings → Pages**. Under **Build and deployment** set **Source** to **Deploy from a branch**, branch `main`, folder `/(root)`, and click **Save**.
6. After GitHub finishes publishing, open the website link shown on the Pages settings screen.

> **Important:** No public website/repository is created simply by downloading these files. The new repository and GitHub Pages still have to be set up.

## 2. Edit the website settings without installing software

Once your website files are in GitHub:

1. Open your repository on GitHub.
2. Click **`site-config.js`**.
3. Click the **pencil / Edit this file** icon.
4. Change the text **inside the quotes** to your new value. Keep the commas, quotes, brackets, and other code unchanged.
5. Click **Commit changes**. GitHub Pages will publish the new settings after the site updates.

Here is what each setting does:

| Setting | What to change | Current value |
|---|---|---|
| `siteName` | Site name in browser tab and on page | `BobbyBoJangles Challenge List` |
| `brandName` | Big name next to your logo | `BobbyBoJangles` |
| `brandSubtitle` | Small text next to your logo | `CHALLENGE LIST` |
| `shortName` | Footer name | `BOBBYBOJANGLES CHALLENGE LIST` |
| `ownerName` | Website owner on home/contact/footer | `Ch4nlax` |
| `discordUsername` | Discord contact, including Copy button | `xgj7` |
| `description` | Text beneath the site title | Current short description |
| `sheetId` | The long ID from your Google Sheet URL | `15370WG7zVBZFkweZmiTJG-AFRXr4xZ6XX56ciEG7aws` |
| `sheetGid` | The number after `gid=` in your sheet URL | `0` |
| `mainListEndsAt` | Last rank on Main list | `75` |
| `extendedListEndsAt` | Last rank on Extended list | `150` |
| `enableDemoIfSheetUnavailable` | Use made-up examples if the sheet fails | `false` (keep this for the real site) |
| `automaticRefreshMinutes` | How often the open website checks the sheet | `5` |

**Example:** To change your Discord username later, edit `discordUsername: 'xgj7',` to `discordUsername: 'your_new_username',`. The public contact information updates on the site after publishing.

The browser's search preview/title metadata in `index.html` has the current BobbyBoJangles branding. If you ever completely rename the website, change the `<title>` and `meta` description/title fields there as well so shared links and search results eventually reflect the new name.

## 3. Edit the ranked challenges

You can leave the website code alone for normal rankings changes.

1. Open your connected Google Sheet: https://docs.google.com/spreadsheets/d/15370WG7zVBZFkweZmiTJG-AFRXr4xZ6XX56ciEG7aws/edit?gid=0
2. Edit the challenge rows directly. Supported columns include `Rank`, `Name`, `Creator`, `Verifier`, `Video`, `ID`, `Difficulty`, `Status`, `Description`, `Records`, `Points`, and `Thumbnail`.
3. To let the public read the data, use **Share → General access → Anyone with the link → Viewer**. This does **not** allow visitors to edit the sheet. Don't include private data in the publicly visible tab.
4. Return to the website and refresh the page, or use its refresh icon, to see changes.

**Do not change your Sheet ID unless you actually switch to a different spreadsheet.** If the rankings do not appear, check the sharing permissions and that your tab contains a column named `Name` or `Challenge`.

## 4. Change light and dark mode

Visitors use the **moon/sun button** in the top-right of the website. Their choice is remembered in their browser. Light is the starting theme for first-time visitors.

If you want different colours, open `styles.css` on GitHub and edit the colour codes at the very beginning:

- `:root` contains **light-mode** colours.
- `:root[data-theme="dark"]` contains **dark-mode** colours.
- `--accent` is the main blue used for important links and headings.
- `--body`, `--surface`, `--panel`, `--ink`, and `--border` control backgrounds, writing, and panel lines.

Changing `#087fbd` to another valid colour like `#2563eb` changes the blue accent. Avoid removing semicolons or braces.

## 5. Change your logo or the rules

- The **exact logo you provided** is saved as `logo-original.png` and appears as `site-logo.png` in the header/contact page. We also generated `favicon.ico`, `favicon-48x48.png`, `favicon-96x96.png`, `favicon-192x192.png`, `favicon-512x512.png`, and `apple-touch-icon.png` from it. These assets help display the same logo in browser tabs, bookmarks, mobile shortcuts and potentially search results.
- To change **BBJ rules**, open `index.html` on GitHub, choose Edit, use Ctrl+F or Find to search for `30 second maximum`, `Top 3 video proof`, or any other rule, change its text, and Commit.
- Rule checks are **not automatic**: the list owner still needs to check whether submitted levels are 30 seconds or shorter and whether Top 3 entries have video proof.

**Search results:** Google controls when it indexes your website and which icon it displays. Keeping one public homepage at the root of your own host improves your ability to control the favicon. These files provide the favicon but cannot guarantee that Google will display it immediately.

## 6. If something goes wrong

- Blank page: Check that `index.html`, `app.js`, `styles.css`, and `site-config.js` are in the **root** of the repository, not in a subfolder.
- No rankings: Check that your Google Sheet is public to **viewers**, not necessarily editors, and look at any warning displayed on the website.
- Changes not visible: Refresh your browser; try a private/incognito window if it still shows old CSS/JS. GitHub Pages updates after new commits are deployed.
- Logo not visible: Check that `site-logo.png` and the favicon files have the exact same names as in the ZIP.
- Still unsure: send the **repository link** and a screenshot of the issue.
