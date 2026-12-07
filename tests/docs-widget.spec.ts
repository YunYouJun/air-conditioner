import { expect, test } from '@playwright/test'

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }, { width: 667, height: 375 }]) {
  test(`docs installation demo at ${viewport.width} × ${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error')
        errors.push(message.text())
    })
    await page.goto('http://127.0.0.1:5180/guide/floating-widget')
    const widget = page.locator('docs-air-conditioner')
    await expect(widget).toHaveCount(1)
    await expect(widget).toHaveAttribute('placement', 'inline')
    await expect(widget.locator('audio')).toHaveCount(0)
    // The demo unit ships powered on and cooling so it never looks broken on load.
    await expect(widget.locator('.acw-unit')).toHaveAttribute('data-status', 'on')
    await expect(widget.locator('.acw-temperature')).toHaveText('26')
    const placements = page.getByRole('radiogroup', { name: '安装位置', exact: true })
    await expect(placements.getByRole('radio')).toHaveCount(3)
    const floor = placements.getByRole('radio', { name: '地上拆箱', exact: true })
    await expect(floor).toHaveAttribute('aria-checked', 'true')
    // Keyboard: arrow keys move the selection inside the radio group.
    await floor.focus()
    await page.keyboard.press('ArrowRight')
    const leftWall = placements.getByRole('radio', { name: '挂左墙', exact: true })
    await expect(leftWall).toBeFocused()
    await expect(leftWall).toHaveAttribute('aria-checked', 'true')
    await expect(widget).toHaveAttribute('placement', 'top-left')
    await page.keyboard.press('ArrowLeft')
    await expect(floor).toBeFocused()
    await expect(widget).toHaveAttribute('placement', 'inline')
    await placements.getByRole('radio', { name: '挂右墙', exact: true }).click()
    await expect(placements.getByRole('radio', { name: '挂右墙', exact: true })).toHaveAttribute('aria-checked', 'true')
    await expect(widget).toHaveAttribute('placement', 'top-right')
    await expect.poll(async () => Math.round((await widget.boundingBox())!.y)).toBe(16)
    await expect.poll(async () => {
      const box = (await widget.boundingBox())!
      return Math.round(viewport.width - box.x - box.width)
    }).toBe(16)
    const toggle = widget.getByRole('button', { name: '打开遥控器', exact: true })
    await toggle.press('Enter')
    await widget.getByRole('button', { name: 'add', exact: true }).click()
    await expect(widget.locator('.acw-temperature')).toHaveText('27')
    if (viewport.height < 500) {
      await widget.locator('.acw-remote-panel').evaluate(element => element.scrollTop = element.scrollHeight)
      await expect(widget.locator('.acw-remote button').last()).toBeInViewport()
    }
    await testInfo.attach(`docs-demo-${viewport.width}x${viewport.height}-expanded`, {
      body: await page.screenshot({ animations: 'disabled' }),
      contentType: 'image/png',
    })
    await widget.getByRole('button', { name: '收起遥控器', exact: true }).press('Escape')
    await expect(toggle).toBeFocused()
    await expect(widget.locator('.acw-unit')).toHaveAttribute('data-status', 'on')
    await testInfo.attach(`docs-demo-${viewport.width}x${viewport.height}-collapsed`, {
      body: await page.screenshot({ animations: 'disabled' }),
      contentType: 'image/png',
    })
    await page.getByRole('radio', { name: '挂左墙', exact: true }).click()
    await expect(widget).toHaveAttribute('placement', 'top-left')
    await page.getByRole('radio', { name: '地上拆箱', exact: true }).click()
    await expect(widget.locator('.acw-temperature')).toHaveText('27')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    // SPA navigation must also remove an active floating overlay.
    await page.getByRole('radio', { name: '挂右墙', exact: true }).click()
    // Revisiting mounts exactly one fresh inline widget.
    await page.getByRole('link', { name: 'Web Component 使用说明', exact: true }).click()
    await expect(widget).toHaveCount(0)
    await page.goBack()
    await expect(widget).toHaveCount(1)
    await expect(widget).toHaveAttribute('placement', 'inline')
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveClass(/dark/)
    await testInfo.attach(`docs-theme-${viewport.width}x${viewport.height}-dark`, {
      body: await page.screenshot({ animations: 'disabled' }),
      contentType: 'image/png',
    })
    if (viewport.width < 768) {
      await page.locator('.VPNavBarHamburger').click()
      await expect(page.locator('.VPNavScreen')).toBeVisible()
      await page.locator('.VPNavBarHamburger').click()
    }
    expect(errors).toEqual([])
  })
}

test('english docs demo speaks English and uses $', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('http://127.0.0.1:5180/en/guide/floating-widget')
  const widget = page.locator('docs-air-conditioner')
  await expect(widget).toHaveAttribute('locale', 'en')
  await expect(widget.locator('.acw-unit')).toHaveAttribute('data-status', 'on')
  const placements = page.getByRole('radiogroup', { name: 'Mount placement', exact: true })
  await expect(placements.getByRole('radio', { name: 'On the floor', exact: true })).toHaveAttribute('aria-checked', 'true')
  await placements.getByRole('radio', { name: 'Right wall', exact: true }).click()
  await expect(widget.getByRole('button', { name: 'Open remote', exact: true })).toBeVisible()
  const demoText = await page.locator('.widget-demo').evaluate(element => element.textContent ?? '')
  expect(demoText).not.toMatch(/[\u4E00-\u9FFF¥]/)
  expect(errors).toEqual([])
})

test('install work order prints a matching snippet', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('http://127.0.0.1:5180/guide/floating-widget')
  const ticket = page.getByRole('region', { name: '装机工单 · 现场出单', exact: true })
  const code = ticket.locator('pre')
  await expect(code).toContainText('data-placement="top-right"')
  await expect(code).toContainText('@0.5.0/dist/embed/embed.js')
  await expect(code).not.toContainText('data-audio')
  await ticket.getByRole('radiogroup', { name: '挂墙位置', exact: true }).getByRole('radio', { name: '左上角', exact: true }).click()
  await ticket.getByRole('radio', { name: '开音效', exact: true }).click()
  await ticket.getByRole('radio', { name: 'English', exact: true }).click()
  await expect(code).toContainText('@0.5.0/dist/embed/embed.js')
  await expect(code).toContainText('data-placement="top-left"')
  await expect(code).toContainText('data-audio="true"')
  await expect(code).toContainText('data-locale="en"')
  // Keyboard: arrow keys switch the install method.
  const scriptTag = ticket.getByRole('radio', { name: '一行 script', exact: true })
  await scriptTag.focus()
  await page.keyboard.press('ArrowRight')
  await expect(ticket.getByRole('radio', { name: 'npm API', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(code).toContainText('mountAirConditioner(document.body')
  await expect(code).toContainText(`placement: 'top-left'`)
  await expect(code).toContainText(`locale: 'en'`)
  await expect(code).toContainText('enableAudio: true')
  const copy = ticket.getByRole('button', { name: '复制装机代码', exact: true })
  await copy.click()
  await expect(ticket.getByRole('button', { name: '已复制，师傅马上出发', exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`locale: 'en'`)
  // The pinned anchors and the Web Component link survive the new section.
  await expect(page.locator('#复制一段-script')).toHaveCount(1)
  await expect(page.locator('#自托管与固定版本')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Web Component 使用说明', exact: true })).toHaveCount(1)
  expect(errors).toEqual([])
})

test('yun home pages are linked from the sidebar and price board', async ({ page }) => {
  await page.goto('http://127.0.0.1:5180/')
  await page.getByRole('link', { name: /看联动方案/ }).click()
  await expect(page).toHaveURL(/\/guide\/yun-home$/)
  await expect(page.getByRole('heading', { level: 1, name: /云家居联动/ })).toBeVisible()
  await expect(page.getByRole('link', { name: '去云之彼端的家园看看 ↗' })).toHaveAttribute('href', 'https://home.yunle.fun')
  await page.goto('http://127.0.0.1:5180/en/guide/yun-home')
  await expect(page.getByRole('heading', { level: 1, name: /Yun Home Integration/ })).toBeVisible()
  await expect(page.locator('.VPSidebar').getByRole('link', { name: 'Yun Home Integration', exact: true })).toBeVisible()
  await page.goto('http://127.0.0.1:5180/en/guide/floating-widget')
  await expect(page.locator('#single-script-snippet')).toHaveCount(1)
  await expect(page.locator('#self-hosted-deployment')).toHaveCount(1)
  await expect(page.getByRole('region', { name: 'Work Order · Live Snippet', exact: true }).locator('pre')).toContainText('data-locale="en"')
})

test('ai custom skin gallery shares core state across skins and copies prompts', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  for (const [path, viewport] of [['/guide/ai-skin', { width: 1440, height: 1000 }], ['/en/guide/ai-skin', { width: 390, height: 844 }]] as const) {
    await page.setViewportSize(viewport)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error')
        errors.push(message.text())
    })
    await page.goto(`http://127.0.0.1:5180${path}`)
    const isEn = path.startsWith('/en/')
    await expect(page.getByRole('heading', { level: 1, name: isEn ? /AI Custom Skins/ : /AI 定制皮肤/ })).toBeVisible()

    const gallery = page.getByRole('region', { name: isEn ? 'AI custom skin showroom' : 'AI 定制皮肤展厅', exact: true })
    const stageRoot = gallery.locator('.skin-stage > div')
    await expect(stageRoot).toHaveAttribute('data-status', 'on')
    await expect(stageRoot).toHaveAttribute('data-mode', 'cold')
    await expect(stageRoot).toHaveAttribute('data-temperature', '26')

    // Switch to heat and raise temperature, then switch skins and confirm state persists.
    await stageRoot.getByRole('button', { name: isEn ? 'Heat' : '制热', exact: true }).click()
    await stageRoot.getByRole('button', { name: isEn ? 'Raise temperature' : '升高温度', exact: true }).click()
    await expect(stageRoot).toHaveAttribute('data-mode', 'hot')
    await expect(stageRoot).toHaveAttribute('data-temperature', '27')

    await gallery.getByRole('radio', { name: isEn ? 'Cyber Neon' : '赛博液冷机', exact: true }).click()
    await expect(stageRoot).toHaveClass(/cyber/)
    await expect(stageRoot).toHaveAttribute('data-mode', 'hot')
    await expect(stageRoot).toHaveAttribute('data-temperature', '27')

    await gallery.getByRole('radio', { name: isEn ? '8-Bit Pixel' : '8-Bit 像素机', exact: true }).click()
    await expect(stageRoot).toHaveClass(/pixel/)
    await expect(stageRoot).toHaveAttribute('data-mode', 'hot')
    await expect(stageRoot).toHaveAttribute('data-temperature', '27')

    // Switch prompt preset and copy.
    await gallery.getByRole('radio', { name: isEn ? 'Cream · ::part() only' : '奶油风 · 仅 ::part()', exact: true }).click()
    await gallery.getByRole('button', { name: isEn ? 'Copy prompt' : '复制 Prompt', exact: true }).click()
    await expect(gallery.getByRole('button', { name: isEn ? 'Copied!' : '已复制', exact: true })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('::part(')

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  }
})

test('home price board shows 6 balanced cards and links to ai-skin', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('http://127.0.0.1:5180/')
  const cards = page.locator('.price-board .price-card')
  await expect(cards).toHaveCount(6)
  await page.getByRole('link', { name: /进高定工坊/ }).click()
  await expect(page).toHaveURL(/\/guide\/ai-skin$/)
})

async function contrastRatio(locator: import('@playwright/test').Locator) {
  return locator.evaluate((el) => {
    const parseRgb = (css: string): [number, number, number] => {
      const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0]
    }
    const luminance = ([r, g, b]: [number, number, number]) => {
      const lin = [r, g, b].map((v) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
    }
    const style = getComputedStyle(el)
    const l1 = luminance(parseRgb(style.color))
    const l2 = luminance(parseRgb(style.backgroundColor))
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  })
}

test('primary CTA hover/focus contrast stays AA and home showroom syncs sky & status', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('http://127.0.0.1:5180/')

  // 1. StorePriceBoard primary & alt CTAs preserve >= 4.5 contrast on hover and keyboard-only focus in both themes.
  const brandCta = page.locator('.price-board .price-card__cta').first()
  const altCta = page.locator('.price-board .price-card__cta--alt').first()
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await brandCta.hover()
    expect(await contrastRatio(brandCta)).toBeGreaterThanOrEqual(4.5)
    await page.mouse.move(0, 0)
    await page.keyboard.press('Tab')
    await brandCta.focus()
    await expect(brandCta).toBeFocused()
    expect(await brandCta.evaluate(el => el.matches(':focus-visible'))).toBe(true)
    expect(await contrastRatio(brandCta)).toBeGreaterThanOrEqual(4.5)

    await altCta.hover()
    expect(await contrastRatio(altCta)).toBeGreaterThanOrEqual(4.5)
    await page.mouse.move(0, 0)
    await page.keyboard.press('Tab')
    await altCta.focus()
    expect(await altCta.evaluate(el => el.matches(':focus-visible'))).toBe(true)
    expect(await contrastRatio(altCta)).toBeGreaterThanOrEqual(4.5)
  }
  await page.emulateMedia({ colorScheme: 'light' })
  await page.mouse.move(0, 0)

  // 2. Home showroom syncs doorplate & html[data-ac-tone].
  const heroAc = page.locator('hero-air-conditioner')
  const doorplate = page.locator('.store-doorplate')
  await expect(page.locator('html')).toHaveAttribute('data-ac-tone', 'cold')
  await expect(doorplate).toContainText('制冷运行中')

  await heroAc.getByRole('button', { name: 'hot', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-ac-tone', 'hot')
  await expect(doorplate).toContainText('制热运行中')

  await heroAc.getByRole('button', { name: 'power', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-ac-tone', 'off')
  await expect(doorplate).toContainText('样机已关')

  // 3. Yun Home CTA (both zh and en) preserves >= 4.5 contrast on hover and keyboard-only focus in both themes.
  for (const yunPath of ['/guide/yun-home', '/en/guide/yun-home']) {
    await page.goto(`http://127.0.0.1:5180${yunPath}`)
    const yunCta = page.locator('.yun-home-cta a')
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      await yunCta.hover()
      expect(await contrastRatio(yunCta)).toBeGreaterThanOrEqual(4.5)
      await page.mouse.move(0, 0)
      await page.keyboard.press('Tab')
      await yunCta.focus()
      expect(await yunCta.evaluate(el => el.matches(':focus-visible'))).toBe(true)
      expect(await contrastRatio(yunCta)).toBeGreaterThanOrEqual(4.5)
    }
  }
})

test('master meme card toggles stare artwork, chills showroom AC, stays jitter-free, and stays localized', async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 768, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('http://127.0.0.1:5180/')

    const card = page.locator('.master-meme')
    await card.scrollIntoViewIfNeeded()
    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-staring', 'false')

    const workingImg = card.locator('.master-meme__img--working')
    const stareImg = card.locator('.master-meme__img--stare')
    await expect.poll(() => workingImg.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await expect.poll(() => stareImg.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

    const askBtn = card.locator('.master-meme__btn--primary')
    const actions = card.locator('.master-meme__actions')
    const baseCardBox = (await card.boundingBox())!
    const baseBtnBox = (await askBtn.boundingBox())!
    const baseActionsBox = (await actions.boundingBox())!
    const baseActionsOffsetY = baseActionsBox.y - baseCardBox.y

    if (viewport.width === 1440) {
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme })
        await askBtn.hover()
        expect(await contrastRatio(askBtn)).toBeGreaterThanOrEqual(4.5)
        await page.mouse.move(0, 0)
        await page.keyboard.press('Tab')
        await askBtn.focus()
        expect(await askBtn.evaluate(el => el.matches(':focus-visible'))).toBe(true)
        expect(await contrastRatio(askBtn)).toBeGreaterThanOrEqual(4.5)
      }
      await page.emulateMedia({ colorScheme: 'light' })
    }

    await expect(card.locator('.master-meme__temp')).toContainText('26°C')

    // Click 1 -> 25°C, then Click 2 -> 24°C, measuring zero height/width/actions jitter.
    await askBtn.click()
    await expect(card).toHaveAttribute('data-staring', 'true')
    await expect(card.locator('.master-meme__question')).toContainText('你是做什么工作的')
    await expect(card.locator('.master-meme__temp')).toContainText('25°C')
    await expect(page.locator('.showroom-chip')).toContainText('25°C')
    const click1CardBox = (await card.boundingBox())!
    const click1BtnBox = (await askBtn.boundingBox())!
    const click1ActionsBox = (await actions.boundingBox())!
    expect(Math.abs(click1CardBox.height - baseCardBox.height)).toBeLessThanOrEqual(1)
    expect(Math.abs(click1BtnBox.width - baseBtnBox.width)).toBeLessThanOrEqual(1)
    expect(Math.abs((click1ActionsBox.y - click1CardBox.y) - baseActionsOffsetY)).toBeLessThanOrEqual(1)
    expect(Math.abs(click1ActionsBox.height - baseActionsBox.height)).toBeLessThanOrEqual(1)

    const resetBtn = card.locator('.master-meme__btn--ghost')
    if (viewport.width === 1440) {
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme })
        await resetBtn.hover()
        expect(await contrastRatio(resetBtn)).toBeGreaterThanOrEqual(4.5)
        await page.mouse.move(0, 0)
        await page.keyboard.press('Tab')
        await resetBtn.focus()
        expect(await resetBtn.evaluate(el => el.matches(':focus-visible'))).toBe(true)
        expect(await contrastRatio(resetBtn)).toBeGreaterThanOrEqual(4.5)
      }
      await page.emulateMedia({ colorScheme: 'light' })
    }

    await askBtn.click()
    await expect(card.locator('.master-meme__question')).toContainText('吹得出风吗')
    await expect(card.locator('.master-meme__temp')).toContainText('24°C')

    // Chill all the way down to 16°C frost floor and check zero jitter + warm reset.
    for (let i = 0; i < 8; i++)
      await askBtn.click()
    await expect(card).toHaveAttribute('data-frost', 'true')
    await expect(card.locator('.master-meme__temp')).toContainText('16°C')
    await expect(card.locator('.master-meme__question')).toContainText('最后一个问题')
    const frostCardBox = (await card.boundingBox())!
    const frostBtnBox = (await askBtn.boundingBox())!
    const frostActionsBox = (await actions.boundingBox())!
    expect(Math.abs(frostCardBox.height - baseCardBox.height)).toBeLessThanOrEqual(1)
    expect(Math.abs(frostBtnBox.width - baseBtnBox.width)).toBeLessThanOrEqual(1)
    expect(Math.abs((frostActionsBox.y - frostCardBox.y) - baseActionsOffsetY)).toBeLessThanOrEqual(1)
    expect(Math.abs(frostActionsBox.height - baseActionsBox.height)).toBeLessThanOrEqual(1)

    await resetBtn.click()
    await expect(card).toHaveAttribute('data-staring', 'false')
    await expect(card).toHaveAttribute('data-frost', 'false')
    await expect(card.locator('.master-meme__temp')).toContainText('26°C')
    const resetCardBox = (await card.boundingBox())!
    expect(Math.abs(resetCardBox.height - baseCardBox.height)).toBeLessThanOrEqual(1)
  }

  // Baseline restore check: adjust showroom AC to 24°C first, poke, then reset -> back to 24°C.
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('http://127.0.0.1:5180/')
  const heroAc = page.locator('hero-air-conditioner')
  const reduceBtn = heroAc.getByRole('button', { name: 'reduce', exact: true })
  await reduceBtn.click()
  await reduceBtn.click()
  const card = page.locator('.master-meme')
  await card.scrollIntoViewIfNeeded()
  await expect(card.locator('.master-meme__temp')).toContainText('24°C')
  await card.locator('.master-meme__btn--primary').click()
  await expect(card.locator('.master-meme__temp')).toContainText('23°C')
  await card.locator('.master-meme__btn--ghost').click()
  await expect(card.locator('.master-meme__temp')).toContainText('24°C')

  // English version check: zero CJK or full-width punctuation inside .master-meme.
  await page.goto('http://127.0.0.1:5180/en/')
  const enCard = page.locator('.master-meme')
  await enCard.scrollIntoViewIfNeeded()
  const beforeEnText = await enCard.evaluate(el => el.textContent ?? '')
  expect(beforeEnText).not.toMatch(/[\u3000-\u303F\uFF00-\uFFEF\u4E00-\u9FFF]/)
  await enCard.locator('.master-meme__btn--primary').click()
  await expect(enCard).toHaveAttribute('data-staring', 'true')
  const afterEnText = await enCard.evaluate(el => el.textContent ?? '')
  expect(afterEnText).not.toMatch(/[\u3000-\u303F\uFF00-\uFFEF\u4E00-\u9FFF]/)
  expect(afterEnText).toContain('what do you do for a living')
})
