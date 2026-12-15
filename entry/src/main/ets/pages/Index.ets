import { webview } from '@kit.ArkWeb'
import { common, wantAgent } from '@kit.AbilityKit'
import { backgroundTaskManager } from '@kit.BackgroundTasksKit'
import { util } from '@kit.ArkTS'
import { preferences } from '@kit.ArkData'
import { userAuth } from '@kit.UserAuthenticationKit'
import { cryptoFramework } from '@kit.CryptoArchitectureKit'
import { window } from '@kit.ArkUI'
import { hilog } from '@kit.PerformanceAnalysisKit'
import { windowStyle } from '../WindowStyle'

const HOST: string = 'https://115.com'
const WALL: string = HOST + '/web/lixian/master/#/library'
const DESKTOP: string = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'

@Entry
@Component
struct Index {
  private start: webview.WebviewController = new webview.WebviewController()
  private web: webview.WebviewController = new webview.WebviewController()
  private prefs: preferences.Preferences = preferences.getPreferencesSync(getContext(this), {name: 'browser'})
  private auth?: userAuth.UserAuthInstance
  private exit?: FullScreenExitHandler
  private source: string = ''
  private site: string = HOST + '/'
  private pendingLock: boolean = false
  private transferring: boolean = false
  private granted: boolean = false
  private taskQueue: Promise<void> = Promise.resolve()
  @State transferStatus: string = ''
  @StorageProp('backgroundTick') @Watch('onBackgroundTick') tick: number = 0
  @StorageProp('foregroundTick') @Watch('onForegroundTick') foreground: number = 0
  @State online: boolean = false
  @State locked: boolean = false
  @State protect: boolean = false
  @State masterEnabled: boolean = true
  @State desktop: boolean = true
  @State mobile: boolean = true
  @State direct: boolean = false
  @State wall: boolean = false
  @State libraryTab: string = 'all'
  @State jobsBusy: boolean = false
  @State fullscreen: boolean = false
  @State playing: boolean = false
  @State progress: number = 0
  @State uiStatus: string = '等待打开'
  @State network: boolean = false
  @State authHint: string = '使用设备锁屏密码继续'
  @State panel: boolean = false
  @State back: boolean = false
  @State forward: boolean = false

  aboutToAppear(): void {
    this.protect = this.prefs.getSync('protect', false) === true
    this.masterEnabled = this.prefs.getSync('enabled', true) === true
    this.desktop = this.prefs.getSync('desktop', true) === true
    this.mobile = this.prefs.getSync('mobile', true) === true
    this.direct = this.prefs.getSync('direct', false) === true
    this.locked = this.protect
    if (this.protect) this.privacy()
    if (this.direct && this.masterEnabled && !this.locked) this.openSite(WALL)
  }
  private privacy(): void {
    try {
      window.getLastWindow(getContext(this)).then((w: window.Window) => {
        return w.setWindowPrivacyMode(this.protect)
      }).catch(() => {
        hilog.warn(0x0000, 'YingZhou', 'Privacy mode unavailable')
      })
    } catch (_) {
      hilog.warn(0x0000, 'YingZhou', 'Window unavailable for privacy mode')
    }
  }
  private onBackgroundTick(): void {
    if (this.protect) {
      this.locked = true
      if (!this.transferring || this.playing || this.fullscreen) this.home()
    }
    if (this.transferring && this.granted && this.online && !this.playing) {
      try { this.web.onActive() } catch (_) {}
    }
  }
  private onForegroundTick(): void {
    if (this.online && !this.locked) {
      try { this.web.onActive() } catch (_) {}
    }
  }
  private transfer(running: boolean): void {
    if (running && (!this.online || !this.masterEnabled || this.locked)) return
    if (this.transferring === running && (running || !this.granted)) return
    this.transferring = running
    this.transferStatus = running ? '正在申请后台传输' : ''
    const context = getContext(this) as common.UIAbilityContext
    this.taskQueue = this.taskQueue.then(async () => {
      if (!canIUse('SystemCapability.ResourceSchedule.BackgroundTaskManager.ContinuousTask')) {
        if (this.transferring) this.updateTransferStatus(false)
        return
      }
      if (!this.transferring) {
        if (this.granted) {
          await backgroundTaskManager.stopBackgroundRunning(context)
          this.granted = false
        }
        return
      }
      if (!this.granted) {
        const agent = await wantAgent.getWantAgent({
          wants: [{ bundleName: context.abilityInfo.bundleName, abilityName: context.abilityInfo.name }],
          operationType: wantAgent.OperationType.START_ABILITY,
          requestCode: 1,
          wantAgentFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
        })
        if (!this.transferring) return
        await backgroundTaskManager.startBackgroundRunning(context, ['dataTransfer'], agent)
        this.granted = true
      }
      if (this.transferring) this.updateTransferStatus(true)
    }).catch(() => {
      if (this.transferring) this.updateTransferStatus(false)
      else hilog.warn(0, 'YingZhou', 'Background task stop failed')
    })
  }
  private updateTransferStatus(ok: boolean): void {
    this.transferStatus = ok ? '后台传输已获批' : '后台申请失败，请保持前台'
    try {
      this.web.runJavaScript("window.dispatchEvent(new Event('yz-transfer-" + (ok ? 'ok' : 'failed') + "'))")
        .catch(() => {})
    } catch (_) {}
  }
  private save(): void {
    this.prefs.putSync('enabled', this.masterEnabled)
    this.prefs.putSync('desktop', this.desktop)
    this.prefs.putSync('mobile', this.mobile)
    this.prefs.putSync('direct', this.direct)
    this.prefs.putSync('protect', this.protect)
    this.prefs.flush().catch(() => {})
  }
  private unlock(enable: boolean): void {
    if (this.auth) return
    this.pendingLock = enable
    try {
      const params: userAuth.AuthParam = {
        challenge: cryptoFramework.createRandom().generateRandomSync(16).data,
        authType: [userAuth.UserAuthType.PIN],
        authTrustLevel: userAuth.AuthTrustLevel.ATL1
      }
      this.auth = userAuth.getUserAuthInstance(params, { title: '验证设备密码' })
      this.auth.on('result', {
        onResult: (result: userAuth.UserAuthResult) => {
          this.auth = undefined
          if (result.result === 0) {
            const openAfterUnlock = this.locked && !this.online && this.direct && this.masterEnabled
            this.protect = this.pendingLock
            this.save()
            this.privacy()
            this.locked = false
            this.onForegroundTick()
            this.authHint = '使用设备锁屏密码继续'
            if (openAfterUnlock) {
              this.openSite(WALL)
              return
            }
            this.sync()
          } else {
            this.authHint = '未完成验证，请重试'
            this.sync('未完成设备密码验证')
          }
        }
      })
      this.auth.start()
    } catch (_) {
      this.auth = undefined
      this.authHint = '请先在系统中设置锁屏密码'
      this.sync(this.authHint)
    }
  }
  private sync(msg: string = ''): void {
    if (this.locked || this.online) return
    try {
      const js = 'window.yzState(' + [this.masterEnabled, this.desktop, this.protect].join(',') +
        ',' + JSON.stringify(this.uiStatus) + ',' + this.network.toString() + ',' + JSON.stringify(msg) +
        ',' + this.mobile.toString() + ',' + this.direct.toString() + ')'
      this.start.runJavaScript(js).catch(() => {})
    } catch (_) {}
  }
  private command(msg: string): void {
    if (this.locked || this.online || !msg.startsWith('home:')) return
    switch (msg) {
      case 'home:master':
        if (this.masterEnabled) this.openSite(WALL)
        break
      case 'home:115':
        this.openSite(HOST + '/')
        break
      case 'home:mobile':
        this.mobile = !this.mobile
        this.save()
        this.sync()
        break
      case 'home:direct':
        this.direct = !this.direct
        this.save()
        this.sync()
        break
      case 'home:desktop':
        this.desktop = !this.desktop
        this.save()
        this.sync()
        break
      case 'home:enabled':
        this.masterEnabled = !this.masterEnabled
        this.save()
        this.sync()
        break
      case 'home:protect':
        if (this.protect) {
          this.protect = false
          this.save()
          this.privacy()
          this.sync()
        } else this.unlock(true)
        break
      case 'home:lock':
        if (this.protect) this.locked = true
        else this.unlock(true)
        break
    }
  }
  private openSite(url: string): void {
    if (this.masterEnabled && !this.source) {
      try {
        this.source = util.TextDecoder.create('utf-8').decodeToString(
          getContext(this).resourceManager.getRawFileContentSync('master.js'))
      } catch (_) {
        this.uiStatus = '脚本文件读取失败'
        this.sync(this.uiStatus)
        return
      }
    }
    this.site = url
    this.wall = false
    this.uiStatus = this.masterEnabled ? '等待脚本执行' : '脚本已关闭'
    this.network = false
    this.progress = 0
    this.panel = false
    this.back = false
    this.forward = false
    this.online = true
  }
  private home(): void {
    this.transfer(false)
    if (this.online) {
      try {
        this.exit?.exitFullScreen()
        this.web.stop()
      } catch (_) {}
    }
    this.online = false
    this.playing = false
    this.endFullscreen()
    this.panel = false
  }
  private endFullscreen(): void {
    this.exit = undefined
    this.fullscreen = false
    windowStyle.fullscreen(false)
  }
  aboutToDisappear(): void {
    this.transfer(false)
    this.endFullscreen()
  }
  private historyState(): void {
    try {
      this.back = this.web.accessBackward()
      this.forward = this.web.accessForward()
    } catch (_) {}
  }
  private report(text: string): void {
    switch (text) {
      case 'YZ:transfer-start':
        try {
          if (this.web.getUrl().startsWith(HOST + '/web/lixian/master/')) this.transfer(true)
        } catch (_) {}
        break
      case 'YZ:transfer-end': this.transfer(false); break
      case 'YZ:start': this.uiStatus = '脚本开始执行'; break
      case 'YZ:libs': this.uiStatus = '依赖已就绪'; break
      case 'YZ:ran': this.uiStatus = '脚本已执行'; break
      case 'YZ:mounted': this.uiStatus = '影视库已挂载'; break
      case 'YZ:phone': this.wall = this.mobile; break
      case 'YZ:original': this.wall = false; this.jobsBusy = false; this.libraryTab = 'all'; break
      case 'YZ:tab-all': this.libraryTab = 'all'; break
      case 'YZ:tab-picker': this.libraryTab = 'picker'; break
      case 'YZ:tab-starred': this.libraryTab = 'starred'; break
      case 'YZ:tab-history': this.libraryTab = 'history'; break
      case 'YZ:tab-tasks': this.libraryTab = 'tasks'; break
      case 'YZ:tab-other': this.libraryTab = 'other'; break
      case 'YZ:jobs-busy': this.jobsBusy = true; break
      case 'YZ:jobs-idle': this.jobsBusy = false; break
      case 'YZ:player-open':
        this.playing = this.mobile && this.masterEnabled
        this.panel = false
        break
      case 'YZ:player-close': this.playing = false; break
      case 'YZ:timeout': this.uiStatus = '影视库挂载超时'; this.panel = true; break
      case 'YZ:network': this.network = true; break
      case 'YZ:error': this.uiStatus = '脚本初始化失败'; this.panel = true; break
    }
  }
  onBackPress(): boolean {
    if (!this.online || this.locked) return false
    if (this.fullscreen) {
      try { this.exit?.exitFullScreen() } catch (_) { this.endFullscreen() }
    } else if (this.playing) {
      this.web.runJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}))")
        .catch(() => { this.playing = false })
    }
    else if (this.wall && (this.libraryTab === 'tasks' || this.libraryTab === 'picker')) this.navigateLibrary('dismiss')
    else if (this.panel) this.panel = false
    else if (this.wall && this.libraryTab !== 'all') this.navigateLibrary('all')
    else if (this.wall && this.jobsBusy) this.leaveLibrary(() => this.home())
    else if (this.web.accessBackward()) this.web.backward()
    else this.home()
    return true
  }

  @Builder
  tool(name: string, desc: string, action: () => void, enabled: boolean = true) {
    Button({ type: ButtonType.Normal }) {
      Image($rawfile('icons/' + name + '.svg')).width(22).height(22)
    }.width(48).height(46).borderRadius(6).backgroundColor(Color.Transparent)
      .accessibilityText(desc).enabled(enabled).opacity(enabled ? 1 : 0.32).onClick(action)
  }

  private navigateLibrary(tab: string): void {
    if (!this.wall || !this.online || this.locked || this.playing) return
    this.panel = false
    const script = "window.dispatchEvent(new CustomEvent('yz-library-nav',{detail:" + JSON.stringify(tab) + "}))"
    this.web.runJavaScript(script).catch(() => {
      this.uiStatus = '页面暂未就绪'
      this.panel = true
    })
  }

  private leaveLibrary(action: () => void): void {
    if (!this.jobsBusy) {
      action()
      return
    }
    AlertDialog.show({
      title: '任务正在进行',
      message: '离开或刷新会中断当前任务，已保存的资料会保留。',
      primaryButton: {value: '留在片库', action: () => {}},
      secondaryButton: {value: '中断并继续', action: action}
    })
  }

  @Builder
  libraryButton(icon: string, title: string, key: string) {
    Button({ type: ButtonType.Normal }) {
      Column({ space: 2 }) {
        Stack({ alignContent: Alignment.TopEnd }) {
          Image($rawfile('icons/' + icon + '.svg')).width(21).height(21)
            .opacity(this.libraryTab === key ? 1 : 0.78)
          if (key === 'tasks' && this.jobsBusy) {
            Circle().width(7).height(7).fill('#86E6C8').offset({x:5, y:-2})
          }
        }
        Text(title).fontSize(11).maxLines(1)
          .fontColor(this.libraryTab === key ? '#86E6C8' : '#B0BFBD')
          .fontWeight(this.libraryTab === key ? FontWeight.Bold : FontWeight.Medium)
      }.width('100%').height('100%').justifyContent(FlexAlign.Center)
    }.height(50).layoutWeight(1).borderRadius(14)
      .backgroundColor(this.libraryTab === key ? '#203532' : Color.Transparent)
      .accessibilityText(title + (key === 'tasks' && this.jobsBusy ? '，任务进行中' : ''))
      .accessibilitySelected(this.libraryTab === key)
      .onClick(() => this.navigateLibrary(key === 'all' || key === 'picker' ? 'picker' : key))
  }

  @Builder
  libraryBar() {
    Row({ space: 3 }) {
      this.libraryButton('layout-grid', '片库', this.libraryTab === 'picker' ? 'picker' : 'all')
      this.libraryButton('star-tab', '收藏', 'starred')
      this.libraryButton('history', '历史', 'history')
      this.libraryButton('tasks-tab', '任务', 'tasks')
      Button({ type: ButtonType.Normal }) {
        Column({ space: 2 }) {
          Image($rawfile('icons/more-tab.svg')).width(21).height(21).fillColor('#B0BFBD')
          Text('更多').fontSize(11).fontColor('#B0BFBD')
        }.justifyContent(FlexAlign.Center).height('100%').width('100%')
      }.height(50).layoutWeight(1).borderRadius(14).backgroundColor(Color.Transparent)
        .accessibilityText('更多操作')
        .bindMenu([
          { value: '演员', action: () => this.navigateLibrary('actors') },
          { value: '标签', action: () => this.navigateLibrary('tags') },
          { value: '115 网盘', action: () => this.leaveLibrary(() => this.web.loadUrl(HOST + '/')) },
          { value: '刷新页面', action: () => this.leaveLibrary(() => this.web.refresh()) },
          { value: '运行诊断', action: () => {
            if (this.libraryTab === 'tasks' || this.libraryTab === 'picker') this.navigateLibrary('dismiss')
            this.panel = !this.panel
          } },
          { value: '映舟首页', action: () => this.leaveLibrary(() => this.home()) }
        ], { placement: Placement.TopRight })
    }.width('100%').height(60).padding({ left: 8, right: 8 }).backgroundColor('#101719')
      .border({ width: { top: 1 }, color: '#223034' })
  }

  build() {
    Stack() {
      // Extend only the backdrop. Web content and controls stay inside the system safe area.
      Column().width('100%').height('100%').backgroundColor(this.fullscreen ? '#000000' : '#101719')
        .expandSafeArea([SafeAreaType.SYSTEM, SafeAreaType.CUTOUT], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM,
          SafeAreaEdge.START, SafeAreaEdge.END])
      this.content()
      if (this.locked) {
        Column({ space: 20 }) {
          Image($r('app.media.boat')).width(80).height(80)
          Text('映舟已锁定').fontSize(24).fontWeight(FontWeight.Bold).fontColor('#FAFAF8')
          Text(this.authHint).fontSize(14).fontColor('#ADC2BD')
          Button('解锁').backgroundColor('#78E6C6').fontColor('#102024').width(164).height(48)
            .onClick(() => this.unlock(true))
        }.justifyContent(FlexAlign.Center).height('100%').width('100%').backgroundColor('#101719')
          .hitTestBehavior(HitTestMode.Block)
      }
    }.height('100%').width('100%')
  }

  @Builder
  content() {
    Column() {
      if (!this.online) {
        Web({src: $rawfile('start.html'), controller: this.start})
          .width('100%').height('100%').javaScriptAccess(true).domStorageAccess(true)
          .blockNetwork(true)
          .onPageEnd(() => {
            this.sync()
            this.start.runJavaScript("typeof window.yzState === 'function' && !!document.querySelector('#main .lake')")
              .then((ok: string) => {
                hilog.info(0x0000, 'YingZhou', 'Home ready: %{public}s', ok === 'true' ? 'yes' : 'no')
              }).catch(() => {
                hilog.warn(0x0000, 'YingZhou', 'Home readiness check unavailable')
              })
          })
          .onConsole((event) => {
            if (event) this.command(event.message.getMessage())
            return true
          })
      } else {
        if (!this.fullscreen && !this.wall && !this.playing) {
          Row() {
            this.tool('house', '回到映舟', () => this.home())
            Text('115.com').fontColor('#F1F6F4').fontSize(16).fontWeight(FontWeight.Medium)
            Blank()
            Button(this.masterEnabled ? this.uiStatus : '官方网页').fontSize(12).fontColor('#80E5C8')
              .backgroundColor(Color.Transparent).onClick(() => this.panel = !this.panel)
            this.tool('rotate-cw', '刷新', () => this.web.refresh())
          }.width('100%').height(50).padding({left:4,right:4})
        }
        if (!this.fullscreen && !this.playing) {
          if (this.progress < 100) {
            Progress({value: this.progress,total: 100,type:ProgressType.Linear}).color('#7FDFBE').height(2)
          }
          if (this.panel) {
            Column({ space: 10 }) {
              Text('115master 2.8.42   ·   ' + this.uiStatus).fontColor('#FFFFFF').fontSize(15)
              if (this.transferStatus) {
                Text(this.transferStatus).fontColor('#80E5C8').fontSize(13)
              }
              Text(this.network ? '有网页请求失败，部分封面或播放可能不可用' :
                (this.desktop ? '桌面版网页' : '手机版网页')).fontColor('#ADC2BD').fontSize(13)
              Button('回首页调整').fontColor('#16342D').backgroundColor('#78E6C6').onClick(() => this.leaveLibrary(() => this.home()))
            }.padding(15).backgroundColor('#1B2B2D').width('100%')
          }
        }
        Web({src:this.site,controller:this.web})
          .javaScriptAccess(true).domStorageAccess(true).databaseAccess(true)
          .fileAccess(false).multiWindowAccess(false).geolocationAccess(false)
          .metaViewport(this.mobile && this.masterEnabled)
          .javaScriptOnDocumentStart(this.masterEnabled ? [{
            script:this.mobile ? this.source : 'window.__yzMobile=false;\n' + this.source, scriptRules:[HOST]
          }] : [])
          .onControllerAttached(() => {
            if (this.desktop) this.web.setCustomUserAgent(DESKTOP)
          })
          .onLoadIntercept((event) => {
            if (!event || !event.data.isMainFrame()) return false
            const url = event.data.getRequestUrl()
            const block = !url.startsWith(HOST + '/')
            if (block) {
              this.uiStatus = '仅支持 115 主站'
              this.panel = true
            }
            return block
          })
          .onProgressChange((event) => { if (event) this.progress = event.newProgress })
          .onRenderExited(() => {
            this.transfer(false)
            this.uiStatus = '网页进程已退出，请刷新'
            this.panel = true
          })
          .onPageBegin(() => {
            this.transfer(false)
            this.libraryTab = 'all'
            this.jobsBusy = false
            this.playing = false
            this.wall = false
            this.panel = false
            this.historyState()
          })
          .onPageEnd(() => {
            this.historyState()
            if (this.masterEnabled && this.uiStatus === '等待脚本执行') {
              this.uiStatus = '未检测到脚本'
              this.panel = true
            }
          })
          .onErrorReceive((event) => {
            if (event?.request.isMainFrame()) {
              this.uiStatus = '网页加载失败'
              this.panel = true
            }
          })
          .onConsole((event) => {
            if (event) this.report(event.message.getMessage())
            return true
          })
          .onFullScreenEnter((event) => {
            this.exit = event.handler
            this.fullscreen = true
            windowStyle.fullscreen(true)
          })
          .onFullScreenExit(() => { this.endFullscreen() })
          .width('100%').layoutWeight(1)
        if (!this.fullscreen && !this.playing) {
          if (this.wall) {
            this.libraryBar()
          } else {
            Row() {
              this.tool('chevron-left', '后退', () => this.web.backward(), this.back)
              this.tool('chevron-right', '前进', () => this.web.forward(), this.forward)
              this.tool('cloud', '115 网盘', () => this.web.loadUrl(HOST + '/'))
              this.tool('clapperboard', '影视库', () => this.web.loadUrl(WALL), this.masterEnabled)
              this.tool('activity', '诊断', () => this.panel = !this.panel)
            }.height(54).width('100%').justifyContent(FlexAlign.SpaceEvenly)
          }
        }
      }
    }.height('100%').width('100%').backgroundColor('#101719')
      .enabled(!this.locked).opacity(this.locked ? 0 : 1)
      .accessibilityLevel(this.locked ? 'no-hide-descendants' : 'auto')
  }
}
