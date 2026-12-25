export interface Asset { arch:string; name:string; size:number; sha512:string }
export interface Manifest { version:string; notes:string; files:Asset[] }
export const base:string;
export function readManifest(raw:Buffer, signature:Buffer, key:string):Manifest;
export function selectUpdate(data:Manifest,current:string,arch:string):Asset|undefined;
export function assertFile(file:Asset,size:number,digest:string):void;
