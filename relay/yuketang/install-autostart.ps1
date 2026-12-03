<#
  秘书团中继开机自启安装/卸载脚本。

  用法（PowerShell 5.1 或 7 均可）：
    pwsh -File relay/install-autostart.ps1            # 安装开机自启（无窗口）
    pwsh -File relay/install-autostart.ps1 -Uninstall # 卸载

  原理：写 HKCU\Software\Microsoft\Windows\CurrentVersion\Run 启动项，
  优先用 nodew.exe（无控制台窗口）；找不到时退回 node.exe（登录时会闪一下窗口）。
#>
param([switch]$Uninstall)

$ErrorActionPreference = 'Stop'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$Name = 'YuketangRelay'
$Script = Join-Path $PSScriptRoot 'relay.mjs'

if ($Uninstall) {
  if (Test-Path $RunKey) {
    Remove-ItemProperty -Path $RunKey -Name $Name -ErrorAction SilentlyContinue
  }
  Write-Host '已移除雨课堂中继的开机自启。'
  exit 0
}

if (-not (Test-Path $Script)) {
  Write-Host "找不到 relay.mjs：$Script"
  exit 1
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host '未找到 node 命令，请先安装 Node.js。'
  exit 1
}

$nodeExe = $nodeCmd.Source
$nodew = Join-Path (Split-Path $nodeExe) 'nodew.exe'
if (Test-Path $nodew) {
  $runner = $nodew
} else {
  $runner = $nodeExe
  Write-Host '未找到 nodew.exe，将退回 node.exe（登录时会闪一个控制台窗口）。'
}

$cmd = '"' + $runner + '" "' + $Script + '"'

if (-not (Test-Path $RunKey)) {
  New-Item -Path $RunKey -Force | Out-Null
}
New-ItemProperty -Path $RunKey -Name $Name -Value $cmd -PropertyType String -Force | Out-Null

Write-Host '已设置开机自启：'
Write-Host "  名称：$Name"
Write-Host "  命令：$cmd"
Write-Host '下次登录 Windows 时中继会自动在后台运行（无窗口）。'
