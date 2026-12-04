import { expect, test } from '@playwright/test'

test('supports extra AC features: styles, sound profile, standby, direction, humidify/mite, filter clean, and voice commands', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.clear()
    // Seed a deterministic ambient room temperature (independent of current month)
    localStorage.setItem('ac-ambient-temp', '28')
  })
  await page.reload()

  // 1. Expand extra controls panel (disclosure semantics)
  const moreBtn = page.getByRole('button', { name: '更多功能' })
  await expect(moreBtn).toHaveAttribute('aria-expanded', 'false')
  await moreBtn.click()
  await expect(moreBtn).toHaveAttribute('aria-expanded', 'true')
  const panel = page.getByRole('region', { name: '空调扩展功能' })
  await expect(panel).toBeVisible()

  // 2. Switch 2D unit styles and assert computed layout overrides + energy label alignment (#47, #147)
  const stylesGroup = panel.getByRole('group', { name: '2D空调款式' })
  await stylesGroup.getByRole('button', { name: '柜机' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-unit-style', 'tower')
  const stageBox = (await page.locator('.ac-stage').boundingBox())!
  const towerBox = (await page.locator('.acw-shell').boundingBox())!
  const towerOutlet = (await page.locator('.acw-outlet').boundingBox())!
  const towerEnergy = (await page.locator('.acw-energy-label').boundingBox())!
  const towerSaving = (await page.locator('.energy-saving-label').boundingBox())!
  expect(towerBox.width).toBeLessThan(260)
  expect(towerBox.height).toBeGreaterThan(300)
  expect(Math.abs((towerBox.x + towerBox.width / 2) - (stageBox.x + stageBox.width / 2))).toBeLessThanOrEqual(1)
  expect(Math.abs(towerEnergy.y - towerSaving.y)).toBeLessThanOrEqual(2)
  expect(towerSaving.x).toBeGreaterThanOrEqual(towerEnergy.x + towerEnergy.width - 1)
  expect(towerEnergy.y).toBeGreaterThanOrEqual(towerOutlet.y + towerOutlet.height)
  expect(towerEnergy.y + towerEnergy.height).toBeLessThanOrEqual(towerBox.y + towerBox.height)
  expect(towerSaving.y + towerSaving.height).toBeLessThanOrEqual(towerBox.y + towerBox.height)

  await stylesGroup.getByRole('button', { name: '中央空调' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-unit-style', 'central')
  const centralShell = (await page.locator('.acw-shell').boundingBox())!
  const centralOutlet = (await page.locator('.acw-outlet').boundingBox())!
  const centralEnergy = (await page.locator('.acw-energy-label').boundingBox())!
  const centralSaving = (await page.locator('.energy-saving-label').boundingBox())!
  expect(centralShell.height).toBeLessThan(120)
  expect(centralOutlet.y + centralOutlet.height).toBeLessThanOrEqual(centralShell.y + centralShell.height)
  expect(Math.abs(centralEnergy.y - centralSaving.y)).toBeLessThanOrEqual(2)
  expect(centralSaving.x).toBeGreaterThanOrEqual(centralEnergy.x + centralEnergy.width - 1)
  expect(centralEnergy.y + centralEnergy.height).toBeLessThanOrEqual(centralOutlet.y)
  expect(centralSaving.y + centralSaving.height).toBeLessThanOrEqual(centralOutlet.y)

  // Switch back to wall for standard tests
  await stylesGroup.getByRole('button', { name: '挂机' }).click()

  // 3. Switch acoustic profile (#47)
  const soundGroup = panel.getByRole('group', { name: '室内机音效' })
  await soundGroup.getByRole('button', { name: '静音室内机' }).click()
  await expect(soundGroup.getByRole('button', { name: '静音室内机' })).toHaveAttribute('aria-pressed', 'true')

  // 4. Deterministic standby entry & exit (#53)
  await expect(page.locator('.acw-unit')).not.toHaveAttribute('data-standby', 'on')
  // Lower ambient temperature while unit is off (3 clicks: 28 -> 22°C, below default 26°C setpoint)
  const lowerAmbient = panel.getByRole('button', { name: '降低环境室温' })
  await lowerAmbient.click()
  await lowerAmbient.click()
  await lowerAmbient.click()
  await page.getByRole('button', { name: 'power' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-standby', 'on')

  // Lower target temperature to 20°C -> exits standby
  const reduceTemp = page.getByRole('button', { name: 'reduce' })
  for (let i = 0; i < 6; i++)
    await reduceTemp.click()
  await expect(page.locator('.acw-unit')).not.toHaveAttribute('data-standby', 'on')

  // 5. Direction, humidify, and 56°C mite removal + cancel on power-off (#35)
  await panel.getByRole('group', { name: '出风方向' }).getByRole('button', { name: '防直吹' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-direction', 'up')
  await expect(panel.getByRole('group', { name: '出风方向' }).getByRole('button', { name: '扫风' })).toHaveAttribute('aria-pressed', 'false')

  await panel.getByRole('button', { name: '💧 加湿' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-humidify', 'on')

  await panel.getByRole('button', { name: '✨ 56°C 除螨' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-mite', 'on')

  // Power off cancels active mite removal
  await page.getByRole('button', { name: 'power' }).click()
  await expect(page.locator('.acw-unit')).not.toHaveAttribute('data-mite', 'on')
  await page.getByRole('button', { name: 'power' }).click()

  // 6. Simulate dust & wash filter/baffle via top-layer <dialog> while AC is on (#82)
  await panel.getByRole('button', { name: '模拟积灰' }).click()
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-dust', 'heavy')
  const cleanPrompt = page.getByRole('button', { name: '需洗滤网' })
  await cleanPrompt.click()

  const dialog = page.getByRole('dialog', { name: '拆洗挡风板与滤网' })
  await expect(dialog).toBeVisible()
  // Scrub via pointer clicks on the filter mesh (85 -> 67 -> 49 -> 31 -> 13%)
  const mesh = dialog.locator('.ac-filter-mesh')
  for (let i = 0; i < 4; i++)
    await mesh.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('挡风板与滤网已洗净')).toBeVisible()

  // Opening a clean dialog, simulating dust inside it, and clicking 一键冲净 + 装回挡风板 also announces wash success
  const openCleanBtn = panel.getByRole('button', { name: '拆洗挡风板' }).first()
  await openCleanBtn.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '模拟换季积灰' }).click()
  await dialog.getByRole('button', { name: '一键冲净' }).click()
  await dialog.getByRole('button', { name: '装回挡风板' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(openCleanBtn).toBeFocused()

  // 7. Voice command text fallback (#68)
  const input = panel.getByRole('textbox', { name: '语音口令输入框' })
  await input.fill('小爱同学，制冷24度开启加湿开扫风')
  await panel.getByRole('button', { name: '执行' }).click()
  await expect(page.locator('.acw-temperature')).toHaveText('24')
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-mode', 'cold')
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-swing', 'on')
  await expect(page.locator('.acw-unit')).toHaveAttribute('data-humidify', 'on')
})
