/** Parts of Speakle that Home AI uses too. tools/kit.cmd packs them into src/kit.js, so Home AI needs nothing else at run time. */
export { Connections, readConfig, safeId } from '../../speakle/app/core/connect';
export { readSetup } from '../../speakle/app/core/mcpadd';
export { Lines } from '../../speakle/app/brains/lines';
export { officeText, unzipped } from '../../speakle/app/core/office';
export { readPdf } from '../../speakle/app/learn/pdf';
export { readHtml, entities } from '../../speakle/app/learn/html';
export { Net, textOf } from '../../speakle/app/learn/net';
export { header } from '../../speakle/app/learn/skills';
export { risk } from '../../speakle/app/links/rule';
export { checkUrl } from '../../speakle/app/learn/net';
export { pieces } from '../../speakle/app/voice/text';
