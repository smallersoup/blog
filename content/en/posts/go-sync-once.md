---
translationKey: go-sync-once
title: "Initializing a Singleton in Go with sync.Once"
date: '2019-10-18 12:58:57'
lastmod: '2019-10-18 12:58:57'
description: "Trace two calls to sync.Once.Do with different functions, then use one shared Once to initialize a map from concurrent goroutines."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-decbf599.jpg"
tags: [Golang]
summary: "What happens if you pass two different functions to the same sync.Once? A pair of small programs shows which function runs and how goroutines share the result."
---

Some code should run only once in the lifetime of a program. Global initialization and the singleton pattern are common examples. In Java, you might initialize a singleton eagerly or wait until the first use and coordinate access with `synchronized`.

I usually want to defer initialization until I need the object. Creating it too soon can waste resources. Creating it twice defeats the purpose of a singleton.

## Using sync.Once

Go's `sync` package provides the `Once` type. Its `Do(f func())` method runs a function once. What happens if you call `Do` again on the same `Once` and pass in a different function?

~~~go
package main

import (
    "fmt"
    "sync"
    "time"
)

var once sync.Once

func main() {
    // Ten calls to Do, one call to firstMethod.
    for i := 0; i < 10; i++ {
        once.Do(firstMethod)
        fmt.Println("count:---", i)
    }

    // All ten goroutines use the same Once as the first loop.
    for i := 0; i < 10; i++ {
        go func(i int) {
            once.Do(secondMethod)
            fmt.Println("-----", i)
        }(i)
    }
    // Give the goroutines a second to print their output in this demo.
    time.Sleep(1 * time.Second)
}

func firstMethod() {
    fmt.Println("firstMethod")
}

func secondMethod() {
    fmt.Println("secondMethod")
}
~~~

Here's the output from one run. The order of the last ten lines can vary.

~~~text
firstMethod
count:--- 0
count:--- 1
count:--- 2
count:--- 3
count:--- 4
count:--- 5
count:--- 6
count:--- 7
count:--- 8
count:--- 9
----- 0
----- 2
----- 4
----- 5
----- 8
----- 6
----- 9
----- 3
----- 7
----- 1
~~~

## Why secondMethod never runs

The program declares one `sync.Once` variable called `once`. The first loop calls `once.Do(firstMethod)` ten times. Only the first call invokes `firstMethod`.

In the second loop, ten goroutines call `once.Do(secondMethod)`. Each goroutine prints its number, but the word `secondMethod` never appears. The first loop has already used that `Once`.

The comment in `once.go` spells out the rule.

> If once.Do(f) is called multiple times, only the first call will invoke f,
> even if f has a different value in each invocation. A new instance of
> Once is required for each function to execute.

The guarantee belongs to **one instance of `Once`**. If you want two independent initialization functions to run once each, give each its own `Once`.

Here is the definition of `Once` in the version of Go I was reading when I wrote this post.

~~~go
type Once struct {
    m    Mutex
    done uint32
}
~~~

It has a mutex, `m`, and a flag, `done`. Here is how `Do` uses them.

~~~go
func (o *Once) Do(f func()) {
    if atomic.LoadUint32(&o.done) == 1 {
        return
    }
    // Slow path.
    o.m.Lock()
    defer o.m.Unlock()
    if o.done == 0 {
        defer atomic.StoreUint32(&o.done, 1)
        f()
    }
}
~~~

Each call reads `done` with `atomic.LoadUint32`. A value of `1` lets the caller return immediately. Otherwise, the goroutine takes the mutex and checks the flag again. Another goroutine may have completed initialization while this one was waiting for the lock.

The goroutine that finds `done` still set to `0` calls `f`. When `f` returns, the deferred store marks the work as done before the mutex is released.

## Initializing a shared map

Now let ten goroutines compete to initialize a single map called `mmp`. Each one calls `Do` and prints the address of the shared map variable.

~~~go
package main

import (
    "fmt"
    "sync"
    "time"
)

var once sync.Once
var mmp map[int]string

func main() {
    for i := 0; i < 10; i++ {
        go func(i int) {
            once.Do(func() {
                mmp = make(map[int]string, 10)
            })
            fmt.Printf("-----%d------%p\n", i, &mmp)
        }(i)
    }
    time.Sleep(1 * time.Second)
}
~~~

One run produced the following output.

~~~text
-----1------0x50cca0
-----8------0x50cca0
-----2------0x50cca0
-----3------0x50cca0
-----4------0x50cca0
-----7------0x50cca0
-----6------0x50cca0
-----9------0x50cca0
-----5------0x50cca0
-----0------0x50cca0
~~~

Every goroutine prints the same address because `&mmp` refers to the same package-level variable. The shared `once.Do` call is what guarantees that `make` runs only once. That gives us the lazy initialization we'd expect from a Java singleton.

For a related example, see [the singleton pattern in Java (in Chinese)](https://mp.weixin.qq.com/s?__biz=MzI4Njc5NjM1NQ==&mid=2247485196&idx=1&sn=777aabdd20d10b1256a7dfcb163e034f&scene=21#wechat_redirect).
