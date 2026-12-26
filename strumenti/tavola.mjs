// node strumenti/tavola.mjs <uscita.png> <file...>: affianca gli screenshot
import sharp from 'sharp';
const [out, ...f] = process.argv.slice(2), W = 520, G = 28;
const im = await Promise.all(f.map((x) => sharp(x).resize(W).png().toBuffer({ resolveWithObject: true })));
const H = Math.max(...im.map((i) => i.info.height));
await sharp({ create: { width: im.length * (W + G) + G, height: H + 2 * G, channels: 3, background: '#8a94a6' } }).composite(im.map((i, k) => ({ input: i.data, left: G + k * (W + G), top: G }))).png().toFile(out);
