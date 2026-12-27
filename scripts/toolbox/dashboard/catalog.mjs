// Run after Hugo when adding posts or tools.
import fs from 'node:fs';
import {pinyin} from 'pinyin-pro';
const root=new URL('../../../',import.meta.url);
const pages=JSON.parse(fs.readFileSync(process.argv[2] || new URL('public/index.json',root)));
const catalog={};
for(const {permalink,title,summary} of pages){
  if(!/^\/(posts|tools)\/[^/]+\/$/.test(permalink))continue;
  const parts=pinyin(title,{type:'array',toneType:'none',nonZh:'consecutive'});
  catalog[decodeURIComponent(permalink)]=[title,parts.join('').replace(/\s/g,''),parts.map(s=>s.trim()[0]).join(''),(summary||'').slice(0,120)];
}
fs.writeFileSync(new URL('static/toolbox-stats/catalog.json',root),JSON.stringify(catalog,null,1)+'\n');
