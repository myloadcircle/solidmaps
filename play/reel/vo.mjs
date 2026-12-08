// SolidMaps reel VO — WaveSpeed text-to-speech.
// AUDITION mode: renders the first VO line in 4 candidate voices to reel/vo/.
import fs from 'node:fs';
import path from 'node:path';

const HOST = 'https://api.wavespeed.ai/api/v3';
const envTxt = fs.readFileSync('C:/DEV/castinfluencer/.env', 'utf8');
const KEY = (envTxt.match(/WAVESPEED_KEY=(.+)/)?.[1] || '').trim();
if (!KEY) throw new Error('no WAVESPEED_KEY');

const OUT = 'C:/DEV/solidmaps/play/reel/vo';
fs.mkdirSync(OUT, { recursive: true });

const SAMPLE = 'The UK in real-time 3D. LiDAR skylines, living trees, and dusk street lighting.';

const JOBS = [
  { name: 'A-daniel', model: 'elevenlabs/turbo-v2.5', body: { text: SAMPLE, voice_id: 'Daniel' } },
  { name: 'B-george', model: 'elevenlabs/turbo-v2.5', body: { text: SAMPLE, voice_id: 'George' } },
  { name: 'C-alice', model: 'elevenlabs/turbo-v2.5', body: { text: SAMPLE, voice_id: 'Alice' } },
  {
    name: 'D-minimax-narrator',
    model: 'minimax/speech-2.8-hd',
    body: { text: SAMPLE, voice_id: 'English_expressive_narrator', language_boost: 'English', format: 'mp3' },
  },
];

async function submit(model, body) {
  const res = await fetch(`${HOST}/${model}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const id = data?.data?.id;
  if (!id) throw new Error(`submit ${model} failed (${res.status}): ${JSON.stringify(data).slice(0, 400)}`);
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
  if (!res.ok) throw new Error(`download failed ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

const submitted = [];
for (const job of JOBS) {
  const id = await submit(job.model, job.body);
  console.log(`submitted ${job.name} (${job.model}) -> ${id}`);
  submitted.push({ ...job, id });
}

for (const job of submitted) {
  const outputs = await poll(job.id);
  const ext = (outputs[0] || '').split('?')[0].split('.').pop() || 'mp3';
  const dest = path.join(OUT, `${job.name}.${ext}`);
  const size = await download(outputs[0], dest);
  console.log(`saved ${dest} (${size} bytes)`);
}
console.log('DONE');
