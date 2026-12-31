// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const src = path.resolve(import.meta.dirname, '../src')

describe('colors stay in styles/', () => {
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => /\.(tsx?|css)$/.test(f) && !f.startsWith('styles/'))

  it('has source files to read', () => {
    expect(files.length).toBeGreaterThan(20)
  })

  it.each(files)('%s has no color of its own', (file) => {
    const text = readFileSync(path.join(src, file), 'utf8')
    expect(text.match(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?)\(|\b(white|black)\b/gi)).toBeNull()
  })
})

const css = readFileSync(path.join(src, 'styles/index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The color tokens declared in the block that starts with `opening`. */
function tokens(opening: string): Record<string, string> {
  const start = css.indexOf(opening)
  const block = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const light = tokens('@theme static {')
const dark = tokens(":root[data-theme='dark'] {")

type Rgb = number[]

/** A dark token as red, green and blue. Follows `var()` and reads hex. */
function resolve(name: string): Rgb {
  const value = dark[name] ?? light[name]
  const ref = value.match(/^var\(--color-([\w-]+)\)$/)
  if (ref) return resolve(ref[1])
  const hex = value.slice(1)
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  expect(value, `${name} should be a hex color`).toMatch(/^#([0-9a-f]{3}){1,2}$/i)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
}

function luminance(rgb: Rgb) {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(resolve(a)), luminance(resolve(b))].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('dark mode tokens', () => {
  // Brand fills and the few colors the spec keeps the same in both modes.
  const same = [
    ...['mist', 'sea', 'marigold', 'coral', 'cerulean', 'raspberry', 'scrim', 'invalid', 'on-fill', 'on-strong'],
    ...['new', 'qualified', 'proposal', 'negotiation'].flatMap((s) => [`stage-${s}`, `stage-${s}-text`]),
  ]

  it('gives every other color token a dark value', () => {
    expect(Object.keys(light).filter((name) => !(name in dark) && !same.includes(name))).toEqual([])
  })

  it('keeps the listed tokens the same, and has no dark token without a light one', () => {
    expect(Object.keys(dark).filter((name) => same.includes(name) || !(name in light))).toEqual([])
  })

  const text = ['ink', 'link', 'sea-text', 'marigold-text']
  const surfaces = ['page', 'panel', 'inset']
  it.each(text.flatMap((t) => surfaces.map((s) => [t, s])))('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })

  // White on Cerulean (Negotiation) is the listed exception, as is white on Raspberry (Concern 6).
  it.each(['new', 'qualified', 'proposal', 'won', 'lost'])('the %s stage text reaches 4.5:1 on its fill', (stage) => {
    expect(contrast(`stage-${stage}-text`, `stage-${stage}`)).toBeGreaterThanOrEqual(4.5)
  })
})
