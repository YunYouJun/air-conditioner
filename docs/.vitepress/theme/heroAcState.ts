import { reactive } from 'vue'

export interface HeroAcState {
  status: boolean
  mode: 'cold' | 'hot'
  temperature: number
  ready: boolean
}

export interface HeroAcController {
  stepTemperature: (delta: number) => boolean
  resetTemperature: (target?: number) => void
}

export const heroAcState = reactive<HeroAcState>({
  status: true,
  mode: 'cold',
  temperature: 26,
  ready: false,
})

let controller: HeroAcController | undefined

export function registerHeroAcController(next?: HeroAcController) {
  controller = next
}

export function stepHeroAcTemperature(delta: number) {
  return controller?.stepTemperature(delta) ?? false
}

export function resetHeroAcTemperature(target = 26) {
  controller?.resetTemperature(target)
}
