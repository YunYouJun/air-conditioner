# Factory Log

> Factory revision log: every release passes Cooling Engineering QA—lifetime placebo cooling warranty, zero physical airflow included.

Visible improvements across web widgets, components, and CuteAC. Full commit history is on [GitHub](https://github.com/YunYouJun/air-conditioner/commits/main).

## v0.4.4 (2026-11-28)

### Web Widget & Docs

- **Floating Corner Widget**: Added `@yunlefun-home/air-conditioner-widget` with a collapsible corner remote, standalone installer page, and version-pinned CDN `<script>` / npm installation. ([#186](https://github.com/YunYouJun/air-conditioner/pull/186), [#187](https://github.com/YunYouJun/air-conditioner/pull/187), [#188](https://github.com/YunYouJun/air-conditioner/pull/188))
- **Interaction & Performance**: Preserved AC state on DOM remounts; improved reconnect motion, lazy audio loading/caching, dark-mode notes, and mist rendering. ([#191](https://github.com/YunYouJun/air-conditioner/pull/191), [#192](https://github.com/YunYouJun/air-conditioner/pull/192))
- **Instant Button Audio & 3D**: Switched remote button clicks to Web Audio and reduced canvas flicker when switching 3D wall/tower units. ([#189](https://github.com/YunYouJun/air-conditioner/pull/189), [#190](https://github.com/YunYouJun/air-conditioner/pull/190))
- **Dedicated Docs Site**: Launched [docs.ac.yunyoujun.cn](https://docs.ac.yunyoujun.cn) on Cloudflare Pages. ([#185](https://github.com/YunYouJun/air-conditioner/pull/185))

### macOS Menu Bar App (CuteAC)

- **Unavailable State Indicator**: Shows clear status in the popover and sensor panel when a bound Home Assistant AC goes offline.
- **Signing & Apple Notarization**: Enabled Hardened Runtime and automated Apple notarization/stapling in the release workflow.

## v0.4.3 (2026-10-18)

- **CuteAC**: Fixed popover alignment on multi-display setups and refined decimal temperature typography (`25.5°C`).
- **Web**: Preserved scroll position when toggling 2D/3D and wall/tower; added energy label to the 3D wall unit.

## v0.4.2 (2026-10-18)

- **CuteAC**: Upgraded `HomeDeviceKit` to reuse keychain reads across multiple ACs on the same Home Assistant host; enabled Developer ID signing.

## v0.4.1 (2026-10-18)

- **CuteAC**: Switched to the Xcode build backend for SwiftPM resource bundling and added offscreen launch verification in CI.

## v0.4.0 (2026-10-18)

- **3D Mode**: Interactive Three.js 3D wall and tower models shared with CuteAC/Yun Home.
- **Fan Speed, Swing, Mist & Condensation**: Added four fan levels, oscillating louvers, cooling mist, and 16–22°C water drips.
- **Paper Notes & Energy Label**: Added airflow-blown energy tips and realistic GB 21455-2019 Grade 1 sticker.

## Earlier Releases

See the [GitHub commit log](https://github.com/YunYouJun/air-conditioner/commits/main) for earlier history.
