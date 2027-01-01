---
title: "iPhone 装 IPA 要去淘宝买证书吗？全能签、万能签和巨魔怎么选"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/iphone-ipa-signing.jpg"
images: ["/img/covers/iphone-ipa-signing.jpg"]
showHero: true
heroStyle: column
linkTitle: "第1篇 · 选签名工具"
invertPagination: true
url: /ios/iphone-ipa-signing/
date: 2026-12-30T20:00:00+08:00
description: "按机型和系统版本选择签名工具。学会用 SideKite 在 iPhone 上签名安装 IPA、从软件源下载应用，再用 LiveContainer 导入运行，检查七天续签。"
summary: "想在桌面上直接打开应用，用 SideKite 签名安装。名额不够时，把 IPA 存到「文件」，再从 LiveContainer 导入运行。"
categories: ["iOS"]
tags: ["iPhone", "IPA", "SideKite", "LiveContainer"]
---

从网上下载了一个 `.ipa` 文件，点开它，iPhone 只问你要存到哪里。上网一搜，有人让你去淘宝买证书装全能签，也有人说自己用巨魔装了好几年，一分钱没花。

把这些名字放到一起容易晕，其实它们都在解决同一件事。苹果规定，装进 iPhone 的应用必须带系统认可的签名，否则连安装都过不去。手头没越狱时，通常有三种办法应对，花钱买别人签好的证书，用免费苹果账号每周重签一次，或者靠老系统漏洞绕开检查。

决定你能走哪条路的，是手里的机器。打开 **设置 → 通用 → 关于本机**，记下机型名称和 iOS 版本，这两行字比记住十几个软件名管用得多。

拿我这次折腾的 iPhone 17 来说，系统是 iOS 27.2.1。网上常说的蓝巨魔、白巨魔和多巴胺，这台机器全都用不上。我主要考虑了两种办法。

- **有适用于这台手机的证书和描述文件**，可以用全能签、万能签或 SideKite 在手机上签名安装。
- **想用免费 Apple ID**，可以先借电脑装好 SideKite，以后在手机上签名和续签。iOS 27 上已有 SideKite 的读者也可以直接[在手机上配对](#sidekite-phone)。

手里已经有 IPA 和配好对的 SideKite，可以直接看[怎么装到桌面](#sidekite-install)或[怎么装进 LiveContainer](#livecontainer-install)。还没下载 IPA，可以先看[怎么在 SideKite 里加软件源](#sidekite-source)。

## 全能签和万能签，买一个就能装吗？

拿到一个 `.ipa` 安装包，就像拿到一份还没盖章的通行证，手机不知道是谁打包的、这台设备能不能跑，签名工具做的就是盖章这一步。

**全能签（ESign）**、**轻松签**和 **万能签** 都是装在手机上的签名工具。把证书导进去，再把下载好的 IPA 丢进工具里签一遍，点安装，应用就会出现在桌面上。

很多新手在淘宝搜全能签或万能签时，最容易踩的坑是把工具和证书混成一件事。工具本身只是个空壳，软件能不能装进手机、能用多久不失效，全看卖家给你的那份苹果签名证书。有的店卖打包好的证书加工具，有的干脆只收一次钱帮你远程代装，下次自己下新 IPA 就没法签了。

下单前，我会先把下面几个问题问清楚。

| 要问卖家的话 | 为什么要问 |
| --- | --- |
| 能把证书和描述文件发给我吗？ | 如果只提供代装，不给原始文件，以后每次换软件都得再找他。 |
| 我这台 iPhone 能用吗，换手机怎么办？ | 个人证书绑定的描述文件通常只认登记过的设备，换了新机一般用不了。 |
| 有效期到哪天，中途掉了怎么补？ | 证书可能被苹果提前撤销。常说的掉签，表现就是前一天还好好的应用突然打不开。 |
| 激活码发了还能退吗？ | 很多店铺明确写了发货或使用后不支持退款，未激活前能否退款也要提前看清。 |

### 实际买回来之后怎么装？

如果买到独立文件，卖家通常会发来 **`.p12` 证书文件**、**证书密码** 和 **`.mobileprovision` 描述文件**。现在淘宝上更常见的是自助发卡流程，拿我这次自己买到的证书来说，卖家发来一串激活码、一个专用网页和一套图文教程，实际操作分成拿证和签名两步。

1. **先用苹果自带的 Safari 浏览器打开卖家链接**，按提示允许安装配置描述文件，填好激活码完成设备绑定，再去 **设置 → 隐私与安全性** 滑到最下面打开 **开发者模式**。很多新手装完工具打不开，往往就是漏了最下面这个开关。
2. **下载签名工具并导入证书**。像我这次打开的教程页里，除了全能签，下面还列着轻松签和万能签，顺序上得先装好全能签，再点下面两个工具的下载入口。装好工具后别忘了在页面里单独点下载证书，导入全能签时输入卖家提供的证书密码。如果全能签弹出提示说需要先获取设备 UDID，照着教程补完这一步就能签自己的 IPA 了。

整个过程里只需要输入那份 `.p12` 证书的密码，注意看清店铺的客服在线时间（比如早 8 点到晚 24 点）以及激活后不退的规则，付款后先确认好自己系统的需求再动手输激活码。不管卖家怎么说，别把 Apple ID 密码和短信验证码交出去，也不要为了装一个软件去同意陌生机构远程管理你的手机。

## 蓝巨魔、白巨魔和多巴胺，差在哪儿？

聊到免费装 IPA，网上出镜率最高的是两个巨魔和多巴胺。名字看着像一家人，其实一个管安装，一个管越狱，手机重启一次就能看出差别。

**蓝巨魔（TrollStore）** 装在未越狱的旧系统上，靠的是 iOS 校验应用签名时的旧漏洞（CVE-2023-41991）。通过它装好的 IPA 不用每七天续签，重启手机也能照常打开。正因为吃系统漏洞，它对版本卡得很死。

网上说蓝巨魔支持到 iOS 17.0，这句话特别容易让人踩空。比如 16.6.1 和 17.0 都在列表里，夹在中间的 **16.7 正式版却不支持**，只有版本号为 `20H18` 的 16.7 候选版 RC 能装，到了 17.0.1 漏洞就被彻底堵上了。旧手机动工前，最好先核对 [TrollStore 兼容表](https://ios.cfw.guide/installing-trollstore/)。

**多巴胺（Dopamine）** 是越狱工具，采用 rootless 半越狱。想用 Sileo 或 Zebra 装越狱插件，才会需要它。手机关机重启后，越狱状态会退掉，得再点开多巴胺激活一次。有人先用蓝巨魔装上多巴胺，这样多巴胺本身就不用每周续签了。

它的支持范围不仅看系统，还看芯片。按 [Dopamine 项目页](https://ellekit.space/dopamine/)的说明，A14 到 A17 系列以及 M1、M2 设备支持 iOS 或 iPadOS 15.0 到 17.3.1；A8 到 A13 老设备能覆盖 15.0 到 18.7.1，另外还有 26.0 和 26.0.1。至于具体某台机器能刷到哪个版本，还得结合机型本身来看。

**白巨魔（TrollStore Lite）** 名字带巨魔，用法却和蓝巨魔反着来。它不靠那个签名漏洞，而是专门跑在已经越狱的机器上，当个越狱状态下的 IPA 安装器。[白巨魔的发布说明](https://havoc.app/package/trollstorelite)写得很清楚，靠它装好的应用，一旦手机重启回到未越狱状态，通常打不开，必须先重新激活越狱。所以发现蓝巨魔装不上时，换白巨魔解决不了问题，关键还是得看机器能不能先越狱。

顺带提一句经常和它们一起被搜到的 **[GestaltX](https://github.com/huamidev/GestaltX)**。它本身是个普通 App，用来改 MobileGestalt 系统配置，比如有人想在不支持的机型上调出灵动岛或常亮显示开关。它对系统版本卡得更严，按我买证书时卖家给的提醒，目前只能在 **iOS 27.0 到 27.3 beta 1** 之间使用，升到 **27.3 beta 2 及以上**就用不了了。如果冲着它去买证书，务必先对一遍系统版本号再决定要不要用激活码，没激活之前通常还能直接退款，动手改开关前也别忘了备份。

## 不买证书，用 SideKite 和 LiveContainer 怎么装？

想从主屏幕点图标打开应用，就用 SideKite 给它签名安装。要试好几个应用，又怕名额不够，可以先装一个 LiveContainer，把兼容的 IPA 导进去，以后从容器的列表里打开。

按 [Apple 的个人团队说明](https://developer.apple.com/help/account/basics/about-your-developer-account)，一台设备同时最多装三个免费开发签名的应用，描述文件有效期为七天。SideKite 和独立版 LiveContainer 各占一个名额，容器里的应用由 LiveContainer 加载，不再逐个占用系统安装名额。App Store 下载的应用也不占这三个位置。

### 先让 SideKite 在手机上跑起来 {#sidekite-setup}

**手机上已经能打开 SideKite，就跳过首次安装。** 没装过的读者，先看自己手里有什么。

- **只有免费 Apple ID**。从 [SideKite 下载页](https://sidekite.zhosix.com/download/)获取官方 IPA，先给这台 iPhone 签名。如果用官网的「Apple ID 签」，要核对目标设备的 UDID 和个人团队，签完选「下载已签名 IPA」。这是第三方服务，使用前先评估账号风险。在 Mac 或 Windows 上打开 [SideKite Pair](https://sidekite.zhosix.com/pair/)，用 USB 连上解锁的 iPhone，点「信任」。在 Pair 里点 **安装已签名 IPA**，选签好的文件和目标设备，等它核验安装结果。Pair 会保留原有签名，直接选未签名的原包会卡在这里。
- **已有可在这台 iPhone 上直接安装的签名方式**。可以用手机里已有的签名工具签好官方 IPA 并安装。如果用 [SideKite 官网安装页](https://sidekite.zhosix.com/install/)，只有签名支持在线安装时，才能在 Safari 里点 **安装到此设备**。网页只提供下载时，拿到的仍是文件。把含私钥的证书交给在线服务前，先确认你信任它。

用开发签名安装后，按系统提示到 **设置 → 隐私与安全性 → 开发者模式** 开启并重启确认。若提示「未受信任的开发者」，到 **设置 → 通用 → VPN 与设备管理** 核对并信任自己的开发者账号。打开 SideKite，进入 **管理 → Apple ID 与续签 → 添加 Apple ID**，登录准备用来签名的账号。

### iOS 27 上直接用手机配对 {#sidekite-phone}

[SideKite 2.1.7](https://github.com/zhosix/sidekite/releases/tag/v2.1.7) 加入了本机自我配对功能。已经配好对、能正常安装应用的读者可以直接跳到[签名安装](#sidekite-install)。

1. 让 iPhone 连上 Wi-Fi，保持解锁，允许 SideKite 访问本地网络。在 SideKite 的 **设置 → 高级设备管理** 里找到 **本地回环配对**，选 **本机自我配对 → 开始配对**。
2. 切到系统 **设置 → 隐私与安全性 → 开发者模式**，选 **与 SideKite 配对**。输入实时活动里显示的配对码。没看到码就切回 SideKite 看一眼，再回设置输入。
3. 看到 **已配对并保存** 后，连接本地回环 VPN，让 SideKite 能和本机的安装服务通信。用 Apple ID 签名安装的 SideKite 如果用不了内置回环，可以从 App Store 安装 [LocalDevVPN](https://apps.apple.com/app/localdevvpn/id6755608044)，打开并连接，再回 SideKite。

### 用电脑配对，或解决「请检查回环」的提示

我这次用的是 iOS 27.2.1、SideKite 2.3.1 和 Mac 上的 SideKite Pair 1.0.7。第一次用 Xcode 给 SideKite 签了名，安装 LiveContainer 时却一直报「连接设备失败，请检查回环」。问题出在我重签时改了应用标识符，Pair 没找到匹配的 SideKite，配对文件没传进去。

1. 连上数据线，让手机上的 SideKite 留在前台。在电脑端 Pair 的 **设备配对** 里选这台 iPhone，生成包含「免 VPN 直连」的配对文件，等它自动导入。看到导入成功就可以装软件了。
2. 如果和我一样遇到「未安装精确匹配的 SideKite」，点 **保存本地备份 → 继续保存**，把 `SideKite-Pairing.plist` 隔空投送到自己的 iPhone，存到「文件」。
3. 回到 **SideKite → 设置 → 高级设备管理 → 免 VPN 直连配对**，导入这个文件。装应用时如果让你选连接方式，选 **免 VPN 直连**。这种配对和上面的本地回环配对选一种就行。

### 用 SideKite 从软件源下载 IPA {#sidekite-source}

在 Safari 里已经下载好 IPA 的，可以跳过这一节。要从软件源下载，我用易安源举个例子。

1. 打开 **SideKite → 应用**，在顶栏切到 **软件源**，点右上角 **＋**，粘贴 `https://ios.iosr.cn/appstore` 并确认。
2. 进入刚添加的源，搜索应用，核对名称和版本，点右边的下载按钮。如果只想下载 IPA，按钮却显示「安装」，先到 **设置 → 高级安装** 关掉「开启高级安装」，再回来下载。
3. 打开底部 **文件 → 下载**，找到刚才的 IPA。想装到桌面，点文件旁的 **签名**。想放进容器，长按文件，选 **分享 → 存储到“文件”**，记住保存位置，接着去 [LiveContainer 导入](#livecontainer-install)。

我也试过把易安源直接加到 LiveContainer，能添加，列表却是空的。当时这份目录里的条目缺少 LiveContainer 读取的 `bundleIdentifier` 字段。碰到同样的情况，用 SideKite 下载，再从「文件」导入就行。能下载只说明链接可用，涉及支付和重要账号的应用尽量走官方渠道。

### 用 SideKite 把 IPA 装到桌面 {#sidekite-install}

下面以 `LiveContainer.ipa` 为例。只想独立装一个普通应用，就把这一步选的文件换成它自己的 IPA，打开成功后直接看[怎么续签](#renew)。

1. 从 [LiveContainer 发布页](https://github.com/LiveContainer/LiveContainer/releases)的 **Assets** 下载独立版 `LiveContainer.ipa`，存到 iPhone 的「文件」。同页的 `LiveContainer+SideStore.ipa` 是另一种打包方式。
2. 打开 **SideKite → 文件 → ＋ → 导入文件**，选刚下载的 IPA。已经在 SideKite 下载列表里的文件可以直接用。
3. 点 IPA 右侧的 **签名**，或长按文件选 **签名**。在 **证书与 Apple ID** 里选自己的账号和团队，保留描述文件。用免费账号时把安装模式选为 **iDevice**，点 **签名并安装**。
4. 等安装完成，回到主屏幕或 App 资源库，点开 LiveContainer。只看到「签名完成」却找不到图标时，回 SideKite 的 **文件 → 已签名**，找到刚生成的包，点 **安装**。

如果提示名额不足，先看清是「设备安装名额」还是「App ID」。前者要腾出一个已安装应用的位置，后者还会受扩展注册数量影响。删掉「文件」里的 IPA 对这两个名额都没用。具体区别见 [SideKite 常见问题](https://sidekite.zhosix.com/faq/)。

### 用 LiveContainer 导入并打开应用 {#livecontainer-install}

第一次用 LiveContainer，先[把它装到桌面](#sidekite-install)，再按下面的前两步配置签名。已经能从容器里打开应用的，直接从第 3 步开始。

1. 回到 **SideKite → 管理 → Apple ID 与续签**，找到给 LiveContainer 签名的账号和证书，点 **导出 P12**，设置导出密码，把包含私钥的 `.p12` 存到本机。只有证书、没有匹配私钥时，无法导出完整文件。
2. 打开 **LiveContainer → Settings → JIT-Less → Import Certificate**，从文件选中刚才的 `.p12`，输入导出密码。到 **JIT-Less Mode Diagnose** 里点 **Test JIT-Less Mode**。测试没通过就按[诊断说明](https://livecontainer.github.io/docs/faq/jit-less-mode-setup)检查证书、密码和签名团队。
3. 在 LiveContainer 的应用列表里点右上角 **＋ → 通过 IPA 文件安装**，选你想用的应用。用 Safari 下载的 IPA 通常在「下载项」里，用 [SideKite 软件源](#sidekite-source)下载的就去刚才存文件的位置找。这里不用再选 `LiveContainer.ipa`。
4. 等应用名称出现在列表里，点它启动。提示重新打开时，退出再打开 LiveContainer。以后也从这个列表进，主屏幕默认只多出 LiveContainer 的图标。

[LiveContainer 的独立版教程](https://livecontainer.github.io/docs/installation/standalone)用的是 AltStore 或 SideStore。这里用的是 SideKite 导出的证书，所以选从文件导入。配对用的 `.plist` 留给 SideKite，签名用的 `.p12` 才交给容器，两份文件都别外传。

### 七天到期前，怎么检查续签？ {#renew}

打开 **SideKite → 管理 → Apple ID 与续签 → 续签应用**。直接装在主屏幕上的应用，逐个看名称旁的到期日。装在容器里的应用，只需查 LiveContainer 的到期日。别漏了 SideKite 自己。用 Xcode 安装的应用如果没列在这里，还得回到 Xcode 续签。

想让手机自动处理，在 SideKite 设置里开启「后台任务」和「后台签名」，回到 **管理 → Apple ID 与续签**，点 **添加续签快捷指令**。先手动运行一次，查看「最近一次续签」里每个应用的结果。

再打开系统 **快捷指令 → 自动化 → ＋ → 特定时间**，挑一个每天通常联网的时段，选「每天」和「立即运行」，指定刚才的续签指令。后台调度由 iOS 决定，我还没验证过连续多个周期的自动续签。**快满七天时，记得检查到期日有没有往后延。**

下一篇《[如何安装 Stardive，操作 iOS 桌面自动化](/ios/stardive/)》会讲到为什么主程序能放进容器，Runner 却要单独装。只想找安装包的读者，可以接着看[微信双开与 Spotify 歌曲变灰](/ios/wechat-spotify/)。
