# Dante’s Wager · Friends playtest

Each friend plays the single-player campaign in their own browser. The game starts in the Dark Wood and unlocks chapters along the way. There is no login, shared save or multiplayer server. A public link can be forwarded.

## Put the game online

**If you have the playtest ZIP**, open [Cloudflare Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), create a Pages project and choose the drag-and-drop option. Name the project, drop in `dantes-wager-playtest.zip` and deploy. Open the resulting HTTPS link in a fresh browser profile before sharing it. [Cloudflare’s Direct Upload guide](https://developers.cloudflare.com/pages/get-started/direct-upload/) covers uploads and limits. This build checks the 1,000-file and 25 MiB per-file limits. The ZIP contains the full game and is large. You can also upload the extracted folder.

**On Replit**, use the [GitHub import](https://docs.replit.com/build/import-from-providers) for the merged repository, or sync your existing project. The site archive is larger than Replit’s 200 MB project ZIP import limit. Run the game once, then use Static publishing with the [configuration](https://docs.replit.com/features/project-setup/configuration) in [`.replit`](../.replit).

| Setting | Value |
| --- | --- |
| Runtime | Node 22 |
| Build command | `npm ci --include=dev && npm run build:friends` |
| Public directory | `dist` |

Other static hosts can serve the same directory. Keep `index.html` at the root alongside `assets/`. Serve over HTTPS with correct JavaScript and WebAssembly MIME types. Opening a downloaded HTML file directly won’t run the game. Keep the same address between updates so the browser can find existing saves.

## A message to send with the link

> I’m playtesting Dante’s Wager. Open **[game link]** on a computer with a mouse and keyboard. Chrome is a good starting point. The first download can take a couple of minutes. Click the title once and choose **Descend** when the menu appears. Try the first chapter without asking me for directions. Where did you get stuck, and what made you want to keep going?
>
> Press **B** while playing to leave a note. The game keeps the note and game screenshots on your device. Press **P** and choose **Save my notes to a file** to download them. Please send me that file privately if you’re comfortable sharing it. A plain message works too.

## Playing

| Action | Default input |
| --- | --- |
| Move, look, sprint and vault | WASD, mouse, hold Shift |
| Jump or double jump | Space once or twice |
| Strike, heavy strike, guard or parry, dodge | Left click or J, F, right click or K, C or L |
| Interact, sense, map | E, V, M |
| Advance dialogue or skip a scene | Tap or hold Enter |
| Pause, make a note | P or Escape, B |

* **[Replay a canto](SECOND-DESCENT.md)** to practice without replacing your checkpoint. To make a chapter your new starting point, choose **Move my Journey here** and confirm.
* **[Guardian trials](GUARDIAN-TRIALS.md)** open under **Choose a canto** when you reach Limbo. Try the no-wound wager or replay Charon. Cerberus and the four-part series unlock at Avarice. See [the full unlock list](SECOND-DESCENT.md#unlocks).
* **The training yard** lets you practice. **Settings** has control bindings, subtitles, reduced motion, graphics quality and easier combat options.
* Progress resumes from checkpoints in the same browser profile at the same address. Private browsing can discard saves. Under **Journeys**, choose **Save to a file** to keep a backup. This also works while a checkpoint is waiting for room in the browser. If you see an unsaved-progress warning, keep the tab open until you have the file or the warning clears. Use **Bring one in from a file** to add a backup alongside the other journeys.
* **Your place is kept** confirms a save. **Retry point · this visit only** means you can retry after a fall, but leaving now takes you back to the previous save. During the Malebranche chase, finish the slide before you quit.
* If startup stalls, check your connection and browser graphics acceleration. Use **Try again** on the error screen, or **Use WebGL**. Appending `?gl` to the game URL also selects WebGL. On slower machines try **Settings → Picture → Quality → Low**.
* A feedback download contains the build ID, gameplay diagnostics, recent game inputs and game screenshots. It is separate from a Journey backup. To inspect a report, run `node tools/unpack-notes.mjs path/to/inferno-notes.json /path/outside/the/repository`. Keep player files out of Git and the public site.

## Rebuild and verify

Run from the project root with Node 22 and npm. The ZIP step also uses Python 3.9 or newer. No Python service is needed to play.

```sh
npm ci --include=dev
npm run package:friends
```

This creates `dist/` and `shots/dantes-wager-playtest.zip`. Each build has a fresh ID in the page metadata and in reports. On a Mac with this checkout and dependencies installed, double-click **Play Dante.command** in Finder to open the local playtest. Keep its Terminal window open. To launch an already built copy from the command line, run `npx vite preview --host 127.0.0.1 --port 4173 --strictPort` and open [the local game](http://127.0.0.1:4173/). Replit’s Run command rebuilds and serves port 5000. The studio command `npm run play` is for development.

For release checks, install Playwright or playwright-core for the browser scripts. With local Chrome, run the following against the build or substitute the path to the extracted ZIP.

```sh
npm run check
node tools/friends.mjs --verify dist
node tools/resume.ts all
INFERNO_BROWSER=chrome node tools/check-friends.mjs dist
INFERNO_BROWSER=chrome node tools/check-wager.mjs dist
INFERNO_BROWSER=chrome node tools/check-idle.mjs dist
INFERNO_BROWSER=chrome node tools/check-replay.mjs dist
INFERNO_BROWSER=chrome node tools/check-yard.mjs dist
INFERNO_BROWSER=chrome node tools/check-book.mjs dist
INFERNO_BROWSER=chrome node tools/check-journeys.mjs dist
INFERNO_BROWSER=chrome node tools/journey.mjs dist wood
CONTINUOUS=1 INFERNO_BROWSER=chrome node tools/journey.mjs dist wood shots/continuous
```

The first browser check uses keyboard input and fresh profiles. Set `INFERNO_SLOW=1` on that command to simulate a 20 Mbps first visit with 70 ms of latency and check that an early key press opens the menu once the game is ready. It tests ordinary play, a Journey transfer, notes, a broken download and a full browser store. The wager check covers the four trials and eight rematches. The idle check measures menu rendering. The replay check covers both guardian detours. The journey script accelerates play with the game’s bot, closes and reopens each chapter, checks both guardian detours, verifies completion on a new visit and starts a second descent. The last command repeats that journey in one tab through the ending. A human playthrough still matters for difficulty, legibility and enjoyment.

**Before sending the link**, start with no data, enter the Wood, move, pause, reload, choose Continue and export a note. Check the browser console for missing files. If an update breaks the game, restore the previous complete upload to the same address. Avoid mixing assets from different builds. Ask testers to back up their Journeys before switching versions.

For the latest practice options, Journey management, reading tools and sound settings, see [The third descent](THIRD-DESCENT.md).

## Verify an upload

Keep the verified ZIP and the extracted folder together. Upload only the contents of the extracted folder or the ZIP itself. The public root should contain `index.html` and `assets/`. Keep the previous ZIP for rollback. A fresh build produces a different ID even from the same source.

Before upload, run `INFERNO_BROWSER=chrome node tools/check-recovery.mjs dist` with Playwright available. It simulates a failed renderer start in a disposable browser profile, downloads the last good Journey and checks the original save. On a failed scene load, players with a recoverable checkpoint can choose **Save journey to a file** before retrying. When importing a backup, keep the original file until the restored journey opens.

After a direct upload, compare the public URL with the exact folder you uploaded. Replace the sample URL and keep the trailing slash.

```sh
node tools/check-live.mjs https://example.com/game/ dist
node tools/check-live.mjs https://example.com/game/ dist --all
```

The first command compares HTML, scripts, workers, styles, physics, credits, the title image, trailer captions and a voice pack. The second downloads every file, including the movies. Both check response types for browser-loaded code and media. If the host builds from source, run the comparison against that host's build artifacts. A local rebuild has a different ID. If files differ, check for stale caches, automatic HTML rewriting or an incomplete upload before sharing the link.

Public playtest links accept `?gl` and `?quality=low`, `medium` or `high`. They ignore developer switches, including chapter jumps. The automated campaign driver uses `?open` on loopback only.
