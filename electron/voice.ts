import { app, ipcMain } from 'electron';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { EventCode } from '../events';

// 固定脚本只从标准输入接收 JSON。书籍文本作为 SpeakAsync 的纯文本参数处理。
const worker = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$utf = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf
$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf)
function Send-Result($value) { [Console]::WriteLine(($value | ConvertTo-Json -Compress)) }
try {
  $voices = @($s.GetInstalledVoices() | Where-Object Enabled | ForEach-Object { $_.VoiceInfo.Name })
  Send-Result @{kind='voices'; voices=$voices}
  $pending = $null
  $task = $reader.ReadLineAsync()
  while ($true) {
    if ($task.Wait(60)) {
      if ($null -eq $task.Result) {break}
      $cmd = ConvertFrom-Json -InputObject $task.Result
      switch ($cmd.kind) {
        'start' {
          if ($cmd.voice) { $s.SelectVoice($cmd.voice) }
          $s.Rate = [int]$cmd.rate
          $pending = $s.SpeakAsync([string]$cmd.text)
          $token = $cmd.token
        }
        'pause' { if ($s.State -eq 'Speaking') { $s.Pause() } }
        'resume' { if ($s.State -eq 'Paused') { $s.Resume() } }
        'stop' {
          $pending = $null
          if ($s.State -eq 'Paused') { $s.Resume() }
          $s.SpeakAsyncCancelAll()
        }
      }
      $task = $reader.ReadLineAsync()
    }
    if ($null -ne $pending -and $pending.IsCompleted) {
      $pending = $null
      Send-Result @{kind='done';token=$token}
    }
  }
} finally {
  $s.Dispose()
}
`;

let processHandle: ChildProcessWithoutNullStreams | undefined;
export function closeVoice() {
  const old = processHandle;
  processHandle = undefined;
  old?.kill();
}
export function registerVoice() {
  app.on('before-quit', closeVoice);
  ipcMain.on(EventCode.VOICE, (event, cmd) => {
    if (cmd.kind === 'close') return closeVoice();
    if (cmd.kind === 'open') {
      closeVoice();
      const send = (data: unknown) => {
        if (!event.sender.isDestroyed()) event.sender.send(EventCode.VOICE_EVENT, data);
      };
      const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
      const child = spawn(exe, ['-NoProfile', '-NonInteractive', '-Command', worker], { windowsHide: true });
      processHandle = child;
      const fail = () => {
        if (processHandle !== child) return;
        closeVoice();
        send({ kind: 'error' });
      };
      child.on('error', fail);
      child.on('exit', fail);
      child.stdin.on('error', fail);
      child.stderr.resume();
      createInterface({ input: child.stdout }).on('line', data => {
        if (child !== processHandle) return;
        try { send(JSON.parse(data)); } catch { fail(); }
      });
    } else if (['start', 'pause', 'resume', 'stop'].includes(cmd.kind)) {
      processHandle?.stdin.write(JSON.stringify(cmd) + '\n');
    }
  });
}
