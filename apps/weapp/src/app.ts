import { configureWxAudioSession } from './utils/audio'
import { loadDigitalFont } from './utils/font'

export interface AcAppGlobalData {
  theme: 'light' | 'dark'
  fontLoaded: boolean
}

function readInitialTheme(): 'light' | 'dark' {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getAppBaseInfo === 'function') {
      const info = wx.getAppBaseInfo()
      return info.theme === 'dark' ? 'dark' : 'light'
    }
  }
  catch {
    // Fallback to light theme
  }
  return 'light'
}

App<{ globalData: AcAppGlobalData }>({
  globalData: {
    theme: readInitialTheme(),
    fontLoaded: false,
  },

  onLaunch() {
    configureWxAudioSession()
    void loadDigitalFont().then((loaded) => {
      this.globalData.fontLoaded = loaded
    })

    if (typeof wx.onThemeChange === 'function') {
      wx.onThemeChange((res) => {
        this.globalData.theme = res.theme === 'dark' ? 'dark' : 'light'
      })
    }
  },
})
