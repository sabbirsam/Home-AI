/** Hearing and speaking on this laptop, in a program of its own: a fault here cannot end Home AI, and the memory is free again when nobody talks. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const dir = process.argv[2]; process.chdir(dir); // short names from here on, so any user name works
const s = createRequire(dir + '/engine/x.js')('sherpa-onnx-node'), has = (f) => fs.existsSync(f), made = {};
const ears = (d, e, featureDim) => (made[d] ??= new s.OnlineRecognizer({ featConfig: { sampleRate: 16000, featureDim }, modelConfig: { transducer: { encoder: `${d}/encoder${e}.onnx`, decoder: `${d}/decoder${e}.onnx`, joiner: `${d}/joiner${e}.onnx` }, tokens: `${d}/tokens.txt`, numThreads: 4, provider: 'cpu', debug: 0 }, decodingMethod: 'greedy_search' }));
function hear(pcm, lang) {
  const bn = lang === 'bn' && has('hear-bn/encoder.onnx'), r = bn ? ears('hear-bn', '', 80) : ears('hear', '.int8', 128), c = r.createStream(); if (!bn && lang !== 'auto') c.setOption('language', lang === 'hi' ? 'hi' : 'en');
  c.acceptWaveform({ samples: pcm, sampleRate: 16000 }); c.acceptWaveform({ samples: new Float32Array(12800), sampleRate: 16000 }); c.inputFinished?.(); while (r.isReady(c)) r.decode(c); return r.getResult(c).text.replace(/<[^>]*>/g, '').trim();
}
const p = 'speak/', mouth = async (bn) => (bn ? (made.bn ??= await s.OfflineTts.createAsync({ model: { vits: { model: 'speak-bn/model.onnx', tokens: 'speak-bn/tokens.txt' }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 })) : (made.voice ??= await s.OfflineTts.createAsync({ model: { supertonic: { durationPredictor: p + 'duration_predictor.int8.onnx', textEncoder: p + 'text_encoder.int8.onnx', vectorEstimator: p + 'vector_estimator.int8.onnx', vocoder: p + 'vocoder.int8.onnx', ttsJson: p + 'tts.json', unicodeIndexer: p + 'unicode_indexer.bin', voiceStyle: p + 'voice.bin' }, numThreads: 4, provider: 'cpu' }, maxNumSentences: 1 })));
async function say(text, lang, voice) { const bn = lang === 'bn', t = await mouth(bn), a = await t.generateAsync({ text, enableExternalBuffer: false, generationConfig: new s.GenerationConfig(bn ? { sid: 0, speed: 1 } : { sid: voice, speed: 1.05, numSteps: 6, extra: { lang: lang === 'hi' ? 'hi' : 'en' } }) }); return { rate: a.sampleRate, pcm: Buffer.from(Int16Array.from(a.samples, (x) => Math.max(-1, Math.min(1, x)) * 32767).buffer).toString('base64') }; }
let line = Promise.resolve();
process.on('message', (m) => { line = line.then(async () => { try { if (m.do === 'hear') { const b = Buffer.from(m.pcm, 'base64'), i = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))); process.send({ id: m.id, text: hear(Float32Array.from(i, (x) => x / 32768), m.lang) }); } else process.send({ id: m.id, ...(await say(m.text, m.lang, m.voice ?? 6)) }); } catch (e) { process.send({ id: m.id, fault: String(e?.message ?? e) }); } }); });
process.on('disconnect', () => process.exit()); process.send({ ready: true });
