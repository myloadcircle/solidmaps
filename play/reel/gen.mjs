// SolidMaps Play promo reel — Kling V4.0 image-to-video
// 3 real screenshot cards -> 3 x 6s clips (1080p, follows first frame).
// Uploads via /media/upload/binary, submits, polls, downloads.
import fs from 'node:fs';
import path from 'node:path';

const HOST = 'https://api.wavespeed.ai/api/v3';
const MODEL = 'kwaivgi/kling-v4.0/image-to-video';

// key from the only place it exists
const envTxt = fs.readFileSync('C:/DEV/castinfluencer/.env', 'utf8');
const KEY = (envTxt.match(/WAVESPEED_KEY=(.+)/)?.[1] || '').trim();
if (!KEY) throw new Error('no WAVESPEED_KEY');

const PLAY = 'C:/DEV/solidmaps/play';
const OUT = path.join(PLAY, 'reel');
const CLIPS = path.join(OUT, 'clips');
fs.mkdirSync(CLIPS, { recursive: true });

const CARDS = [
  {
    id: '01-onboarding',
    file: path.join(PLAY, 'screenshots/01-onboarding-1080x2160.png'),
    prompt:
      'Subtle slow cinematic push-in on the softly blurred map background, gentle parallax drift, the blue location pin floats with a faint bob, delicate light shimmer and shallow depth of field. Keep the interface text sharp, stable and completely unchanged. Smooth, premium, seamless.',
  },
  {
    id: '02-route-parking',
    file: path.join(PLAY, 'screenshots/02-route-parking-1080x2160.png'),
    prompt:
      'Subtle slow zoom over the London street map, gentle drifting parallax on the map tiles, the route line softly pulses with a warm glow, faint shimmer over the parking list. All labels and interface text stay crisp, stable and legible. Smooth, premium, seamless.',
  },
  {
    id: '03-truck-warnings',
    file: path.join(PLAY, 'screenshots/03-truck-warnings-1080x2160.png'),
    prompt:
      'Subtle slow push-in with a faint ambient screen glow, a gentle warm highlight pulse sweeps across the amber warning banners. All warning text and interface labels stay perfectly sharp, stable and unchanged. Smooth, premium, seamless.',
  },
];

const NEGATIVE =
  'text distortion, garbled interface, warped or morphing letters, blurry text, jitter, flicker, oversaturation, watermark, logo morph, deforming UI';

async function upload(file) {
  const buf = fs.readFileSync(file);
  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'image/png' }), path.basename(file));
  const res = await fetch(`${HOST}/media/upload/binary`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  const url = data?.data?.download_url || data?.data?.url;
  if (!url) throw new Error(`upload ${file} failed (${res.status}): ${JSON.stringify(data).slice(0, 300)}`);
  return url;
}

async function submit(card, imageUrl) {
  const res = await fetch(`${HOST}/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image: imageUrl,
      prompt: card.prompt,
      negative_prompt: NEGATIVE,
      duration: 6,
      resolution: '1080p',
    }),
  });
  const data = await res.json().catch(() => ({}));
  const id = data?.data?.id;
  if (!id) throw new Error(`submit ${card.id} failed (${res.status}): ${JSON.stringify(data).slice(0, 400)}`);
  return id;
}

async function poll(id) {
  const start = Date.now();
  while (Date.now() - start < 2400000) {
    const res = await fetch(`${HOST}/predictions/${id}/result`, { headers: { Authorization: `Bearer ${KEY}` } });
    const data = await res.json().catch(() => ({}));
    const d = data?.data || {};
    if (d.status === 'completed') return d.outputs || [];
    if (d.status === 'failed') throw new Error(`prediction ${id} failed: ${JSON.stringify(data).slice(0, 400)}`);
    await new Promise((r) => setTimeout(r, 8000));
  }
  throw new Error(`prediction ${id} timed out`);
}

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

const jobs = [];
for (const card of CARDS) {
  const url = await upload(card.file);
  console.log(`uploaded ${card.id} -> ${url}`);
  const id = await submit(card, url);
  console.log(`submitted ${card.id} -> ${id}`);
  jobs.push({ card, id, imageUrl: url });
}

fs.writeFileSync(path.join(OUT, 'jobs.json'), JSON.stringify(jobs, null, 2));

for (const job of jobs) {
  const outputs = await poll(job.id);
  console.log(`completed ${job.card.id} -> ${outputs.join(', ')}`);
  const dest = path.join(CLIPS, `${job.card.id}.mp4`);
  const size = await download(outputs[0], dest);
  console.log(`saved ${dest} (${size} bytes)`);
}
console.log('DONE');
