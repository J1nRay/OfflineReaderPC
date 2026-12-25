import {createPrivateKey,generateKeyPairSync,sign,verify} from 'node:crypto';
import {writeFileSync,readFileSync} from 'node:fs';
const key=process.env.READER_SIGNING_KEY;
const passphrase=process.env.READER_KEY_PASSWORD;
if (!key || !passphrase) throw Error('Run signing.ps1');
const pub=new URL('../update-public.pem',import.meta.url);
if (process.argv[2]==='True') {
  const pair=generateKeyPairSync('ed25519');
  writeFileSync(key,pair.privateKey.export({format:'pem',type:'pkcs8',cipher:'aes-256-cbc',passphrase}),{flag:'wx',mode:0o600});
  writeFileSync(pub,pair.publicKey.export({type:'spki',format:'pem'}),{flag:'wx'});
}
const privateKey=createPrivateKey({key:readFileSync(key),passphrase});
const sample=Buffer.from('OfflineReader release signing check');
if(!verify(null,sample,readFileSync(pub),sign(null,sample,privateKey))) throw Error('Key mismatch');
console.log('Signing key verified');
