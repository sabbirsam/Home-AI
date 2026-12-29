// Run in the folder “speakle”: node ../home-ai/tools/kit.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const esbuild = createRequire(path.resolve('package.json'))('esbuild'), at = import.meta.dirname, out = path.join(at, '..', 'src', 'kit.js');
await esbuild.build({ entryPoints: [path.join(at, 'kit.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', treeShaking: true, outfile: out, charset: 'utf8', legalComments: 'none', external: ['electron'], banner: { js: '/** Made by tools/kit.mjs from Speakle. Change it there, not here. */' } });
let t = fs.readFileSync(out, 'utf8'); const swap = (a, b, n) => { const k = t.split(a).length - 1; if (k !== n) throw new Error(`${a}: ${k}`); t = t.replaceAll(a, b); };
swap('name: "speakle", version: "1"', 'name: "home-ai", version: "1"', 2); swap('o.appName || "Speakle"', '"Home AI"', 1); swap('compatible; DesktopAssistant/1.0', 'compatible; HomeAI/1.0', 1);
swap('schema: isObj(raw.inputSchema)', 'reads: raw.annotations?.readOnlyHint === true, schema: isObj(raw.inputSchema)', 1); fs.writeFileSync(out, t); console.log('src/kit.js', t.length);
