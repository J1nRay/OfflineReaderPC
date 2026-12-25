# Only run installations that use the QA app IDs and dedicated directories.
param([ValidateSet('x64','ia32')][string]$Arch)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../release/installer-check").Path
$target=Join-Path $root "installed-$Arch"

$product="OfflineReaderQA$Arch"
$exe=Join-Path $target "$product.exe"
$log=Join-Path $root "$Arch.log"
$uninstall='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
function Get-QARegistration {
  Get-ChildItem $uninstall | Get-ItemProperty | Where-Object { $_.DisplayName -like "$product *" }
}
if ((Test-Path $log) -or (Test-Path $target) -or (Get-QARegistration)) {throw 'QA destination already exists'}
if (!(Test-Path "$root/update.sig")) {throw 'Missing test signature'}
foreach ($version in '1.9.0','2.0.0'){
  $installer="$root/artifacts/$Arch/$version/OfflineReader-$version-$Arch.exe"

  $res=Start-Process -FilePath $installer -WindowStyle Hidden -ArgumentList "/S /currentuser /D=$target" -Wait -PassThru
  if ($res.ExitCode -ne 0 -or !(Test-Path $exe)) {throw "Failed to install $version"}
  if ((Get-Item $exe).VersionInfo.ProductVersion -notlike "$version*") {throw 'Wrong installed version'}
  $app=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru
  if (!$app.WaitForExit(75000) -or $app.ExitCode -ne 0) {throw "QA failed at $version"}
  Get-Content $log -Tail 6
}
$deadline=(Get-Date).AddSeconds(95)
do {
  Start-Sleep -Seconds 1
  $ready=(Test-Path $exe) -and (Get-Item $exe).VersionInfo.ProductVersion -like '2.0.1*'
  if ((Get-Date) -gt $deadline) {throw 'Upgraded application not found'}
} until ($ready)
if ($Arch -eq 'ia32'){
  Start-Sleep -Seconds 4
  if (Select-String -Path $log -Pattern '^2.0.1 start') {throw 'Unexpected restart'}
  Start-Process -FilePath $exe -WindowStyle Hidden -PassThru | Wait-Process -Timeout 60
}
for ($i=0;$i -lt 45;$i++){
  if (Select-String -Path $log -Pattern '^2.0.1 PASS') {break}
  Start-Sleep -Seconds 1
}
Get-Content $log -Tail 7
if (!(Select-String -Path $log -Pattern '^2.0.1 PASS')) {throw 'Final data check failed'}
$items=@(Get-QARegistration)
if ($items.Count -ne 1 -or $items[0].DisplayVersion -ne '2.0.1') {throw 'Unexpected uninstall registry entries'}
Write-Output "$Arch upgrade passed"
