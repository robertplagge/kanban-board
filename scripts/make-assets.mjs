// One-off generator for the static brand assets in public/. Run: node scripts/make-assets.mjs
// Outputs are committed, so builds never need sharp; re-run only when the logo or copy changes.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'

const PRIMARY = '#0369a1'
const LOGO_PATH =
  'M7.5 14.1667V5.83333M7.5 14.1667C7.5 14.6087 7.3244 15.0326 7.01184 15.3452C6.69928 15.6577 6.27536 15.8333 5.83333 15.8333H4.16667C3.72464 15.8333 3.30072 15.6577 2.98816 15.3452C2.67559 15.0326 2.5 14.6087 2.5 14.1667V5.83333C2.5 5.39131 2.67559 4.96738 2.98816 4.65482C3.30072 4.34226 3.72464 4.16667 4.16667 4.16667H5.83333C6.27536 4.16667 6.69928 4.34226 7.01184 4.65482C7.3244 4.96738 7.5 5.39131 7.5 5.83333M7.5 14.1667C7.5 14.6087 7.67559 15.0326 7.98816 15.3452C8.30072 15.6577 8.72464 15.8333 9.16667 15.8333H10.8333C11.2754 15.8333 11.6993 15.6577 12.0118 15.3452C12.3244 15.0326 12.5 14.6087 12.5 14.1667M7.5 5.83333C7.5 5.39131 7.67559 4.96738 7.98816 4.65482C8.30072 4.34226 8.72464 4.16667 9.16667 4.16667H10.8333C11.2754 4.16667 11.6993 4.34226 12.0118 4.65482C12.3244 4.96738 12.5 5.39131 12.5 5.83333M12.5 14.1667V5.83333M12.5 14.1667C12.5 14.6087 12.6756 15.0326 12.9882 15.3452C13.3007 15.6577 13.7246 15.8333 14.1667 15.8333H15.8333C16.2754 15.8333 16.6993 15.6577 17.0118 15.3452C17.3244 15.0326 17.5 14.6087 17.5 14.1667V5.83333C17.5 5.39131 17.3244 4.96738 17.0118 4.65482C16.6993 4.34226 16.2754 4.16667 15.8333 4.16667H14.1667C13.7246 4.16667 13.3007 4.34226 12.9882 4.65482C12.6756 4.96738 12.5 5.39131 12.5 5.83333'
const logo = (x, y, scale) =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${LOGO_PATH}" fill="none" stroke="#fff" stroke-width="1.67" stroke-linecap="round" stroke-linejoin="round"/></g>`

// Square icon: `radius` 0 gives a full-bleed tile (apple-touch / manifest icons).
const iconSvg = (size, radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="${PRIMARY}"/>${logo(size * 0.2, size * 0.2, (size * 0.6) / 20)}</svg>`

writeFileSync('public/favicon.svg', iconSvg(32, 8) + '\n')

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png().toBuffer()
await sharp(Buffer.from(iconSvg(180, 0))).png().toFile('public/apple-touch-icon.png')
await sharp(Buffer.from(iconSvg(192, 0))).png().toFile('public/icon-192.png')
await sharp(Buffer.from(iconSvg(512, 0))).png().toFile('public/icon-512.png')

// favicon.ico: PNG-compressed entries (supported by every current browser).
const sizes = [16, 32, 48]
const pngs = await Promise.all(sizes.map((s) => png(iconSvg(64, 14), s)))
const header = Buffer.alloc(6)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = 6 + 16 * sizes.length
const entries = sizes.map((s, i) => {
  const e = Buffer.alloc(16)
  e[0] = s
  e[1] = s
  e.writeUInt16LE(1, 4)
  e.writeUInt16LE(32, 6)
  e.writeUInt32LE(pngs[i].length, 8)
  e.writeUInt32LE(offset, 12)
  offset += pngs[i].length
  return e
})
writeFileSync('public/favicon.ico', Buffer.concat([header, ...entries, ...pngs]))

// Open Graph / Twitter share image, 1200x630.
const cols = ['Backlog', 'In Progress', 'In Review', 'Done']
const dots = ['#6b7280', '#2563eb', '#b45309', '#15803d']
const board = cols
  .map((label, i) => {
    const x = 80 + i * 263
    const cards = [0, 1]
      .map(
        (j) =>
          `<rect x="${x + 14}" y="${560 + j * 56}" width="219" height="44" rx="8" fill="#fff" stroke="#d9dadf"/><rect x="${x + 28}" y="${574 + j * 56}" width="${j ? 90 : 130}" height="10" rx="5" fill="#c9cad2"/>`,
      )
      .join('')
    return `<rect x="${x}" y="500" width="247" height="200" rx="12" fill="#f3f4f6"/><circle cx="${x + 24}" cy="535" r="6" fill="${dots[i]}"/><text x="${x + 40}" y="541" font-size="20" font-weight="600" fill="#5f6070">${label}</text>${cards}`
  })
  .join('')
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Helvetica Neue, Helvetica, Arial, sans-serif">
<rect width="1200" height="630" fill="#ffffff"/>
<rect x="80" y="70" width="72" height="72" rx="16" fill="${PRIMARY}"/>${logo(92, 82, 2.4)}
<text x="172" y="120" font-size="40" font-weight="600" fill="#0a0a0a">FlowBoard</text>
<text x="80" y="265" font-size="66" font-weight="700" fill="#0a0a0a">Kanban boards that</text>
<text x="80" y="345" font-size="66" font-weight="700" fill="#0a0a0a">keep your team moving</text>
<text x="80" y="425" font-size="30" fill="#5f6070">Four columns. Shared boards. Progress at a glance.</text>
${board}
</svg>`
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile('public/og-image.png')
console.log('assets written to public/')
