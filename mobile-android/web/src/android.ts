let port: MessagePort | undefined;
const pending: string[] = [];
export function send(event: object) {
  const json = JSON.stringify(event);
  if (port) port.postMessage(json);
  else pending.push(json);
}
window.addEventListener('message', e => {
  if (e.data !== 'campus-port' || !e.ports.length || e.source || port) return;
  port = e.ports[0];
  for (const msg of pending.splice(0)) port.postMessage(msg);
});
window.print = () => send({type:'print'});
const click = HTMLAnchorElement.prototype.click;
function save(a: HTMLAnchorElement) {
  if (!/^(blob:|data:)/.test(a.href)) return false;
  const name = a.download || 'MarkIt';
  fetch(a.href).then(r=>r.blob()).then(blob=>{
    if (blob.size>32*1024*1024) throw Error();
    const reader=new FileReader();
    reader.onload=()=>{
      const data=String(reader.result).split(',')[1];
      send({type:'file', name, mime:blob.type || 'application/octet-stream'});
      for(let i=0;i<data.length;i+=65536) send({type:'part',data:data.slice(i,i+65536)});
      send({type:'save'});
    };
    reader.readAsDataURL(blob);
  }).catch(()=>alert('Could not export the file. Maximum size is 32 MB.'));
  return true;
}
HTMLAnchorElement.prototype.click=function(){if(!save(this)) click.call(this)};
document.addEventListener('click',e=>{
  const a=(e.target as Element)?.closest?.('a');
  if(a && save(a)) e.preventDefault();
},true);
let current:any;
(window as any).SpeechRecognition=class {
  lang='en-US';
  start(){current=this;send({type:'voice',lang:this.lang})}
  stop(){(window as any).voiceResult('')}
};
(window as any).voiceResult=(text:string)=>{
  const rec=current;current=null;
  if(!rec)return;
  if(text)rec.onresult?.({results:[{0:{transcript:text},isFinal:true}]});
  rec.onend?.();
};
