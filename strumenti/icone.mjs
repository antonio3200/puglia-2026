import sharp from 'sharp'; import fs from 'fs';
const s = fs.readFileSync('src/design/icona-app.svg');
await Promise.all([[180, 'icona-180'], [192, 'icona-192'], [512, 'icona-512'], [512, 'icona-maschera-512']].map(([n, f]) => sharp(s, { density: 200 }).resize(n, n).png({ compressionLevel: 9 }).toFile(`public/${f}.png`)));
