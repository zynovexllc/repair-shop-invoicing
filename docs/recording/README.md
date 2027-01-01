# How the video was made

A script works a normal Chrome window on a 1920x1080 screen with a real mouse pointer and keyboard, while ffmpeg films the whole screen. It waits for the real results: if a row or draft does not appear, the recording stops with an error.

`../demo.mp4` was recorded with a real Google Sheet and Gmail test account. The steps below make the same video with the local stand-ins from the one-command demo, so no account is needed. The captions then say so.

You need Linux, Docker, Node.js, Python 3, Google Chrome, and:

```
sudo apt install xvfb openbox xdotool x11-utils x11-xserver-utils dmz-cursor-theme fonts-inter ffmpeg
npm install --no-save playwright
```

From the repository folder, in one terminal:

```
docker compose -p video -f demo/docker-compose.yml -f docs/recording/compose.yml up -d n8n viewer
docs/recording/desktop.sh
```

In a second terminal (about 9 minutes, then 2):

```
DISPLAY=:77 node docs/recording/record.js
python3 docs/recording/edit.py docs/recording/out my-video.mp4
```

Each recording needs an empty start. Stop `desktop.sh` with Ctrl+C, then:

```
docker compose -p video -f demo/docker-compose.yml -f docs/recording/compose.yml down -v
```

## What the editing does

- Waiting is cut, and so is most of the typing in the second form and in the repeat of the first form.
- Part of the typing in the first form is sped up.
- Captions, the opening card and the closing card are added.

| File | |
|---|---|
| `part1.js`, `part2.js` | The story, step by step |
| `hands.js` | Mouse, keyboard and scrolling |
| `record.js`, `tabs.js`, `film.js`, `jobs.js` | Start, browser tabs, screen recording, the two example jobs |
| `viewer.js`, `sheet.html`, `drafts.html` | The "Office sheet" and "Invoice drafts" pages |
| `edit.py` | Cuts, captions and cards |
