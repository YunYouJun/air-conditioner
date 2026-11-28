import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { withYunlefun, yunlefunMarkdown, zhThemeConfig } from 'vitepress-theme-yunlefun/config'

const { search: zhSearch, ...zhUiLabels } = zhThemeConfig

export default defineConfig(withYunlefun({
  markdown: { config: md => md.use(yunlefunMarkdown) },
  title: 'Air Conditioner',
  description: '便携小空调装机门店与多端组件文档',
  cleanUrls: true,
  vite: {
    resolve: {
      alias: {
        '@yunlefun-home/air-conditioner-core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      },
    },
  },
  themeConfig: {
    brand: {
      icon: {
        width: 26,
        height: 26,
        body: '',
      },
      hero: false,
      sky: true,
    },
    search: {
      provider: 'local',
      options: zhSearch?.provider === 'local' && zhSearch.options
        ? { locales: { root: zhSearch.options } }
        : {},
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/YunYouJun/air-conditioner' },
    ],
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: '云空调',
      description: '便携小空调装机门店与多端组件文档',
      themeConfig: {
        ...zhUiLabels,
        nav: [
          { text: '上门安装', link: '/guide/floating-widget' },
          { text: '机型指南', link: '/guide/vue' },
          { text: '内部构造', link: '/design/architecture' },
          { text: '说明书', link: '/api/' },
          { text: '出厂记录', link: '/changelog' },
        ],
        sidebar: {
          '/guide/': [
            {
              text: '门店装机服务',
              items: [
                { text: '悬浮挂件 · 上门装机', link: '/guide/floating-widget' },
                { text: 'Web Component 通用件', link: '/guide/web-component' },
                { text: 'AI 定制皮肤', link: '/guide/ai-skin' },
              ],
            },
            {
              text: '框架与桌面机型',
              items: [
                { text: 'Vue 3 挂壁机', link: '/guide/vue' },
                { text: 'React 旗舰机', link: '/guide/react' },
                { text: 'macOS 桌面 3D 机', link: '/guide/macos' },
                { text: '云家居联动', link: '/guide/yun-home' },
              ],
            },
          ],
          '/design/': [
            {
              text: '制冷工程部',
              items: [
                { text: '拆机架构', link: '/design/architecture' },
                { text: '出厂质检', link: '/design/testing' },
              ],
            },
          ],
          '/api/': [
            {
              text: '技术说明书',
              items: [
                { text: '核心参数与 API', link: '/api/' },
              ],
            },
          ],
        },
        footer: {
          message: 'Released under the MIT License · 唯一缺点是没有风',
          copyright: 'Copyright © YunYouJun.',
        },
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: 'Cloud AC',
      description: 'Pocket cloud air conditioner workshop & multi-framework docs',
      themeConfig: {
        nav: [
          { text: 'Install', link: '/en/guide/floating-widget' },
          { text: 'Models', link: '/en/guide/vue' },
          { text: 'Teardown', link: '/en/design/architecture' },
          { text: 'Spec Sheet', link: '/en/api/' },
          { text: 'Factory Log', link: '/en/changelog' },
        ],
        sidebar: {
          '/en/guide/': [
            {
              text: 'Install Service',
              items: [
                { text: 'Floating Widget · On-Site Install', link: '/en/guide/floating-widget' },
                { text: 'Web Component Universal Kit', link: '/en/guide/web-component' },
                { text: 'AI Custom Skins', link: '/en/guide/ai-skin' },
              ],
            },
            {
              text: 'Framework & Desktop Models',
              items: [
                { text: 'Vue 3 Wall Unit', link: '/en/guide/vue' },
                { text: 'React Flagship', link: '/en/guide/react' },
                { text: 'macOS Desktop Unit', link: '/en/guide/macos' },
                { text: 'Yun Home Integration', link: '/en/guide/yun-home' },
              ],
            },
          ],
          '/en/design/': [
            {
              text: 'Cooling Engineering',
              items: [
                { text: 'Teardown Architecture', link: '/en/design/architecture' },
                { text: 'Factory QA', link: '/en/design/testing' },
              ],
            },
          ],
          '/en/api/': [
            {
              text: 'Spec Sheet',
              items: [
                { text: 'Core Specs & API', link: '/en/api/' },
              ],
            },
          ],
        },
        footer: {
          message: 'Released under the MIT License · The only catch is no actual wind',
          copyright: 'Copyright © YunYouJun.',
        },
      },
    },
  },
}))
