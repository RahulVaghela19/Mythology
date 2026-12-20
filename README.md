# Indian Mythology

Open-source Hindi-first knowledge library for **Granth, Puran, Ved and Articles**. Readers can browse, search and download public content. The owner manages content from a private authoring server.

## Important: how owner mode works

- **Public website:** static `docs/` folder, published with GitHub Pages. Visitors can read and download. They cannot add, edit or delete anything.
- **Owner workspace:** run `npm start` on your own computer and open `http://127.0.0.1:3000`. Owner controls are available only from the configured owner IP/network. There is no public login screen.
- **Publish:** after editing, run `npm run export`, then commit and push the updated `docs/` folder to GitHub. GitHub Pages cannot run Node.js, SQLite or accept uploads; therefore owner edits are made in the local workspace and then published.

> Do not expose the owner server directly to the internet. Keep it on localhost or a trusted private LAN. IP-based owner detection is a convenience boundary, not a replacement for authentication on an internet-facing server.

## Features

- Separate divisions: Granth, Puran, Ved and Articles.
- Individual works and their chapters/suktas/articles.
- Select a sentence or paragraph in the owner workspace and attach one or more images/videos to that exact text range.
- Readers see linked text highlighted. Clicking it filters the media panel to the matching image/video and caption.
- Page-level media is also supported.
- Text, original images and videos can be downloaded by readers.
- Search across work titles, summaries and page text.
- Responsive layout for desktop and mobile; no visitor account/login required.
- Owner-only add, edit and delete controls; server validates every write request. Every add/edit/delete/upload action also asks for the pre-installed owner password (stored only on the server, never in visitor JavaScript).

## Owner password

The project includes a pre-installed owner password. The browser asks for it only when an owner action is attempted. The password is checked by the server and is not included in the public GitHub Pages files. For better security, set a private `OWNER_PASSWORD` environment variable before running the server and do not share it.

## Run on Linux Mint / Ubuntu

Install Node.js 18 or newer, then open a terminal in this folder:

```bash
npm install
npm start
```

Open `http://127.0.0.1:3000` in the same computer. The default owner IP list includes localhost only.

### Allow your own device on a trusted home Wi-Fi (optional)

If you want to open the owner workspace from another device on your private Wi-Fi, start the server with your laptop's LAN IP added to `ADMIN_IPS`:

```bash
HOST=0.0.0.0 ADMIN_IPS=127.0.0.1,::1,192.168.1.25 npm start
```

Replace `192.168.1.25` with your laptop's actual private IP. Only do this on a trusted private network. Other devices on that Wi-Fi will see the public reader view unless their IP is explicitly added to `ADMIN_IPS`.

## Publish to GitHub Pages

1. Upload the **contents of this project folder** to the root of your GitHub repository. The `docs/` folder must be directly at repository root, not inside another `indian-mythology/` folder.
2. In **Repository → Settings → Pages**, choose:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/docs`
3. On your owner computer, after adding/editing content:

```bash
npm run export
git add .
git commit -m "Update Indian Mythology content"
git push
```

Wait for GitHub Pages deployment to finish. Public site updates after the push.

## Content and media limits

- Images: JPG, PNG, GIF, WEBP; default max 10 MB.
- Videos: MP4, WEBM, OGG; default max 90 MB. GitHub rejects individual files above 100 MB; Pages site size should remain below 1 GB.
- Media files are copied unchanged during export. Large collections of videos are better hosted on a dedicated video host and embedded by URL (not implemented in this version).
- The included Bhagavad Gita page is explicitly a **sample** to demonstrate the text-to-media linking feature. Replace it with verified source-based content before presenting it as a reference library.

## Backup

Back up the `data/` folder regularly. It contains the SQLite database and uploaded original media. The exported `docs/` folder is the public snapshot, not the editable database.

## License

MIT for the website code. Content and media added by the owner retain their respective source/licence terms; cite original granth, chapter and verse wherever applicable.
