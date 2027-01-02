---
translationKey: nginx-map-request-header
title: "Routing Requests by HTTP Header with Nginx map"
date: '2019-10-18 13:28:31'
lastmod: '2019-10-18 13:28:31'
description: "Use the X-Group-Env header to select an Nginx upstream, fix a duplicate map_hash_bucket_size error and check which backend answered."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-78e57d8f.jpg"
tags: [Nginx]
summary: "A request header picks the old or new service. The tricky part was getting the order of the map include and map_hash_bucket_size right."
---

## Selecting a backend by request header

I needed Nginx to route requests to different backend services based on a header. The project involved changing the Kubernetes ingress-nginx controller. I ran into a few problems while debugging it, so I've pulled out the Nginx configuration here for anyone doing something similar.

I was working with `ingress-nginx-controller` version `0.9-beta.18` and Nginx `1.13.7`.

## Why did Nginx report a duplicate directive?

My `nginx.conf` included three sets of files near the top of the `http` block. Further down, I set `map_hash_bucket_size`.

~~~nginx
http {
    include /etc/nginx/conf.d/server-map.d/*-map.conf;
    include /etc/nginx/conf.d/*-upstream.conf;
    include /etc/nginx/conf.d/server-map.d/*-server.conf;

    # Other directives omitted.

    map_hash_bucket_size 64;
}
~~~

The first include picked up `/etc/nginx/conf.d/server-map.d/flow-ppp-map.conf`. This file maps the request header to the name of an upstream.

~~~nginx
map $http_x_group_env $svc_upstream {
    default zxl-test-splitflow-old-version;
    ~*old   zxl-test-splitflow-old-version;
    ~*new   zxl-test-splitflow-new-version;
}
~~~

The server block in `flow-ppp-server.conf` uses that variable in `proxy_pass`.

~~~nginx
server {
    listen 8998;
    server_name aa.hc.harmonycloud.cn;
    location /testdemo/test {
        proxy_pass http://$svc_upstream;
    }
}
~~~

The two upstream groups live in `ingressgroup-upstream.conf`.

~~~nginx
upstream zxl-test-splitflow-old-version {
    server 10.168.173.29:8080 max_fails=0 fail_timeout=0;
}

upstream zxl-test-splitflow-new-version {
    server 10.168.177.171:8080 max_fails=0 fail_timeout=0;
}
~~~

When I tested the configuration with `nginx -t -c /etc/nginx/nginx.conf`, I got a duplicate directive error.

~~~text
Error: exit status 1
nginx: [emerg] "map_hash_bucket_size" directive is duplicate in /etc/nginx/nginx.conf:60
nginx: configuration file c test failed
~~~

![Nginx reports a duplicate map_hash_bucket_size directive at line 60](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/878ee43f4cb8699eaa1f8e5fc82b0e58.png)

### Set the bucket size before the first map

In this version of Nginx, the first `map` implicitly initializes `map_hash_bucket_size`. By the time Nginx reached my explicit setting, it already had a value. The problem is easier to see with the other directives stripped out.

~~~nginx
http {
    map $status $_status {
        default 42;
    }
    map_hash_bucket_size 64;
}
~~~

Moving the bucket size above the map fixes the ordering.

~~~nginx
http {
    map_hash_bucket_size 64;
    map $status $_status {
        default 42;
    }
}
~~~

The same rule applies when the map lives in a separate file. I moved the `include` directives below `map_hash_bucket_size`.

~~~nginx
http {
    map_hash_bucket_size 64;

    include /etc/nginx/conf.d/server-map.d/*-map.conf;
    include /etc/nginx/conf.d/*-upstream.conf;
    include /etc/nginx/conf.d/server-map.d/*-server.conf;
}
~~~

## How the map picks an upstream

With those three files inlined, the relevant portion of the configuration looks like this.

~~~nginx
http {
    map_hash_bucket_size 64;

    map $http_x_group_env $svc_upstream {
        default zxl-test-splitflow-old-version;
        ~*old   zxl-test-splitflow-old-version;
        ~*new   zxl-test-splitflow-new-version;
    }

    upstream zxl-test-splitflow-old-version {
        server 10.168.173.29:8080 max_fails=0 fail_timeout=0;
    }

    upstream zxl-test-splitflow-new-version {
        server 10.168.177.171:8080 max_fails=0 fail_timeout=0;
    }

    server {
        listen 8998;
        server_name aa.hc.harmonycloud.cn;
        location /testdemo/test {
            proxy_pass http://$svc_upstream;
        }
    }
}
~~~

I added a local hosts entry for `aa.hc.harmonycloud.cn` and opened `http://aa.hc.harmonycloud.cn:8998/testdemo/test`. The hostname, port and path match `server_name`, `listen` and `location` in the server block. Nginx forwards the request with `proxy_pass http://$svc_upstream`.

The `map` block supplies the value of `$svc_upstream`. Its input can come from an Nginx variable, a request header or a query parameter. Here `$http_x_group_env` reads the `X-Group-Env` header.

| Header value | Upstream selected |
| --- | --- |
| Matches `old` | `zxl-test-splitflow-old-version` |
| Matches `new` | `zxl-test-splitflow-new-version` |
| Missing or no match | `zxl-test-splitflow-old-version` |

A regular expression starting with `~` is case-sensitive. The `~*` prefix in these rules makes the match case-insensitive. Nginx substitutes the selected upstream name into `proxy_pass` and uses that group's backend IP address and port.

To read another header, lowercase the name, replace hyphens with underscores and prepend `$http_`. For example, if one proxy sets `X-Real-IP`, the next Nginx instance can read it as `$http_x_real_ip`.

## Checking which backend answered

With `x-group-env` set to `new`, the backend returned `I am new version`.

![A request with x-group-env set to new reaches the new backend](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/c020862ccbf322024d548246d559ee18.png)

Changing the value to `old` produced `I am old version`.

![A request with x-group-env set to old reaches the old backend](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/cc43cf27dea070fcad7a50a161e6bdc2.png)

I then changed the header name to `X-Group-Env` and tried the uppercase values `OLD` and `NEW`. Both requests reached the expected backend.

![X-Group-Env with the value OLD selects the old version](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/2937e11607c916dbc612682936ef03bc.png)

![X-Group-Env with the value NEW selects the new version](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/686a8b0ffef00bdf8204241b4c71e49d.png)
