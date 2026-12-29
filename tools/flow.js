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
  const titles={'k8s-check':'Kubernetes 校验','json-go':'Go Struct',resize:'修改尺寸',convert:'格式转换',watermark:'水印',compress:'压缩','image-pdf':'图片转 PDF',
    'pdf-merge':'合并','pdf-edit':'调整页面','pdf-split':'拆分',yaml:'YAML','json-types':'TypeScript',
    json:'JSON',diff:'文本对比',excel:'Excel',case:'大小写','text-count':'字数统计'};
  const destination=id=>'/tools/'+id+'/';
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
      pick.setAttribute('aria-label','选择拆分页');
      for(const key of Object.keys(pages))pick.add(new Option(key,key));
      panel.append(pick);
    }
    for(const id of targets){
      const button=document.createElement('button');
      button.type='button';
      button.className='button outline';
      button.textContent='传到'+titles[id];
      button.onclick=()=>{
        cancel?.();
        const child=window.open(destination(id),'_blank');
        if(!child){note.textContent='请允许打开新标签页后重试。';return}
        note.textContent='等待目标工具…';
        const timer=setTimeout(()=>{cancel();note.textContent='未传递，请重试。'},20000);
        const ready=e=>{
          if(e.origin!==origin||e.source!==child||e.data?.ready!==id)return;
          try{
            if(child.location.pathname!==destination(id))return;
            const data=pages?new File([pages[pick.value]],pick.value,{type:'application/pdf'}):
              binary?new File([value],name,{type:value.type}):value;
            child.postMessage({from:tool,to:id,data},origin);
            note.textContent='已在浏览器中传递，请在新标签页核对输入。';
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
        if(tool==='yaml'&&from==='json')document.getElementById('option-action').value='decode';
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      note.textContent='已接收上一步结果，请核对后运行。';
    }catch{note.textContent='无法接收此格式，请手动选择文件或输入内容。'}
  }
  window.addEventListener('message',receive);
  window.opener.postMessage({ready:tool},origin);
}
