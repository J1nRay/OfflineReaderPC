// 使用同一脚本和系统引擎进行无声合成，避免更改设备音量。
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const script = fs.readFileSync('electron/voice.ts','utf8').split('String.raw`')[1].split('`;')[0]
  .replace('$utf =', '$s.SetOutputToNull()\n$utf =');
const p = spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true});
p.stderr.pipe(process.stderr);
const timeout = setTimeout(()=>{p.kill(); process.exitCode=1},10000);
let done=false;
p.on('exit',code=>{clearTimeout(timeout);process.exitCode=code || (done?0:1)});
require('node:readline').createInterface({input:p.stdout}).on('line',line=>{
  console.log(line);
  const msg=JSON.parse(line);
  if(msg.kind==='voices') p.stdin.write(JSON.stringify({kind:'start',text:'本机离线朗读测试。',voice:msg.voices[0],rate:1,token:42})+'\n');
  if(msg.kind==='done' && msg.token===42){done=true;p.stdin.end()}
});
