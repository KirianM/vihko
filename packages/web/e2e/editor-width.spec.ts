// A note's text fills the note area on a wide screen: what the left sidebar
// leaves and, while it is open, the side panel. A wide table takes that
// width before it scrolls, and still scrolls inside itself, never the editor.
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { ADMIN, NOTES, inVault, specMother } from './env.ts'
import { signIn } from './helpers.ts'

const m = specMother(import.meta.url)
const DIR = inVault(m.aFolder())
const SLOW = { timeout: 15_000 }
const WIDE = { width: 2400, height: 1000 }

test.beforeAll(() => { mkdirSync(`${NOTES}/${DIR}`, { recursive: true }) })

/** The content's width and the room the scroller gives it (its width less its padding). */
const widths = (page: Page) => page.locator('.cm-scroller').evaluate((s) => {
  const css = getComputedStyle(s)
  const room = s.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
  return { content: s.querySelector('.cm-content')!.getBoundingClientRect().width, room, overflow: s.scrollWidth - s.clientWidth }
})

test('on a wide screen the text fills the note area, with the side panel open and closed', async ({ browser }) => {
  const path = `${DIR}/${m.aTitle()}.md`
  const paragraph = Array.from({ length: 12 }, () => m.aSentence()).join(' ')
  writeFileSync(`${NOTES}/${path}`, `# ${m.aHeading()}\n\n${paragraph}\n`)
  const k = await signIn(browser, ADMIN, path)
  await k.setViewportSize(WIDE)
  await expect(k.locator('.status')).toHaveText('Guardado en disco', SLOW)
  const panel = k.getByRole('complementary', { name: 'Comentarios y contexto' })

  await expect(panel).toBeVisible()
  const open = await widths(k)
  expect(Math.abs(open.content - open.room)).toBeLessThanOrEqual(1)
  expect(open.content).toBeGreaterThan(1200)

  await k.getByRole('button', { name: 'Ocultar el panel lateral' }).click()
  await expect(panel).toBeHidden()
  const closed = await widths(k)
  expect(Math.abs(closed.content - closed.room)).toBeLessThanOrEqual(1)
  // The panel's column goes back to the text.
  expect(closed.content - open.content).toBeGreaterThanOrEqual(300)
  await k.context().close()
})

test('a wide table takes the note\'s width and scrolls inside itself, never the editor', async ({ browser }) => {
  const path = `${DIR}/${m.aTitle()}.md`
  const columns = 14
  const row = (cell: () => string) => `| ${Array.from({ length: columns }, cell).join(' | ')} |`
  const table = [row(() => m.aUniqueWord()), row(() => '---'), row(() => m.aSentence()), row(() => m.aSentence())].join('\n')
  writeFileSync(`${NOTES}/${path}`, `# ${m.aHeading()}\n\n${m.aSentence()}\n\n${table}\n\n${m.aSentence()}\n`)
  const k = await signIn(browser, ADMIN, path)
  await k.setViewportSize(WIDE)
  await expect(k.locator('.status')).toHaveText('Guardado en disco', SLOW)
  const wrap = k.locator('.cm-table-wrap')
  await expect(wrap).toBeVisible()
  const { content, overflow } = await widths(k)
  const box = await wrap.evaluate((w) => ({ width: w.getBoundingClientRect().width, inner: w.scrollWidth - w.clientWidth }))
  expect(Math.abs(box.width - content)).toBeLessThanOrEqual(1)
  expect(box.inner).toBeGreaterThan(0)
  expect(overflow).toBe(0)
  expect(await k.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await k.context().close()
})
