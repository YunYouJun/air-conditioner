// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadEmbed(dataset: Record<string, string>) {
  vi.resetModules()
  document.body.innerHTML = ''
  const script = document.createElement('script')
  script.src = 'https://cdn.example.com/widget/embed.js'
  Object.assign(script.dataset, dataset)
  Object.defineProperty(document, 'currentScript', { configurable: true, value: script })
  await import('../src/embed')
  return document.querySelector('air-conditioner-embed')
}

describe('embed script', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'currentScript')
  })

  it('passes data-locale="en" to the widget', async () => {
    const element = await loadEmbed({ placement: 'top-left', locale: 'en' })
    expect(element?.getAttribute('locale')).toBe('en')
    expect(element?.shadowRoot?.querySelector('.acw-remote-toggle')?.textContent).toBe('Open remote')
  })

  it('defaults to zh for missing or unknown data-locale', async () => {
    for (const dataset of [{}, { locale: 'fr' }] as Record<string, string>[]) {
      const element = await loadEmbed(dataset)
      expect(element?.getAttribute('locale')).toBe('zh')
      expect(element?.shadowRoot?.querySelector('.acw-remote-toggle')?.textContent).toBe('打开遥控器')
    }
  })
})
