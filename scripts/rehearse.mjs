import { generateKeyPairSync } from 'node:crypto';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { build } from './build-release.mjs';

const {version}=JSON.parse(readFileSync('package.json','utf8'));
build(version,resolve('release','rehearsal'),generateKeyPairSync('ed25519').privateKey,'仅供本地演练');
