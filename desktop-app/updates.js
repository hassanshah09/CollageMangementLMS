const {createHash,verify}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

function verifiedUpdate(meta,current,cert) {
  const version=meta.desktopVersion;
  if (!meta.desktopAvailable || !/^\d+\.\d+\.\d+$/.test(version) ||
      version.localeCompare(current,'en',{numeric:true})<=0) return false;
  const size=meta.desktopSizeBytes, hash=meta.desktopSha256;
  if (!Number.isSafeInteger(size)||size<1||size>25000000||!/^[a-f0-9]{64}$/.test(hash))return false;
  return verify('sha256',Buffer.from([version,size,hash].join('|')),cert,Buffer.from(meta.desktopSignature,'base64'));
}

function startUpdates(app,origin){
  if(!app.isPackaged||process.platform!=='win32')return;
  const {dialog,shell}=require('electron');
  let checking=false;
  async function read(file,max){
    const response=await require('electron').net.fetch(origin+'/downloads/'+file,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw Error('Update unavailable');
    const chunks=[];let length=0;
    for await(const part of response.body){
      length+=part.length;
      if(length>max)throw Error('Unexpected download size');
      chunks.push(part);
    }
    return Buffer.concat(chunks);
  }
  const stateFile=path.join(app.getPath('userData'),'markit-update-state.json');
  function readState(){
    try{return JSON.parse(fs.readFileSync(stateFile,'utf8'))||{}}catch{return {}}
  }
  function saveState(next){
    try{fs.writeFileSync(stateFile,JSON.stringify(next))}catch{}
  }
  async function check(){
    if(checking)return;
    checking=true;
    try{
      const m=JSON.parse((await read('version.json',16384)).toString());
      const cert=fs.readFileSync(path.join(__dirname,'assets','updates.pem'));
      if(!verifiedUpdate(m,app.getVersion(),cert))return;
      if(readState().lastPromptedVersion===m.desktopVersion)return;
      const data=await read('MarkIt-Setup-x64.exe',m.desktopSizeBytes);
      if(data.length!==m.desktopSizeBytes||createHash('sha256').update(data).digest('hex')!==m.desktopSha256)return;
      saveState({lastPromptedVersion:m.desktopVersion});
      const answer=await dialog.showMessageBox({type:'info',buttons:['Restart & Update','Later'],defaultId:0,cancelId:1,
        message:'MarkIt v'+m.desktopVersion+' is ready',detail:'Restart once to install this update. Your app data stays intact.'});
      if(answer.response!==0)return;
      const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'MarkIt-'));
      const file=path.join(dir,'MarkIt-Setup-x64.exe');
      fs.writeFileSync(file,data,{flag:'wx'});
      const failure=await shell.openPath(file);
      if(!failure)app.quit();
      else dialog.showErrorBox('Update could not start',failure);
    }catch(e){console.warn('Update check failed',e.message)}
    finally{checking=false}
  }
  setTimeout(check,15000);
  setInterval(check,6*3600000);
}
module.exports={verifiedUpdate,startUpdates};
