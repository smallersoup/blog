---
title: k8s自定义资源类型代码自动生成
date: '2019-10-18 13:29:09'
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-a0e8671f.jpg"
updated: '2019-10-18 13:29:09'
tags: [kubernetes]
permalink: /201910181329k8s
summary: "使用 Kubernetes code-generator 为自定义资源生成客户端代码，记录依赖和脚本运行问题。"
---

## 运行代码生成脚本


用以下命令生成代码：
```sh
./generate-groups.sh all "github.com/openshift-evangelist/crd-code-generation/pkg/client" "github.com/openshift-evangelist/crd-code-generation/pkg/apis" "ingressgroup:v1"
```
### 生成依赖相关报错

生成代码报错：
```sh
Generating deepcopy funcs
F0910 19:18:35.552948   12153 main.go:82] Error: Failed making a parser: unable to add directory "github.com/openshift-evangelist/crd-code-generation/pkg/client": unable to import "github.com/asdfsx/getkubeconfig/pkg/apis/example/v1": cannot find package "github.com/openshift-evangelist/crd-code-generation/pkg/client" in any of:
        D:/Program Files/Go/go103/src/github.com/openshift-evangelist/crd-code-generation/pkg/client (from $GOROOT)
        D:/SoftwareAndProgram/program/Go/Development/src/github.com/openshift-evangelist/crd-code-generation/pkg/client (from $GOPATH)
```
这个报错曾在 `kubernetes/code-generator#55` 中讨论。仓库已停用 Issues，下图保留了当时的报错和提问者的回复。

![code-generator 第 55 号讨论中解析器创建失败的报错与回复](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/3e85f552280469d10d0c15bffe25a066.png)

可以参考这个文章：
https://medium.com/@trstringer/create-kubernetes-controllers-for-core-and-custom-resources-62fc35ad64a3

由于该链接国内访问比较困难，故转载到了这里：
[https://www.jianshu.com/p/dcfe6eac4152](https://www.jianshu.com/p/dcfe6eac4152)


### GOPATH 中的 apimachinery 依赖

```sh
Generating deepcopy funcs
F1104 02:57:44.419529      35 main.go:82] Error: Failed executing generator: some packages had errors:
type "k8s.io/apimachinery/pkg/runtime.Object" in k8s:deepcopy-gen:interfaces tag of type k8s.io/apimachinery/pkg/runtime.Object is not an interface, but: ""
goroutine 1 [running]:
```
在本文使用的版本中，生成器找不到只放在 `vendor` 目录下的 `k8s.io/apimachinery`。将这个包放到 `$GOPATH/src/k8s.io/apimachinery` 后即可解决。下图是原讨论 `kubernetes/code-generator#21` 的截图，也可参考 [Kubernetes 仓库中引用该讨论的解决方法](https://github.com/kubernetes/kubernetes/issues/79149#issuecomment-504128650)。

![code-generator 第 21 号讨论中关于 apimachinery 目录位置的说明](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/50de8ae6550e0e380954bbfb58ee2a3e.png)

> 我解决了这个问题 。这不起作用，除非k8s.io/apimachinery在GOPATH中，如果它只是在vendor目录下，那么deepcopy无法找到它。至少，这需要在某处记录。如果在vendor目录下也能正常工作，那将会很棒。

目录结构如下：
$GOPATH/src
![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/680df73958cfdc4a49e6fa0124e672c4.png)

$GOPATH/src/github.com/
![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/1dbf78a43881c04ec67bc77955a84201.png)

### 脚本运行平台

![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/185c6b7818fa5f451e3248adfc837d2d.png)
```sh
Generating deepcopy funcs
F0221 09:54:08.335328   26316 main.go:82] Error: Failed executing generator: som                                          e packages had errors:
errors in package "github.com/openshift-evangelist/crd-code-generation/pkg/apis/                                          ingressgroup/v1":
unable to format file "D:\\SoftwareAndProgram\\program\\Go\\Development\\src\\gi                                          thub.com\\openshift-evangelist\\crd-code-generation\\pkg\\apis\\ingressgroup\\v1                                          \\zz_generated.deepcopy.go" (The filename, directory name, or volume label synta                                          x is incorrect.).
```
windows上执行报这个错，需要在linux上执行generate-groups.sh 脚本。

## 生成结果与目录结构

![image.png](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/e77908ca30379d872bc61040d05f0a21.png)

```sh
[root@master-192 code-generator]# dos2unix generate-groups.sh 
dos2unix: converting file generate-groups.sh to Unix format ...
[root@master-192 code-generator]# ./generate-groups.sh all "github.com/openshift-evangelist/crd-code-generation/pkg/client" "github.com/openshift-evangelist/crd-code-generation/pkg/apis" "ingressgroup:v1"
Generating deepcopy funcs
Generating clientset for ingressgroup:v1 at github.com/openshift-evangelist/crd-code-generation/pkg/client/clientset
Generating listers for ingressgroup:v1 at github.com/openshift-evangelist/crd-code-generation/pkg/client/listers
Generating informers for ingressgroup:v1 at github.com/openshift-evangelist/crd-code-generation/pkg/client/informers
```
最终生成目录结构如下：
```sh
[root@master-192 crd-code-generation]# pwd
/root/Work/programmer/go/gopath/src/github.com/openshift-evangelist/crd-code-generation
[root@master-192 crd-code-generation]# tree
.
└── pkg
    ├── apis
    │   └── ingressgroup
    │       ├── register.go
    │       └── v1
    │           ├── doc.go
    │           ├── register.go
    │           ├── types.go
    │           └── zz_generated.deepcopy.go
    └── client
        ├── clientset
        │   └── versioned
        │       ├── clientset.go
        │       ├── doc.go
        │       ├── fake
        │       │   ├── clientset_generated.go
        │       │   ├── doc.go
        │       │   └── register.go
        │       ├── scheme
        │       │   ├── doc.go
        │       │   └── register.go
        │       └── typed
        │           └── ingressgroup
        │               └── v1
        │                   ├── doc.go
        │                   ├── fake
        │                   │   ├── doc.go
        │                   │   ├── fake_ingressgroup_client.go
        │                   │   └── fake_ingressgroup.go
        │                   ├── generated_expansion.go
        │                   ├── ingressgroup_client.go
        │                   └── ingressgroup.go
        ├── informers
        │   └── externalversions
        │       ├── factory.go
        │       ├── generic.go
        │       ├── ingressgroup
        │       │   ├── interface.go
        │       │   └── v1
        │       │       ├── ingressgroup.go
        │       │       └── interface.go
        │       └── internalinterfaces
        │           └── factory_interfaces.go
        └── listers
            └── ingressgroup
                └── v1
                    ├── expansion_generated.go
                    └── ingressgroup.go
```


---------

