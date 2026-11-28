<h1 align="center">
Air Conditioner
</h1>

<p align="center">
<a href="https://github.com/YunYouJun/air-conditioner/actions" target="_blank">
<img src="https://github.com/YunYouJun/air-conditioner/workflows/Github%20Pages/badge.svg" alt="GitHub Pages" />
</a>
</p>

<p align="center">
<a href="./README.md">中文文档</a> | English Docs
</p>

<p align="center">
Cloud air conditioner. Portable air conditioner. Invite a cool breeze into your summer life!
</p>
<br>

> History: [云空调，便携小空调｜云游君的小站](https://www.yunyoujun.cn/posts/air-conditioner/)

- Machine Only[main]：[ac.yunyoujun.cn](https://ac.yunyoujun.cn)
- Spare Machine[main]：[ac.yyj.moe](https://ac.yyj.moe)
- Documentation：[docs.ac.yunyoujun.cn/en/](https://docs.ac.yunyoujun.cn/en/) ([中文](https://docs.ac.yunyoujun.cn))
- Yun Home：[home.yunle.fun](https://home.yunle.fun)
- Sample Room：<https://www.yunyoujun.cn/air-conditioner-room/>

## Features

### Advantages

- 🕐 Turn on the air conditioner any time and anywhere
- 📱 Portable
- 🔋 Low power consumption（Drawn with `HTML CSS` instead of `Canvas`）
- 🔊 Noise is negligible
- 🎮 Easy to use
- 🔧 Swift installation

### Limitations

- 💨 Wind not included

## Models & Ecosystem

| Model | Highlights | Docs |
| --- | --- | --- |
| Floating Wall Widget | `@yunlefun-home/air-conditioner-widget` (`<script>` / Web Component / npm) mounted in any corner | [Install Guide](https://docs.ac.yunyoujun.cn/en/guide/floating-widget) |
| Vue 3 Wall Unit | `@yunlefun-home/air-conditioner` component with customizable props | [Vue Guide](https://docs.ac.yunyoujun.cn/en/guide/vue) |
| React Flagship | Workspace package `packages/react` with wide 600×200 casing plus 3D wall & tower modes; external React apps can use the Widget or headless Core | [React Guide](https://docs.ac.yunyoujun.cn/en/guide/react) |
| macOS Desktop 3D Unit | `CuteAC.app` menu bar & transparent desktop widget with one-click 3D wall / tower switch and Mac thermal telemetry | [macOS Guide](https://docs.ac.yunyoujun.cn/en/guide/macos) |
| Yun Home Plugin | `air-conditioner.yunplugin` + `CuteACKit` for 3D room placement and Home Assistant climate control at [home.yunle.fun](https://home.yunle.fun) | [Yun Home Guide](https://docs.ac.yunyoujun.cn/en/guide/yun-home) |
| AI Custom Skins & Headless Core | `@yunlefun-home/air-conditioner-core` headless primitives + official Agent Skill to design any shell | [AI Skin Guide](https://docs.ac.yunyoujun.cn/en/guide/ai-skin) |

## Installation

### npm (recommended)

For projects with a build tool, install the package to manage versions and the widget lifecycle:

```bash
npm install @yunlefun-home/air-conditioner-widget
```

```ts
import { cdnAssets, mountAirConditioner } from '@yunlefun-home/air-conditioner-widget'

// Run on the client after the DOM is ready; call widget.remove() on unmount.
const widget = mountAirConditioner(document.body, {
  ...cdnAssets,
  placement: 'top-right',
  enableAudio: false,
})
```

`cdnAssets` pins fonts, audio and the logo to your installed package version. You can also self-host the included assets. ESM, CommonJS and TypeScript are supported without React or Vue.

### Script (no build required)

Add this script to your site's shared header or footer:

```html
<script defer src="https://cdn.jsdelivr.net/npm/@yunlefun-home/air-conditioner-widget@0.4.4/dist/embed/embed.js" data-placement="top-right"></script>
```

The unit sits in the top corner with a collapsible remote below. Use touch, click, or the keyboard to open it, and Escape to close it. Set `data-placement="top-left"` for the left corner or `data-audio="true"` to enable audio. Fonts and audio load alongside the script; no npm package is required.

> Note: English labels (`locale: 'en'` / `data-locale="en"`) and Shadow DOM `::part()` styling hooks are implemented on `main` (usable from source today, publishing to npm and jsDelivr in the next release after `v0.4.4`).

Use the [interactive install builder](https://docs.ac.yunyoujun.cn/en/guide/floating-widget) to generate a work-order snippet with a pinned jsDelivr version; for self-hosting and SPA integration, see the [installation guide](docs/en/guide/floating-widget.md).

### iframe

```html
<iframe height="740" src="https://ac.yunyoujun.cn"></iframe>
```

Quickly install an air conditioner on your website.

Sample Room：[AC Room](https://www.yunyoujun.cn/air-conditioner-room/)

### Home Installation Service

- Hugo: <https://github.com/kuole-o/Hugo-air-conditioner>

## AI Custom Skins (Agent Skill)

This repo ships an official Agent Skill ([`skills/air-conditioner-skin/SKILL.md`](skills/air-conditioner-skin/SKILL.md)) so coding agents can design custom skins that match your site:

```bash
npx skills add YunYouJun/air-conditioner
```

Two customization tiers are supported:

- **Tier 1 (Skin via CSS parts)**: Theme `@yunlefun-home/air-conditioner-widget` using `--acw-*` variables and `::part()` selectors.
- **Tier 2 (Headless custom shell)**: Build any custom React (`useSyncExternalStore`), Vue, or vanilla JS shell (e.g., retro window AC, cyber neon, 8-bit pixel) with `createAirConditionerHeadless` and prop getters (`getAcRootAttrs`, `getAcButtonAttrs`, etc.) exported from `@yunlefun-home/air-conditioner-core`.

> Tier 1 `::part()` hooks and Tier 2 `createAirConditionerHeadless` are ready on `main` and will be included in the next npm release after `v0.4.4`. See the [AI Custom Skins guide](https://docs.ac.yunyoujun.cn/en/guide/ai-skin) for live examples and prompts.

## Deploy It Yourself

### Vercel

Import the repository with the default Root Directory. [`vercel.json`](vercel.json) sets the site build command to `pnpm run react:build`, the output directory to `packages/react/dist`, and an SPA fallback for pages such as `/rc`. The root `pnpm build` command builds component libraries and is not the site build command.

### Docker

You can use the following environment variables to customize the configuration.

- `AC_NGINX_DOMAIN` Set domain name
- `AC_NGINX_PORT` Set listening port

### Tencent CloudBase

Developed and deployed based on Tencent's open source project [CloudBase Framework](https://github.com/Tencent/cloudbase-framework). One-click deploying is supported.

[![腾讯云｜Deploy to CloudBase](https://main.qcloudimg.com/raw/67f5a389f1ac6f3b4d04c7256438e44f.svg)](https://console.cloud.tencent.com/tcb/env/index?action=CreateAndDeployCloudBaseProject&appUrl=https%3A%2F%2Fgithub.com%2FYunYouJun%2Fair-conditioner%2F&branch=main)

## Documentation

The bilingual documentation lives in [`docs`](./docs) and uses VitePress with `vitepress-theme-yunlefun`. Run `pnpm docs:dev` locally or `pnpm docs:build` to build it independently.

It is deployed via a dedicated Cloudflare Pages project at [docs.ac.yunyoujun.cn/en/](https://docs.ac.yunyoujun.cn/en/) ([中文](https://docs.ac.yunyoujun.cn)); see [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for deployment details.

## Dev

```bash
# Install dependencies
pnpm install --frozen-lockfile

# Start React web app
pnpm react:dev

# Build React web app (outputs to packages/react/dist)
pnpm react:build

# Run full checks (lint / typecheck / test / build)
pnpm run check
```

### Environment Variables

```bash
cp .env.example packages/react/.env
```

```bash
# Disable Advertisement
VITE_DISABLE_ADSENSE=true
```

## Todo

- [x] Air Conditioner
  - [x] Energy Label
  - [x] Temperature Range（16-31˚C）
  - [x] Wind css
  - [x] Sound Effects
    - [x] Buttons
    - [x] Running sound
- [x] Follow system color schemes

## Ref

- Numbers font: [Digital 7](https://www.dafont.com/digital-7.font)，Free for personal use
- Working sounds of the AC: [Air Extractor Fan | freesound](https://freesound.org/people/InspectorJ/sounds/403664/)

## [Sponsors](https://sponsors.yunyoujun.cn)

<p align="center">
  <a href="https://sponsors.yunyoujun.cn">
    <img src='https://fastly.jsdelivr.net/gh/YunYouJun/sponsors/public/sponsors.svg' alt="Sponsors"/>
  </a>
</p>
