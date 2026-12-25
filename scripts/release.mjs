import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, realpathSync } from 'node:fs';
import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { join, resolve, relative, basename, dirname, isAbsolute, sep } from 'node:path';
import { compare, hash, readManifest, assertFile } from '../electron/manifest.mjs';
import { publish } from './publish.mjs';

const passphrase=process.env.READER_KEY_PASSWORD;
delete process.env.READER_KEY_PASSWORD;
const keyPath=process.env.READER_SIGNING_KEY;
const run=(bin,...args)=>execFileSync(bin,args,{encoding:'utf8'}).trim();
const git=(...args)=>run('git',...args);
import { build, npm } from './build-release.mjs';
const pkg=()=>JSON.parse(readFileSync('package.json','utf8'));
const repo='J1nRay/OfflineReaderPC';
const endpoint='repos/'+repo+'/releases';
const api=(...args)=>JSON.parse(run('gh','api',...args));
const github={
  find:tag=>api('--paginate','--slurp',endpoint+'?per_page=100').flat().find(r=>r.tag_name===tag),
  create:(tag,sha,notes)=>api(endpoint,'-f','tag_name='+tag,'-f','target_commitish='+sha,'-f','body='+notes,'-F','draft=true'),
  upload:(tag,file)=>run('gh','release','upload',tag,file,'--repo',repo),
  read:id=>api(endpoint+'/'+id),
  publish:id=>api(endpoint+'/'+id,'-X','PATCH','-F','draft=false','-f','make_latest=true')
};



function main(){
  const [version,...extra]=process.argv.slice(2);
  if (extra.length) throw Error('请仅指定版本号');

  if (!keyPath || !passphrase || passphrase.length<16) throw Error('请指定仓库外的密钥路径和至少 16 位口令');
  const outside=relative(realpathSync('.'),realpathSync(dirname(resolve(keyPath))));
  if (outside!=='..' && !outside.startsWith('..'+sep) && !isAbsolute(outside)) throw Error('密钥必须在仓库外');
  const pubFile='update-public.pem';
  if (version==='--init'){
    if (existsSync(pubFile)) throw Error('已有公钥，请勿重复初始化');
    const {privateKey,publicKey}=generateKeyPairSync('ed25519');
    writeFileSync(keyPath,privateKey.export({format:'pem',type:'pkcs8',cipher:'aes-256-cbc',passphrase}),{flag:'wx',mode:0o600});
    writeFileSync(pubFile,publicKey.export({type:'spki',format:'pem'}),{flag:'wx'});
    return;
  }
  const current=pkg().version;
  const order=compare(version,current);
  const tag='v'+version;
  const dir=resolve('release','publish',tag);
  const key=createPrivateKey({key:readFileSync(keyPath),passphrase});
  const pub=readFileSync(pubFile);
  if (key.asymmetricKeyType!=='ed25519' || !createPublicKey(key).equals(createPublicKey(pub))) throw Error('公私钥不匹配');
  if (order<0 || git('branch','--show-current')!=='main' || git('status','--porcelain') ||
      !/^(git@github\.com:|https:\/\/github\.com\/)J1nRay\/OfflineReaderPC(\.git)?$/i.test(git('remote','get-url','--push','origin')))
    throw Error('请检查版本、main 分支、工作区与远端');
  if (!api('repos/'+repo).permissions.push) throw Error('缺少发布权限');
  const tagExists=git('tag','--list',tag);
  if (order>0){
    if(tagExists || git('ls-remote','origin','refs/tags/'+tag) || github.find(tag)) throw Error('版本已存在');
    mkdirSync(dir,{recursive:true});
    const notes=existsSync('release-notes.md')?readFileSync('release-notes.md','utf8').trim():git('log','-1','--format=%s');
    npm('version',version,'--no-git-tag-version','--ignore-scripts');
    try {
      build(version,dir,key,notes);
    } catch(e) {
      npm('version',current,'--no-git-tag-version','--ignore-scripts');
      throw e;
    }
    git('commit','-m','release: '+tag,'--','package.json','package-lock.json');
    git('tag',tag);
  }
  const sha=git('rev-parse','HEAD');
  if (sha!==git('rev-parse',tag+'^{commit}')) throw Error('标签与提交不一致');
  const raw=join(dir,'update.json'), sig=join(dir,'update.sig');
  const data=readManifest(readFileSync(raw),readFileSync(sig),pub);
  if (data.version!==version) throw Error('版本不符');
  const assets=data.files.map(f=>{
    const path=join(dir,f.arch,f.name), buf=readFileSync(path);
    assertFile(f,buf.length,hash(buf));
    return path;
  });
  git('push','--atomic','origin','HEAD:main','refs/tags/'+tag);
  publish(github,tag,sha,[raw,sig,...assets].map(path=>({path,name:basename(path)})),data.notes);
  console.log('发布完成',tag);
}
main();
