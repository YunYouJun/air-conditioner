<script setup lang="ts">
import { useData } from 'vitepress'
import { Layout } from 'vitepress-theme-yunlefun'
import { onBeforeUnmount, onMounted, watchEffect } from 'vue'
import AcBrandMark from '../components/AcBrandMark.vue'
import HomeHeroShowroom from '../components/HomeHeroShowroom.vue'
import HomeStoreStatus from '../components/HomeStoreStatus.vue'
import { heroAcState } from './heroAcState'

const { frontmatter } = useData()

// 首页整片天跟着体验机走：制冷冰蓝、制热晚霞、关机降饱和。只在客户端、只在首页写入。
let stopSkySync: (() => void) | undefined

function clearSkyTone() {
  delete document.documentElement.dataset.acTone
}

onMounted(() => {
  stopSkySync = watchEffect(() => {
    if (frontmatter.value.layout !== 'home') {
      clearSkyTone()
      return
    }
    document.documentElement.dataset.acTone = heroAcState.status ? heroAcState.mode : 'off'
  })
})

onBeforeUnmount(() => {
  stopSkySync?.()
  stopSkySync = undefined
  clearSkyTone()
})
</script>

<template>
  <Layout>
    <template #nav-bar-title-before>
      <AcBrandMark />
    </template>
    <template #home-hero-info-before>
      <HomeStoreStatus />
    </template>
    <template #home-hero-image>
      <ClientOnly>
        <HomeHeroShowroom />
        <template #fallback>
          <div class="ac-hero-fallback" aria-hidden="true" />
        </template>
      </ClientOnly>
    </template>
  </Layout>
</template>
