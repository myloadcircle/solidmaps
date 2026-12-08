// SolidMaps Play promo reel — assemble 5 beats into a 30s 1080x2160 9:16 reel.
// Beats: 01-onboarding -> [caption live-pulse] -> [caption time-travel] -> 02-route-parking -> 03-truck-warnings
// 5 x 6s = 30s, hard cuts, fade in/out. Caption cards are generated with ffmpeg drawtext.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const FF = 'C:/Users/fbire/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-essentials_build/bin/ffmpeg.exe';
const DIR = 'C:/DEV/solidmaps/play/reel';
const CLIPS = path.join(DIR, 'clips');
fs.mkdirSync(CLIPS, { recursive: true });

const W = 1080, H = 2160, FPS = 30, BEAT = 6;

function run(args, label) {
  const r = spawnSync(FF, args, { cwd: CLIPS, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${label} failed:\n${(r.stderr || '').slice(-1200)}`);
  return r;
}

// ---- caption cards -------------------------------------------------------
fs.copyFileSync('C:/Windows/Fonts/segoeuib.ttf', path.join(CLIPS, 'bold.ttf'));
fs.copyFileSync('C:/Windows/Fonts/segoeui.ttf', path.join(CLIPS, 'reg.ttf'));

function caption(name, l1, l2, sub) {
  const w = (f, s) => fs.writeFileSync(path.join(CLIPS, f), s);
  w(`${name}-l1.txt`, l1);
  w(`${name}-l2.txt`, l2);
  w(`${name}-sub.txt`, sub);
  w(`${name}-brand.txt`, 'SOLIDMAPS');
  const vf = [
    `drawtext=fontfile=bold.ttf:textfile=${name}-brand.txt:fontcolor=0x22d3ee:fontsize=46:x=(w-text_w)/2:y=190`,
    `drawtext=fontfile=bold.ttf:textfile=${name}-l1.txt:fontcolor=0x22d3ee:fontsize=82:x=(w-text_w)/2:y=900`,
    `drawtext=fontfile=bold.ttf:textfile=${name}-l2.txt:fontcolor=white:fontsize=82:x=(w-text_w)/2:y=1000`,
    `drawtext=fontfile=reg.ttf:textfile=${name}-sub.txt:fontcolor=0xb8c7e0:fontsize=44:x=(w-text_w)/2:y=1130`,
  ].join(',');
  run([
    '-y', '-f', 'lavfi', '-i',
    `gradients=s=${W}x${H}:c0=0x05070f:c1=0x0d1b33:x0=0:y0=0:x1=0:y1=${H}:speed=0:d=${BEAT}:r=${FPS}`,
    '-vf', vf, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-t', String(BEAT),
    `${name}.mp4`,
  ], `caption ${name}`);
  console.log(`caption ${name} ok`);
}

caption('02b-live-pulse', 'LIVE 15-SECOND', 'UK TELEMETRY', 'Snapped buses, rail & live weather');
caption('03b-time-travel', '48-HOUR', 'TIME-TRAVEL SCRUBBER', 'Replay past traffic, rain & river levels');

// ---- stitch --------------------------------------------------------------
const beats = [
  '01-onboarding.mp4',
  '02b-live-pulse.mp4',
  '03b-time-travel.mp4',
  '02-route-parking.mp4',
  '03-truck-warnings.mp4',
];
for (const b of beats) if (!fs.existsSync(path.join(CLIPS, b))) throw new Error(`missing beat ${b}`);

const NORM = (i) =>
  `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS}[v${i}]`;
const parts = beats.map((_, i) => NORM(i));
const concat = `${beats.map((_, i) => `[v${i}]`).join('')}concat=n=${beats.length}:v=1:a=0[cv]`;
const fade = `[cv]fade=t=in:st=0:d=0.5,fade=t=out:st=${5 * BEAT - 0.5}:d=0.5[outv]`;

const args = ['-y'];
for (const b of beats) args.push('-i', b);
args.push(
  '-filter_complex', [...parts, concat, fade].join(';'),
  '-map', '[outv]',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium',
  path.join(DIR, 'solidmaps-reel-30s-9x16.mp4'),
);
run(args, 'stitch');
console.log('DONE ->', path.join(DIR, 'solidmaps-reel-30s-9x16.mp4'));
