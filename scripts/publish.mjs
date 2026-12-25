import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Compare GitHub's SHA-256 with the exact local artifacts, including the signature.
export function publish(api, tag, commit, files, notes) {
  const expected=files.map(({name,path})=>({
    name,path,digest:'sha256:'+createHash('sha256').update(readFileSync(path)).digest('hex')
  }));
  let release=api.find(tag) || api.create(tag,commit,notes);
  function missing(r) {
    if (r.tag_name!==tag || r.target_commitish!==commit || r.prerelease ||
        r.assets.some(a=>!expected.some(f=>a.name===f.name && a.digest===f.digest && a.state==='uploaded')))
      throw Error('远端版本或文件冲突，已停止发布');
    return expected.filter(f=>!r.assets.some(a=>a.name===f.name));
  }
  const pending=missing(release);
  if (!release.draft) {
    if (pending.length) throw Error('已发布版本不可覆盖');
    return;
  }
  for (const item of pending) api.upload(tag,item.path);
  release=api.read(release.id);
  if (!release.draft || missing(release).length) throw Error('草稿文件不完整');
  api.publish(release.id);
}
