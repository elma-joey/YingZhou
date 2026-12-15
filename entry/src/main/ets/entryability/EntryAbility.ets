import { UIAbility } from '@kit.AbilityKit'
import { window } from '@kit.ArkUI'
import { hilog } from '@kit.PerformanceAnalysisKit'
import { windowStyle } from '../WindowStyle'

export default class EntryAbility extends UIAbility {
  onWindowStageCreate(stage: window.WindowStage): void {
    // Only touch system bars after the window has UIContent.
    stage.loadContent('pages/Index', (error) => {
      if (error && error.code) {
        hilog.error(0x0000, 'YingZhou', 'Index load failed: %{public}d', error.code)
        return
      }
      hilog.info(0x0000, 'YingZhou', 'Index loaded')
      windowStyle.attach(stage)
    })
  }
  onWindowStageDestroy(): void {
    windowStyle.detach()
  }
  onBackground(): void {
    AppStorage.setOrCreate('backgroundTick', Date.now())
  }
  onForeground(): void {
    AppStorage.setOrCreate('foregroundTick', Date.now())
  }
}
