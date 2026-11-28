import { reactive } from 'vue'

export interface HeroAcState {
  status: boolean
  mode: 'cold' | 'hot'
  temperature: number
  ready: boolean
}

export const heroAcState = reactive<HeroAcState>({
  status: true,
  mode: 'cold',
  temperature: 26,
  ready: false,
})
