# Store only a per-user Windows DPAPI envelope and an encrypted Ed25519 key.
param([switch]$Initialize, [switch]$Check, [string]$Version)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'OfflineReaderSigning'
$envelope = Join-Path $folder 'password.dpapi'
$env:READER_SIGNING_KEY = Join-Path $folder 'private.pem'
$public = Join-Path $PSScriptRoot '../update-public.pem'
if ($Initialize) {
  if ((Test-Path $folder) -or (Test-Path $public)) { throw 'Signing configuration exists' }
  New-Item -ItemType Directory -Path $folder | Out-Null
  $bytes = New-Object byte[] 48
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
  $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $envelope -Encoding ASCII -NoNewline
}
$secret = Get-Content -Raw -LiteralPath $envelope | ConvertTo-SecureString
try {
  $env:READER_KEY_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
  if ($Initialize -or $Check) {
    node (Join-Path $PSScriptRoot 'signing.mjs') $([bool]$Initialize)
  } else {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected version number' }
    if (!(Get-Command gh -ErrorAction SilentlyContinue)) {
      $env:PATH += ";$env:ProgramFiles\GitHub CLI"
    }
    npm.cmd run release -- $Version
  }
  if ($LASTEXITCODE -ne 0) { throw 'Signing or release failed' }
} finally {
  Remove-Item Env:READER_KEY_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:READER_SIGNING_KEY -ErrorAction SilentlyContinue
}
