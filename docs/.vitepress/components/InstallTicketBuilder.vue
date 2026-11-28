<script setup lang="ts">
import { useData } from 'vitepress'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SegmentedRadio from './SegmentedRadio.vue'

type Method = 'script' | 'npm'
type Placement = 'top-right' | 'top-left'
type Audio = 'muted' | 'sound'
type Locale = 'zh' | 'en'

const CDN_VERSION = '0.4.4'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const method = ref<Method>('script')
const placement = ref<Placement>('top-right')
const audio = ref<Audio>('muted')
// 界面语言默认跟随当前文档语言
const locale = ref<Locale>(isEn.value ? 'en' : 'zh')
watch(isEn, (en) => {
  locale.value = en ? 'en' : 'zh'
})

const t = computed(() => isEn.value
  ? {
      kicker: 'Work Order · Live Snippet',
      title: 'Measure the wall, print the install code',
      ticketNo: 'NO. AC-26',
      method: 'Install via',
      placement: 'Mount at',
      audio: 'Sound',
      locale: 'UI language',
      codeLabel: 'Generated install code',
      copy: 'Copy install code',
      copied: 'Copied! Ready to paste',
      copyFailed: 'Copy failed—select the code manually',
      fees: 'Call-out $0 · High-altitude fee $0 · Lifetime placebo-cooling warranty',
      localeNoteScript: 'requires the self-hosted /widget/embed.js built from source (the pinned 0.4.4 CDN script still shows Chinese labels until the next npm release).',
      localeNoteNpm: 'requires @yunlefun-home/air-conditioner-widget built from main or the next release after 0.4.4.',
    }
  : {
      kicker: '装机工单 · 现场出单',
      title: '量好墙面，师傅当场出装机代码',
      ticketNo: 'NO. AC-26',
      method: '接入方式',
      placement: '挂墙位置',
      audio: '开机音效',
      locale: '界面语言',
      codeLabel: '生成的装机代码',
      copy: '复制装机代码',
      copied: '已复制，师傅马上出发',
      copyFailed: '复制失败，请手动选中代码',
      fees: '上门费 ¥0 · 高空作业费 ¥0 · 终身包心理降温',
      localeNoteScript: '需要从仓库源码自托管 /widget/embed.js（固定的 0.4.4 CDN 脚本仍为中文，随下一版 npm 发布生效）。',
      localeNoteNpm: '需要从仓库 main 分支构建 @yunlefun-home/air-conditioner-widget，或等待 0.4.4 之后的下一版发布。',
    })

const methodOptions = computed<{ value: Method, label: string }[]>(() => isEn.value
  ? [{ value: 'script', label: 'Script tag' }, { value: 'npm', label: 'npm API' }]
  : [{ value: 'script', label: '一行 script' }, { value: 'npm', label: 'npm API' }])
const placementOptions = computed<{ value: Placement, label: string }[]>(() => isEn.value
  ? [{ value: 'top-right', label: 'Top-Right' }, { value: 'top-left', label: 'Top-Left' }]
  : [{ value: 'top-right', label: '右上角' }, { value: 'top-left', label: '左上角' }])
const audioOptions = computed<{ value: Audio, label: string }[]>(() => isEn.value
  ? [{ value: 'muted', label: 'Muted' }, { value: 'sound', label: 'With sound' }]
  : [{ value: 'muted', label: '先静音' }, { value: 'sound', label: '开音效' }])
const localeOptions: { value: Locale, label: string }[] = [{ value: 'zh', label: '简体中文' }, { value: 'en', label: 'English' }]

const code = computed(() => {
  const sound = audio.value === 'sound'
  const en = locale.value === 'en'
  if (method.value === 'script') {
    const src = en
      ? '/widget/embed.js'
      : `https://cdn.jsdelivr.net/npm/@yunlefun-home/air-conditioner-widget@${CDN_VERSION}/dist/embed/embed.js`
    const lines = [
      '<script',
      '  defer',
      `  src="${src}"`,
      `  data-placement="${placement.value}"`,
    ]
    if (sound)
      lines.push('  data-audio="true"')
    if (en)
      lines.push('  data-locale="en"')
    // 拆开写，避免 SFC 解析器把字符串里的结束标签当成 <script setup> 的结尾
    lines.push(`></${'script'}>`)
    return lines.join('\n')
  }
  const comment = isEn.value
    ? {
        install: '// npm install @yunlefun-home/air-conditioner-widget',
        client: '// Browser only, after the DOM is ready (never at SSR top level).',
        cleanup: '// On SPA route exit: widget.remove()',
      }
    : {
        install: '// npm install @yunlefun-home/air-conditioner-widget',
        client: '// 仅在客户端、DOM 就绪后执行（SSR 中不要在模块顶层挂载）',
        cleanup: '// SPA 路由退出时：widget.remove()',
      }
  return [
    comment.install,
    `import { cdnAssets, mountAirConditioner } from '@yunlefun-home/air-conditioner-widget'`,
    '',
    comment.client,
    'const widget = mountAirConditioner(document.body, {',
    '  ...cdnAssets,',
    `  placement: '${placement.value}',`,
    `  locale: '${locale.value}',`,
    `  enableAudio: ${sound},`,
    `  storageKey: 'my-site:ac',`,
    '})',
    '',
    comment.cleanup,
  ].join('\n')
})

const showLocaleNote = computed(() => locale.value === 'en')
const localeNoteAttr = computed(() => (method.value === 'script' ? 'data-locale' : 'locale'))
const localeNoteText = computed(() => (method.value === 'script' ? t.value.localeNoteScript : t.value.localeNoteNpm))

type CopyState = 'idle' | 'copied' | 'failed'
const copyState = ref<CopyState>('idle')
let copyToken = 0
let resetTimer: ReturnType<typeof setTimeout> | undefined

watch(code, () => {
  copyToken++
  clearTimeout(resetTimer)
  copyState.value = 'idle'
})

async function copyCode() {
  const token = ++copyToken
  try {
    await navigator.clipboard.writeText(code.value)
    if (token !== copyToken)
      return
    copyState.value = 'copied'
  }
  catch {
    if (token !== copyToken)
      return
    copyState.value = 'failed'
  }
  clearTimeout(resetTimer)
  resetTimer = setTimeout(() => {
    if (token !== copyToken)
      return
    copyState.value = 'idle'
  }, 2400)
}

onBeforeUnmount(() => {
  copyToken++
  clearTimeout(resetTimer)
})

const copyLabel = computed(() => {
  if (copyState.value === 'copied')
    return t.value.copied
  if (copyState.value === 'failed')
    return t.value.copyFailed
  return t.value.copy
})
</script>

<template>
  <section class="ticket vp-raw" :aria-label="t.kicker">
    <header class="ticket__head">
      <div class="ticket__titles">
        <span class="ticket__kicker">{{ t.kicker }}</span>
        <p class="ticket__title">
          {{ t.title }}
        </p>
      </div>
      <span class="ticket__no">{{ t.ticketNo }}</span>
    </header>

    <div class="ticket__fields">
      <div class="ticket__field">
        <span class="ticket__label" aria-hidden="true">{{ t.method }}</span>
        <SegmentedRadio v-model="method" :options="methodOptions" :label="t.method" />
      </div>
      <div class="ticket__field">
        <span class="ticket__label" aria-hidden="true">{{ t.placement }}</span>
        <SegmentedRadio v-model="placement" :options="placementOptions" :label="t.placement" />
      </div>
      <div class="ticket__field">
        <span class="ticket__label" aria-hidden="true">{{ t.audio }}</span>
        <SegmentedRadio v-model="audio" :options="audioOptions" :label="t.audio" />
      </div>
      <div class="ticket__field">
        <span class="ticket__label" aria-hidden="true">{{ t.locale }}</span>
        <SegmentedRadio v-model="locale" :options="localeOptions" :label="t.locale" />
      </div>
    </div>

    <div class="ticket__perforation" aria-hidden="true" />

    <div class="ticket__code">
      <span class="ticket__lang">{{ method === 'script' ? 'html' : 'ts' }}</span>
      <pre :aria-label="t.codeLabel" tabindex="0"><code>{{ code }}</code></pre>
    </div>

    <p v-if="showLocaleNote" class="ticket__note">
      <code>{{ localeNoteAttr }}</code> {{ localeNoteText }}
    </p>

    <footer class="ticket__foot">
      <span class="ticket__fees">{{ t.fees }}</span>
      <button
        type="button"
        class="ticket__copy"
        :data-state="copyState"
        @click="copyCode"
      >
        <svg
          v-if="copyState !== 'copied'"
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V6a2 2 0 0 1 2-2h9" />
        </svg>
        <svg
          v-else
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <span>{{ copyLabel }}</span>
      </button>
      <span class="sr-only" role="status">{{ copyState === 'idle' ? '' : copyLabel }}</span>
    </footer>
  </section>
</template>

<style scoped>
.ticket {
  --_paper: var(--ylf-c-surface, var(--vp-c-bg-elv));

  position: relative;
  margin: 20px 0 8px;
  padding: 18px 20px 16px;
  border-radius: 16px;
  border: 1px solid var(--vp-c-divider);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--ac-cool, #06b6d4) 6%, transparent), transparent 120px),
    var(--_paper);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 18px 36px -24px rgba(15, 23, 42, 0.35);
}

.dark .ticket {
  box-shadow: 0 18px 36px -22px rgba(0, 0, 0, 0.75);
}

/* 工单左侧一条冷色装订边 */
.ticket::before {
  position: absolute;
  top: 18px;
  bottom: 18px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, var(--ac-cool, #06b6d4), color-mix(in srgb, var(--ac-cool, #06b6d4) 30%, #60a5fa));
  content: '';
}

.ticket__head {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.ticket__titles {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.ticket__kicker {
  display: inline-flex;
  align-items: center;
  align-self: start;
  justify-self: start;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}

.ticket__title {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  text-wrap: balance;
  word-break: keep-all;
}

/* 工单编号：红色印章感 */
.ticket__no {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1.5px solid color-mix(in srgb, #dc2626 70%, transparent);
  color: #dc2626;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.08em;
  transform: rotate(3deg);
  opacity: 0.85;
}

.dark .ticket__no {
  border-color: rgba(248, 113, 113, 0.7);
  color: #f87171;
}

.ticket__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 20px;
}

.ticket__field {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.ticket__label {
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.02em;
}

.ticket__field :deep(.segmented) {
  width: 100%;
}

/* 撕票线：两侧半圆缺口 + 虚线 */
.ticket__perforation {
  position: relative;
  height: 0;
  margin: 18px -20px 16px;
  border-top: 1.5px dashed var(--vp-c-divider);
}

.ticket__perforation::before,
.ticket__perforation::after {
  position: absolute;
  top: -9px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  content: '';
}

.ticket__perforation::before {
  left: -9px;
}

.ticket__perforation::after {
  right: -9px;
}

.ticket__code {
  position: relative;
  border-radius: 12px;
  background: var(--vp-code-block-bg, var(--vp-c-bg-alt));
}

.ticket__lang {
  position: absolute;
  top: 8px;
  right: 12px;
  color: var(--vp-c-text-3);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
}

.ticket__code pre {
  margin: 0;
  padding: 16px 18px;
  overflow-x: auto;
  color: var(--vp-code-block-color, var(--vp-c-text-1));
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 1.7;
  /* 长 URL 续行显示，整段代码完整可见（复制内容不受影响） */
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  /* 长 token 在当前行内断开，不让缩进空格变成断点、把 src 整段挤到下一行 */
  word-break: break-all;
}

.ticket__code pre:focus-visible {
  border-radius: 12px;
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.ticket__note {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px dashed color-mix(in srgb, #f59e0b 50%, var(--vp-c-divider));
  background: color-mix(in srgb, #f59e0b 8%, transparent);
  color: var(--vp-c-text-2);
  font-size: 12.5px;
  line-height: 1.6;
}

.ticket__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-top: 14px;
}

.ticket__fees {
  color: var(--vp-c-text-3);
  font-size: 12px;
  line-height: 1.5;
}

/* 遥控器按键式复制按钮：键座阴影 + 按下下沉 */
.ticket__copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  height: 40px;
  padding: 0 18px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  color: var(--vp-button-brand-text, #fff);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    0 3px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 6px 14px color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;
}

.ticket__copy svg {
  flex-shrink: 0;
}

.ticket__copy:hover {
  transform: translateY(-1px);
}

.ticket__copy:active {
  transform: translateY(2px);
  box-shadow:
    0 0 0 transparent,
    0 2px 6px color-mix(in srgb, var(--vp-c-brand-1) 20%, transparent),
    inset 0 1px 2px rgba(0, 0, 0, 0.16);
  transition-duration: 60ms;
}

.ticket__copy:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.ticket__copy[data-state='copied'] {
  border-color: #047857;
  background: #047857;
  color: #fff;
  box-shadow:
    0 3px 0 #064e3b,
    0 6px 14px rgba(4, 120, 87, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.ticket__copy[data-state='failed'] {
  border-color: #b91c1c;
  background: #b91c1c;
  color: #fff;
  box-shadow: 0 3px 0 #7f1d1d;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-width: 560px) {
  .ticket {
    padding-inline: 16px;
  }

  .ticket__fields {
    grid-template-columns: minmax(0, 1fr);
  }

  /* 窄屏：印章挪到 kicker 那一行的右侧，标题独占整行 */
  .ticket__no {
    position: absolute;
    top: 0;
    right: 0;
  }

  .ticket__perforation {
    margin-inline: -16px;
  }

  .ticket__copy {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ticket__copy {
    transition: none;
  }

  .ticket__copy:hover,
  .ticket__copy:active {
    transform: none;
  }
}
</style>
