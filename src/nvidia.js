/** What is known about NVIDIA cards and their drivers, so that the advice fits the card. */
/** Maxwell, Pascal, Volta: NVIDIA ended them with driver 590. They stay with the security drivers 582.xx, and Ollama needs its older part (CUDA 12) for them. */
const OLD = /\b(?:MX\s?(?:110|130|150|230|250|330|350)|9[1-4]0(?:MX|M|A)?|GTX\s?(?:7[45]0|8[4-8]0M|9[5-8]0|10[5-8]0)M?|GT\s?10[13]0|TITAN\s?(?:X|V)|(?:Quadro\s)?[MP]\d{3,4}M?)\b/i;
export const isOld = (name) => /nvidia|geforce|quadro|titan/i.test(name ?? '') && OLD.test(name);
export const LAST = 582.78; // the newest one for old cards, 30 September 2026
/** Windows writes 32.0.15.8278, NVIDIA calls it 582.78. */
export const driverNo = (v) => { const d = /^\d+\.\d+\.\d+\.\d+$/.test(v ?? '') ? v.split('.').slice(2).join('').slice(-5).padStart(5, '0') : null; return d ? Number(`${d.slice(0, 3)}.${d.slice(3)}`) : Number(/^\d{3}\.\d{2}$/.exec(v ?? '')?.[0] ?? 0) || null; };
/** The part of Ollama that must be forced for this card. */
export const partFor = (name) => (isOld(name) ? 'cuda_v12' : 'cuda_v13');
const CODES = { 10: 'could not start it', 12: 'has no free room for it', 14: 'waits for a restart', 22: 'has switched it off', 28: 'has no driver for it', 31: 'could not load its driver', 39: 'could not load its driver', 43: 'has stopped it because of a fault', 45: 'does not see it connected now' };
const get = (old) => (old ? `Get exactly this one: nvidia.com/drivers, “GeForce”, “GeForce MX100 Series (Notebooks)” or the series of your card, and take the newest that begins with 582 (${LAST} or higher). Do not take 590 or higher. In the installer choose “Custom”, then “Clean installation”, and restart.` : 'Get the newest one from nvidia.com/drivers. In the installer choose “Custom”, then “Clean installation”, and restart.');
/** Why the NVIDIA card is not used. card: as Windows sees it {name, driver, code}. gpu: what the driver itself says, null when it does not answer. */
export function nvidiaWhy(card, gpu, said = '') {
  const old = isOld(card.name), v = driverNo(card.driver), n = card.name, small = /MX\s?1[135]0/i.test(n) ? ' Good to know: this card has only 2 GB (few have 4), so even then only small models get faster.' : '';
  if (card.code === 22) return `Windows has switched ${n} off. Open the Device Manager, Display adapters, right-click the card, “Enable device”.${small}`;
  if (card.code === 14) return `${n}: the driver is new and waits for a restart. Restart the laptop.${small}`;
  if (old && v >= 590) return `${n} has driver ${v}, and NVIDIA ended this card with driver 590. The newest driver is the wrong one here. ${get(true)}${small}`;
  if (CODES[card.code]) return `Windows sees ${n}, but ${CODES[card.code]} (code ${card.code}). ${get(old)}${small}`;
  if (v && v < (old ? 570 : 550)) return `${n} has driver ${v}. That is too old for Ollama, it needs ${old ? 570 : 550} or higher. ${get(old)}${small}`;
  if (!gpu) return `Windows shows ${n}${v ? ` with driver ${v}` : ''}, but the driver itself does not answer${said ? ` (${said})` : ''}. ${old ? 'This is an older card, and the newest drivers do not know it any more. ' : ''}${get(old)}${small}`;
  return `${n} is there and its driver ${v ?? card.driver} answers, but Ollama did not take it. Restart the laptop with the charger in. Then try “Force NVIDIA” and after it “Vulkan” under Status.${small}`;
}
