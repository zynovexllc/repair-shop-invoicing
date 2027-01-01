#!/usr/bin/env python3
"""Turns out/raw.mkv and out/notes.json into the finished video: cuts the waiting, burns in the captions, adds two cards.
Usage: edit.py OUT_FOLDER RESULT.mp4     Needs: ffmpeg with libass, the Inter font, Chrome for the cards."""
import json
import pathlib
import subprocess
import sys

out, result = pathlib.Path(sys.argv[1]), sys.argv[2]
notes = json.loads((out / 'notes.json').read_text())
real = any(n['kind'] == 'source' and n['value'] == 'google' for n in notes)
CARD = 2.6
COVER = ('Finished repair to invoice draft, the same day', 'n8n &nbsp;·&nbsp; Google Sheets &nbsp;·&nbsp; Gmail',
         'Independent demo. The shop, people and prices are made up.')
CLOSING = ('Sent once, ready to bill', 'One form. One row. One invoice draft.',
           ('Google Sheets and Gmail: real test accounts, shown in a simple viewer.' if real else 'Google Sheets and Gmail: local stand-ins.')
           + '<br>Reminder email: a local test inbox. Waiting time is cut.')

# 1. The parts to keep, with their speed. 2. Where each moment of the recording ends up in the video.
parts, start, speed, keep = [], 0.0, 1, True
for n in notes:
    if n['kind'] in ('cut', 'keep', 'speed', 'end'):
        if keep and n['at'] > start:
            parts.append((start, n['at'], speed))
        start = n['at']
        keep = {'cut': False, 'keep': True}.get(n['kind'], keep)
        speed = n['value'] if n['kind'] == 'speed' else speed


def final(at):
    return CARD + sum((min(at, b) - a) / s for a, b, s in parts if at > a)


total = final(parts[-1][1])
captions = [(final(n['at']), n['value'], r'{\pos(960,900)}' if n.get('high') else '') for n in notes if n['kind'] == 'caption']
captions = [(a, captions[i + 1][0] if i + 1 < len(captions) else total, text, place) for i, (a, text, place) in enumerate(captions)]


def fade(i):
    """Fades in and out, except where the same text only moves up."""
    same = [0 <= j < len(captions) and captions[j][2] == captions[i][2] for j in (i - 1, i + 1)]
    return f'{{\\fad({0 if same[0] else 160},{0 if same[1] else 120})}}'


def clock(s):
    return f'{int(s // 3600)}:{int(s // 60 % 60):02d}:{s % 60:05.2f}'


style = 'Style: Default,Inter,37,&H00FFFFFF,&H00FFFFFF,&H10201C1A,&H10201C1A,1,0,0,0,100,100,0,0,3,13,0,2,40,40,34,1'
(out / 'captions.ass').write_text('\n'.join([
    '[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', 'WrapStyle: 2', '[V4+ Styles]',
    'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,'
    'ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding',
    style, '[Events]', 'Format: Layer,Start,End,Style,Text',
    *(f'Dialogue: 0,{clock(a + 0.05)},{clock(b - 0.05)},Default,{p}{fade(i)}{t}' for i, (a, b, t, p) in enumerate(captions))]) + '\n')


def card(name, title, line, small):
    page = out / f'{name}.html'
    page.write_text(f'''<meta charset="utf-8"><body style="margin:0;height:1080px;background:#11161d;color:#fff;font-family:Inter;display:flex;
flex-direction:column;justify-content:center;padding-left:170px"><div style="width:90px;height:8px;background:#34a853;border-radius:4px"></div>
<h1 style="font-size:76px;margin:36px 0 26px;letter-spacing:-1px">{title}</h1><div style="font-size:42px;color:#b9c4d0">{line}</div>
<p style="font-size:30px;color:#8290a0;margin-top:70px;line-height:1.6">{small}</p>''')
    subprocess.run(['google-chrome', '--headless', '--hide-scrollbars', '--window-size=1920,1080', f'--screenshot={out / name}.png',
                    page.resolve().as_uri()], check=True, capture_output=True)


card('cover', *COVER)
card('closing', *CLOSING)
# Each piece is saved on its own first. One long filter would need more memory than most computers have.
piece = ['-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-pix_fmt', 'yuv420p']
pieces = [(['-loop', '1', '-t', str(CARD), '-i', str(out / 'cover.png')], f'fade=in:0:10,fade=out:{int(CARD * 30) - 9}:9')]
pieces += [(['-ss', str(a), '-t', f'{b - a:.2f}', '-i', str(out / 'raw.mkv')], f'setpts=(PTS-STARTPTS)/{s}') for a, b, s in parts]
pieces += [(['-loop', '1', '-t', str(CARD + 0.9), '-i', str(out / 'closing.png')], 'fade=in:0:10')]
for i, (source, change) in enumerate(pieces):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *source, '-vf', f'{change},fps=30,setsar=1', *piece, str(out / f'piece{i:02d}.mp4')], check=True)
(out / 'pieces.txt').write_text(''.join(f"file 'piece{i:02d}.mp4'\n" for i in range(len(pieces))))
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-i', str(out / 'pieces.txt'), '-vf', f'ass={out}/captions.ass',
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', result], check=True)
for old in out.glob('piece*'):
    old.unlink()
print(f'{result}: {total + CARD + 0.9:.0f} seconds')
for a, b, text, _ in captions:
    print(f'{a:6.1f} {b - a:5.1f}s  {text}')
