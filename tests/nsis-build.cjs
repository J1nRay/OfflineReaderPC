/** Build isolated Windows installers only. No installation, real signing or publication. */
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const builder=require('electron-builder');
const root=path.resolve('release/installer-check');
const runtime=require('electron/package.json').version;
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const key=publicKey.export({type:'spki',format:'pem'});
async function main(){
  const {hash,nameFor}=await import('../electron/manifest.mjs');
  execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{stdio:'inherit',env:{...process.env,READER_PUBLIC_KEY:key}});
  const version='2.0.1',files=[];
  for (const arch of ['x64','ia32']){
    const projectDir=path.join(root,arch);
    const productName='OfflineReaderQA'+arch;
    fs.mkdirSync(projectDir,{recursive:true});
    for(const v of [version,'2.0.0','1.9.0']){
      const old=v==='1.9.0';
      if(old) require('@electron/asar').extractAll('release/win-unpacked/resources/app.asar',projectDir);
      else for(const folder of ['dist','dist-electron']) fs.cpSync(folder,path.join(projectDir,folder),{recursive:true});
      const mainFile=path.join(projectDir,'dist-electron/main.js');
      if(!old&&!fs.readFileSync(mainFile,'utf8').includes(key.split('\n')[1])) throw Error('QA public key missing');
      fs.writeFileSync(path.join(projectDir,'package.json'),JSON.stringify({name:productName.toLowerCase(),version:v,main:'probe.cjs',description:'Local installer test',author:'QA'}));
      fs.writeFileSync(path.join(projectDir,'probe.cjs'),'const root='+JSON.stringify(root)+';\n'+fs.readFileSync('tests/nsis-probe.cjs','utf8'));
      const name=nameFor(v,arch);
      await builder.build({projectDir,targets:builder.Platform.WINDOWS.createTarget(['nsis'],builder.Arch[arch]),publish:'never',config:{
        appId:'com.offlinereader.qa.'+arch,productName,electronVersion:runtime,electronDist:path.resolve('node_modules/.cache/reader'),
        electronLanguages:['zh-CN','zh-TW','en-US'],directories:{output:path.join(root,'artifacts',arch,v)},artifactName:name,
        files:['probe.cjs','dist','dist-electron','!node_modules/**/*'],win:{icon:path.resolve('public/icons/icon.ico')},
        nsis:{oneClick:false,allowToChangeInstallationDirectory:true,createDesktopShortcut:false,createStartMenuShortcut:false}
      }});
      if(v===version){
        const buf=fs.readFileSync(path.join(root,'artifacts',arch,v,name));
        files.push({name,arch,size:buf.length,sha512:hash(buf)});
      }
    }
  }
  const raw=Buffer.from(JSON.stringify({product:'com.offlinereader.pc',version,notes:'QA',files}));
  fs.writeFileSync(path.join(root,'update.json'),raw);
  fs.writeFileSync(path.join(root,'update.sig'),crypto.sign(null,raw,privateKey));
}
main().catch(e=>{console.error(e);process.exitCode=1});
