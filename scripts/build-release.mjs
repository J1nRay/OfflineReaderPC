import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicKey, sign } from 'node:crypto';
import { join } from 'node:path';
import { hash, nameFor, readManifest } from '../electron/manifest.mjs';
export const npm=(...args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{stdio:'inherit'});
export function build(version,dir,privateKey,notes) {
  const pub=createPublicKey(privateKey).export({type:'spki',format:'pem'});
  process.env.READER_PUBLIC_KEY=pub;
  npm('test');
  npm('run','build');
  const files=['x64','ia32'].map(arch=>{
    const folder=join(dir,arch);
    execFileSync(process.execPath,['builder.cjs','--win32='+arch],{
      stdio:'inherit',env:{...process.env,READER_BUILD_DIR:folder}
    });
    const exe=readFileSync(join(folder,arch==='x64'?'win-unpacked':'win-ia32-unpacked','OfflineReader.exe'));
    if (exe.readUInt16LE(exe.readUInt32LE(60)+4)!==(arch==='x64'?0x8664:0x14c)) throw Error('架构错误');
    const name=nameFor(version,arch);
    const buf=readFileSync(join(folder,name));
    return {name,arch,size:buf.length,sha512:hash(buf)};
  });
  const raw=Buffer.from(JSON.stringify({product:'com.offlinereader.pc',version,notes,files}));
  const sig=sign(null,raw,privateKey);
  readManifest(raw,sig,pub);
  writeFileSync(join(dir,'update.json'),raw);
  writeFileSync(join(dir,'update.sig'),sig);
}
