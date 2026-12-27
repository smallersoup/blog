const el = id => document.getElementById(id);
const tools = el('tool');
const api = 'https://gateway-us.umami.is/api/';
async function readJson(path, signal, headers = {}) {
  const response = await fetch(api + path, { signal, headers, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Umami ' + response.status);
  return response.json();
}
const labels = {
  "/tools/": "工具箱首页",
  "/tools/feedback/": "工具反馈",
  "/tools/compress/": "图片压缩",
  "/tools/resize/": "修改尺寸",
  "/tools/convert/": "格式转换",
  "/tools/crop/": "图片裁剪",
  "/tools/image-base64/": "图片与 Base64 互转",
  "/tools/image-color/": "图片取色",
  "/tools/qr-read/": "二维码识别",
  "/tools/diff/": "文本与文件差异对比",
  "/tools/merge/": "三方文本合并",
  "/tools/folder-diff/": "文件夹对比",
  "/tools/binary-diff/": "二进制与十六进制对比",
  "/tools/image-diff/": "图片差异对比",
  "/tools/url-encode/": "URL 编码与解码",
  "/tools/base64/": "文本 Base64 编码与解码",
  "/tools/unicode/": "Unicode 与 ASCII 转义",
  "/tools/hex/": "Hex 与 UTF-8 转换",
  "/tools/html-entities/": "HTML 实体编码与解码",
  "/tools/morse/": "摩斯电码转换",
  "/tools/punycode/": "中文域名转码",
  "/tools/radix/": "进制转换",
  "/tools/html-bbcode/": "HTML 与 BBCode 互转",
  "/tools/json/": "JSON 格式化与校验",
  "/tools/json-query/": "JSON 与 URL 参数互转",
  "/tools/xml/": "XML 格式化与 JSON 互转",
  "/tools/yaml/": "YAML 与 JSON 互转",
  "/tools/csv/": "CSV、TSV 与 JSON 互转",
  "/tools/excel/": "Excel 与 JSON 互转",
  "/tools/json-types/": "JSON 生成 TypeScript 类型",
  "/tools/code-format/": "HTML、CSS、JS 格式化与压缩",
  "/tools/sql/": "SQL 格式化",
  "/tools/markdown/": "Markdown 编辑与预览",
  "/tools/web-preview/": "HTML、CSS、JavaScript 本地预览",
  "/tools/regex/": "正则表达式测试",
  "/tools/text-count/": "字数与字符统计",
  "/tools/text-clean/": "文本去重与排版",
  "/tools/case/": "文本大小写转换",
  "/tools/chinese/": "简繁体与拼音转换",
  "/tools/placeholder/": "占位图片生成",
  "/tools/watermark/": "图片加文字水印",
  "/tools/image-info/": "图片信息查看",
  "/tools/image-grid/": "九宫格切图",
  "/tools/favicon/": "网站图标生成",
  "/tools/collage/": "图片拼接",
  "/tools/latex/": "LaTeX 公式编辑器",
  "/tools/image-pdf/": "图片合并为 PDF",
  "/tools/pdf-merge/": "PDF 合并",
  "/tools/pdf-edit/": "PDF 提取、重排与旋转",
  "/tools/pdf-split/": "PDF 逐页拆分",
  "/tools/rename/": "文件批量重命名",
  "/tools/cron/": "Crontab 执行时间计算",
  "/tools/barcode/": "条形码生成器",
  "/tools/magic/": "文件头与真实格式查看",
  "/tools/http-status/": "HTTP 状态码速查",
  "/tools/ascii/": "ASCII 码对照表",
  "/tools/table/": "表格转 Markdown 与 HTML",
  "/tools/subtitle/": "SRT 与 WebVTT 字幕转换",
  "/tools/date-calc/": "日期时间计算器",
  "/tools/fraction/": "分数计算器",
  "/tools/rmb/": "金额数字转大写",
  "/tools/coin/": "抛硬币",
  "/tools/picker/": "随机抽签与今天吃什么",
  "/tools/paper/": "纸张尺寸与打印像素",
  "/tools/timestamp/": "Unix 时间戳转换",
  "/tools/qrcode/": "二维码生成",
  "/tools/color/": "颜色代码转换",
  "/tools/robots/": "robots.txt 生成",
  "/tools/html-inspect/": "HTML 标签与 SEO 信息检查",
  "/tools/keyword-density/": "关键词密度分析",
  "/tools/user-agent/": "浏览器 User-Agent 分析",
  "/tools/subnet/": "IPv4 子网掩码计算",
  "/tools/password/": "随机密码生成器",
  "/tools/hash/": "文本与文件校验值",
  "/tools/calculator/": "计算器与单位换算",
  "/tools/uuid/": "UUID 生成器"
};
let pending;
function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
function rows(id, items, links = false) {
  el(id).replaceChildren();
  if (!items) return el(id).append(node('p','数据不可用'));
  if (!items.length) el(id).append(node('p', '此时段暂无记录'));
  for (const {x,y} of items) {
    const row = document.createElement('div');
    row.className = 'row';
    const label = node('span',x);
    if (links && labels[x]) {
      const link = node('a', labels[x]);
      link.href = '?' + new URLSearchParams({...Object.fromEntries(new URLSearchParams(location.search)),path:x,tab:x.split('/')[1]});
      label.replaceChildren(link);
    }
    row.append(label, node('b',y));
    el(id).append(row);
  }
}
function attachPicker(select, searchable) {
  const name = select.getAttribute('aria-label');
  const wrapper = document.createElement('div');
  wrapper.className = 'picker';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'trigger';
  trigger.id = select.id + '-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  const caption = document.createElement('span');
  trigger.append(caption);
  const panel = document.createElement('div');
  panel.className = 'popover';
  panel.hidden = true;
  const list = document.createElement('div');
  list.id = select.id + '-options';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', name);
  trigger.setAttribute('aria-controls', list.id);
  const input = document.createElement('input');
  if (searchable) {
    input.type = 'search';
    input.placeholder = '搜索标题、关键词、拼音或英文名';
    input.setAttribute('aria-label', '搜索页面');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-controls', list.id);
    input.autocomplete = 'off';
    panel.append(input);
  } else {
    list.tabIndex = -1;
  }
  const focusTarget = searchable ? input : list;
  if (searchable) input.setAttribute('enterkeyhint','search');
  const empty = node('p', '没有匹配的页面，试试其他关键词');
  empty.setAttribute('role', 'status');
  panel.append(list, empty);
  wrapper.append(trigger, panel);
  select.hidden = true;
  select.after(wrapper);

  let keywords = {};
  let active;
  function sync() {
    caption.textContent = select.selectedOptions[0].label;
    trigger.setAttribute('aria-label', name + '，' + caption.textContent);
  }
  function highlight(item) {
    active?.classList.remove('active');
    active = item;
    if (!active) return focusTarget.removeAttribute('aria-activedescendant');
    active.classList.add('active');
    focusTarget.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({block:'nearest'});
  }
  function score(option, query) {
    if (!query) return 1;
    const key = option.value.split('/')[2] || '';
    const label = option.label.toLowerCase();
    if (query === key || query === label) return 5;
    if (label.startsWith(query) || key.startsWith(query)) return 4;
    if (label.includes(query) || option.value.includes(query)) return 3;
    const text = [label, key, keywords[key],catalog[option.value]?.join(" ")].join(' ').toLowerCase();
    return query.split(/\s+/).every(term => text.includes(term)) ? 2 : 0;
  }
  function render() {
    const query = input.value.normalize('NFKC').trim().toLowerCase();
    const matches = Array.from(select.options).map(option => ({option, rank:score(option,query)}))
      .filter(item => item.rank).sort((a,b) => b.rank-a.rank);
    list.replaceChildren(...matches.map(({option}) => {
      const row = node('div', option.label);
      row.id = list.id + '-' + option.index;
      row.dataset.index = option.index;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected',String(option.selected));
      return row;
    }));
    empty.hidden = matches.length > 0;
    highlight(query ? list.firstElementChild : list.querySelector('[aria-selected=true]'));
  }
  function fitList() {
    if (panel.hidden) return;
    const viewport = window.visualViewport;
    const bottom = viewport ? viewport.offsetTop + viewport.height : innerHeight;
    const available = bottom - list.getBoundingClientRect().top - 18;
    list.style.maxHeight = Math.min(320, Math.max(86, available)) + 'px';
  }
  window.visualViewport?.addEventListener('resize', fitList);
  window.visualViewport?.addEventListener('scroll', fitList);
  function close(restore) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    if (restore) trigger.focus({preventScroll:true});
  }
  function open() {
    input.value = '';
    panel.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    fitList();
    render();
    focusTarget.focus();
  }
  function choose(row) {
    if (!row) return;
    close(true);
    const index = Number(row.dataset.index);
    if (select.selectedIndex === index) return;
    select.selectedIndex = index;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  trigger.onclick = () => panel.hidden ? open() : close(true);
  input.oninput = render;
  list.onclick = event => choose(event.target.closest('[role=option]'));
  wrapper.onkeydown = event => {
    if (event.isComposing) return;
    const key = event.key;
    if (panel.hidden) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        open();
      }
      return;
    }
    if (!['Escape','Enter','ArrowDown','ArrowUp'].includes(key)) return;
    event.preventDefault();
    if (key === 'Escape') return close(true);
    if (key === 'Enter') return choose(active);
    highlight(key === 'ArrowDown' ? active?.nextElementSibling || list.firstElementChild
      : active?.previousElementSibling || list.lastElementChild);
  };
  function dismiss(event) {
    if (!panel.hidden && !wrapper.contains(event.target)) close(false);
  }
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('focusin',dismiss);
  select.addEventListener('change',sync);
  sync();
  if (searchable && location.protocol !== 'file:') {
    for (const file of ['search-pinyin','search-aliases']) {
      fetch('/tools/' + file + '.json').then(response => response.json()).then(data => {
        for (const [key,value] of Object.entries(data)) keywords[key] = [keywords[key],value].join(' ');
        if (!panel.hidden && input.value) render();
      }).catch(() => { input.placeholder = '搜索页面或英文名'; });
    }
  } else if (searchable) input.placeholder = '搜索页面或英文名';
}
const initial = new URLSearchParams(location.search);
const day=86400000, offset=28800000;
const date=t=>new Date(t+offset).toISOString().slice(0,10);
const midnight=d=>Date.parse(d+'T00:00:00+08:00');
const valid=n=>Number.isFinite(n)&&n>=0;
let tab=['tools','posts'].includes(initial.get('tab'))?initial.get('tab'):initial.get('path')?.startsWith('/tools/')?'tools':'all';
let catalog={};
const period=el('period');
if([...period.options].some(o=>o.value===initial.get('period')))period.value=initial.get('period');
for(const id of ['from','to']){
  el(id).max=date(Date.now());
  el(id).value=initial.get(id)||date(Date.now()-(id==='from'?29:0)*day);
}
function interval(){
  const now=Date.now(),today=midnight(date(now));
  const custom=period.value==='custom';
  el('range').hidden=!custom;
  const start=custom?midnight(el('from').value):today-day*({today:0,yesterday:1,7:6,30:29}[period.value]);
  const end=custom?Math.min(now,midnight(el('to').value)+day-1):period.value==='yesterday'?today-1:now;
  if(!(start<=end&&end-start<366*day))throw Error('请选择有效日期，最多 366 天');
  return [start,end];
}
function trend(data,start,end){
  const hourly=end-start<day, size=hourly?13:10;
  const key=t=>new Date(t+offset).toISOString().slice(0,size).replace('T',' ');
  el('dates').replaceChildren(node('small',key(start)),node('small',key(end)));
  const render=()=>{
    const series=data?.[el('series').value];
    el('trend').replaceChildren();
    if(!Array.isArray(series))return el('point').textContent='趋势不可用';
    const points=new Map(series.map(p=>[p.x.slice(0,size).replace('T',' '),p.y]));
    const max=Math.max(1,...points.values());
    for(let t=start;t<=end;t+=hourly?3600000:day){
      const k=key(t),v=points.get(k)??0;
      const bar=node('button','');
      bar.className='bar';
      bar.style.height=Math.max(2,130*v/max)+'px';
      bar.title=k+' · '+v;
      bar.setAttribute('aria-label',bar.title);
      bar.onmouseenter=bar.onfocus=bar.onclick=()=>el('point').textContent=bar.title;
      el('trend').append(bar);
    }
    el('point').textContent=el('trend').lastChild.title;
  };
  el('series').onchange=render;
  render();
}
function compare(n,b){
  return !valid(n)||!valid(b)||!b?'环比不可用':(n>=b?'+':'')+((n/b-1)*100).toFixed(1)+'%';
}
function totals(current,previous){
  const metrics=s=>[s?.pageviews,s?.visitors,s?.visits,s?.visits&&valid(s.bounces)?100*s.bounces/s.visits:null,s?.visits&&valid(s.totaltime)?s.totaltime/s.visits:null];
  const before=metrics(previous);
  el('totals').replaceChildren(...metrics(current).map((v,i)=>{
    const card=node('section',['浏览量 PV','访客 UV','访问次数','跳出率','平均访问时长'][i]);
    card.append(node('strong',!valid(v)?'不可用':i<3?v:v.toFixed(1)+(i===3?'%':' 秒')),node('small',compare(v,before[i])));
    return card;
  }));
}
function normalize(path){
  try{return decodeURIComponent(path).replace(/\/?$/,'/')}catch{return path}
}
function rankings(data,prior,path,start){
  const map=list=>Array.isArray(list)?new Map(list.map(({x,y})=>[normalize(x),y])):null;
  const now=map(data),old=map(prior);
  const complete=data?.length<500&&prior?.length<500;
  const items=now&&[...now].filter(([x])=>catalog[x]&&x!='/tools/feedback/').map(([x,y])=>({x,y}));
  for(const id of ['posts','tools']){
    el(id).parentElement.hidden=tab!=='all'&&tab!==id;
    rows(id,items?.filter(r=>r.x.startsWith('/'+id+'/')),true);
  }
  rows('growth',complete?items.filter(r=>old.get(r.x)>0&&r.y>old.get(r.x))
    .sort((a,b)=>b.y/old.get(b.x)-a.y/old.get(a.x)).map(({x,y})=>({x,y:compare(y,old.get(x))})):null,true);
  el('zero').parentElement.hidden=tab==='tools'||!!path;
  rows('zero',data?.length<500&&catalogReady?Object.keys(catalog).filter(x=>x.startsWith('/posts/')&&!now.has(x)).map(x=>({x,y:0})):null,true);
  if(data?.length===500)el('zero').textContent='排行可能截断，无法判断';
}
let catalogReady=false;
async function refresh(){
  pending?.abort();
  pending=new AbortController();
  const {signal}=pending;
  el('report').hidden=true;
  el('status').textContent='正在读取 Umami…';
  try{
    const [start,end]=interval(),width=end-start+1,path=tools.value;
    const filter=path||(tab==='all'?'':'c./'+tab+'/');
    const params=new URLSearchParams({tab,path,period:period.value});
    if(period.value==='custom')for(const id of ['from','to'])params.set(id,el(id).value);
    if(location.protocol!=='file:')history.replaceState(null,'','?'+params);
    const share=await readJson('share/h5GReomkOf4fsBGd',signal);
    const headers={'x-umami-share-context':String(share.shareType),'x-umami-share-token':share.token};
    const site='websites/'+encodeURIComponent(share.websiteId)+'/';
    const cache=new Map();
    function get(metric,scope=filter,delta=0){
      const query=new URLSearchParams({startAt:start-delta,endAt:end-delta});
      if(scope)query.set('path',scope);
      let endpoint=metric;
      if(metric==='pageviews'){
        query.set('unit',width<=day?'hour':'day');
        query.set('timezone','Asia/Shanghai');
      }else if(metric!=='stats'){
        endpoint='metrics';
        query.set('type',metric);
        query.set('limit','500');
      }
      const url=site+endpoint+'?'+query;
      if(!cache.has(url))cache.set(url,readJson(url,signal,headers).catch(()=>null));
      return cache.get(url);
    }
    const [current,previous,series,paths,prior,all,articles,utilities,events,refs,...groups]=await Promise.all([
      get('stats'),get('stats',filter,width),get('pageviews'),get('path'),get('path',filter,width),
      get('stats',''),get('stats','c./posts/'),get('stats','c./tools/'),get('event'),get('referrer'),
      get('country'),get('browser'),get('device')]);
    if(signal.aborted)return;
    totals(current,previous);
    trend(series,start,end);
    rankings(paths,prior,path,start);
    rows('share',[articles,utilities].map((s,i)=>({x:i?'工具':'文章',y:all?.pageviews&&valid(s?.pageviews)?(100*s.pageviews/all.pageviews).toFixed(1)+'%':'不可用'})));
    ['country','browser','devices'].forEach((id,i)=>rows(id,groups[i]));
    rows('sources',refs);
    rows('engines',refs?.filter(r=>/(^|\.)(google\.[a-z.]+|baidu\.com|bing\.com|sogou\.com|so\.com|duckduckgo\.com|yahoo\.com|yandex\.ru)$/i.test(r.x)));
    const names={'tool-search':'搜索','tool-convert':'转换成功','tool-copy':'复制','tool-download':'发起下载','tool-favorite':'新增收藏'};
    rows('events',events?.filter(r=>Object.hasOwn(names,r.x)).map(r=>({x:names[r.x],y:r.y})));
    el('status').textContent=date(start)+' 至 '+new Date(end).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' · 环比自 '+new Date(start-width).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+(!catalogReady?' · 目录不可用':'')+(!current?' · 汇总不可用':'');
    el('report').hidden=false;
  }catch(error){
    if(!signal.aborted)el('status').textContent=error.message.startsWith('请选择')?error.message:'读取失败，请检查网络和 Umami 分享链接后刷新。';
  }
}
function selectTab(id,path=''){
  tab=id;
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===id));
  tools.replaceChildren(new Option({all:'全站',posts:'全部文章',tools:'全部工具箱页面'}[tab],''));
  for(const [key,title] of Object.entries(labels))if(key.startsWith('/'+id+'/'))tools.add(new Option(title,key));
  if(path&&[...tools.options].some(o=>o.value===path))tools.value=path;
  tools.nextElementSibling.hidden=id==='all';
  tools.dispatchEvent(new Event('change'));
}
async function init(){
  try{
    catalog=await (await fetch('./catalog.json')).json();
    for(const [path,[title]] of Object.entries(catalog))labels[path]??=title;
    catalogReady=true;
  }catch{}
  tools.setAttribute('aria-label','页面');
  attachPicker(tools,true);
  attachPicker(period,false);
  document.querySelector('form').onsubmit=e=>{e.preventDefault();refresh()};
  tools.onchange=period.onchange=el('from').onchange=el('to').onchange=refresh;
  for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab);
  selectTab(tab,initial.get('path'));
}
init();
