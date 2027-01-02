---
translationKey: go-http-response-headers
title: "Why My Go HTTP Response Lost a Header"
date: '2019-10-17 18:02:26'
lastmod: '2019-10-17 18:02:26'
description: "See when Go commits an HTTP response, how it canonicalizes header names and what a client receives from a small net/http server."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-85ec5318.jpg"
tags: [Golang]
summary: "I set a Name header on the server, but my client never received it. The fix came down to the order of Header().Set, WriteHeader and Write."
---

## When to call WriteHeader and Write

I once spent a while trying to work out why a client couldn't read the `Name` header from this response.

~~~go
w.WriteHeader(201)
w.Header().Set("Name", "my name is smallsoup")
~~~

In a Go HTTP handler, `w.Header().Set(k, v)` sets a response header. To send a particular HTTP status, use `w.WriteHeader(code)`. For example, `w.WriteHeader(404)` sends a 404 status.

If you need to do both, **set the headers before you call `WriteHeader`**. In my example, the call to `WriteHeader(201)` had already committed the headers for that response. I set `Name` too late.

The first call to `w.Write([]byte("HelloWorld"))` also commits a status if you haven't supplied one. So if you want a custom status, write it before you write the body.

In the version of Go I was using, the first call set `w.wroteHeader` to `true`. A subsequent call to `WriteHeader` logged `http: multiple response.WriteHeader calls` and returned without changing the status. Here's the relevant source from that version.

~~~go
func (w *response) WriteHeader(code int) {
    if w.conn.hijacked() {
        w.conn.server.logf("http: response.WriteHeader on hijacked connection")
        return
    }
    // A second call hits this guard and returns.
    if w.wroteHeader {
        w.conn.server.logf("http: multiple response.WriteHeader calls")
        return
    }
    // The first call records the status.
    w.wroteHeader = true
    w.status = code

    if w.calledHeader && w.cw.header == nil {
        w.cw.header = w.handlerHeader.clone()
    }

    if cl := w.handlerHeader.get("Content-Length"); cl != "" {
        v, err := strconv.ParseInt(cl, 10, 64)
        if err == nil && v >= 0 {
            w.contentLength = v
        } else {
            w.conn.server.logf("http: invalid Content-Length of %q", cl)
            w.handlerHeader.Del("Content-Length")
        }
    }
}
~~~

When debugging, you can look up `201` and `404` in the [HTTP status code reference](/en/tools/http-status/). Use `curl -i` to check the status line and headers that actually reach the client.

## How Go normalizes header names

There's a second detail to watch when looking up a header by indexing the response's `Header` map. Go canonicalizes the field names.

The unexported `canonicalMIMEHeaderKey` function in `reader.go` checks the bytes of the key against a table of valid token characters. Bytes outside the ASCII range, or characters the table rejects, prevent the usual conversion.

For a valid key, Go capitalizes the first letter and the letter after each hyphen. It lowercases the remaining letters. That gives us names like `Host`, `User-Agent` and `If-Modified-Since`.

~~~go
for i, c := range a {
    // Capitalize the first letter and the letter after each hyphen.
    if upper && 'a' <= c && c <= 'z' {
        c -= toLower
    } else if !upper && 'A' <= c && c <= 'Z' {
        c += toLower
    }
    a[i] = c
    upper = c == '-' // Should the next letter be uppercase?
}
~~~

That explains why the server below sets `"name"` but the client indexes the map with `"Name"`. For an ordinary lookup you can also call `rsp.Header.Get("name")`.

## Try it with a server and a client

Save the server as `myServer.go`. It sets the header first, writes the `500` status and then writes the body.

~~~go
package main

import (
    "net/http"
)

func main() {
    http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("name", "my name is smallsoup")
        w.WriteHeader(500)
        w.Write([]byte("hello world\n"))
    })

    http.ListenAndServe(":8080", nil)
}
~~~

Save the client as `myHttp.go`.

~~~go
package main

import (
    "fmt"
    "io/ioutil"
    "net/http"
)

func main() {
    myHttpGet()
}

func myHttpGet() {
    rsp, err := http.Get("http://localhost:8080")
    if err != nil {
        fmt.Println("myHttpGet error is ", err)
        return
    }

    defer rsp.Body.Close()
    body, err := ioutil.ReadAll(rsp.Body)
    if err != nil {
        fmt.Println("myHttpGet error is ", err)
        return
    }

    fmt.Println("response statuscode is ", rsp.StatusCode,
        "\nhead[name]=", rsp.Header["Name"],
        "\nbody is ", string(body))
}
~~~

Start the server in one terminal.

~~~shell
go run myServer.go
~~~

Run the client in a second terminal.

~~~shell
go run myHttp.go
~~~

The client receives the `500` status we set, the value of `Name` and the `hello world` response body.

![The Go client prints status 500, the Name header and the response body](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/7ab39226fab9af8628f3ecbf23913ae0.png)
