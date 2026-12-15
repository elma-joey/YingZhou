import { window } from '@kit.ArkUI'
import { hilog } from '@kit.PerformanceAnalysisKit'

class WindowStyle {
  private main?: window.Window
  private original: window.Orientation = window.Orientation.UNSPECIFIED
  private expanded: boolean = false
  private queue: Promise<void> = Promise.resolve()

  attach(stage: window.WindowStage): void {
    try {
      const w = stage.getMainWindowSync()
      this.main = w
      this.original = w.getPreferredOrientation()
      this.queue = this.configure(w)
    } catch (_) {
      hilog.warn(0, 'YingZhou', 'Window style unavailable')
    }
  }

  private async configure(w: window.Window): Promise<void> {
    try {
      // Let the system reserve its own status bar and gesture area for normal pages.
      await w.setWindowLayoutFullScreen(false)
    } catch (_) {
      hilog.warn(0, 'YingZhou', 'Edge layout unavailable')
    }
    await this.colors(w)
  }

  private async colors(w: window.Window): Promise<void> {
    try {
      await w.setWindowSystemBarProperties({
        statusBarColor: '#101719', navigationBarColor: '#101719',
        statusBarContentColor: '#FFFFFF', navigationBarContentColor: '#FFFFFF'
      })
    } catch (_) {
      hilog.warn(0, 'YingZhou', 'Bar colors unavailable')
    }
  }

  // Serialize rapid enter/exit events so that a late rotate cannot strand the library in landscape.
  fullscreen(value: boolean): void {
    const w = this.main
    if (!w || this.expanded === value) return
    this.expanded = value
    this.queue = this.queue.then(async () => {
      if (this.main !== w) return
      try {
        await w.setWindowLayoutFullScreen(value)
      } catch (_) {
        hilog.warn(0, 'YingZhou', 'Window layout change unavailable')
      }
      try {
        await w.setPreferredOrientation(value ? window.Orientation.AUTO_ROTATION_LANDSCAPE : this.original)
      } catch (_) {
        hilog.warn(0, 'YingZhou', 'Orientation unavailable')
      }
      try {
        await w.setWindowSystemBarEnable(value ? [] : ['status','navigation'])
      } catch (_) {
        hilog.warn(0, 'YingZhou', 'Bar visibility unavailable')
      }
      try {
        await w.setSpecificSystemBarEnabled('navigationIndicator', !value)
      } catch (_) {
        hilog.warn(0, 'YingZhou', 'Navigation indicator unavailable')
      }
      if (!value) await this.colors(w)
    })
  }

  detach(): void {
    this.main = undefined
    this.expanded = false
  }
}

export const windowStyle = new WindowStyle()
