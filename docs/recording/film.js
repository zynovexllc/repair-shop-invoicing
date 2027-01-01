// Starts and stops the screen recording and keeps the notes the editor needs: captions, waits to cut, faster parts.
const { spawn } = require('node:child_process');
const fs = require('node:fs');

class Film {
  constructor(folder) { this.folder = folder; this.notes = []; fs.mkdirSync(folder, { recursive: true }); }
  now() { return (Date.now() - this.start) / 1000; }
  note(kind, value) { this.notes.push({ at: +this.now().toFixed(2), kind, value }); if (kind === 'caption') console.log(this.now().toFixed(0).padStart(4), value); }
  // high: a little further up, so that the button at the bottom of the form stays visible.
  caption(text, { high = false } = {}) { this.note('caption', text); this.notes.at(-1).high = high; }

  async begin() {
    const out = `${this.folder}/raw.mkv`;
    fs.rmSync(out, { force: true });
    this.ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '1', '-framerate', '30', '-video_size', '1920x1080',
      '-i', process.env.DISPLAY, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '10', '-progress', 'pipe:1', out], { stdio: ['pipe', 'pipe', 'inherit'] });
    process.on('exit', () => this.ffmpeg.kill());
    await new Promise((ok, fail) => {
      this.ffmpeg.on('exit', () => fail(new Error('The screen recording stopped')));
      this.ffmpeg.stdout.on('data', (d) => {
        const us = /out_time_us=(\d+)/.exec(String(d));
        if (us && !this.start) { this.start = Date.now() - us[1] / 1000; ok(); }
      });
    });
  }

  // Everything that happens in here is left out of the video.
  async cut(work) { this.note('cut'); try { return await work(); } finally { this.note('keep'); } }
  async faster(speed, work) { this.note('speed', speed); try { return await work(); } finally { this.note('speed', 1); } }

  async end() {
    this.note('end');
    this.ffmpeg.removeAllListeners('exit');
    const done = new Promise((r) => this.ffmpeg.on('exit', r));
    this.ffmpeg.stdin.write('q');
    await done;
    fs.writeFileSync(`${this.folder}/notes.json`, JSON.stringify(this.notes, null, 1));
  }
}
module.exports = { Film };
