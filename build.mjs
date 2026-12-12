import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const read = async file => (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');
const header = (await read('src/metadata.txt')).trimEnd();
const license = (await read('LICENSE')).trimEnd();
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  charset: 'utf8',
  loader: { '.css': 'text' },
  banner: { js: `${header}\n\n/*\n${license}\n*/\n"use strict";` },
  write: false
});

const file = 'main.user.js';
const output = outputFiles[0].text;
new Script(output, { filename: file });
if (process.argv.includes('--check')) {
  if (await read(file) !== output) throw Error(`${file} is stale. Run npm run build.`);
} else {
  await writeFile(file, output);
}
