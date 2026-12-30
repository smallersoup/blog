---
title: "把 8 个 AI 终端塞进 Mira，终于不用半夜盯屏幕了"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/mira-intro.jpg"
images: ["/img/covers/mira-intro.jpg"]
showHero: true
heroStyle: column
url: /aigc/mira-multi-agent-workspace/
aliases:
  - /posts/mira-multi-agent-workspace/
description: "一边跑 Claude Code 改后端，一边让 Codex 写单测，顺手在手机上接着给它们派活，实测 Mira 多智能体工作台。"
date: 2026-12-20T01:50:00+08:00
lastmod: 2026-12-20T01:50:00+08:00
draft: false
tags:
  - AI
  - Agent
  - Mira
  - Claude Code
  - Codex
categories:
  - AI 工具
summary: "记录用 Mira 并行运行 Claude Code 和 Codex，以及从手机续接任务的一周体验。"
---

## 多终端协作遇到的问题

事情是这样的。

前几天凌晨 1 点，我盯着 MacBook Pro 的屏幕，突然有点恍惚。

桌面上叠了整整 7 个 iTerm2 窗口。左边那个在跑 Claude Code 2.1.337，中间两个开着 Codex 0.179，右下角还缩着一个 DeepSeek Harness 和 OpenCode。最离谱的是，我刚在其中一个窗口里让 Claude 改完路由，转头忘了另一个窗口里的 Codex 也在动同一个目录，敲了个 `git status`，好家伙，冲突得妈都不认识。

更让人崩溃的是另一件事。

我刚把一个耗时 20 分钟的重构任务丢给终端，起身去倒杯水或者下楼拿个外卖，手机上啥也看不见。它到底是在等我点确认，还是已经报错卡死了，还是早就跑完了在空转？不知道。只能跑回电脑前盯着那行闪烁的光标干瞪眼。

相信我，只要你最近半年在重度用 AI 写代码或者折腾 Agent，这种分裂感你一定体会过。

![多终端窗口混战与单工作台收拢对比](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/01-terminal-chaos-vs-mira.png)

![Mira 桌面端工作台真实界面：左侧七个页面与并行会话](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/01-desktop-workbench-session.png)

## Mira 如何接入本地智能体

后来我翻到一个叫 **Mira** 的东西。

很多老玩家可能听过它之前的名字，叫 Mirasim。就在 2026 年 12 月 2 日，它正式更名升级成 Mira，启用了 `mira.pro` 这个域名，顺手还在 Product Hunt 上拿了个日榜第一。

我一开始其实没抱太大期望。

说实话，现在市面上的 AI 编程套壳工具实在太多了，动不动就号称自己重构了工作流，结果点进去一看，要么强制你换掉顺手的 CLI，要么把你的代码全拖上云端，要么就是换个皮卖更贵的模型额度。

但我在自己这台 Mac 上跑了一周 `mirasim 0.0.899` 之后，态度彻底变了。

它压根不自己造 Agent。

你电脑里原本装的 Claude Code、Codex、Kimi Code、DeepSeek Harness（应用里叫 DSH）、Antigravity、OpenCode、Pi，甚至包括腾讯的 **CodeBuddy Code**、阿里的 **Qoder CN**、xAI 的 **Grok Build**，它一个都不替换，直接把它们原封不动（包括走 ACP 协议的代理）收进一个桌面工作台里。

至于不少朋友顺手还会问的 Cursor，这里也坦诚说一句，Cursor 本身是独立 IDE，Mira 并不直接运行 Cursor 也不导入它的历史会话，它更适合把你电脑里那些各管各的终端 CLI 智能体统一收拢起来。

而且在自己电脑上用完全免费，所有会话和项目都以纯文件躺在你的硬盘上。

我当时就有点兴奋了，想看看它到底能把「多智能体协作」玩出什么花来。

> 一边跑 Claude Code 改后端，一边让 Codex 写单测，顺手在手机上接着给它们派活，这才是 Agent Workspace 该有的样子。

## 导入智能体与模型配置

刚装好打开的时候，有个小细节挺戳我的。

以前换个新工具，光把各种 API Key、模型供应商重新填一遍就能折腾掉半小时。Mira 在「开始使用」那一步直接扫出了我本机已经登录的 Claude Code、Codex、OpenCode，甚至连我在 CC Switch 里配好的模型配置都能一键导入。

点一下，全接上了。

我在终端里敲了一行 `mirasim ui-cli --port 4970 agents`，它把这台电脑上装好的 Agent CLI（从 Claude Code、Codex 到通过 ACP 接入的 CodeBuddy Code、Qoder CN、Grok Build）和各自的能力矩阵全列了出来，哪个支持中途引导（steer），哪个支持对话分叉（fork），哪个支持代码回退（rewind），清清楚楚。

这时候我才明白它和传统 IDE、甚至和 Orca、T3 Code 这类并行工具的区别在哪。

IDE 是「人写代码，AI 在旁边补全」。Orca 和 T3 Code 往前走了一步，变成了「一个人开几个窗口并行跑代码」。而 Mira 想做的，官方叫 Agent Workspace，坦率的讲，就是把「写代码」这件事拆成了一个小型数字工作室的协作流。

![从 IDE 到 ADE 再到 Agent Workspace 的演进](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/02-ide-ade-agent-workspace.png)

## 用 Git worktree 并行开发

我们先从最基础的看起，它是怎么解决「多个 Agent 互相踩踏」这个老大难问题的？

在 Mira 里，你在输入框下面点一下工作区旁边的 `worktree` 勾选框，每个会话都会自动拉出一个独立的 Git worktree 和分支。左边窗格让 Claude Code 改接口，右边窗格让 Codex 补单测，中间再开一个 Antigravity 跑前端样式，三个人各自在自己的检出目录里干活，互不干扰。

干完了怎么办？去左边栏的「工作区」页看 diff，满意了就合并，不满意直接删分支走人。

而且它把「人打断 AI」这件事做得非常顺手。

以前用终端跑 CLI，AI 正在哗哗输出的时候，你突然发现它理解偏了，或者想临时补一句「别忘了兼容旧版参数」，很多时候你只能按 Ctrl+C 硬生生打断，然后重新解释一遍上下文。

在 Mira 的对话流里，Agent 正在干活的时候你直接发下一条消息，系统支持 排队发送，甚至对 Claude Code、Codex、Antigravity 这几个支持 `steer` 的智能体，你的新指令会直接并入当前这一轮，让它边跑边调方向。

更狠的是 **分叉** 和 **回退**。

聊到第 8 轮觉得方向不对，不用重开会话，直接在第 4 轮的回复旁边点「从这里开新会话」，它会拖着前 4 轮的完整上下文另起一条平行宇宙。两条线对比着跑，留一个最满意的，另一个随手删掉。

这感觉就跟玩单机游戏随时能 S/L 存档一样，试错成本一下降到了零。

如果只是多开窗口和 worktree，那顶多算是个好用的前端壳子。

真正让我觉得「这玩意有点东西」的，是它的 模型与额度调度，还有那个看起来不起眼的 **Mira Bot**。

## 模型与额度管理

先说模型和额度这块，很多重度用户最头疼的就是账号切换。

我自己的习惯是，写复杂架构喜欢用 `Claude Opus 5.5`，跑常规脚本想用 `DeepSeek V4.1` 或者 `Kimi K3.1` 省点钱，有时候还要切到 `Gemini 4 Hydrogen` 对照看结果。在 Mira 里，**每个会话都可以单独选智能体、模型和推理强度**。

![多模型调度与三种额度来源隔离机制](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/03-model-routing-credits.png)

![Mira 桌面端模型与额度来源选择面板实拍](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/02-desktop-model-picker.png)

左边窗格用 Claude Code 挂着 Anthropic 个人订阅，右边窗格用 DSH 挂着你自己的 DeepSeek API Key，旁边再开一个 OpenCode 走本地 Ollama 跑的 `qwen3`。

而且它在计费边界上划得非常死，个人订阅账号、API Key、Mira 平台额度，三者之间绝对不静默回落。

什么意思呢？你选了用自己的 Claude 订阅跑这一轮，就算额度撞上限了，它也会直接报错停下来等你切账号，绝对不会偷偷摸摸去扣你的平台余额，反过来也一样。对每天盯着账单的开发者来说，这种透明感太重要了。

更贴心的是，如果你手头有好几个 Claude Code 或者 Codex 账号，在设置里全绑上去之后，选「自动」模式，一个号 5 小时周期用完了，Mira 会自动帮你换下一个号接着干，不用你手动改环境变量切 `CLAUDE_CONFIG_DIR`。

不过，上面这些还只是「自己动手指挥」。

## 用 Mira Bot 分配任务

当你把页面切到左边栏最上面的「消息」，找到那个叫 Mira Bot 的家伙时，玩法才算真正升级。

![Mira Bot 派活与多助手协作流程](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/04-mira-bot-workflow.png)

![Mira Bot 私信派活与右侧助手事项面板实拍](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/03-desktop-mirabot-dm.png)

我拿它做过一次小实验。

我在「成员」里的「助手市场」挑了一套「一人公司」助手团，里面配好了负责写产品的、负责回用户的、负责写内容的，还有个管记账的，每个助手背后其实就是不同的 Agent 和模型组合。

然后我打开 Mira Bot 的私信，甩过去一句话，让它一边去查某个仓库里昨天的改动汇总，一边帮我把文档里的结构问题修掉，顺便再跑一遍测试。

Mira Bot 自己不亲自写代码。它的角色就像个靠谱的项目经理，把你这句话拆开，分别派给对应职责的助手。每个助手接到活之后，在后台各自开一个真实存在的会话去跑，右边栏的「助手事项」里实时列着谁在干活、谁干完了、谁卡在那里「在问你」。

最让我惊喜的是，这些助手的会话并不是黑盒。

如果某个助手干到一半让你觉得不放心，点一下它标题后面的小标签，就能直接钻进它底下的原始会话窗口，像平时那样看它每一步工具调用，甚至直接插嘴接管、给它换个模型接着跑。

聊天负责派活和收结果，会话负责精细控制，事项负责跟踪记录。这套交互逻辑顺滑得完全不像第一版产品。

接下来要说的两个能力，直接把我从「坐在电脑前等 AI」的焦虑里捞了出来。

## 通过手机和浏览器续接

第一个是 **手机端与浏览器远程续接**。

在桌面端左上角的空间菜单里，有一个开关叫「设为协作空间」，点一下，完全免费。官方反复强调了一点，开启后不会把你的代码和文件上传到云端，所有数据依然留在你自己的电脑硬盘上，它只是拉起了一条加密的中继隧道。

![加密隧道连接电脑与手机端](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/05-mobile-remote-control.png)

![Mira 手机端 iOS App 真实界面：随时查看会话、审批授权与接着派活](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/06-mobile-app-showcase.png)

这意味着啥？

意味着你不用自己折腾内网穿透，也不用开路由器端口，甚至手机和电脑不用连同一个 Wi-Fi。掏出 iPhone（App Store 已经上架了）或者安卓手机，登录同一个账号，列表里就会出现你那台电脑。

前天晚上我下楼拿快递，手机上突然弹了个通知，告诉我刚才跑的构建任务卡在了一个权限确认上。我在电梯里直接点开通知，看了一眼上下文，点了个允许，顺手又在手机上发了句「跑通之后把变更总结发我」，等我回到家坐下，报告已经躺在桌上了。

而且为了防止电脑合盖或者休眠导致断联，Mira 设置里默认开了保持电脑唤醒，屏幕可以熄灭省电，但系统后台一直在跑。对于经常需要跑长任务的人来说，这功能简直是救命稻草。

## 浏览器操作与社媒数据

第二个让我直呼离谱的，是它的 Computer Use 和 免 Key 社媒实时数据。

做过前端或者搞过自动化测试的同学都知道，让 AI 写完网页不算完，最烦的是它自信满满告诉你「已经修好了」，结果你打开浏览器一看，按钮压根点不动，控制台全是报错。

Mira 内置的插件里把 Computer Use 做成了三种连接方式，内嵌浏览器、独立 Chrome 实例、以及装在你日常 Chrome 上的浏览器扩展。

![Computer Use 三种浏览器模式与权限隔离](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/06-computer-use-modes.png)

![Mira 桌面端 Computer Use 插件设置实拍](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/04-desktop-computer-use.png)

我最常用的是浏览器扩展模式。

说实话，我以前一直不敢把主力浏览器交给 AI 动，生怕它顺手把我登录着的后台全点乱了。Mira 的扩展做了一个非常克制的「Mira 标签组」隔离，默认情况下，Agent 只能看见它自己新开的标签页，以及你手动点击工具栏图标「交给它」的标签页。

你还可以直接在扩展面板里划红线，比如把银行网站或者公司内网域名加进黑名单，只要标签页跳转过去，Agent 立刻强制放手。右下角还有个「暂停 Agent」按钮，一旦觉得苗头不对，一秒急停。

至于那个「社媒数据」内置插件，我只能说太懂做产品和做内容的人了。

以前想让 Agent 帮我调研个竞品流量、查查小红书或者 X 上的真实讨论，光去各个平台申请 API Key、配爬虫、处理反爬就能把人劝退。在 Mira 的内置工具里，它直接打通了 **35 个平台、128 个接口**，包括 Similarweb 流量、Google 搜索趋势、Amazon、App Store、GitHub，还有小红书、抖音、YouTube、X 这些平台。

不需要自己配任何 Key，在会话里直接问一句就行，查到了按次扣平台额度，没查到不扣钱。

## 实测中的限制

夸了这么多，有些话我也得摊开讲清楚，不能光挑好听的说。

我在实际用了这一周之后，也确实踩到几个坑，或者说它目前还没法完美解决的地方。

第一，也是最关键的一条，官方文档里写得很明白，协作空间目前暂不对中国大陆和澳门地区开放。如果你主要用的是国内网络环境，涉及云空间和跨端协作的功能可能会受限，不过纯本机免费工作台、接你自己的 Claude、Codex、DeepSeek 或者本地 Ollama 这些是完全不受影响的。

第二，本机同时开三四个 worktree 并行跑任务的时候，爽是真的爽，但对你电脑的内存和风扇也是真考验。尤其是每个会话底下再挂几个 MCP 服务、起个本地预览服务，16G 内存的机器很容易直接喘起来，建议至少 32G 起步，或者学会定期用「归档」清理不用的会话和 worktree。

第三，不同 Agent 的底层能力并不对齐。比如前面提到的对话分叉（fork）和中途引导（steer），Claude Code、Codex、Antigravity 支持得很好，但像部分通过 ACP 接入的轻量 CLI，目前还不支持分叉或者只能等当前轮跑完再排队。Mira 会在界面上直接提示你，但刚上手时还是会有点割裂感。

第四，11 月起客户端默认切换成了新版「七页面」界面（消息、会话、事项、文件、工作区、成员、自动化），如果你是以前就用惯了多窗格平铺的老用户，一开始可能会到处找按钮。好在右下角「外观」里还能切回经典界面，算是个贴心的缓冲。

## 使用感受

写到这儿，我突然想起这几年用编程工具的变化。

最早大家都在卷代码补全的速度，后来开始卷谁能一次性生成整个项目的文件树，再往后，各种终端里的 Agent CLI 冒了出来，每个人电脑里都装了一堆。

但工具越强，人的注意力反而越碎。我们从「自己写每一行代码」，变成了「同时当五六个实习生的监工」，结果每天光在十几个黑框框之间切来切去、复制粘贴上下文、手动建分支，就已经筋疲力尽了。

Mira 打动我的地方，在于它没有再造第 12 个聪明的大模型，而是退后一步，把「人怎么同时和十几个智能体体面地一起干活」这件事，认真做成了一个像样的工作台。

你的代码还在你硬盘里，你的账号还是你自己的账号，只是从今天起，你不用再半夜爬起来盯着终端发呆了。

如果你电脑里也躺着一堆吃灰的或者打架的 CLI 工具，不妨去 [Mira 官网](https://mirasim.ai/r/a-2qdkeyqf) 下一个装上试试看（走链接注册或填邀请码 `2QDKEYQF` 还能顺手领新人额度）。很多时候，换个顺手的工作台，整个人的创造欲真的会一下子回来。

这篇就先聊到这儿，欢迎在评论区聊聊你平时是怎么同时跑多个 Agent 的。如果觉得这篇实测对你有帮助，顺手点个赞和在看，关注「进击云原生」，我们下篇继续折腾好用的 AI 效率工具。
