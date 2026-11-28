# 云家居联动

> 门店联名服务：网页上的小空调负责「随手一挂」，[云之彼端的家园（Yun Home）](https://home.yunle.fun) 负责「全屋装修」——同一颗压缩机芯，搬进 3D 房间还能遥控家里真正的空调。

云空调的网页挂件、Vue / React 组件和 macOS 桌面机都能独立运行；如果你想把空调和风扇、电视一起摆进 3D 小家，甚至绑定 Home Assistant 里的真实空调，就轮到 Yun Home 上场了。

<div class="yun-home-cta">

[去云之彼端的家园看看 ↗](https://home.yunle.fun)

</div>

## 一张图看分工

<div class="yun-home-compare">

| | 网页挂件 / 组件 | macOS 桌面机 CuteAC | Yun Home 设备插件 |
| --- | --- | --- | --- |
| 跑在哪里 | 任意网页、博客、Vue / React 应用 | macOS 菜单栏与桌面透明挂件 | Yun Home 的插件沙箱 |
| 产物 | npm 包（widget / vue） | `CuteAC.app` | `.yunplugin` 插件包 |
| 状态逻辑 | core（TypeScript） | `CuteACKit`（Swift，与 core 同构） | 直接打包 core 的 reducer |
| 3D 外观 | 可选 3D（React） | SceneKit | `cute-ac-3d` 渲染器（RealityKit） |
| 真实空调 | — | 复用 Yun Home 的 Home Assistant 绑定 | 由宿主绑定 `climate.*` 实体 |
| 适合谁 | 想给网页降降温的站长 | 想给 Mac 配一台桌面空调的人 | 想做全屋 3D 小家、接入真实家电的人 |

</div>

## 同一颗芯：三条打通路径

### 1. 共享状态机 core

开关机、冷暖切换、16–31°C 调温、风速、扫风和三种声音模式，都由 `@yunlefun-home/air-conditioner-core` 的 reducer 决定。网页挂件、Vue / React 组件和 Yun Home 插件调用的是同一份逻辑，所以每一端的手感都一样：制冷和制热各自记住上一次的温度，到了温度上下限也会给出同样的提示。

### 2. 设备插件 `packages/home-plugin`

仓库里的 [`packages/home-plugin`](https://github.com/YunYouJun/air-conditioner/tree/main/packages/home-plugin) 会打包出 Yun Home 设备插件 `air-conditioner.yunplugin`：

<div class="yun-home-compare">

| 字段 | 值 | 说明 |
| --- | --- | --- |
| 插件 ID | `fun.yunle.air-conditioner` | Yun Home 识别这台空调的唯一标识 |
| 运行时 | `sandbox` | `state.js` 在宿主沙箱中运行，没有网络和文件访问 |
| 分类 | `climate` | 在家里的「温控」类设备中出现 |
| 权限 | `sensor:thermal` | 读取宿主提供的室温（官方插件专用），状态栏会显示「制冷 · 26°C · 室温 28°C」 |
| 渲染器 | `cute-ac-3d` | 在 3D 房间里用与 CuteAC 同一套模型、显示窗贴图和出风层渲染 |
| 控件 | `controls.json` | 电源、目标温度旋钮、模式 / 风速 / 声音 / 扫风分段开关，由宿主原生绘制 |

</div>

宿主绑定了真实空调时，会把设备回报的温度范围和步长（`limits`）传给插件，core 按这个范围钳制温度，网页里的 16–31°C 规则不会和真机冲突。

本地构建插件：

```bash
pnpm -C packages/home-plugin build
```

产物在 `packages/home-plugin/dist/`：`air-conditioner.yunplugin`（zip）和对应的 `.sha256` 校验文件。打包脚本固定了时间戳，同一份源码每次构建出的校验值都相同。正式版本会随 `v*` Tag 一起附到 GitHub Release。

### 3. Swift 共享包 `CuteACKit`

仓库根目录的 `Package.swift` 提供 `CuteACCore`、`CuteACKit`、`ReleaseCheck` 三个产品，CuteAC 和 Yun Home 都依赖它：同一个 3D 模型、同一张数码管显示窗贴图、同一套出风动画。温度用 `Double` 存储，兼容 Home Assistant 的小数步进；`RoomReading` 的 JSON 形状与 core 的 TypeScript 类型一致，Yun Home 会把它原样传给拿到 `sensor:thermal` 权限的插件。

```swift
.package(url: "https://github.com/YunYouJun/air-conditioner.git", revision: "<commit>")
```

## 在 Yun Home 里能做什么

- **3D 全屋摆放**：把云空调挂到客厅、主卧、书房的墙上，和风扇、电视等设备一起布置房间。
- **绑定真实空调**：在 Yun Home 完成 Home Assistant 绑定后，空调对应 `climate.*` 实体，开关、冷暖模式和调温会同步到真机，温度范围和小数步长按设备回报。
- **桌面端共用绑定**：macOS 上的 CuteAC 可以直接复用 Yun Home 保存的空调和房间，在菜单栏里切换控制多台真实空调，令牌始终留在钥匙串里，不复制也不导出。

::: tip 先在网页上试吹
还没准备好装修全屋？先在 [上门安装演示](/guide/floating-widget) 里把小空调挂到页面角落试试，觉得顺手再搬进 [Yun Home](https://home.yunle.fun)。
:::

<style scoped>
.yun-home-compare :deep(td:first-child) {
  color: var(--vp-c-text-1);
  font-weight: 600;
  white-space: nowrap;
}

.yun-home-cta {
  margin: 20px 0 8px;
}

.yun-home-cta :deep(a) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 42px;
  padding: 0 20px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  color: var(--vp-button-brand-text, #fff);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  box-shadow:
    0 3px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 6px 14px color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent);
  transition: transform 160ms ease, box-shadow 160ms ease;
}

.yun-home-cta :deep(a:hover),
.yun-home-cta :deep(a:focus-visible) {
  background: var(--vp-c-brand-2, var(--vp-c-brand-1));
  color: var(--vp-button-brand-text, #fff);
  transform: translateY(-1px);
}

.yun-home-cta :deep(a:active) {
  transform: translateY(2px);
  box-shadow: 0 0 0 transparent, 0 2px 6px color-mix(in srgb, var(--vp-c-brand-1) 20%, transparent);
  transition-duration: 60ms;
}

.yun-home-cta :deep(a:focus-visible) {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .yun-home-cta :deep(a) {
    transition: none;
  }

  .yun-home-cta :deep(a:hover),
  .yun-home-cta :deep(a:active) {
    transform: none;
  }
}
</style>
