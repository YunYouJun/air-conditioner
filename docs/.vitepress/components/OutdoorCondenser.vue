<script setup lang="ts">
import { useData } from 'vitepress'
import { computed, onBeforeUnmount, shallowRef, useId, useTemplateRef } from 'vue'
import { heroAcState, resetHeroAcTemperature } from '../theme/heroAcState'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))
const cooling = computed(() => heroAcState.status && heroAcState.mode === 'cold')
const isTurbo = computed(() => cooling.value && heroAcState.temperature <= 18)
const atMinimum = computed(() => cooling.value && heroAcState.temperature === 16)
const load = computed(() => cooling.value ? 31 - heroAcState.temperature : heroAcState.temperature - 16)
const fanDuration = computed(() => isTurbo.value ? '0.28s' : `${(1.8 - load.value * 0.07).toFixed(2)}s`)
const exhaustTemp = computed(() => {
  if (!heroAcState.status)
    return '--'
  return `${Math.round(cooling.value ? 28 + load.value * 0.94 : 18 - load.value * 0.65)}°C`
})
const rpm = computed(() => heroAcState.status
  ? Math.round(cooling.value ? 620 + load.value * 145 : 580 + load.value * 95)
  : 0)
const status = computed(() => {
  if (!heroAcState.status)
    return isEn.value ? 'Standby' : '待机'
  if (isTurbo.value)
    return isEn.value ? 'Turbo exhaust' : '满载排热'
  return cooling.value ? (isEn.value ? 'Cooling' : '制冷中') : (isEn.value ? 'Heating' : '制热中')
})

const diagnostics = {
  zh: [
    'E00: 里面真没铜管，别拍了。',
    'E01: 废热已定向排入 Chrome 隔壁标签页。',
    'E02: 师傅说敲三下能多凉 0.1°C（心理值）。',
    'E03: 正在尝试从 MacBook 风扇借风…',
    'E04: 保修范围仅含情绪价值，不含真风。',
  ],
  en: [
    'E00: Still zero copper pipes inside. Please stop.',
    'E01: Waste heat vented to your next Chrome tab.',
    'E02: Technician note: 3 slaps = -0.1°C (placebo).',
    'E03: Attempting to borrow airflow from MacBook fan...',
    'E04: Warranty covers emotional support, not wind.',
  ],
}
const diagnosticIndex = shallowRef(-1)
const message = computed(() => diagnosticIndex.value < 0
  ? (isEn.value ? 'Linked to the showroom remote.' : '已连接样板间遥控器。')
  : diagnostics[isEn.value ? 'en' : 'zh'][diagnosticIndex.value])
const suspension = useTemplateRef('suspension')
let jolt: Animation | undefined

function toggleTurboOrRestore() {
  const target = atMinimum.value ? 26 : 16
  if (!cooling.value) {
    // The shared controller sets temperature. Power and mode use the widget's public attributes.
    const indoor = document.querySelector('hero-air-conditioner')
    indoor?.setAttribute('status', 'true')
    indoor?.setAttribute('mode', 'cold')
    indoor?.removeAttribute('status')
    indoor?.removeAttribute('mode')
    heroAcState.status = true
    heroAcState.mode = 'cold'
  }
  resetHeroAcTemperature(target)
  heroAcState.temperature = target
}

function slapCondenser() {
  diagnosticIndex.value = (diagnosticIndex.value + 1) % diagnostics.en.length
  jolt?.cancel()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  jolt = suspension.value?.animate([
    { transform: 'none' },
    { transform: 'translate(-4px, 1px) rotate(-1.1deg)', offset: 0.13 },
    { transform: 'translate(3px, -1px) rotate(0.8deg)', offset: 0.35 },
    { transform: 'translateX(-2px) rotate(-0.45deg)', offset: 0.57 },
    { transform: 'rotate(0.18deg)', offset: 0.78 },
    { transform: 'none' },
  ], { duration: 440, easing: 'ease-out' })
}

onBeforeUnmount(() => jolt?.cancel())

// All paint servers and tooling dies are local to one SSR-stable installation.
const prefix = `condenser-${useId()}`
const id = (part: string) => `${prefix}-${part}`
const href = (part: string) => `#${id(part)}`
const paint = (part: string) => `url(${href(part)})`
const guardAngles = [45, 135, 225, 315]
const legs = ['left', 'right'] as const
const tubing = [
  { bore: 13, path: 'M23 134 C57 134 53 155 76 155 S95 132 95 111 V64 Q95 44 109 39' },
  { bore: 10, path: 'M23 166 C52 166 54 179 76 179 Q111 179 111 139 V69 Q111 53 116 48' },
]
const drainPath = 'M7 188 C37 188 28 218 55 218 Q73 218 73 235'
</script>

<template>
  <section
    class="outdoor-unit"
    :class="{ 'is-running': heroAcState.status, 'is-cooling': cooling, 'is-turbo': isTurbo }"
    :aria-label="isEn ? 'Outdoor condenser' : '空调室外机'"
  >
    <div class="wall">
      <div class="installation">
        <div class="equipment">
          <!-- The wall anchors stay fixed when the cabinet moves on its rubber feet. -->
          <svg
            v-for="leg in legs" :key="leg" class="bracket" :class="leg"
            viewBox="0 0 85 86" aria-hidden="true"
          >
            <g v-if="leg === 'left'" :id="id('anchor')">
              <path d="M49 4 68 2V72L49 78Z" fill="#96a39f" stroke="#5d6867" />
              <path d="M50 5 55 4V74L50 77Z" fill="#dce3dd" />
              <path d="M8 31 58 15 72 19 25 38Z" fill="#d3dad5" stroke="#66736e" />
              <path d="M8 31 25 37V44L8 39Z" fill="#83918d" />
              <path d="M25 37 72 19V26L25 45Z" fill="#667670" />
              <path d="M24 42 32 39 60 63 56 69Z" fill="#8c9c96" stroke="#56645f" />
              <path d="M24 41 30 40 59 64" fill="none" stroke="#e0e5de" stroke-width="2" />
              <ellipse cx="59" cy="69" rx="5" ry="5.8" fill="#56625f" />
              <path d="m55 67 4-3 4 2 1 4-4 3-4-1Z" fill="#ccd4cf" stroke="#78837e" />
              <path d="m17 23 22-5 12 3v10l-22 6-12-4Z" fill="#303431" />
              <path d="m17 26 12 4 22-6m-34 5 12 4 22-6" fill="none" stroke="#595e58" />
              <path d="m13 22 31-8 13 6-28 8Z" fill="#adb6ae" stroke="#747d74" />
            </g>
            <use v-else :href="href('anchor')" />
          </svg>

          <div ref="suspension" class="suspension">
            <div class="cabinet">
              <span v-for="corner in ['tl', 'tr', 'bl', 'br']" :key="corner" class="screw" :class="corner" aria-hidden="true" />

              <svg class="fan" viewBox="-160 -160 320 320" aria-hidden="true">
                <defs>
                  <linearGradient :id="id('rim')" x2=".8" y2="1" gradientUnits="objectBoundingBox">
                    <stop stop-color="#737974" /><stop offset=".18" stop-color="#b1b4a9" />
                    <stop offset=".47" stop-color="#f4f2e4" /><stop offset=".75" stop-color="#b7bbb2" />
                    <stop offset="1" stop-color="#f9faec" />
                  </linearGradient>
                  <radialGradient :id="id('well')" cx=".47" cy=".55" r=".53">
                    <stop stop-color="#4a5150" /><stop offset=".64" stop-color="#363e3d" />
                    <stop offset=".86" stop-color="#252b2a" /><stop offset=".96" stop-color="#111715" />
                    <stop offset="1" stop-color="#080d0c" />
                  </radialGradient>
                  <pattern :id="id('coil')" width="6" height="9" patternUnits="userSpaceOnUse">
                    <path d="M0 0 3 3 0 6 3 9M3 0 6 3 3 6 6 9" fill="none" stroke="#9aa6a0" stroke-width=".7" />
                  </pattern>
                  <linearGradient :id="id('blade')" x1=".14" y1=".08" x2=".85" y2=".94">
                    <stop stop-color="#a2aaa6" /><stop offset=".19" stop-color="#73817e" />
                    <stop offset=".52" stop-color="#475453" /><stop offset=".82" stop-color="#2b3535" />
                    <stop offset="1" stop-color="#161e1d" />
                  </linearGradient>
                  <linearGradient :id="id('alloy')" x1=".1" x2=".85" y2=".9">
                    <stop stop-color="#98a39f" /><stop offset=".23" stop-color="#fafbf0" />
                    <stop offset=".48" stop-color="#bfc8c2" /><stop offset=".63" stop-color="#8f9b96" />
                    <stop offset=".82" stop-color="#d1d8ce" /><stop offset="1" stop-color="#909a95" />
                  </linearGradient>
                  <linearGradient :id="id('wire')" x2=".6" y2="1">
                    <stop stop-color="#dce2d9" /><stop offset=".22" stop-color="#8f9a94" />
                    <stop offset=".49" stop-color="#d6dcd2" /><stop offset=".74" stop-color="#818b86" />
                    <stop offset="1" stop-color="#c7d1c6" />
                  </linearGradient>
                  <radialGradient :id="id('sheen')">
                    <stop offset=".32" stop-color="#c9d8d2" stop-opacity="0" />
                    <stop offset=".63" stop-color="#c9d8d2" stop-opacity=".17" />
                    <stop offset=".84" stop-color="#e2e9db" stop-opacity=".36" />
                    <stop offset="1" stop-color="#a9b6ad" stop-opacity="0" />
                  </radialGradient>
                  <clipPath :id="id('shroud-clip')">
                    <circle r="138" />
                  </clipPath>
                  <g :id="id('impeller-blade')">
                    <path d="M-19-20C-35-45-29-87 2-119C13-130 23-132 39-126C72-115 103-88 116-58C122-42 114-37 100-39C71-44 47-38 32-18Q8 11-19-20Z" :fill="paint('blade')" stroke="#263130" stroke-width="1.6" />
                    <path d="M-15-28C-22-61-13-95 14-120Q25-129 39-124C64-116 81-104 92-90C52-106 11-76-15-28Z" fill="#c2cec6" opacity=".16" />
                    <path d="M-17-32Q-31-80 7-120Q20-134 39-126" fill="none" stroke="#bec9c1" stroke-width="1.8" opacity=".72" />
                  </g>
                  <g :id="id('guard')" fill="none">
                    <circle v-for="ring in 10" :key="ring" :r="25 + ring * 11" />
                    <path v-for="angle in guardAngles" :key="angle" d="M0-23Q-4-83 0-140L0-146" :transform="`rotate(${angle})`" />
                  </g>
                </defs>

                <circle r="154" fill="#f2f1e6" />
                <circle r="151.5" :fill="paint('rim')" stroke="#999e94" />
                <circle r="144" fill="#59615c" stroke="#c6c9bd" stroke-width="2" />
                <circle r="139.5" :fill="paint('well')" />
                <circle r="130" :fill="paint('coil')" opacity=".23" />
                <g :clip-path="paint('shroud-clip')">
                  <g class="rotor" :style="{ animationDuration: fanDuration }">
                    <use v-for="angle in [0, 120, 240]" :key="angle" :href="href('impeller-blade')" :transform="`rotate(${angle})`" />
                  </g>
                </g>
                <circle v-if="isTurbo" class="sheen" r="135" :fill="paint('sheen')" />
                <circle r="40" fill="#202927" stroke="#111817" stroke-width="3" />
                <circle r="36.5" :fill="paint('alloy')" stroke="#687571" stroke-width="2" />
                <circle v-for="radius in [29, 31, 33, 35]" :key="radius" :r="radius" fill="none" stroke="#5b6762" stroke-width=".65" opacity=".65" />
                <g v-for="angle in guardAngles" :key="angle" :transform="`rotate(${angle})`">
                  <rect x="-6" y="-151" width="12" height="18" rx="4" :fill="paint('alloy')" stroke="#707973" />
                  <circle cy="-145" r="3.5" fill="#636f67" />
                  <path d="M-2-145H2M0-147V-143" stroke="#cfd5cc" />
                </g>
                <g stroke-linecap="round">
                  <use :href="href('guard')" x="1.7" y="3.8" stroke="#0c1311" stroke-width="3.8" opacity=".72" />
                  <use :href="href('guard')" stroke="#434e49" stroke-width="3.7" />
                  <use :href="href('guard')" y="-.65" :stroke="paint('wire')" stroke-width="2.15" />
                </g>
                <circle v-for="angle in guardAngles" :key="angle" cx="0" cy="-135" r="2.6" fill="#b9c3ba" :transform="`rotate(${angle})`" />
                <circle cy="2" r="24" fill="#303936" />
                <circle r="23" :fill="paint('alloy')" stroke="#65716b" />
                <circle r="20.5" fill="none" stroke="#e4e9de" />
                <text class="maker" text-anchor="middle" y="5">YUN</text>
              </svg>

              <svg class="louvers" viewBox="0 0 180 51" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient :id="id('louver')" x2="0" y2="1">
                    <stop stop-color="#faf9f0" /><stop offset=".43" stop-color="#dddcd1" />
                    <stop offset=".8" stop-color="#9b9f95" /><stop offset="1" stop-color="#636b64" />
                  </linearGradient>
                  <g :id="id('slot')">
                    <path d="M0 8Q1 1 8 1H77Q84 1 85 8Q83 10 77 10H7Q2 10 0 8Z" fill="#444c46" />
                    <path d="M0 7Q1 0 8 0H77Q84 0 85 7L79 6H7Z" :fill="paint('louver')" />
                    <path d="M1 9Q3 11 9 11H77Q82 11 84 9" fill="none" stroke="#faf9ed" />
                  </g>
                </defs>
                <g v-for="row in 4" :key="row" :transform="`translate(1 ${(row - 1) * 13})`">
                  <use :href="href('slot')" /><use x="92" :href="href('slot')" />
                </g>
              </svg>

              <div class="nameplate">
                <strong class="model">MODEL: YLF-0W</strong>
                <div class="spec-row">
                  <span class="spec-label">{{ isEn ? 'COOLING' : '制冷量' }}</span>
                  <span class="spec-val">{{ isEn ? '0 W (PLACEBO)' : '0 W (心理制冷)' }}</span>
                </div>
                <div class="spec-row">
                  <span class="spec-label">{{ isEn ? 'REFRIGERANT' : '冷媒' }}</span>
                  <span class="spec-val">R-CSS3</span>
                </div>
                <div class="spec-row">
                  <span class="spec-label">{{ isEn ? 'EER / ENERGY' : '能效比' }}</span>
                  <span class="spec-val">{{ isEn ? 'CLASS 1 · 0 KWH/Y' : '一级 · 0度电/年' }}</span>
                </div>
                <div class="spec-row">
                  <span class="spec-label">{{ isEn ? 'SERIAL / ORIGIN' : '出厂编号' }}</span>
                  <span class="spec-val">127.0.0.1</span>
                </div>
              </div>
              <div class="stencil">
                <div class="stencil-head">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 15 14H1Z" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M8 5v4m0 1.5V12" stroke="currentColor" stroke-width="1.5" /></svg>
                  {{ isEn ? 'Exhaust' : '排风温度' }}
                  <i class="led" aria-hidden="true" />
                </div>
                <div class="readings">
                  <strong class="temperature">{{ exhaustTemp }}</strong>
                  <span>{{ rpm }} RPM</span>
                </div>
              </div>
            </div>
          </div>

          <svg class="pipework" viewBox="0 0 128 276" aria-hidden="true">
            <defs>
              <linearGradient :id="id('brass')" x1=".2" y1="0" x2=".7" y2="1">
                <stop stop-color="#93692e" /><stop offset=".22" stop-color="#eed49a" />
                <stop offset=".45" stop-color="#c09a53" /><stop offset=".55" stop-color="#a17b3f" />
                <stop offset=".77" stop-color="#d9b877" /><stop offset="1" stop-color="#775229" />
              </linearGradient>
              <g :id="id('valve')" stroke="#755735" stroke-width="1">
                <path d="M0-8H14L19-4H35V4H18L13 9H0Z" :fill="paint('brass')" />
                <path d="m7-6-3-10 3-5 8-2 4 4 3 10-4 4Z" :fill="paint('brass')" />
                <path d="m5-17 4 2 10-3m-9 4 2 7" fill="none" />
                <path d="m22-8 5-2 6 3v13l-6 3-5-2Z" :fill="paint('brass')" />
                <path d="M26-8V8m6-14V6" fill="none" />
              </g>
            </defs>
            <!-- Wall sleeve, insulated line set, copper tails, then the flare fittings. -->
            <ellipse cx="113" cy="43" rx="13" ry="20" fill="#a4aaa1" stroke="#717b73" stroke-width="2" />
            <ellipse cx="113" cy="44" rx="9" ry="15" fill="#414b46" />
            <path d="M12 108 H66 Q82 108 82 91 V57 Q82 44 106 43" fill="none" stroke="#6d7671" stroke-width="6.5" stroke-linecap="round" />
            <path d="M12 106.5 H66 Q80.5 106.5 80.5 91 V57 Q80.5 42.5 106 41.5" fill="none" stroke="#aeb6af" stroke-width="2" stroke-linecap="round" />
            <g v-for="line in tubing" :key="line.bore" fill="none" stroke-linecap="round">
              <path :d="line.path" stroke="#656b63" opacity=".28" :stroke-width="line.bore + 4" transform="translate(2 4)" />
              <path :d="line.path" stroke="#202522" :stroke-width="line.bore" />
              <path :d="line.path" stroke="#444a45" :stroke-width="line.bore * 0.62" transform="translate(-.9 -1.3)" />
              <path :d="line.path" stroke="#828980" stroke-width="1.4" opacity=".62" transform="translate(-2 -2.4)" />
              <path :d="line.path" stroke="#222923" :stroke-width="line.bore - 1" stroke-dasharray=".8 5" opacity=".34" />
            </g>
            <path d="m88 84 29 3-1 5-29-3Zm0 17 29 3-1 5-29-3Z" fill="#222924" stroke="#646d65" />
            <path d="m115 87 6 4-2 2-6-2Zm0 17 6 4-2 2-6-2Z" fill="#343b35" />
            <path d="M0 92 12 89Q17 88 18 96V176L2 183Z" :fill="paint('alloy')" stroke="#79837a" />
            <path d="m4 99 8-2v70l-8 3Z" fill="#79847d" />
            <circle cx="9" cy="95" r="2" fill="#515a53" />
            <g v-for="y in [134, 166]" :key="y" :transform="`translate(5 ${y})`">
              <path d="M23 0Q33-1 41 5" fill="none" stroke="#875637" stroke-width="7" />
              <path d="M23-1Q34-2 41 4" fill="none" stroke="#dba783" stroke-width="2.5" />
              <use :href="href('valve')" />
              <polygon points="9,-15 14,-18 19,-15 19,-9 14,-6 9,-9" fill="#d9b877" stroke="#755735" stroke-width=".9" />
            </g>
            <g fill="none" stroke-linecap="round">
              <path :d="drainPath" stroke="#6b827e" stroke-width="11" opacity=".64" />
              <path :d="drainPath" stroke="#dce8db" stroke-width="8.5" opacity=".74" />
              <path :d="drainPath" stroke="#8ba39c" stroke-width="9.5" stroke-dasharray="1.5 3" />
              <path :d="drainPath" stroke="#f6fff4" stroke-width="1.6" transform="translate(-1 -2)" opacity=".78" />
            </g>
            <ellipse cx="73" cy="235" rx="5.2" ry="2.1" fill="#68847b" />
            <g class="droplet">
              <path d="M73 235Q71 240 69.8 242.5a3.6 3.6 0 1 0 6.4 0Q74 239 73 235Z" fill="#77b9c7" stroke="#467a85" stroke-width=".8" />
              <path d="M71.5 241.7q-1.3 2 0 3" fill="none" stroke="#edffff" stroke-linecap="round" />
            </g>
          </svg>
          <svg v-if="isTurbo" class="heat" viewBox="0 0 140 70" aria-hidden="true">
            <path v-for="x in [24, 62, 100]" :key="x" :d="`M${x} 65c10-12-9-17-3-30s8-15 2-27`" />
          </svg>
          <svg v-if="isTurbo" class="exhaust-plume" viewBox="0 0 110 140" aria-hidden="true">
            <path v-for="y in [26, 68, 108]" :key="y" :d="`M6 ${y}c22-14 32 14 54 0s28 10 42-2`" />
          </svg>
        </div>
      </div>
    </div>

    <div class="service-panel">
      <div class="outdoor-actions">
        <button type="button" class="outdoor-btn primary" @click="toggleTurboOrRestore">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path v-if="atMinimum" d="M4 8a6.5 6.5 0 1 1 .7 6M4 3v5h5" />
            <path v-else d="m3 4 6 6-6 6m8-12 6 6-6 6" />
          </svg>
          {{ atMinimum ? (isEn ? 'Restore 26°C' : '恢复 26°C') : (isEn ? 'Blast 16°C Turbo Exhaust' : '拉满 16°C 满载排热') }}
        </button>
        <button type="button" class="outdoor-btn secondary" @click="slapCondenser">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m4 11 2 1V6a1 1 0 0 1 2 0v4-6a1 1 0 0 1 2 0v6-5a1 1 0 0 1 2 0v5-3a1 1 0 0 1 2 0v5l1-1q2-1 2 1l-3 5H8l-5-5q-1-2 1-1Z" />
          </svg>
          {{ isEn ? 'Slap the Condenser' : '拍两下外机' }}
        </button>
      </div>
      <div class="status-badge">
        {{ status }}
      </div>
      <p class="diagnostic" role="status" aria-atomic="true">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1 10h4l2-5 3 10 3-8 2 3h4" /></svg>
        {{ message }}
      </p>
    </div>
  </section>
</template>

<style scoped>
@font-face {
  font-family: 'Digital-7 Mono';
  src: url('/assets/fonts/digital-7-mono.ttf') format('truetype');
  font-weight: 400;
  font-display: swap;
}

.outdoor-unit {
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.78' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23000' filter='url(%23n)' opacity='.13' d='M0 0h120v120H0z'/%3E%3C/svg%3E");
  --tile: #d9dbd3;
  --mortar: #b2b6ae;
  --grout-light: #e9ebe3;
  --panel: #f2f2ec;
  --panel-edge: #b7bdb5;
  --ink: #202b29;
  --quiet: #42514b;
  --focus: #006253;
  --key: #264c43;
  --key-hover: #183b33;
  --key-ink: #fff;
  --secondary: #fcfcf7;
  --secondary-hover: #e0e6dd;
  --mono: ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  container-type: inline-size;
  max-width: 60rem;
  margin: 1.5rem auto 1.75rem;
  border: 1px solid var(--panel-edge);
  border-radius: 9px;
  background: var(--panel);
  color: var(--ink);
  box-shadow: 0 5px 14px #202b2514;
}

.dark .outdoor-unit {
  --tile: #505a56;
  --mortar: #38423f;
  --grout-light: #616c65;
  --panel: #252e2b;
  --panel-edge: #505d56;
  --ink: #f1f5ed;
  --quiet: #cad5ca;
  --focus: #aef2d9;
  --key: #c2e5d3;
  --key-hover: #d6f5e3;
  --key-ink: #142f27;
  --secondary: #37443e;
  --secondary-hover: #45564c;
}

.wall {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 8px 8px 0 0;
  padding: clamp(32px, 5.2%, 52px) 5% clamp(60px, 8.2%, 80px);
  background-color: var(--tile);
  background-image:
    linear-gradient(125deg, #fffae635, transparent 52%, #27352c14),
    repeating-linear-gradient(0deg, var(--grout-light) 0 1px, var(--mortar) 2px 3px, transparent 4px 66px),
    repeating-linear-gradient(90deg, transparent 0 188px, var(--mortar) 189px 190px, var(--grout-light) 191px 192px);
  background-position: center, 0 -15px, 40px 0;
  box-shadow: inset 0 1px 2px #252f2824;
}

.wall::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background-image: var(--grain);
  content: '';
  pointer-events: none;
}

.installation {
  --pipe-width: clamp(56px, 13%, 108px);
  max-width: 48rem;
  margin: 0 auto;
}

.equipment {
  position: relative;
  width: calc(100% - var(--pipe-width));
}

.bracket {
  position: absolute;
  bottom: -56px;
  width: 76px;
  height: 78px;
  filter: drop-shadow(5px 6px 3px #30372f55);
}

.bracket.left { left: 7%; }
.bracket.right { right: 7%; }

.suspension {
  position: relative;
  perspective: 1100px;
  perspective-origin: 65% 35%;
  transform-origin: 50% 99%;
}

.cabinet {
  position: relative;
  display: grid;
  transform-style: preserve-3d;
  grid-template:
    'fan louvers' minmax(42px, .8fr)
    'fan plate' auto
    'fan stencil' auto / minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 12px clamp(12px, 4%, 30px);
  align-items: center;
  padding: clamp(16px, 3.8%, 26px) clamp(18px, 4.5%, 30px) clamp(20px, 4%, 28px) clamp(12px, 2.8%, 20px);
  border: 1px solid #8c9188;
  border-bottom: 4px solid #8b9389;
  border-radius: 12px 8px 7px 11px;
  background:
    var(--grain),
    linear-gradient(180deg, #ffffff50, transparent 14%, transparent 90%, #7c887625),
    linear-gradient(115deg, #e9e7db, #f6f4e9 32%, #e3e3d8 80%, #ced2c7);
  box-shadow:
    inset 2px 2px 3px #fffff9, inset -3px -2px 4px #8991838c,
    3px 5px 2px #3c453951, 10px 13px 12px #30392d42, 18px 22px 24px #27322630;
}

.cabinet::before,
.cabinet::after {
  position: absolute;
  pointer-events: none;
  content: '';
}

.cabinet::before {
  top: -7px;
  right: -1px;
  left: -1px;
  height: 13px;
  transform: skewX(-38deg) rotateX(10deg);
  transform-origin: left bottom;
  border: 1px solid #9b9f94;
  border-radius: 6px 9px 3px 5px;
  background: linear-gradient(#f3f3e9 0%, #fbfaf0 56%, #caced0 73%, #919b92 92%, #f2f3e9);
  box-shadow: 0 2px 1px #72796e6b;
}

.cabinet::after {
  top: 1px;
  bottom: -3px;
  left: 100%;
  width: 17px;
  transform: skewY(-24deg) rotateY(12deg);
  transform-origin: bottom left;
  border: 1px solid #8d978a;
  border-radius: 0 5px 5px 1px;
  background:
    repeating-linear-gradient(#d6dbcf 0 1px, #9fa99c 2px, #5c695d 3.5px, transparent 4.5px 7px) center 22% / 11px 36% no-repeat,
    linear-gradient(90deg, #b9bfb2, #a3ac9e 55%, #8e998d);
  box-shadow: inset 2px 0 2px #e7eade, 4px 5px 5px #4e584935;
}

.dark .cabinet {
  filter: brightness(.9) saturate(.93);
  box-shadow:
    inset 1px 1px 2px #ffffff5c, inset -3px -2px 4px #56605799,
    4px 8px 16px #00000080, 14px 24px 32px #0000006e;
}

.screw {
  position: absolute;
  width: 8px;
  height: 8px;
  border: 1px solid #778076;
  border-radius: 50%;
  background: linear-gradient(140deg, #f6f6e8 12%, #bcc4b9 48%, #8d988b);
  box-shadow: 0 1px 1px #ffffef, inset 0 1px 1px #fff;
  transform: rotate(23deg);
}

.screw::before,
.screw::after {
  position: absolute;
  inset: 2.4px .5px;
  background: #555f55;
  content: '';
}

.screw::after { transform: rotate(90deg); }
.screw.tl, .screw.tr { top: 11px; }
.screw.bl, .screw.br { bottom: 7px; }
.screw.tl, .screw.bl { left: 8px; }
.screw.tr, .screw.br { right: 7px; }

.fan {
  grid-area: fan;
  display: block;
  width: 100%;
  align-self: center;
  overflow: visible;
}

.maker {
  fill: #1e2926;
  font: italic 900 14px/1 Arial, sans-serif;
  letter-spacing: -.6px;
}

.rotor {
  transform-box: view-box;
  transform-origin: 0 0;
}

.is-turbo .rotor {
  opacity: .56;
  filter: blur(1.1px);
}

.louvers {
  grid-area: louvers;
  align-self: center;
  width: 100%;
  height: clamp(42px, 7cqi, 67px);
}

.nameplate {
  grid-area: plate;
  position: relative;
  display: grid;
  gap: 2px;
  padding: 10px 14px;
  border: 1px solid #7b867d;
  border-radius: 3px;
  color: #1d2925;
  text-shadow: 0 1px 0 #ffffff88;
  background:
    radial-gradient(3px 3px at 5px 5px, #fff 0%, #adb7ac 55%, #58645c 86%, transparent),
    radial-gradient(3px 3px at calc(100% - 5px) 5px, #fff 0%, #adb7ac 55%, #58645c 86%, transparent),
    radial-gradient(3px 3px at 5px calc(100% - 5px), #fff 0%, #adb7ac 55%, #58645c 86%, transparent),
    radial-gradient(3px 3px at calc(100% - 5px) calc(100% - 5px), #fff 0%, #adb7ac 55%, #58645c 86%, transparent),
    repeating-linear-gradient(0deg, transparent 0 2px, #eef5e730 2px 3px),
    linear-gradient(110deg, #c4ccc2, #e6eae0 44%, #b8c3b8);
  box-shadow: inset 0 1px #fff, 1px 2px 2px #4b55494d;
  font: 600 clamp(11px, 1.35cqi, 12.5px)/1.45 var(--mono);
}

.spec-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.spec-label {
  font: 700 10.5px/1.35 var(--vp-font-family-base, sans-serif);
  letter-spacing: .04em;
  text-transform: uppercase;
  color: #364540;
}

.spec-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.model {
  margin-bottom: 4px;
  border-bottom: 1px solid #849086;
  padding-bottom: 3px;
  font-size: 1.15em;
  font-weight: 800;
  letter-spacing: .04em;
}

.stencil {
  grid-area: stencil;
  align-self: start;
  position: relative;
  overflow: hidden;
  padding: 8px 12px 8px 18px;
  border: 1px solid #95813f;
  border-radius: 2px;
  color: #282621;
  background:
    linear-gradient(105deg, transparent 86%, #fff4bb42 86.5%, transparent 87%),
    linear-gradient(155deg, #f3d983, #e8c263);
  box-shadow: inset 0 1px #fff2bc, 0 1px 1px #6b695547;
}

.stencil::before {
  position: absolute;
  inset: 0 auto 0 0;
  width: 7px;
  background: repeating-linear-gradient(-42deg, #332f25 0 5px, transparent 5px 10px);
  content: '';
}

.stencil-head,
.readings,
.outdoor-btn,
.status-badge,
.diagnostic {
  display: flex;
  align-items: center;
}

.stencil-head {
  gap: 5px;
  font: 750 12px/1.2 var(--vp-font-family-base, sans-serif);
}

.stencil-head svg { width: 14px; height: 14px; }

.readings {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 2px 8px;
  font: 700 clamp(12px, 1.45cqi, 14px)/1.2 var(--mono);
  font-variant-numeric: tabular-nums;
}

.temperature {
  font: 400 clamp(30px, 4.3cqi, 40px)/1 'Digital-7 Mono', var(--mono);
}

.pipework {
  position: absolute;
  z-index: 1;
  bottom: -43px;
  left: calc(100% + 7px);
  width: clamp(55px, 16%, 110px);
  overflow: visible;
  pointer-events: none;
}

.heat {
  position: absolute;
  top: -40px;
  left: 16%;
  width: 30%;
  height: 58px;
  overflow: visible;
  pointer-events: none;
}

.heat path,
.exhaust-plume path {
  fill: none;
  stroke: #c55f2b;
  stroke-width: 3.2;
  stroke-linecap: round;
  filter: drop-shadow(0 0 4px #e0763959);
  opacity: 0;
}

.exhaust-plume {
  position: absolute;
  top: 24%;
  left: 34%;
  width: 19%;
  height: 46%;
  overflow: visible;
  pointer-events: none;
  z-index: 2;
}

.droplet { opacity: 0; }

.service-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  padding: 16px clamp(14px, 3%, 28px);
  border-top: 1px solid var(--panel-edge);
}

.outdoor-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.outdoor-btn {
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 15px;
  border: 1px solid #587164;
  border-radius: 5px;
  box-shadow: inset 0 1px #ffffff40, 0 2px 0 #263a30;
  font: 650 14px/1.35 var(--vp-font-family-base, sans-serif);
  cursor: pointer;
}

.outdoor-btn svg,
.diagnostic svg {
  flex: 0 0 17px;
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.outdoor-btn.primary { background: var(--key); color: var(--key-ink); }
.outdoor-btn.secondary { background: var(--secondary); color: var(--ink); }
.outdoor-btn.primary:is(:hover, :focus-visible) { background: var(--key-hover); }
.outdoor-btn.secondary:is(:hover, :focus-visible) { background: var(--secondary-hover); }

.outdoor-btn:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 3px;
}

.outdoor-btn:active {
  transform: translateY(1px);
  box-shadow: inset 0 1px 2px #19281e45;
}

.status-badge {
  margin-inline-start: auto;
  gap: 8px;
  color: var(--ink);
  font: 650 13px/1.4 var(--mono);
}

.led {
  margin-inline-start: auto;
  width: 10px;
  height: 10px;
  border: 1px solid #404940;
  border-radius: 50%;
  background: #829084;
  box-shadow: inset 0 1px 1px #fff8;
}

.is-running .led { background: #61ba92; box-shadow: inset 0 1px 1px #fffb, 0 0 4px #69c39780; }
.is-turbo .led { background: #ffc04c; box-shadow: inset 0 1px 1px #fff9, 0 0 6px #dda033aa; }

.outdoor-unit .diagnostic {
  flex: 1 0 100%;
  align-items: baseline;
  gap: 8px;
  margin: 0;
  color: var(--quiet);
  font: 500 13px/1.5 var(--mono);
}

.diagnostic svg { height: 14px; align-self: center; }

@container (max-width: 620px) {
  .wall { padding-inline: 4%; }
  .cabinet {
    grid-template:
      'fan louvers' auto
      'plate stencil' auto / minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 12px;
    padding: 18px 14px;
  }
  .fan { width: min(100%, 230px); justify-self: center; }
  .louvers { height: 60px; }
  .stencil { align-self: stretch; display: grid; align-content: center; }
  .service-panel { gap: 12px; }
}

@container (max-width: 470px) {
  .cabinet {
    grid-template:
      'fan louvers' auto
      'plate plate' auto
      'stencil stencil' auto / minmax(0, 1fr) 29px;
    gap: 9px 2px;
    padding: 14px 13px 17px;
  }
  .fan { max-width: 202px; }
  .louvers { width: 86px; height: 23px; transform: rotate(90deg); justify-self: center; }
  .nameplate { padding-block: 7px; }
  .stencil { display: block; }
  .status-badge { order: -1; flex-basis: 100%; }
  .outdoor-actions { gap: 8px; }
  .outdoor-btn { padding-inline: 11px; }
}

@keyframes condenser-spin { to { transform: rotate(1turn); } }
@keyframes condenser-rattle {
  25% { transform: translate(.55px, -.25px); }
  75% { transform: translate(-.45px, .3px); }
}
@keyframes condenser-plume {
  0% { opacity: 0; transform: translateY(8px); }
  40% { opacity: .76; }
  100% { opacity: 0; transform: translate(3px, -14px); }
}
@keyframes condenser-exhaust {
  0% { opacity: 0; transform: translateX(-8px) scaleX(.86); }
  35% { opacity: .74; }
  100% { opacity: 0; transform: translate(18px, -6px) scaleX(1.1); }
}
@keyframes condenser-drip {
  0%, 15% { opacity: 0; transform: scale(.4); }
  45% { opacity: .95; transform: scale(1); }
  60% { opacity: .95; transform: translateY(1px) scale(.93, 1.1); }
  96%, 100% { opacity: 0; transform: translateY(28px) scale(.85, 1.12); }
}

@media (prefers-reduced-motion: no-preference) {
  .is-running .rotor { animation: condenser-spin linear infinite; }
  .is-turbo .cabinet { animation: condenser-rattle .14s linear infinite; }
  .heat path { animation: condenser-plume 1.45s ease-out infinite; }
  .heat path:nth-child(2) { animation-delay: -.88s; }
  .heat path:nth-child(3) { animation-delay: -.48s; }
  .exhaust-plume path { animation: condenser-exhaust 1.15s ease-out infinite; }
  .exhaust-plume path:nth-child(2) { animation-delay: -.4s; }
  .exhaust-plume path:nth-child(3) { animation-delay: -.78s; }
  .is-cooling .droplet {
    transform-origin: 73px 235px;
    animation: condenser-drip 2.3s ease-in infinite;
  }
  .is-turbo .droplet { animation-duration: .82s; }
}

@media (prefers-reduced-motion: reduce) {
  .suspension { transform: none !important; }
  .is-turbo .rotor { opacity: 1; filter: none; }
  .sheen, .heat, .exhaust-plume, .droplet { display: none; }
}
</style>
