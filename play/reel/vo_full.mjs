// SolidMaps reel VO — full narration (ElevenLabs turbo-v2.5 / Daniel) fitted to 5 x 6s beats.
// Generates 5 lines, time-fits each into its beat, concatenates a 30s track, muxes into the reel.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HOST = 'https://api.wavespeed.ai/api/v3';
const FFDIR = 'C:/Users/fbire/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-essentials_build/bin';
const FF = `${FFDIR}/ffmpeg.exe`;
const FP = `${FFDIR}/ffprobe.exe`;

const REEL = 'C:/DEV/solidmaps/play/reel';
const VO = path.join(REEL, 'vo');
const WORK = path.join(VO, 'work');
fs.mkdirSync(WORK, { recursive: true });

const envTxt = fs.readFileSync('C:/DEV/castinfluencer/.env', 'utf8');
const KEY = (envTxt.match(/WAVESPEED_KEY=(.+)/)?.[1] || '').trim();

const MODEL = 'elevenlabs/turbo-v2.5';
const VOICE = 'Daniel';
const BEAT = 6;
const FIT = 5.9; // max seconds a line may occupy inside its beat

const LINES = [
  'The UK in real-time 3D — LiDAR skylines, living trees, dusk lighting.',
  'Live UK telemetry — snapped buses, rail, and weather.',
  'Scrub back forty-eight hours — replay traffic, rain, and rivers.',
  'Sovereign sat-nav — low-bridge and HGV-aware UK routing.',
  'Pinpoint anywhere with Plus Codes. Zero ads. Zero tracking.',
];

async function submit(body) {
  const res = await fetch(`${HOST}/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const id = data?.data?.id;
  if (!id) throw new Error(`submit failed (${res.status}): ${JSON.stringify(data).slice(0, 400)}`);
  return id;
}

async function poll(id) {
  const start = Date.now();
  while (Date.now() - start < 600000) {
    const res = await fetch(`${HOST}/predictions/${id}/result`, { headers: { Authorization: `Bearer ${KEY}` } });
    const data = await res.json().catch(() => ({}));
    const d = data?.data || {};
    if (d.status === 'completed') return d.outputs || [];
    if (d.status === 'failed') throw new Error(`prediction ${id} failed: ${JSON.stringify(data).slice(0, 400)}`);
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error(`prediction ${id} timed out`);
}

async function download(url, dest) {
  const res = await fetch(url);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

function ff(args, label) {
  const r = spawnSync(FF, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${label} failed:\n${(r.stderr || '').slice(-1200)}`);
}

function duration(file) {
  const r = spawnSync(FP, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return parseFloat((r.stdout || '0').trim());
}

// 1. generate the 5 lines
const jobs = [];
for (let i = 0; i < LINES.length; i++) {
  const id = await submit({ text: LINES[i], voice_id: VOICE });
  console.log(`submitted line ${i + 1} -> ${id}`);
  jobs.push({ i, id });
}
const raw = [];
for (const job of jobs) {
  const outputs = await poll(job.id);
  const dest = path.join(VO, `line${job.i + 1}.mp3`);
  const size = await download(outputs[0], dest);
  const dur = duration(dest);
  console.log(`line ${job.i + 1}: ${dur.toFixed(2)}s (${size} bytes)`);
  raw.push({ n: job.i + 1, dur });
}

// 2. fit each line into its 6s beat (slight tempo-up if it overruns, silence-pad to 6s)
const segs = [];
for (const { n, dur } of raw) {
  const tempo = dur > FIT ? dur / FIT : 1;
  const seg = path.join(WORK, `seg${n}.wav`);
  const filter = `${tempo > 1.001 ? `atempo=${tempo.toFixed(4)},` : ''}apad=whole_dur=${BEAT},aformat=sample_rates=44100:channel_layouts=stereo`;
  ff(['-y', '-i', path.join(VO, `line${n}.mp3`), '-af', filter, '-t', String(BEAT), seg], `seg ${n}`);
  console.log(`seg ${n}: tempo ${tempo.toFixed(3)}x`);
  segs.push(seg);
}

// 3. concat to a 30s track
const track = path.join(VO, 'vo-30s.wav');
const cargs = ['-y'];
for (const s of segs) cargs.push('-i', s);
cargs.push('-filter_complex', `${segs.map((_, i) => `[${i}:a]`).join('')}concat=n=${segs.length}:v=0:a=1[a]`, '-map', '[a]', track);
ff(cargs, 'concat');
console.log(`track: ${duration(track).toFixed(2)}s`);

// 4. mux into the reel
const reel = path.join(REEL, 'solidmaps-reel-30s-9x16.mp4');
const out = path.join(REEL, 'solidmaps-reel-30s-9x16-vo.mp4');
ff(['-y', '-i', reel, '-i', track, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', out], 'mux');
console.log('DONE ->', out, `(${duration(out).toFixed(2)}s)`);
