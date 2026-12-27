---
title: 利用procedure批量插入数据
date: '2019-10-17 14:47:21'
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-1794fd9a.jpg"
updated: '2019-10-17 14:47:21'
tags: [mysql]
permalink: /201910171447mysql
summary: "用 MySQL 存储过程批量写入日志测试数据，并演示如何调用和查看结果。"
---
![](https://img.hacpai.com/bing/20180204.jpg?imageView2/1/w/960/h/540/interlace/1/q/100)


## 用存储过程准备测试数据

**&emsp;&emsp;要求在页面查询到5000条数据，为了方便插入，准备用shell脚本写curl命令调用自己写的代码接口，但是速度慢，而且写的时候遇到点儿小问题，故用sql语句写了这个功能**
**&emsp;&emsp;由于operationlog表中的ts字段为13位的时间戳，所以采用了截取的方式。**

可以先用[时间戳转换](/tools/timestamp/)把一条记录按毫秒转成日期，核对它是否落在查询区间内。

```SQL
DROP TABLE IF EXISTS `operationlog`;
CREATE TABLE `operationlog` (
  `sn` int(11) NOT NULL AUTO_INCREMENT,
  `opl` varchar(8) NOT NULL,
  `src` varchar(32) NOT NULL,
  `pid` varchar(32) DEFAULT NULL,
  `ts` varchar(13) NOT NULL,
  PRIMARY KEY (`sn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

drop procedure if exists batchAdd;

/*count1 循环次数 opl和src为operationlog的列*/
create procedure batchAdd(in count1 int,in opl varchar(32),in src varchar(32))
begin
	declare a int;
	set a=0;
	while a<count1 do
		begin
			/*延时1s*/
			select sleep(1);
			/*获取时间戳1523285555.207000,后面3位是0,现在的需求是ts为13位,即带ms的*/
			select @time1:=unix_timestamp(now(3));
			/*将1523285555.207000的.去掉*/
			select @time1:=replace(@time1, '.', '');
			/*取1523285555207000左边13位*/
			select @time1:=left(@time1, 13);
			/*生成sql,进行insert*/
			insert into operationlog(opl, src, pid, ts) values(opl, src, '1111', @time1);
			/*a加1*/
			set a = a + 1;
		end;

	end while;
end;

--查看procedure
show procedure status;

--调用该procedure
call batchAdd(10, 'INFO', 'AJG');

--删除procedure
drop procedure batchAdd;
```
## 创建 batchAdd

![batchAdd_procedure](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/e599aae5f5e3b5e722c08f8936da3b92.png)


## 调用 batchAdd 并查看结果

创建好procedure后,可以通过call batchAdd(10, 'INFO', 'AJG');来调用,如下图所示：
![call_batchAdd](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/imgconvert-csdnimg/5b4bcb20ff2a7bbdb3a9f5e8c772d3b3.png)




