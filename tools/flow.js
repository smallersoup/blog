import { t } from "./locale.js";
// The sender retains the result only in memory, until the selected tool is ready.
export function mountFlow(){
  const panel=document.getElementById('transfer');
  if(!panel)return;
  const tool=document.body.dataset.tool;
  const note=document.getElementById('transfer-status');
  const origin=location.origin;
  const paths={
    compress:['resize','convert'],resize:['convert','watermark'],convert:['watermark','compress'],
    crop:['resize','watermark'],watermark:['compress','image-pdf'],collage:['compress','image-pdf'],
    'image-pdf':['pdf-merge','pdf-edit'],'pdf-merge':['pdf-split','pdf-edit'],
    'pdf-split':['pdf-edit','pdf-merge'],'pdf-edit':['pdf-merge','pdf-split'],
    'compose-k8s':['k8s-check','diff'],'image-kb':['resize','watermark'],
    json:['yaml','json-types','json-go','diff'],yaml:['json-types','json','diff'],'json-types':['diff'],
    csv:['json','excel','diff'],xml:['json','diff'],'json-query':['json','diff'],
    'text-clean':['case','text-count','diff'],case:['text-count','diff'],markdown:['text-count','diff']
  };
  const titles={'k8s-check':t('Kubernetes 校验', "Kubernetes validator"),'json-go':'Go Struct',resize:t('修改尺寸', "Resize image"),convert:t('格式转换', "Image converter"),watermark:t('水印', "Watermark"),compress:t('压缩', "Compress image"),'image-pdf':t('图片转 PDF', "Images to PDF"),
    'pdf-merge':t('合并', "Merge PDFs"),'pdf-edit':t('调整页面', "Edit PDF"),'pdf-split':t('拆分', "Split PDF"),yaml:'YAML','json-types':'TypeScript',
    json:'JSON',diff:t('文本对比', "Text diff"),excel:'Excel',case:t('大小写', "Case converter"),'text-count':t('字数统计', "Word counter")};
  const directory=document.getElementById('tool-destinations').content.querySelector('select');
  const destination=id=>directory.querySelector('option[value="'+id+'"]').dataset.url;
  let cancel;
  window.offerResult=(value,name,pages)=>{
    cancel?.();
    panel.replaceChildren();
    note.textContent='';
    panel.hidden=!value;
    if(!value)return;
    const binary=value instanceof Blob;
    const targets=paths[tool]||(!binary&&tool!=='password'?['diff']:[]);
    const pick=document.createElement('select');
    if(pages){
      pick.setAttribute('aria-label',t('选择拆分页', "Choose a page"));
      for(const key of Object.keys(pages))pick.add(new Option(key,key));
      panel.append(pick);
    }
    for(const id of targets){
      const button=document.createElement('button');
      button.type='button';
      button.className='button outline';
      button.textContent=t('传到', "Send to ")+titles[id];
      button.onclick=()=>{
        cancel?.();
        const child=window.open(destination(id),'_blank');
        if(!child){note.textContent=t('请允许打开新标签页后重试。', "Allow pop-ups for this site and try again.");return}
        note.textContent=t('等待目标工具…', "Waiting for the other tool…");
        const timer=setTimeout(()=>{cancel();note.textContent=t('未传递，请重试。', "Transfer timed out. Try again.")},20000);
        const ready=e=>{
          if(e.origin!==origin||e.source!==child||e.data?.ready!==id)return;
          try{
            if(child.location.pathname!==destination(id))return;
            const data=pages?new File([pages[pick.value]],pick.value,{type:'application/pdf'}):
              binary?new File([value],name,{type:value.type}):value;
            child.postMessage({from:tool,to:id,data},origin);
            note.textContent=t('已在浏览器中传递，请在新标签页核对输入。', "Sent. Check the input in the new tab.");
          }finally{cancel()}
        };
        cancel=()=>{clearTimeout(timer);window.removeEventListener('message',ready)};
        window.addEventListener('message',ready);
      };
      panel.append(button);
    }
  };
  if(!window.opener)return;
  async function receive(e){
    if(e.origin!==origin||e.source!==window.opener||e.data?.to!==tool)return;
    window.removeEventListener('message',receive);
    const {from,data}=e.data;
    try{
      if(data instanceof File){
        const file=document.querySelector('#image-file,#utility-file');
        const transfer=new DataTransfer();
        transfer.items.add(data);
        file.files=transfer.files;
        file.dispatchEvent(new Event('change',{bubbles:true}));
      }else if(typeof data==='string'){
        const field=document.querySelector('#utility-input,#compare-left,#spreadsheet-data,#source');
        let value=data;
        if(from==='yaml'&&['json','json-types'].includes(tool)){
          const {load}=await import('./vendor/documents.mjs');
          value=JSON.stringify(load(data),null,2);
        }
        if(tool==='yaml'&&from==='json'){
          const action=document.getElementById('option-action');
          action.value='decode';
          action.dispatchEvent(new Event('change', { bubbles: true }));
        }
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      note.textContent=t('已接收上一步结果，请核对后运行。', "Result received. Check the input before running the tool.");
    }catch{note.textContent=t('无法接收此格式，请手动选择文件或输入内容。', "This format could not be transferred. Choose a file or paste the content.")}
  }
  window.addEventListener('message',receive);
  window.opener.postMessage({ready:tool},origin);
}
