import { copyFileSync } from 'node:fs'
import { build } from 'esbuild'

await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  external: ['/kit.js'],
  format: 'esm',
  target: 'es2017',
  outfile: 'public/app.js',
})
for (const file of ['index.html', 'style.css']) copyFileSync('src/' + file, 'public/' + file)
copyFileSync('cover.svg', 'public/cover.svg')
for (const [font, weight] of [
  ['bowlby-one', 400],
  ['overpass', 900],
])
  copyFileSync(
    'node_modules/@fontsource/' + font + '/files/' + font + '-latin-' + weight + '-normal.woff2',
    'public/' + font + '.woff2',
  )
