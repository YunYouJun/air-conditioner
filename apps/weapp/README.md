# 云空调微信小程序（原生版）

基于 `weapp-vite` + 微信原生 `glass-easel` 组件框架 + `Skyline` 渲染引擎构建，零跨端框架运行时开销，直接复用 [`@yunlefun-home/air-conditioner-core`](../../packages/core/package.json) 的温控、风速、雾气、冷凝滴水、室温模拟与音频引擎。

## 技术选型

- **构建工具**：`weapp-vite`（Vite + Rolldown，原生目录结构 + TypeScript + SCSS）
- **组件框架**：`glass-easel`（`lazyCodeLoading: "requiredComponents"`）
- **渲染引擎**：`Skyline`（`app.json` 已配置 3.0.0+ 全量启用，旧客户端自动降级 WebView）
- **核心复用**：直接通过 pnpm `workspace:*` 打包 `packages/core`
- **原生体验增强**：
  - 本地音频（`di.m4a`、`ac-work.m4a`、`air-extractor-fan.m4a`）随包离线加载，断网可用
  - `Digital-7 Mono` 数码管字体随小程序打包，通过全局样式和 `wx.loadFontFace` 加载。字体注册失败时回退至等宽字体
  - `wx.createWebAudioContext()` 无缝循环风声 + 合成现代静音室内机风声（支持 `wx.createInnerAudioContext()` 兜底），已配置 `obeyMuteSwitch: false` 与 `mixWithOther: true`
  - 分级 `wx.vibrateShort` 触感反馈与长按连续调温
  - 深浅色模式自适应（`darkmode: true`）、屏幕常亮切换与状态转发分享

## 开发与构建

在仓库根目录执行：

```bash
# 开发监听（输出到 apps/weapp/dist）
pnpm weapp:dev

# 生产构建
pnpm weapp:build

# 打开微信开发者工具并载入 apps/weapp
pnpm weapp:open

# 运行单元测试与类型检查
pnpm test
pnpm typecheck
```

## AppID 说明

[`project.config.json`](./project.config.json) 已绑定「便携夏日云空调」AppID（`wxb7a693c976feae67`）。如需切换测试号或其他小程序账号，可在微信开发者工具或该文件中修改 `appid`。
