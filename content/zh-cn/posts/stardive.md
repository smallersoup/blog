---
title: "在 iPhone 上装好 Stardive，试着说一句「打开计算器」"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/stardive.jpg"
images: ["/img/covers/stardive.jpg"]
showHero: true
heroStyle: column
linkTitle: "第2篇 · 安装 Stardive"
invertPagination: true
url: /ios/stardive/
date: 2026-12-30T20:00:00+08:00
description: "在 iPhone 上安装 Stardive 主程序和 Runner，测试普通话语音指令，排查闪退、识别和重连问题，附 Mac 源码编译步骤。"
summary: "装好 Stardive 和 Runner，用一句「打开计算器」测试语音控制，遇到闪退或识别失败时逐步排查。"
categories: ["iOS"]
tags: ["iPhone", "Stardive", "AI", "Xcode"]
---

对着手机说一句「打开计算器」，手不用碰屏幕，几秒钟后计算器自己就弹出来了。

这就是 **Stardive** 做的事。比起上一篇讲的普通侧载应用，它多了一道门槛，因为能让 AI 看懂屏幕并动手点击的工具，背后往往不止一个 App。

这篇文章按从浅到深的顺序来写。前面几节先不碰终端命令，带你搞懂它怎么工作、需要准备什么、怎么完成第一次测试；常见报错和日常维护放在中间；最后再把 Mac 源码编译命令单独留作附录，想一步步跟着做的读者再往下翻。

## 第一步，先看懂它为什么需要两个 App

平时装个听歌或聊天软件，手机上多出一个图标就算完事。让 AI 替你操作 iPhone 不一样，它得把听指令和点屏幕拆给两个组件配合完成。

**Stardive** 是前端大脑。它听你说话，把转出来的文字和当前屏幕截图发给 AI 模型，问清楚下一步该点哪儿。动作模型通过 **OpenRouter** 调用，用之前需要准备一个 OpenRouter API Key。至于语音转写，没必要额外配语音模型的 Key，直接用 iPhone 自带的 Apple Speech 就行。

**iCTRLUITests-Runner** 是后台干活的手脚，下文简称 Runner。真正负责在手机上读屏、点击、滑动和打字的是它。下载页面有时还会多出一个 **iCTRL 管理 App**，用来在手机端管理开发者磁盘镜像，不过在免费账号只有三个安装名额的限制下，用 Mac 先把镜像挂好就能省下这个名额。

先交代一下我手头两台手机的实际结果。在 iPhone 11 上，我把 Stardive 放进 LiveContainer 里运行、把 Runner 单独装在外面，从普通话听写到自动点开计算器最先跑通。换到 iPhone 17（iOS 27.2.1）时，一开始折腾了半天总连不上服务端口，后来才发现是手机重启把镜像挂载弄掉了，重新连上 Mac 挂了一遍镜像，自动化操作马上就好了。

## 第二步，动手前备齐这四样东西

因为全能签重签 Runner 后遇到过打开闪退的情况，再加上 Runner 需要系统挂载开发者磁盘镜像才能读屏点击，目前最稳的准备方式还是借用一次 Mac 和 Xcode。

我自己的环境是 Apple 芯片的 Mac、完整版 Xcode 27.3 和运行 iOS 27.2.1 的真机。**这次用到的 Stardive 安装包最低要求 iOS 27**，如果你下的是其他版本，先核对一下 [Stardive 发布说明](https://github.com/DanielOu1208/stardive/releases)。

1. **装好完整版 Xcode**，首次打开同意协议并装完必要组件，再到 **Settings → Apple Accounts** 里登录准备用来开发签名的 Apple ID。
2. **开启手机开发者模式**。用数据线连好 iPhone、解锁并点信任，去 **设置 → 隐私与安全性 → 开发者模式** 打开开关并重启手机。要是找不到这个选项，先插线让 Xcode 识别一遍手机，菜单就会出现。
3. **挂上开发者磁盘镜像（DDI）**。手机重启解锁后，在 Mac 打开 **Xcode → Open Developer Tool → Device Hub**，选中这台 iPhone 等它显示就绪，镜像就自动挂好了。
4. **准备一个 OpenRouter 密钥**。去 [OpenRouter](https://openrouter.ai/settings/keys) 创建 API Key，先当密码一样存好，等会儿填进手机里。如果你手里本来就有其他厂商的 Key，比如**阿里百炼 API Key**，不用去改 App 代码，可以直接在 [OpenRouter 的 BYOK 设置](https://openrouter.ai/docs/guides/overview/auth/byok)里绑上自己的第三方 Key，调用对应模型时就能走你自己的服务商额度。至于 Stardive 设置里另列的语音模型 Key（比如 Soniox），默认留空即可，用手机自带的 Apple Speech 就够了。

小提醒一句，桌面上如果同时摆着两台 iPhone，准备阶段最好只插你要操作的那一台。我有次在命令行里明明查到镜像已经可用，折腾半天才发现查的是旁边那台 iPhone 11，手里拿着点来点去的却是 iPhone 17。

## 第三步，把两个组件装进手机

安装顺序上，主程序和 Runner 要分开处理。

**主程序 Stardive** 既可以单独签名安装，也可以参考 [第一篇的容器步骤](/ios/iphone-ipa-signing/) 把它丢进 LiveContainer 里运行，省下一个免费签名名额。手里已有打包好的安装包，可以对照 [Stardive 发布页](https://github.com/DanielOu1208/stardive/releases/latest) 的说明核对版本。

**Runner** 必须单独装在手机系统里，不能放进容器。我之前试过用全能签重签原包和去签名版的 Runner，结果装完都遇到点开就退的情况，因为当时没导出重签成品包做对比，还不能确定具体漏签了哪一层。如果你手边有 Mac，直接跳到 [文末的源码编译附录](#附录-用-mac-从源码编译安装) 用 Xcode 装 Runner 会稳很多。

装完这两个软件，如果你还想顺手把 iCTRL 管理 App 也塞进去，系统很可能会提示无法验证完整性。别先急着怀疑签名坏了，多半只是 SideKite、Stardive 和 Runner 已经占满了免费账号的三个名额，直接跳过管理 App 就行。

## 第四步，完成第一次语音测试

第一次测试尽量选系统自带的计算器。不用登录任何个人账号，也能一口气把语音转写、看屏理解和模拟点击三个环节全走一遍。

先解锁手机，点开桌面的 **iCTRLUITests-Runner**，弹窗时允许它发通知。看到屏幕黑了一下又退回桌面，别慌，这是正常的。打开通知中心，只要里面出现了 **iCTRL Server Ready**，就说明后台已经就绪了。

接着打开 Stardive，进入 **Settings → API Keys → OpenRouter** 填好密钥并保存，如果你在 OpenRouter 后台绑过阿里百炼等第三方 Key，这里填的依然是 OpenRouter 的 Key。下面的 **Soniox** 语音密钥直接留空，退回首页看一眼 Voice input 选项就行。

| 你手里的版本 | 第一次测试怎么说 |
| --- | --- |
| 公开编译版（默认美式英语） | 直接说英文 **Open Calculator**。 |
| 带普通话选项的定制版 | 选 **Apple Speech（普通话）**，先去 **设置 → 通用 → 键盘** 打开 **启用听写**，再说打开计算器。 |

回到首页点 **Talk**，按提示允许麦克风和语音识别权限。第一次连通时，Runner 会弹一条 **Authorization Request** 通知，确认是自己刚触发的请求后，长按通知选 **Allow**，只在这一台手机上自用的话保留 **This device only** 就够了。

然后盯着首页的状态词。显示 **Idle** 时它还没开始听，等变成 **Listening**、按钮变成 **Stop** 了，再上滑回主屏幕说出指令，说完停顿一两秒等它转写并动手。注意模型分析界面时可能会把当前屏幕截图发给 OpenRouter，测试前先收起带验证码或隐私聊天的弹窗通知。看见计算器打开，切回 Stardive 点 **Stop** 就收工了。

### 顺带说明，为什么会有普通话定制版？

跑完第一次测试你大概就能发现，直接编译公开源码 `v0.1.0-beta.2` 时，对着手机说中文几乎识别不出来。原因很简单，公开版的 `App/SpeechPipeline.swift` 里把苹果语音识别的语言写死成了美式英语（`en-US`）。想说普通话的话，不一定要去花钱配外部语音 Key，只要改一下源码里的语言设置就行。最省事的办法是在编译前把 `"en-US"` 换成 `"zh-CN"`；我手头保存的普通话定制版，则是同时保留了 `en-US` 和新增的 `zh-CN`（菜单里显示为 **Apple Speech（普通话）**），并顺手加了语音错误诊断信息，方便排查为什么不出字。具体改动位置也放在了 [文末附录](#附录-用-mac-从源码编译安装) 里。

## 第五步，卡在哪一步就查哪一步

第一次跑通之前难免会卡壳，下面按执行顺序从前往后排，停在哪个环节就看哪一条。

### Runner 闪回桌面，通知中心没有就绪提示

先查系统设置里有没有关掉 Runner 的通知权限，保持手机亮屏解锁，再回 Mac 的 Device Hub 里核对连的是不是眼前这台手机。要是 Xcode 提示 `Locked`，先输密码进桌面再重开一次 Runner。手机刚重启过也一样，必须重新连线让 Xcode 挂上镜像。

### 麦克风有反应，屏幕上却不出字

先看引擎和系统权限对不对。如果报错 `Siri and Dictation are disabled`，就去 **设置 → 通用 → 键盘** 把 **启用听写** 打开，结束当前的 Talk 会话重新点一次。我那台 iPhone 11 就是打开听写以后，普通话才开始顺利转出文字。

要是你之前自己切去试了 Whisper，看到 `HTTP 402`，说明请求已经发到 OpenRouter 了，但账户余额不足或者这个 Key 的消费上限用完了。切回手机默认的 Apple Speech 就不用给语音转写付费，而且 Stardive 里也不必另配语音模型 Key。

### 文字出来了，手机却一动不动

我碰到过一次，话已经转出来了，界面却报出 `Could not snapshot the accessibility tree`。这说明 Runner 的读屏队列卡住了，抓不到当前屏幕结构。回 Stardive 点 Stop 结束会话，重开一次 Runner 等就绪通知刷新，再回来重开 Talk 试一遍，我那次就是这么拿到 `done` 结果的。

### 已经能操作手机，底下却多了一行红字

如果你和我一样把 Stardive 放进了 LiveContainer，点 Talk 后底部可能会出现一行带 `NSSupportsLiveActivities` 的红字，先不用紧张，锁屏看看是不是只少了会话倒计时卡片。Stardive 本体声明了实时活动，LiveContainer 宿主包里缺少这项配置，才会在锁屏上显示不出来，实际上语音识别和点击都不受影响。想恢复锁屏展示得等腾出名额装独立版，我目前因为名额占满还没测试过独立版效果，如果要卸 LiveContainer 腾位置，记得先备份容器里的数据。

## 第六步，日常维护和重连时机

配对通了以后，日常用不用一直插着线？不用。只要 Runner 跑起来了，你可以直接关掉 Xcode、拔掉数据线，拿着手机在有网的地方正常用。

只有两种情况需要再连电脑。第一种是手机关机重启了，重启会停掉 Runner 并且卸掉开发者磁盘镜像，我那台 iPhone 17 就是因为中途重启掉了镜像挂载才一度连不上，后来插回 Mac 重新挂了一遍就恢复了。iCTRL 上游文档里其实还给过 StikDebug 或 iCTRL 管理 App 搭配 LocalDevVPN 的本地恢复路子，只是当时免费名额用完了没测过。第二种是七天到期了，免费个人签名过期后，需要用同一个开发团队和标识重新签名并覆盖安装两个组件。

## 附录 用 Mac 从源码编译安装

前面看懂了流程，想自己动手编译的话，下面几段命令对应 [Stardive 的 v0.1.0-beta.2 源码](https://github.com/DanielOu1208/stardive/tree/v0.1.0-beta.2)。准备好完整版 Xcode、Git 和 Homebrew，选一个没有同名 `stardive` 文件夹的目录，在同一个终端窗口里一段一段往下执行。

### 拉取源码并查看手机硬件编号

```bash
brew install xcodegen libusbmuxd
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer

git clone --branch v0.1.0-beta.2 --depth 1 \
  https://github.com/DanielOu1208/stardive.git
cd stardive

xcrun devicectl list devices \
  --filter "connectionProperties.transportType == 'wired'" \
  --hide-default-columns --columns Name UDID
```

从列表里找到目标手机，复制它的硬件 UDID，用来替换下一段引号里的中文。

### 编译并安装 Runner

```bash
export STARDIVE_DEVICE='替换为手机的硬件UDID'
make -C vendor/iCTRL ipa
xcrun devicectl device install app --device "$STARDIVE_DEVICE" \
  vendor/iCTRL/build/Build/Products/Debug-iphoneos/iCTRLUITests-Runner.app
```

如果提示找不到开发团队，回到 Xcode 的账户设置里确认 Apple ID 已登录并生成了 Apple Development 证书。跑完这一步手机上就会出现 Runner 图标，如果你打算把 Stardive 丢进 LiveContainer 运行，现在就已经可以回到上面第四步测试了。

### 想用普通话时，顺手改一行源码

公开版 `v0.1.0-beta.2` 的 `App/SpeechPipeline.swift` 里原本是下面这行代码，固定按美式英语识别。

```swift
private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
```

编译独立版主程序前，直接把 `"en-US"` 改成 `"zh-CN"`，装进手机就能用 iPhone 自带的 Apple Speech 听写普通话了。如果像我的定制版那样想在界面里同时保留中英文切换，再补一个语言选项并把选中的标识传给 `SFSpeechRecognizer` 就行。

### 需要独立版时再编译主程序

这段脚本会把 Runner 刚用上的团队和标识前缀抄进主程序配置里，只适合刚拉下来的干净项目。如果你已经改过 `Config/Local.xcconfig`，先保留原配置，跳过前面那条 `awk` 命令。

```bash
awk -F ' = ' '
  /^DEVELOPMENT_TEAM[[:space:]]*=/ { print }
  /^ICTRL_BUNDLE_PREFIX[[:space:]]*=/ { print "STARDIVE_BUNDLE_PREFIX = " $2 }
' vendor/iCTRL/Config/Local.xcconfig > Config/Local.xcconfig

xcodegen generate
xcodebuild -project Stardive.xcodeproj -scheme Stardive \
  -destination "id=$STARDIVE_DEVICE" -derivedDataPath build \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build

xcrun devicectl device install app --device "$STARDIVE_DEVICE" \
  build/Build/Products/Debug-iphoneos/Stardive.app
```

看到两个图标都装好，依然按老顺序操作，先点 Runner 等就绪通知，再开 Stardive。记得把两个应用的七天到期日分开看，重启找不回服务和证书过期打不开是两件事，处理方式不一样。

下一篇我们聊聊装好签名工具之后去哪找包，以及微信双开和 Spotify 歌曲全灰的实际排查，请看 [从 PancakeRestore、软件源到微信双开与 Spotify 排错](/ios/wechat-spotify/)。
