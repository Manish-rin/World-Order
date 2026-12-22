import fs from 'node:fs'
const read = (name) => fs.readFileSync('dist/' + name, 'utf8')
function uri(name) {
  const mime = {
    jpg: 'image/jpeg',
    svg: 'image/svg+xml',
    png: 'image/png',
    woff: 'font/woff',
    woff2: 'font/woff2',
  }[name.split('.').at(-1)]
  if (!mime) throw new Error(name)
  return 'data:' + mime + ';base64,' + fs.readFileSync('dist/' + name).toString('base64')
}
const assets = fs.readdirSync('dist/assets')
const bundle = (ext) => read('assets/' + assets.find((k) => k.endsWith(ext)))
const style = bundle('.css').replace(
  /url\((?:\.\.\/|\.\/|\/)?([^()]+)\)/g,
  (_, p) => 'url(' + uri(p.startsWith('tanker') || p.startsWith('assets/') ? p : 'assets/' + p) + ')',
)
const localArt = Object.fromEntries(
  ['relief.jpg', 'ocean.jpg', ...fs.readdirSync('dist/flags').map((f) => 'flags/' + f)].map((f) => [
    f,
    uri(f),
  ]),
)
const init =
  'window.localArt=' + JSON.stringify(localArt) + ';window.geography=' + read('world.json') + ';'
const output = read('index.html')
  .replace(/<link rel="icon"[^>]*>/, () => '<link rel="icon" href="' + uri('icon.svg') + '">')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + style + '</style>')
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script type="module">' + init + bundle('.js').replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(
    '</body>',
    () =>
      '<template>' +
      read('credits.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  )
fs.writeFileSync('World Order.html', output)
