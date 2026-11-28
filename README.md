<h1 align="center">
Air Conditioner
</h1>

<p align="center">
<a href="https://github.com/YunYouJun/air-conditioner/actions" target="_blank">
<img src="https://github.com/YunYouJun/air-conditioner/workflows/Github%20Pages/badge.svg" alt="GitHub Pages" />
</a>
</p>

<p align="center">
中文文档 | <a href="./README.en.md">English Docs</a>
</p>

<p align="center">

[云空调](https://ac.yunyoujun.cn)，便携小空调，为你的夏日带去清凉！

</p>
<br>

> 前世今生：[云空调，便携小空调｜云游君的小站](https://www.yunyoujun.cn/posts/air-conditioner/)

| 仓库 | 类型 | 链接 |
| --- | --- | --- |
| 裸机 | main | [ac.yunyoujun.cn](https://ac.yunyoujun.cn) |
| 备用机 | main | [ac.yyj.moe](https://ac.yyj.moe) |
| 文档站 | docs | [docs.ac.yunyoujun.cn](https://docs.ac.yunyoujun.cn)（[English](https://docs.ac.yunyoujun.cn/en/)） |
| 云家居 | 全屋 3D | [home.yunle.fun](https://home.yunle.fun) |
| 样板房 | 空调房 | [https://www.yunyoujun.cn/air-conditioner-room/](https://www.yunyoujun.cn/air-conditioner-room/) |

## Features

### 优势

- 🕐 随时随地打开空调
- 📱 便携
- 🔋 低功耗（使用 HTML CSS 而非 Canvas 绘制）
- 🔊 静音
- 🎮 操作简单
- 🔧 安装便捷

### 劣势

- 💨 没有风

## 机型与生态

| 机型 | 形态与说明 | 文档 |
| --- | --- | --- |
| 悬浮挂壁挂件 | `@yunlefun-home/air-conditioner-widget`，`<script>` / Web Component / npm，挂在网页右上或左上角 | [安装与工单生成](https://docs.ac.yunyoujun.cn/guide/floating-widget) |
| Vue 3 挂壁机 | `@yunlefun-home/air-conditioner`，支持标准挂机与 `Props` 定制 | [Vue 指南](https://docs.ac.yunyoujun.cn/guide/vue) |
| React 旗舰机 | 仓库内 `packages/react`，支持标准/600×200 长款机身与 3D 挂机 / 立式柜机；外部 React 推荐直接使用 Widget 或无头 Core | [React 指南](https://docs.ac.yunyoujun.cn/guide/react) |
| macOS 桌面 3D 机 | `CuteAC.app`，菜单栏与桌面透明挂件，一键切换 3D 挂机 / 立式柜机并读取 Mac 室温与风扇转速 | [macOS 指南](https://docs.ac.yunyoujun.cn/guide/macos) |
| 云家居设备插件 | `air-conditioner.yunplugin` + `CuteACKit`，接入 [云之彼端的家园](https://home.yunle.fun) 实现全屋 3D 摆放与 Home Assistant 联动 | [Yun Home 指南](https://docs.ac.yunyoujun.cn/guide/yun-home) |
| AI 高定皮肤与无头机芯 | `@yunlefun-home/air-conditioner-core` 无头原语 + 官方 Agent Skill，自由定制任意外壳皮肤 | [AI 换皮指南](https://docs.ac.yunyoujun.cn/guide/ai-skin) |

## 安装

### npm 接入（推荐）

有构建工具的项目建议直接安装，便于管理版本和页面生命周期：

```bash
npm install @yunlefun-home/air-conditioner-widget
```

```ts
import { cdnAssets, mountAirConditioner } from '@yunlefun-home/air-conditioner-widget'

// 在客户端、DOM 就绪后执行；组件卸载时调用 widget.remove()。
const widget = mountAirConditioner(document.body, {
  ...cdnAssets,
  placement: 'top-right',
  enableAudio: false,
})
```

`cdnAssets` 将字体、音频和 Logo 固定到所安装 npm 包的同一版本；也可以使用包内资源自托管。支持 ESM、CommonJS 和 TypeScript，无需 React / Vue。

### 脚本接入（无需构建）

把下面的脚本放到博客或网站的全局模板中：

```html
<script defer src="https://cdn.jsdelivr.net/npm/@yunlefun-home/air-conditioner-widget@0.4.4/dist/embed/embed.js" data-placement="top-right"></script>
```

机身固定在右上角，遥控器在右下角点击展开；支持触屏、键盘和 `Esc` 收起。改为 `data-placement="top-left"` 可安装在左侧，加上 `data-audio="true"` 可启用音效。字体与音频随脚本加载，无需 npm 包。

> 注：英文界面支持（`locale: 'en'` / `data-locale="en"`）与 Shadow DOM `::part()` 皮肤定制接口已在 `main` 分支实现，可从源码构建使用，并将于 `v0.4.4` 后的下个版本发布到 npm 与 jsDelivr。

[安装演示与工单生成器](https://docs.ac.yunyoujun.cn/guide/floating-widget)提供可交互装机代码生成与固定版本的 jsDelivr 安装代码；自托管和 SPA 接入见[完整安装说明](docs/guide/floating-widget.md)。

### iframe

```html
<iframe height="740" src="https://ac.yunyoujun.cn"></iframe>
```

您可以快速为您的网站安装空调。

样板房：[空调房](https://www.yunyoujun.cn/air-conditioner-room/)

### 上门服务

- Hugo: <https://github.com/kuole-o/Hugo-air-conditioner>

## AI 定制皮肤（Agent Skill）

仓库内置官方 Agent Skill（[`skills/air-conditioner-skin/SKILL.md`](skills/air-conditioner-skin/SKILL.md)），可让编码 Agent 按你的网站风格生成定制空调皮肤：

```bash
npx skills add YunYouJun/air-conditioner
```

提供两档换皮方式：

- **Tier 1（轻量换皮）**：直接给 `@yunlefun-home/air-conditioner-widget` 注入 `--acw-*` CSS 变量与 `::part()` 样式。
- **Tier 2（无头高定外壳）**：使用 `@yunlefun-home/air-conditioner-core` 导出的 `createAirConditionerHeadless` 与 `getAcRootAttrs`、`getAcButtonAttrs` 等 Prop Getters，在 React（`useSyncExternalStore`）、Vue 或原生 JS 中手绘或让 AI 生成复古窗机、赛博霓虹、8-bit 像素风等任意外壳，自动保留 16–31°C、制冷/制热/静音音效、扫风与可访问性状态。

> Tier 1 `::part()` 与 Tier 2 `createAirConditionerHeadless` 已在 `main` 分支就绪，将在 `v0.4.4` 后的下个 npm 版本正式发布；详细示例见 [AI 定制皮肤指南](https://docs.ac.yunyoujun.cn/guide/ai-skin)。

## 自行部署

### Vercel

从仓库根目录导入项目（Root Directory 保持默认）。[`vercel.json`](vercel.json) 指定网站构建命令 `pnpm run react:build`、输出目录 `packages/react/dist`，并为 `/rc` 等页面提供 SPA 回退。根目录的 `pnpm build` 用于构建组件库，不能作为网站部署命令。

### Docker

部署时可使用以下环境变量进行配置自定义：

- `AC_NGINX_DOMAIN` 指定域名
- `AC_NGINX_PORT` 指定监听端口

### 腾讯云

使用 [腾讯云 Webify](https://webify.cloudbase.net/) 一键部署：

[![cloudbase](https://cloudbase.net/deploy.svg)](https://console.cloud.tencent.com/webify/new?tpl=https%3A%2F%2Fgithub.com%2FYunYouJun%2Fair-conditioner&reponame=my-air-conditioner)

## 文档

中英双语说明书位于 [`docs`](./docs)，使用 VitePress 与 `vitepress-theme-yunlefun`。本地运行 `pnpm docs:dev`，独立构建运行 `pnpm docs:build`。

已通过独立 Cloudflare Pages 项目部署上线：[中文文档](https://docs.ac.yunyoujun.cn) · [English Docs](https://docs.ac.yunyoujun.cn/en/)；配置细节见 [文档部署说明](./docs/DEPLOYMENT.md)。主站部署保持不变。

## Dev

```bash
# 安装依赖
pnpm install --frozen-lockfile

# 开发预览（React 主站）
pnpm react:dev

# 构建主站（输出至 packages/react/dist）
pnpm react:build

# 运行全部检查（lint / typecheck / test / build）
pnpm run check
```

### 环境变量

```bash
cp .env.example packages/react/.env
```

```bash
# 关闭广告
VITE_DISABLE_ADSENSE=true
```

## 发布

`@yunlefun-home/air-conditioner-core`、`@yunlefun-home/air-conditioner` 与 `@yunlefun-home/air-conditioner-widget` 通过 GitHub Actions 的 npm 可信发布（OIDC）发版，无需 npm Token 或一次性密码，并自动附带来源证明（provenance）。

```bash
pnpm release
```

`bumpp` 同步更新版本、提交并推送 `v*` Tag，[Release 工作流](.github/workflows/release.yml) 随即检查、构建并按 core → vue → widget 的顺序发布。预发布版本（如 `0.4.0-beta.1`）发布到同名 dist-tag，已存在的版本会被跳过。也可在 Actions 中手动运行该工作流，发布当前分支上的版本。

补齐已有 Release 的 npm 包与 Home 插件时，可在修复后的分支手动运行 Release，并填写 `release_tag`（例如 `v0.4.0`）。工作流会核对根目录和四个包的版本与标签一致，再向已有 Release 上传插件；不会改写标签或重新上传 CuteAC App。普通推送与 PR 的 CI 同时运行单元测试，提前检查包版本一致性。

新包首次发布需先完成 npm 登录并发布，再配置可信发布。可运行 `npm trust github @yunlefun-home/air-conditioner-widget --repository YunYouJun/air-conditioner --file release.yml --allow-publish`。

首次使用前，需要在 npmjs.com 三个包的 Settings → Trusted publishing 中添加 GitHub Actions：仓库 `YunYouJun/air-conditioner`，工作流 `release.yml`。

`v*` Tag 的 Release 还会将 Yun Home 设备插件 `air-conditioner.yunplugin`（及其 SHA-256）以及经过 Developer ID 签名、Apple 公证并装订票据的 `CuteAC-<version>.zip` 附带到 GitHub Release，待全部产物就绪后再公开。插件由 [`packages/home-plugin`](packages/home-plugin) 构建：`state.js` 直接打包 core 的 reducer，在 Yun Home 的沙箱中运行，控件以 `controls.json` 声明，由宿主原生渲染。发版并确认 npm 包可访问后，记得同步更新 README 与文档中固定版本的 CDN 脚本示例。本地构建插件：

```bash
pnpm -C packages/home-plugin build
```

## Todo

- [x] 空调
  - [x] 能耗标签
  - [x] 温度范围（16-31˚C）
  - [x] 风 css
  - [x] 音效
    - [x] 按钮
    - [x] 工作声
- [x] 适应系统的亮暗模式

## Ref

- 数字字体: [Digital 7](https://www.dafont.com/digital-7.font)，Free for personal use
- 空调工作声: [Air Extractor Fan | freesound](https://freesound.org/people/InspectorJ/sounds/403664/)

## [Sponsors](https://sponsors.yunyoujun.cn)

<p align="center">
  <a href="https://sponsors.yunyoujun.cn">
    <img src='https://fastly.jsdelivr.net/gh/YunYouJun/sponsors/public/sponsors.svg' alt="Sponsors"/>
  </a>
</p>
