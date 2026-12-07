# 出厂记录

> 门店出厂改款记录：每一版都经过制冷工程部质检——终身包心理降温，不含物理出风。

这里记录用得到、看得见的变化。开发细节见 [GitHub 提交记录](https://github.com/YunYouJun/air-conditioner/commits/main)。

## v0.5.0（2026-12-08）

### 无头机芯、音效与网页挂件

- **纯 Web Audio 零静态音频**：按键、开机、风声与室内待机声全部改为纯 Web Audio 数学合成，彻底移除静态 `.mp3` / `.m4a` 音频文件。
- **无头机芯与 AI 换皮**：`@yunlefun-home/air-conditioner-core` 新增 `createAirConditionerHeadless` 行为原语；`@yunlefun-home/air-conditioner-widget` 支持 `data-locale="en"` 中英文切换与 Shadow DOM `::part()` 样式钩子；上线官方 AI 换皮 Skill（`npx skills add YunYouJun/air-conditioner`）。
- **外观、模式与交互升级**：新增多套 2D 外观、送风/舒适模式、滤网清洁与语音控制，补齐柜机/中央空调能效标识，修复 2D 窄款柜机居中对齐（[#193](https://github.com/YunYouJun/air-conditioner/pull/193)），并统一跨端像素云品牌标识。
- **云空调装机店**：双语文档站新增赛博室外机实时联动与 Q 版小云冷场彩蛋。

### 微信小程序与 macOS（CuteAC）

- **原生微信小程序**：新增基于 `weapp-vite`、`glass-easel` 与 Skyline 的原生微信小程序，内置离线数码管字体与分享海报。
- **CuteAC 视角优化**：微调 macOS 3D 柜机取景构图与焦点样式，沿用 Developer ID 签名与 Apple 公证。

## v0.4.4（2026-11-28）

### 网页挂件与部署

- **角落悬浮小挂件**：新增独立挂件包 `@yunlefun-home/air-conditioner-widget`，支持右下角可收起遥控器、独立浏览器安装演示页，以及无需构建的固定版本 CDN `<script>` / npm 安装方式。（[#186](https://github.com/YunYouJun/air-conditioner/pull/186)、[#187](https://github.com/YunYouJun/air-conditioner/pull/187)、[#188](https://github.com/YunYouJun/air-conditioner/pull/188)）
- **挂件交互与性能优化**：DOM 重新挂载时保留空调状态；优化重连动效、音频懒加载与复用缓存、暗色小纸条及冷雾渲染。（[#191](https://github.com/YunYouJun/air-conditioner/pull/191)、[#192](https://github.com/YunYouJun/air-conditioner/pull/192)）
- **按键音效与 3D 切换**：遥控器按键改用 Web Audio 立即响应并修复 Docker 镜像的 pnpm 构建；减少 3D 模式下切换挂机与柜机时的画布闪烁。（[#189](https://github.com/YunYouJun/air-conditioner/pull/189)、[#190](https://github.com/YunYouJun/air-conditioner/pull/190)）
- **文档站与网站构建**：上线独立 VitePress 文档站 [docs.ac.yunyoujun.cn](https://docs.ac.yunyoujun.cn)，并修复 Vercel 上的 monorepo 网站构建配置。（[#185](https://github.com/YunYouJun/air-conditioner/pull/185)）

### macOS 菜单栏小空调（CuteAC）

- **不可用状态提示**：当已绑定的 Home Assistant 空调暂时不可用时，弹窗与读数区域会清晰显示不可用状态。
- **签名与 Apple 公证**：Developer ID 构建开启 Hardened Runtime，Release 工作流启用 Apple 自动公证、票据装订与压缩包校验，并在全部产物就绪后统一发布 Release，解压后可直接通过系统校验打开。

## v0.4.3（2026-10-18）

- **macOS 菜单栏小空调（CuteAC）**：修复多屏菜单栏弹窗首次打开时的位置偏移、跳动和裁切；优化 `25.5°C` 等小数温度的字号排版与电源按钮对齐。
- **网页版**：切换 2D / 3D 与挂机 / 柜机时保持页面位置不动；为 3D 挂机右侧补上能效标识。

## v0.4.2（2026-10-18）

- **macOS 菜单栏小空调（CuteAC）**：升级 `HomeDeviceKit`，同一 Home Assistant 地址的多台空调在会话内复用一次钥匙串读取，减少切换与重连时的重复授权弹窗；发布包启用 Developer ID 签名（团队 `QT792GAY4C`）。

## v0.4.1（2026-10-18）

- **macOS 菜单栏小空调（CuteAC）**：改用 Xcode 构建后端打包 SwiftPM 资源，修复独立解压启动因找不到字体和 3D 模型闪退的问题，并在 CI 增加独立目录启动与离屏截图校验。

## v0.4.0（2026-10-18）

### 网页版

- **3D 模式**：点「3D」，空调变成和桌面版同一个立体模型，可以拖动转一转（双击回正），还能在挂机和柜机之间切换；导风板、显示窗、指示灯、扫风、雾气和冷凝水都和平面版一致。只在打开时才下载 3D 部分，平时页面不变重；浏览器不支持时按钮会变灰。（[#184](https://github.com/YunYouJun/air-conditioner/issues/184)）
  - **把空调转过来**：切换时不是直接换画面，平面机身会侧转、淡出，3D 模型从同一个角度转回正面；切回平面时反过来。开着「减弱动态效果」时只淡入淡出。
  - **拧一下就立起来**：在平面空调上横向拖动，转过一定角度会「咔」地变成 3D；没拧够松手会弹回去。在 3D 里回正后再双击，又变回平面。
  - 「3D」按钮的图标平时是个方块，打开 3D 时会弹成立体方块。
- **风速**：遥控器新增「风速」键，在自动、低风、中风、高风之间切换。低风更安静、出风更柔和，高风更有劲；小屏上的风速格跟着点亮。（[#29](https://github.com/YunYouJun/air-conditioner/issues/29)）
- **制冷、制热分别记温度**：和真的遥控器一样，制冷调到 20°C、制热调到 28°C，来回切换时各自保持。（[#39](https://github.com/YunYouJun/air-conditioner/issues/39)）
- **新遥控器**：白色圆角、按键只用图标。顶部小屏显示模式、温度、风速、扫风和声音状态；按键是电源、温度加减、制冷 / 制热，以及风速、扫风、声音。
- **扫风**：新增扫风键，开启后出风左右摆动，三股气流也会向两侧散开；导风板跟着上下摆，出风口里的导风叶片也会左右摆，关掉扫风就停在当前位置。（[#50](https://github.com/YunYouJun/air-conditioner/issues/50)）
- **长按调温**：按住遥控器的 + / − 会连续调温，越按越快，到上下限自动停下；关机时直接按制冷或制热，空调会开机并进入该模式。（[#115](https://github.com/YunYouJun/air-conditioner/issues/115)）
- **雾气**：制冷时，出风口下方会飘出几团冷雾，温度越低、风越大雾越浓。（[#70](https://github.com/YunYouJun/air-conditioner/issues/70)）
- **冷凝水**：开到 22°C 以下时，导风板边缘偶尔聚起一颗水珠，「嗒」地落下；越冷滴得越勤。睡眠和静音模式下不出声。（[#21](https://github.com/YunYouJun/air-conditioner/issues/21)）
- **「出风口吹出的小纸条」**：节能建议改为一张从出风口被风吹出来的便签，冷风是冰蓝色、暖风是暖橙色，几秒后随风飘走；同一条建议不会反复出现。改风速、声音、扫风只在遥控器小屏上显示，不再弹提示；温度到上下限时小屏抖一下。
- **遥控器悬浮窗**：在 Chrome / Edge 里点「遥控器悬浮窗」，遥控器会被「拿下来」放进一个始终置顶的小窗，切到别的应用也能调温；原位留一个挂座，点「放回」就回来。其他浏览器仍会打开独立遥控器窗口。
- **能效标识**：按现行 GB 21455-2019 显示 5 级等级，补上能效信息码（二维码），并按实物比例缩小，不再盖住半个机身。（[#114](https://github.com/YunYouJun/air-conditioner/issues/114)）
- **使用说明书**：页面底部可以展开一份空调「说明书」，里面有常见问题和「26 度空调节能倡议」。（[#125](https://github.com/YunYouJun/air-conditioner/issues/125)）
- **打开网页不再白屏转圈**：页面还在加载时，先出现一台插着电、还没开机的空调——待机灯一明一暗，出风口在酝酿，一道光扫过还没到的按钮和遥控器，位置和加载好后完全一致，加载完就淡出成真正的页面，不会跳动。暗色模式下从第一眼就是暗的，不再先闪一下白；网络慢时会提示「空调还在路上」。
- 网站上的空调和 Vue / React 组件、网页组件现在是同一个，新功能会同时出现在各处；显示窗的模式图标和 °C 也统一成了组件的样式。
- 图标统一换成 Material Design Icons，太阳等图标更清晰。
- 页面更轻：去掉了 MUI 等不再需要的依赖，脚本体积减少约 30%。
- 修复：离线或网络断开后重新打开网页，空调上的 Logo 不再变成破图、旁边的文字也不再竖着排下来，数码管字体也不会变回普通字体。
- 修复：暗色模式下演示页标题看不清；独立遥控器现在也能关掉空调的声音。（[#180](https://github.com/YunYouJun/air-conditioner/pull/180)）

### macOS 菜单栏小空调（CuteAC）

- **Home Assistant 接入与跨 App 同步**：复用 Home 0.2.0 的 `HomeDeviceKit` 与钥匙串令牌，支持多台真实空调切换，并与「云之彼端」Home App 自动同步状态。
- **室温**：把这台 Mac 当作空调所在的房间，显示 CPU 温度、风扇转速和散热状态；风扇转得越快，雪花和暖风吹得越猛。只读取，不需要管理员权限。
- **柜机**：可以在挂机和柜机之间一键切换外观；柜机的出风口是一排会倾斜的百叶，桌面挂件也会变成竖长的样子。
- **风速**：自动时跟随 Mac 的风扇，也可以固定在低、中、高档；制冷和制热各自记住温度。
- **检查更新**：每天最多检查一次新版本，有新版本时在弹窗里提示下载。

### 云之彼端（Yun Home）

- 空调插件可以显示这台 Mac 的室温（仅限官方插件），并支持风速和分模式记温度。
- 已安装的插件会随 App 更新自动升级；需要新权限时，会先征求你的同意。

## v0.3.0（2026-10-17）

- **声音键**：标准、睡眠、静音三种声音模式；风声更柔和、更安静，开机一段时间后会自动变小。（[#179](https://github.com/YunYouJun/air-conditioner/pull/179)）
- **电脑降温**：在 Chrome / Edge 里打开后，电脑忙起来时空调会自动开启制冷。
- **新外观**：3 : 1 的长款机身、立体光影，以及开机自检动画。
- 动效更顺滑，并支持系统的「减弱动态效果」。（[#176](https://github.com/YunYouJun/air-conditioner/pull/176)）
- 修复：手机上空调机身被压扁的问题。（[#177](https://github.com/YunYouJun/air-conditioner/pull/177)）

## 更早的版本

更早的变化见 [GitHub 提交记录](https://github.com/YunYouJun/air-conditioner/commits/main)。
