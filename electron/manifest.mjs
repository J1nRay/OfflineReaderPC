import { createHash, verify } from 'node:crypto';

export const base = 'https://github.com/J1nRay/OfflineReaderPC/releases';
export const nameFor = (version, arch) => 'OfflineReader-'+version+'-'+arch+'.exe';
export const hash = data => createHash('sha512').update(data).digest('hex');
export function compare(a,b) {
  for (const version of [a,b]) {
    if (typeof version !== 'string' || !/^(0|[1-9]\d{0,7})(\.(0|[1-9]\d{0,7})){2}$/.test(version))
      throw Error('需要正式版本号');
  }
  const right = b.split('.');
  for (const [i,n] of a.split('.').entries()) if (n !== right[i]) return Number(n)-Number(right[i]);
  return 0;
}

export function readManifest(raw, signature, key) {
  if (raw.length > 65536 || signature.length !== 64 || !verify(null,raw,key,signature))
    throw Error('更新签名无效');
  const {product, version, notes, files} = JSON.parse(raw.toString('utf8'));
  compare(version,'0.0.0');
  if (product !== 'com.offlinereader.pc' || typeof notes !== 'string' || notes.length > 5000 ||
      !Array.isArray(files) || files.length !== 2) throw Error('更新信息无效');
  for (const arch of ['x64','ia32']) {
    const f = files.find(it => it.arch === arch);
    if (!f || f.name !== nameFor(version,arch) || !Number.isSafeInteger(f.size) || f.size < 1 ||
        f.size > 536870912 || typeof f.sha512 !== 'string' || !/^[a-f0-9]{128}$/.test(f.sha512))
      throw Error('更新文件信息无效');
  }
  return {version, notes, files};
}

export function selectUpdate(data,current,arch) {
  if (compare(data.version,current)<=0) return;
  const file = data.files.find(f=>f.arch===arch);
  if (!file) throw Error('不支持的应用架构');
  return file;
}

export function assertFile(file,size,digest) {
  if (size !== file.size || digest !== file.sha512) throw Error('安装包校验失败');
}
