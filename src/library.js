/** The list of new models from ollama.com, what of it fits this laptop, and makers of pictures and video that Ollama cannot run. Nothing about this laptop or its people is sent. */
import { No } from './util.js';
const SITE = 'https://ollama.com', HOURS = 3.6e6, NAME = /^[\w.-]+(?:\/[\w.-]+)?$/;
const plain = (t) => t.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(amp|lt|gt|quot|nbsp);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' })[n]).replace(/\s+/g, ' ').trim();
const bytes = (t) => { const m = /([\d.]+)\s*(KB|MB|GB|TB)/.exec(t ?? ''); return m ? Number(m[1]) * { KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 }[m[2]] : 0; };

/** The page of all models: name, what it is, what it can, sizes, day. */
export function readList(page) {
  return page.split(/<li[\s>]/).flatMap((x) => {
    const name = /href="\/library\/([\w.-]+)"/.exec(x)?.[1]; if (!name) return [];
    const marks = [...x.matchAll(/<span[^>]*rounded-md[^>]*>([^<]+)<\/span>/g)].map((m) => m[1].trim().toLowerCase()), about = plain(/<p class="max-w[^>]*>([\s\S]*?)<\/p>/.exec(x)?.[1] ?? '').slice(0, 260), sizes = marks.filter((m) => /^e?[\d.]+[mbt]$/.test(m));
    return [{ name, about, sizes, day: Date.parse(/title="(\w{3} \d+, \d{4}[^"]*)"/.exec(x)?.[1] ?? '') || 0, tools: marks.includes('tools'), sees: marks.includes('vision'), code: /\bcod(e|er|ing)\b|software engineer|developer/i.test(about), talks: !marks.some((m) => m === 'embedding' || m === 'decision'), cloud: marks.includes('cloud') && !sizes.length }];
  });
}
/** The page of one model: each version that runs here. Versions for a Mac and special packings are left out when there is a usual one. */
export function readTags(page) {
  const all = page.split(/<div class="group px-4 py-3">/).slice(1).flatMap((x) => { const tag = /class="command hidden" value="([^"]+)"/.exec(x)?.[1], c = [...x.matchAll(/<p\s+class="col-span-2[^>]*>([^<]*)<\/p>/g)].map((m) => m[1].trim()); return tag && /[KMGT]B/.test(c[0] ?? '') && !/cloud|mlx|mxfp|nvfp/i.test(tag) ? [{ tag, size: bytes(c[0]), window: c[1] ?? '', id: /font-mono[^>]*>\s*([0-9a-f]{12})/.exec(x)?.[1] ?? tag }] : []; });
  const usual = all.filter((v) => !/fp16|bf16|[-:]i?q\d|int[48]|qad/i.test(v.tag)), l = usual.length ? usual : all, named = l.filter((v) => !v.tag.endsWith(':latest'));
  return named.length ? named : l;
}
/** good: whole in the graphics memory. slow: partly in the normal memory. big: not at all. */
export function fits(size, pc) { const gb = size / 1e9, gpu = pc.gpu?.gb ?? 0; return gpu ? (gb + 1.2 <= gpu ? 'good' : gb + 2 <= gpu + pc.ram * 0.6 ? 'slow' : 'big') : gb <= pc.ram / 4 ? 'good' : gb + 2 <= pc.ram * 0.6 ? 'slow' : 'big'; }

/** Some models come in hundreds of small pieces (the packing of Apple's MLX) in place of one big file. How many. */
export const pieces = (layers) => layers.filter((x) => /image\.tensor/.test(x.mediaType)).length;

export class Library {
  constructor(net = fetch) { this.net = net; this.kept = new Map(); }
  async page(url, read, hours) {
    const k = this.kept.get(url); if (k && Date.now() - k.at < hours * HOURS) return k.value;
    try { const r = await this.net(url, { headers: { accept: 'application/vnd.docker.distribution.manifest.v2+json, text/html' }, signal: AbortSignal.timeout(20_000) }); if (r.status === 404) throw new No(404, 'ollama.com does not have this model.'); if (!r.ok) throw new Error(String(r.status)); const value = read(await r.text()); this.kept.set(url, { at: Date.now(), value }); return value; } catch (e) { if (k) return k.value; throw e instanceof No ? e : new No(502, 'ollama.com cannot be reached. Is the internet there?'); }
  }
  async list() { const l = await this.page(`${SITE}/library?sort=newest`, readList, 1); if (!l.length) { this.kept.clear(); throw new No(502, 'ollama.com has changed its page, and the list cannot be read. Open ollama.com/library and write the name below.'); } return l.filter((m) => m.talks && !m.cloud); }
  async one(name) {
    if (!NAME.test(name)) throw new No(400, 'This is no name of a model.');
    const l = await this.page(`${SITE}/library/${name}/tags`, readTags, 6);
    return Promise.all(l.slice(0, 12).map(async (v) => { const [n, t] = v.tag.split(':'), m = await this.page(`https://registry.ollama.ai/v2/library/${n}/manifests/${t}`, (x) => { const f = JSON.parse(x).layers ?? []; return { size: f.reduce((s, y) => s + y.size, 0), pieces: pieces(f) }; }, 6).catch(() => null); return { ...v, size: m?.size || v.size, pieces: m?.pieces ?? 0 }; }));
  }
}

const HF = 'https://huggingface.co/', get = (repo, f) => `${HF}${repo}/resolve/main/${f}?download=true`;
/** Pictures and video need another program, ComfyUI. Files and folders are those of its own guide. */
export const MAKERS = [
  { name: 'FLUX.2 klein 4B', makes: 'pictures', about: 'Makes and changes pictures in seconds. Free to use, also for work (Apache 2.0). ComfyUI measured 8.4 GB graphics memory, so with 8 GB a part goes to the normal memory.', need: 8, guide: 'https://docs.comfy.org/tutorials/flux/flux-2-klein', page: `${HF}black-forest-labs/FLUX.2-klein-4B`, files: [
    { file: 'flux-2-klein-4b-fp8.safetensors', size: 4070624520, to: 'ComfyUI\\models\\diffusion_models', url: get('black-forest-labs/FLUX.2-klein-4b-fp8', 'flux-2-klein-4b-fp8.safetensors') },
    { file: 'qwen_3_4b.safetensors', size: 8044982048, to: 'ComfyUI\\models\\text_encoders', url: get('Comfy-Org/flux2-klein-4B', 'split_files/text_encoders/qwen_3_4b.safetensors') },
    { file: 'flux2-vae.safetensors', size: 336213556, to: 'ComfyUI\\models\\vae', url: get('Comfy-Org/flux2-dev', 'split_files/vae/flux2-vae.safetensors') }] },
  { name: 'Wan 2.2 5B', makes: 'video', about: 'Makes short videos from words or from a picture. Free to use, also for work (Apache 2.0). ComfyUI says it fits 8 GB. Slow on a laptop.', need: 8, guide: 'https://docs.comfy.org/tutorials/video/wan/wan2_2', page: `${HF}Wan-AI/Wan2.2-TI2V-5B`, files: [
    { file: 'wan2.2_ti2v_5B_fp16.safetensors', size: 9999658848, to: 'ComfyUI\\models\\diffusion_models', url: get('Comfy-Org/Wan_2.2_ComfyUI_Repackaged', 'split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors') },
    { file: 'umt5_xxl_fp8_e4m3fn_scaled.safetensors', size: 6735906897, to: 'ComfyUI\\models\\text_encoders', url: get('Comfy-Org/Wan_2.1_ComfyUI_repackaged', 'split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors') },
    { file: 'wan2.2_vae.safetensors', size: 1409400960, to: 'ComfyUI\\models\\vae', url: get('Comfy-Org/Wan_2.2_ComfyUI_Repackaged', 'split_files/vae/wan2.2_vae.safetensors') }] }];
