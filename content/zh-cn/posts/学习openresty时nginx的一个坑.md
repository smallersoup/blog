---
title: 学习openresty时，nginx的一个坑
date: '2019-10-18 13:34:48'
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-f81371ca.jpg"
updated: '2019-10-18 13:34:48'
tags: [openresty, nginx]
permalink: /201910181334nginx
summary: "记录 Windows 上启动 OpenResty 时找不到 nginx.pid 的问题，以及使用绝对路径启动的过程。"
---


## 启动时找不到 nginx.pid

nginx: [error] CreateFile() "./logs/nginx.pid" failed (2: The system cannot find the file specified)

博主在执行了nginx -s stop后，再次启动nginx时报错：
![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/8a2974c018ccd720a11f910f20729d34.png)


这个坑主要原因就是没有nginx.pid这个文件，./logs/下找不到nginx.pid文件，看了确实找不到。

看了网上很多方案是 需要建立nginx.pid文件，也就是要指定nginx.conf这个配置文件，然后博主很傻的这样执行了一把：
```
nginx -c  conf/nginx.conf
```

## 指定 Nginx 程序和配置文件

还是直接说正解吧 ：开启你的cmd（命令列） 然后你需要以你nginx.exe所在路径的绝对路径，比如博主的路径在 D:\Program Files\openresty-1.13.6.2-win64

那么命令列就需要这样写
"d:\Program Files\openresty-1.13.6.2-win64\nginx.exe" -c  "d:\Program Files\openresty-1.13.6.2-win64\conf\nginx.conf"

![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/0dbe6a5dd71f30893cee4b8dd7d56b82.png)

生成了nginx.pid文件：
![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/1e5f12d8993aebd51b7222c2c61959f6.png)

里面只有一个PID号：
![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/2106940106285f2c89c31fa53085899f.png)





---------
