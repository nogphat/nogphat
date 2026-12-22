import {readFile,readdir,access} from 'node:fs/promises';
import sharp from 'sharp';
const files=(await readdir('profile/cards')).filter(x=>x.endsWith('.svg'));if(!files.length)throw Error('No SVG cards');
for(const file of files){const svg=await readFile(`profile/cards/${file}`,'utf8');if(!svg.includes('prefers-reduced-motion')||!svg.includes('data:font/woff2;base64,'))throw Error(`${file}: missing accessibility or font`);await sharp(Buffer.from(svg)).metadata();await sharp(Buffer.from(svg)).resize({width:320}).png().toBuffer();}
const readme=await readFile('README.md','utf8');for(const match of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)){if(!match[1].startsWith('profile/cards/'))throw Error(`Unexpected image path ${match[1]}`);await access(match[1]);}for(const match of readme.matchAll(/<img\b([^>]+)>/g))if(!/alt="[^"]+"/.test(match[1]))throw Error('Missing alt text');for(const match of readme.matchAll(/href="([^"]+)"/g))if(!/^(https:\/\/|mailto:)/.test(match[1]))throw Error(`Unsafe link: ${match[1]}`);
console.log(`Validated ${files.length} SVGs, raster rendering, README image paths, alt text, and link schemes.`);
