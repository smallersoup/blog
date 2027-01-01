---
title: "如何安装 Stardive，操作 iOS 桌面自动化"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/stardive.jpg"
images: ["/img/covers/stardive.jpg"]
showHero: true
heroStyle: column
linkTitle: "第2篇 · 安装 Stardive"
invertPagination: true
url: /ios/stardive/
date: 2026-12-30T20:00:00+08:00
description: "在 iPhone 上用 SideKite 签名安装 Runner，用 LiveContainer 导入 Stardive，挂载开发者磁盘镜像并测试语音操作。另附 Mac 和 Xcode 安装方法。"
summary: "同一版的两个 IPA 该装到哪儿？用 SideKite 安装 Runner，在 LiveContainer 里启动 Stardive，用计算器测试 iOS 桌面自动化。"
categories: ["iOS"]
tags: ["iPhone", "IPA", "Stardive", "SideKite", "LiveContainer", "AI", "Xcode"]
---

我在 iPhone 11 上说了一句「打开计算器」，手机就从主屏幕切进了计算器。[Stardive](https://github.com/DanielOu1208/stardive) 的主程序把语音转成文字，调用模型决定下一步怎么做。Runner 负责读屏、点击、滑动和输入。

这两个组件各有一个 IPA。**Runner 要调用 iOS 的自动化测试服务，得单独安装。** 我用 Mac 编译装好 Runner 后，手机上的免费安装名额已经用完了，就把普通话定制版的主程序放进了 LiveContainer。

手机上已经有 SideKite 和 LiveContainer，可以[全程用手机安装](#phone)。想自己编译普通话版，直接看 [Mac 安装方法](#mac)。两种方法都需要 iOS 27 或更高版本、开发者模式，以及一个用于动作模型的 [OpenRouter API Key](https://openrouter.ai/settings/keys)。

## 方法一，全程用手机安装 {#phone}

**纯手机安装公开版的流程，我还没在真机上完整验证。** 作者也在发布页注明，分别重签的两个公开包还没一起做过真机测试。建议先确认 Runner 能发出就绪通知，再配语音。

能用 SideKite 装应用、用 LiveContainer 打开普通 IPA，就可以[下载两个安装包](#downloads)了。第一次用这两个工具，可以按[第一篇](/ios/iphone-ipa-signing/)里的顺序，先[安装 SideKite](/ios/iphone-ipa-signing/#sidekite-setup) 并[在手机上配对](/ios/iphone-ipa-signing/#sidekite-phone)，再[安装 LiveContainer](/ios/iphone-ipa-signing/#sidekite-install)。只有免费 Apple ID、手机上还没有签名工具时，首次安装 SideKite 可能要借一次电脑。

### 在手机上下载和核对两个 IPA {#downloads}

用 Safari 打开 [v0.1.0-beta.2 发布页](https://github.com/DanielOu1208/stardive/releases/tag/v0.1.0-beta.2)，展开 **Assets**，下载下面两个 IPA 和 `SHA256SUMS`，存到「文件」。升级时也要一起更新，旧 Runner 即使连得上，也用不到这个版本的输入修复。

| 安装包 | 在 iPhone 上怎么装 |
| --- | --- |
| `iCTRLUITests-Runner.ipa` | [用 SideKite 签名安装](#runner)，从主屏幕启动 |
| `Stardive.ipa` | [导入 LiveContainer](#guest)，从容器内启动 |

签名前，在手机浏览器打开[本站的文件校验工具](/tools/hash/)，选 **SHA-256 → 读取文件**，选中一个原始 IPA 后点 **运行**。把结果和 `SHA256SUMS` 里对应文件名旁的值核对一遍，再换另一个 IPA 重复操作。文件在浏览器本地计算，有一项不一致就先重新下载。

### 用 SideKite 单独安装 Runner {#runner}

先给 Runner 留一个独立安装名额。已经装好同一版本的 Runner，可以[直接挂载镜像](#ddi)。

1. 在 **SideKite → 文件 → ＋ → 导入文件** 里选 **`iCTRLUITests-Runner.ipa`**，点 **签名**。
2. 选自己的 Apple ID 和团队，保留测试组件，别勾选「签名后移除描述文件」。用 **iDevice** 模式点 **签名并安装**。
3. 确认主屏幕或 App 资源库里出现了 **iCTRLUITests-Runner**，先去[挂载镜像](#ddi)，再启动它。

Runner 里有一个 `PlugIns/iCTRLUITests.xctest`，签名工具得先签里面的测试组件，再签外层 App。漏签时，桌面也可能有图标，一点就退。[iCTRL 的签名说明](https://github.com/DanielOu1208/stardive/blob/v0.1.0-beta.2/vendor/iCTRL/README.md#step-1--sign--install)列出的免费签名工具是新版 SideStore。SideKite 对这个测试组件的处理我还没验证，接下来要看服务能不能启动。

### 在手机上挂载开发者磁盘镜像 {#ddi}

启动 Runner 前，手机得先挂载开发者磁盘镜像，英文简称 **DDI**。重启手机后要重新挂一次。

1. 保持 Wi-Fi 联网，连接本地回环 VPN。在 SideKite 的 **JIT** 页面找到 **设备准备 → 准备 JIT**。如果之前只配过「免 VPN 直连」，这里提示缺少回环配对时，先按第一篇补做[本机配对](/ios/iphone-ipa-signing/#sidekite-phone)。
2. 等待镜像下载和挂载，确认本次检查显示 **开发镜像已挂载**。到这里就可以退出这个页面，无需给 Runner 点「开启 JIT 并打开」。LiveContainer 的 JIT-Less 只管容器内应用的签名。
3. 回主屏幕打开 **iCTRLUITests-Runner**，按系统提示确认设备密码，允许通知和本地网络访问。屏幕可能黑一下就回到桌面。打开通知中心，找这次启动后新出现的 **iCTRL Server Ready**。看到它，就可以[导入主程序](#guest)了。

SideKite 里找不到镜像准备入口，或挂载失败时，[iCTRL 文档](https://github.com/DanielOu1208/stardive/blob/v0.1.0-beta.2/vendor/iCTRL/README.md#step-2--mount-the-ddi)还介绍了两种手机端办法，选手头已有的一种即可。

- **StikDebug** 已导入本机配对文件时，连上 LocalDevVPN 再打开 StikDebug，等它提示镜像已挂载。
- **iCTRL 管理 App** 里打开 **Settings → Runtime requirements → Mount without a Mac**，连接 LocalDevVPN，导入适用于本机的 RemotePairing 文件，下载镜像，点 **Mount Developer Disk Image**，等状态变成 **Mounted**。

这两个工具单独侧载也需要安装位置，首次配置还要准备相应的配对文件。没有空余名额或可用配对文件时，可以直接用[下面的 Mac 方法](#mac)挂载。别为了腾位置把存着数据的 LiveContainer 删了。

### 把 Stardive 主程序导入 LiveContainer {#guest}

收到 **iCTRL Server Ready** 后，打开 **LiveContainer → ＋ → 通过 IPA 文件安装**，这次选 **`Stardive.ipa`**。在列表里点 **Stardive**，看到 **Talk** 按钮就可以[测试语音控制](#test)了。

如果导入时提示 `JITLess mode is required`，先按第一篇[配置并测试 JIT-Less](/ios/iphone-ipa-signing/#livecontainer-install)，再重新选一次 `Stardive.ipa`。

## 方法二，用 Mac 安装 {#mac}

我用的是 Apple 芯片的 Mac、Xcode 27.3 和 iOS 27.2.1。手机上的 LiveContainer 已经能打开 Stardive 时，只需要用 Mac 处理镜像和 Runner。

1. 在 Mac 上打开完整版 Xcode，装好首次启动所需组件，在 **Settings → Apple Accounts** 登录自己的 Apple 账号。
2. 用 USB 线连上目标 iPhone，解锁并点「信任」。在 **设置 → 隐私与安全性 → 开发者模式** 里按提示开启、重启、确认。找不到开关时，先从 Xcode 发起设备配对。
3. 打开 **Xcode → Open Developer Tool → [Device Hub](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub)**，选中这台手机，等 Xcode 准备好设备并挂载镜像。只想恢复重启前能用的 Runner，现在就可以重新点它，查看就绪通知。
4. 还没装 Runner，或用手机签完一直闪退，按[附录里的命令](#附录-用-mac-从源码编译安装)从同一版源码编译并安装 Runner。主程序可以[放在 LiveContainer 里](#guest)，也可以继续编译独立版。

我有次同时连着两台 iPhone，Mac 上查到镜像已经挂好，手里的手机却一直连不上。后来一看，查的是旁边那台 iPhone 11。现在我会先核对 Device Hub 里的设备名，再去目标手机上启动 Runner，确认通知中心出现 **iCTRL Server Ready**。

## 用计算器测试桌面自动化 {#test}

先收起聊天记录、验证码和支付页面。Stardive 会把屏幕截图、屏幕文字和转写结果交给动作模型。只在自己的设备上测试，保留 **This device only**，全程看着手机。

1. 从 LiveContainer 打开 Stardive，独立安装的就点桌面图标。进入 **Settings → API Keys → OpenRouter**，填入自己的 [OpenRouter Key](https://openrouter.ai/settings/keys)，点 **Test Connection**，通过后点 **Save Key**。用 [BYOK](https://openrouter.ai/docs/guides/overview/auth/byok) 绑定了其他服务商的账号，这里仍填 OpenRouter 的 Key。
2. 在 **Actions** 里选支持看图的模型，第一次可以保留 **Automatic**。在 **Voice input** 里选 **Apple Speech**，Soniox 密钥可以留空。语音转写用苹果的服务，动作模型调用仍可能产生费用。
3. 点 **Talk**，允许麦克风和语音识别。第一次连接时，Runner 会发出 **Authorization Request** 通知。只批准你刚发起的请求，长按这条通知，选 **Allow**。
4. 等状态从 **Idle** 变成 **Listening**，按钮变成 **Stop**，上滑回主屏幕，再按下面对应的语言说话。看到计算器打开，回 Stardive 点 **Stop**。

| 用的是哪个版本 | 测试指令 |
| --- | --- |
| 公开版 v0.1.0-beta.2，Apple Speech 固定为美式英语 | **Open Calculator** |
| 自己改成中文编译的版本，或选了「Apple Speech（普通话）」的定制版 | **打开计算器** |

我在 iPhone 11 上说中文用的是定制版。公开版的 [SpeechPipeline.swift](https://github.com/DanielOu1208/stardive/blob/v0.1.0-beta.2/App/SpeechPipeline.swift) 指定了 `en-US`。把 iPhone 的系统语言改成中文，公开版里也不会多出普通话选项。想自己改，可以看[附录的语音设置](#mandarin)。

## 装好以后，卡在哪一步？ {#troubleshooting}

### Runner 退回桌面，没看到就绪通知

先到 **设置 → 通知 → iCTRLUITests-Runner** 检查通知权限，保持手机解锁，再确认[这次开机后镜像已经挂载](#ddi)。我试过用全能签重签 Runner，遇到过点开就退的情况。当时没拿到重签后的成品包，没法确认是哪一层出了问题。

如果别的 IPA 都能装，唯独 Runner 没有就绪通知，重点检查签名工具是否支持内嵌的 `.xctest`。已经装好新版 SideStore 且有可用名额时，可以按上游说明在 **My Apps → ＋** 选择同一版 Runner 安装。也可以改用 [Mac 编译 Runner](#附录-用-mac-从源码编译安装)。把 Runner 放进 LiveContainer 解决不了这个问题。

### 麦克风有反应，屏幕上却不出字

我那台 iPhone 11 报过 `Siri and Dictation are disabled`。打开 **设置 → 通用 → 键盘 → 启用听写**，结束当前会话，再点一次 Talk，才开始转出文字。用公开版时记得先试英文。

如果改用 Whisper 后看到 `HTTP 402`，检查 OpenRouter 的可用余额和密钥限额。换回 Apple Speech 可以省去语音转写的调用，动作模型仍需要可用额度。

### 文字出来了，手机却一动不动

有一次 Stardive 报 `Could not snapshot the accessibility tree`，没能读出屏幕内容。我点 **Stop**，重开 Runner，等就绪通知刷新再回去点 **Talk**，那次任务才返回 `done`。

### 能点开计算器，底下却有一行红字

我在 LiveContainer 里见过带 `NSSupportsLiveActivities` 的红字。那次容器没有声明实时活动，锁屏看不到会话卡片，语音和点击仍然可用。需要锁屏展示时，可以试试带小组件扩展的独立版，我还没验证它的锁屏效果。

### 重启后连不上，或用了几天突然打不开

- **重启之后，应用能打开但 Runner 没反应**。重启会卸载 DDI 并停掉 Runner。用[手机](#ddi)或 [Xcode](#mac) 重新挂载，再启动 Runner，等新的就绪通知。平时服务正常就可以拔掉数据线。
- **用了几天，点图标打不开**。按第一篇[检查签名到期日](/ios/iphone-ipa-signing/#renew)。主程序放在容器里时，查 LiveContainer 和单独安装的 Runner。用 Xcode 装的 Runner 如果没列在续签列表里，用原来的团队和应用标识重新编译、覆盖安装。

## 附录 用 Mac 从源码编译安装

下面的命令对应 [Stardive v0.1.0-beta.2 源码](https://github.com/DanielOu1208/stardive/tree/v0.1.0-beta.2)。先按 [Mac 安装步骤](#mac)让 Xcode 识别手机。准备好 Git 和 Homebrew，选一个没有同名 `stardive` 文件夹的目录，在同一个终端窗口里逐段执行。

### 拉取源码并查看手机硬件编号

```bash
brew install xcodegen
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

如果提示找不到开发团队，回到 Xcode 的账户设置里确认 Apple ID 已登录并生成了 Apple Development 证书。安装完成后，点开手机上的 Runner，允许通知和本地网络访问，等 **iCTRL Server Ready** 出现。准备使用公开版主程序的读者可以直接[导入 Stardive.ipa](#guest)，再做[语音测试](#test)。

### 想用普通话时，顺手改一行源码 {#mandarin}

公开版 `v0.1.0-beta.2` 的 `App/SpeechPipeline.swift` 里原本是下面这行代码，固定按美式英语识别。

```swift
private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
```

把这一行的 `"en-US"` 改成 `"zh-CN"`，保存后继续编译主程序。这样会把识别语言固定为普通话。我的定制版还另外做了中英文切换菜单，只改这一行不会增加菜单，也不会改变已经下载的 IPA。

### 需要独立版时再编译主程序

首次编译时，下面的命令会把 Runner 用的团队和标识前缀写进主程序配置。已有 `Config/Local.xcconfig` 时会保留原文件，先核对里面的团队和前缀。

```bash
if [ ! -e Config/Local.xcconfig ]; then
  awk '
    /^DEVELOPMENT_TEAM[[:space:]]*=/ { print }
    /^ICTRL_BUNDLE_PREFIX[[:space:]]*=/ {
      sub(/^ICTRL_BUNDLE_PREFIX/, "STARDIVE_BUNDLE_PREFIX")
      print
    }
  ' vendor/iCTRL/Config/Local.xcconfig > Config/Local.xcconfig
fi

xcodegen generate
xcodebuild -project Stardive.xcodeproj -scheme Stardive \
  -destination "id=$STARDIVE_DEVICE" -derivedDataPath build \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build

xcrun devicectl device install app --device "$STARDIVE_DEVICE" \
  build/Build/Products/Debug-iphoneos/Stardive.app
```

看到两个图标后，先点 Runner 等就绪通知，再打开 Stardive，[用计算器测试一次](#test)。

下一篇我们聊聊装好签名工具之后去哪找包，以及微信双开和 Spotify 歌曲全灰的实际排查，请看 [从 PancakeRestore、软件源到微信双开与 Spotify 排错](/ios/wechat-spotify/)。
