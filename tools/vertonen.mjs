#!/usr/bin/env node
/**
 * Vertont alle Gesprächssätze mit Gemini-TTS (Vertex AI) nach public/assets/audio/dialog/<schlüssel>.mp3.
 * Verfahren aus expedition-22. Das Spiel spielt nur die Dateien ab: zur Laufzeit keine Schlüssel, keine Kosten.
 *
 * Voraussetzungen: gcloud angemeldet (`gcloud auth application-default login`), Projekt mit Abrechnung
 * und Vertex-AI-API (Standard: expedition-22, sonst GCP_PROJECT=…), ffmpeg, Node ab 22.18.
 *
 *   npm run vertonen            nur fehlende Sätze, entfernt veraltete Dateien
 *   npm run vertonen -- --all   alles neu erzeugen
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { voiceLines } from '../src/data/voiceLines.ts';

const ROOT = join(import.meta.dirname, '..');
const DATA = join(ROOT, 'src', 'data');
const OUT = join(ROOT, 'public', 'assets', 'audio', 'dialog');
const PROJECT = process.env.GCP_PROJECT || 'expedition-22';
const MODEL = 'gemini-3.1-flash-tts-preview';
const read = (path) => JSON.parse(readFileSync(join(DATA, path), 'utf8'));

const voices = read('voices.json');
const dialogues = readdirSync(join(DATA, 'dialogues')).map((file) => read(join('dialogues', file)));
const lines = voiceLines(dialogues, read('places.json').npcs);

async function synthesize(token, { speaker, text }) {
  const voice = voices[speaker];
  if (!voice) throw new Error(`Keine Stimme für ${speaker} in voices.json`);
  const url = `https://aiplatform.googleapis.com/v1beta1/projects/${PROJECT}/locations/global/publishers/google/models/${MODEL}:generateContent`;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': PROJECT, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Ab dem dritten Versuch ohne Regie: Kurze Sätze kommen mit ihr gelegentlich ohne Ton zurück.
        contents: { role: 'user', parts: { text: attempt < 3 ? `${voice.style}\n${text}` : text } },
        generation_config: { speech_config: { language_code: 'de-DE', voice_config: { prebuilt_voice_config: { voice_name: voice.voice } } } },
      }),
    });
    const data = await response.json();
    const audio = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (audio) return Buffer.from(audio, 'base64'); // PCM, 24 kHz, 16 Bit, mono
    if (attempt >= 5) throw new Error(data.error ? `${data.error.code} ${data.error.message?.slice(0, 200)}` : 'Antwort ohne Ton');
    await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
  }
}

/** `tempo` in voices.json beschleunigt ohne die Tonhöhe zu ändern. */
function toMp3(pcm, file, tempo = 1) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', `atempo=${tempo},loudnorm=I=-18:TP=-2:LRA=11`, '-ar', '24000', '-codec:a', 'libmp3lame', '-q:a', '4', file], { input: pcm });
}

mkdirSync(OUT, { recursive: true });
const token = execFileSync('gcloud', ['auth', 'application-default', 'print-access-token'], { encoding: 'utf8' }).trim();
let made = 0;
let failed = 0;
for (const line of lines) {
  const file = join(OUT, `${line.key}.mp3`);
  if (existsSync(file) && !process.argv.includes('--all')) continue;
  try {
    toMp3(await synthesize(token, line), file, voices[line.speaker]?.tempo);
    made++;
    console.log(`✓ ${line.key} ${line.speaker}: ${line.text}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${line.speaker}: ${line.text}\n  ${error.message}`);
  }
}
const wanted = new Set(lines.map((line) => `${line.key}.mp3`));
const old = readdirSync(OUT).filter((file) => file.endsWith('.mp3') && !wanted.has(file));
for (const file of old) unlinkSync(join(OUT, file));
console.log(`${lines.length} Sätze: ${made} neu, ${old.length} entfernt, ${failed} fehlgeschlagen.`);
if (failed) process.exitCode = 1;
