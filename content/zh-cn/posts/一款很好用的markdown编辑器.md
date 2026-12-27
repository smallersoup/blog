---
title: 一款很好用的markdown编辑器
date: '2019-10-17 15:25:57'
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-a4194cff.jpg"
updated: '2019-10-17 15:25:57'
tags: [工具, typora]
permalink: /201910171525tools
summary: "介绍一款支持实时预览的 Markdown 编辑器，展示表格、公式、主题和导出功能。"
---
![](https://img.hacpai.com/bing/20190115.jpg?imageView2/1/w/960/h/540/interlace/1/q/100)


## Markdown 编辑器简介

Markdown 其实向来是文字爱好者和码农们的小众需求，市面上也涌现出了形形色色的 Markdown 编辑器，Mou、Typed、Ulysess、Macdown、简书、有道云等，这些比较流行的 Markdown 编辑器，都基本采用了「写字」和「预览」相分离的策略。

Typora的设计理念就是极致简洁，它将「写字」和「预览」这两件事情合并了，输入的地方，也是输出的地方，即所见即所得。

## 实时预览

想先看看标题、列表和代码块的显示效果，可以把一段笔记粘贴到[在线 Markdown 预览](/tools/markdown/)里。

所有的行内元素（如加粗、斜体）都会根据当前是否在编辑态而智能地在编辑态和预览态切换，而区块级元素（如标题、列表）则会在按下 Enter 后即时渲染，不能再次编辑。

![编辑预览合一](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/4faedb97bb889ae8690874d5f1f26026.png)

## 表格、代码和公式

之所以把这三个放一块是因为他们都是区块元素，而且它们都可以使用快捷键插入。

**表格：**

插入表格的快捷键在windows上是ctrl + T,效果如下：

![表格](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/77191f274bf143e276a72d9e13071757.png)

**代码：**

输入```按下回车，如图：

![代码](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/9c17c18dda74520db22a4ddde46fcb1d.png)

右下角可以输入代码的语言，可以根据不同的语言自动高亮显示，连 Swift 也不在例外。

**数学表达式：**

要启用这个功能，首先到Preference -> Editor中启用。

![数学表达式](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/907549300ef48dddcc384cf131e338cf.png)


然后使用$符号包裹Tex命令，例如：

$lim_{x \to \infty} \ exp(-x)=0$

将产生如下的数学表达式：

limx→∞ exp(−x)=0

![数学表达式](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/529b2fed1337e830ca7cfc3dbb9a90e6.png)



Typora支持Latex的公式编辑，公式编辑几乎和代码编辑的使用方法相同，同样分行内公式和行间公式，行内公式用两个$包裹起来，行间公式可以使用快捷键ctrl+shift+m插入：

![公式](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/8b3278f9fabab43bc268ad36ac9a4694.png)


单独调试公式时，可以把两个美元符号之间的内容粘贴到 [LaTeX 公式编辑器](/tools/latex/)中预览，再导出 SVG 或 PNG 插入文档。

## 插入图片

在传统的 Markdown 编辑器中，如果想要插入一张图片，默认的语法是这样的：

![文字会被md解析，只能截图](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/05d8eec4b9739a1f023bc585df4b46d0.png)


而在 Typora 中，只需要像把图片拖拽进去，就大功告成了。再也不用记住语法格式，再也不用输文件名，再也不用自己去找文件的路径地址，就是这么简单。

![插入图片](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/340317d5399591267e35f3494c7efe72.png)

## 自定义主题

下载完成后默认会带有几套主题：Github、newprint、Night、pixyll、whitey

![自定义主题](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/6fe13163604293ff8bb542000e808f16.png)

## 导出文档

Typora的导出选项提供了很多选项，PDF、html等等，

![导出格式分类](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/73cd9cf20ee4719f525bc28ee92a19c4.png)

如下为导出的PDF格式预览：

![导出预览](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/bd81f49c4eec50fc7103be1e31d2f068.png)

--------------------------------------------

**该软件的 windows和mac版的 可以关注文末公众号后在后台回复【1】，加小助手微信索取。**

---------------------------------
