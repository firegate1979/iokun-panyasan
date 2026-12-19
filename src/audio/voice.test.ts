import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MPEGDecoder } from 'mpg123-decoder';
import { describe, expect, it } from 'vitest';
import { voiceSentences } from './lines';
import { voiceManifest } from './voiceManifest';

const dir = join(__dirname, '../../public/voices');

describe('neural voice pack (ja-JP-NanamiNeural, pre-recorded)', () => {
  it('every sentence the app can say has a recording; no orphans', () => {
    const sentences = voiceSentences();
    expect(sentences.length).toBeGreaterThan(250);
    const missing = sentences.filter((s) => !voiceManifest[s]);
    expect(missing).toEqual([]);
    const ids = new Set(Object.values(voiceManifest));
    const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
    expect(files.filter((f) => !ids.has(f.replace('.mp3', '')))).toEqual([]);
    for (const id of ids) expect(existsSync(join(dir, `${id}.mp3`)), id).toBe(true);
  });

  it('no clip is missing, empty, broken or silent', async () => {
    const ids = [...new Set(Object.values(voiceManifest))];
    const bad: string[] = [];
    for (const id of ids) {
      const file = join(dir, `${id}.mp3`);
      if (statSync(file).size < 2000) { bad.push(`${id}: too small`); continue; }
      const bytes = new Uint8Array(readFileSync(file));
      const decoder = new MPEGDecoder();
      await decoder.ready;
      const { channelData, samplesDecoded, sampleRate, errors } = decoder.decode(bytes);
      decoder.free();
      if (errors.length) bad.push(`${id}: ${errors.length} decode errors`);
      const pcm = channelData[0];
      const seconds = samplesDecoded / sampleRate;
      let sum = 0;
      let peak = 0;
      for (let i = 0; i < pcm.length; i++) {
        sum += pcm[i] * pcm[i];
        peak = Math.max(peak, Math.abs(pcm[i]));
      }
      const rms = Math.sqrt(sum / Math.max(1, pcm.length));
      if (!(seconds > 0.3)) bad.push(`${id}: ${seconds}s`);
      if (!(rms > 0.02)) bad.push(`${id}: rms ${rms}`);
      if (!(peak > 0.15)) bad.push(`${id}: peak ${peak}`);
    }
    expect(bad).toEqual([]);
    expect(ids.length).toBeGreaterThan(250);
  }, 120000);

  it('the browser speech synthesizer is never used', () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.ts') || e.name.endsWith('.tsx') ? [join(d, e.name)] : []);
    for (const f of walk(join(__dirname, '..')).filter((f) => !f.endsWith('.test.ts')))
      expect(readFileSync(f, 'utf8').includes('speechSynthesis'), f).toBe(false);
  });
});
