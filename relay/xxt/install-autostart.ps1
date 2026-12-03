# 学习通助手中继（relay）开机自启
#
# 安装：pwsh -File relay/install-autostart.ps1
# 卸载：pwsh -File relay/install-autostart.ps1 -Uninstall
#
# 写入 HKCU\...\Run，登录后静默后台运行（nodew 无窗口）。

param(
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$TaskName = 'XueXiTongRelay'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'

# 找 node：优先 managed node（22.22.2），其次系统 node
$nodeCandidates = @(
    'C:\Users\123\.workbuddy\binaries\node\versions\22.22.2-6\nodew.exe',
    'C:\Users\123\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
) | Where-Object { Test-Path $_ }

if (-not $Uninstall -and -not $nodeCandidates) {
    Write-Error '找不到 node.exe（managed node 目录内）'
    exit 1
}

$relayScript = Join-Path $PSScriptRoot 'relay.mjs'

if ($Uninstall) {
    if (Get-ItemProperty -Path $RunKey -Name $TaskName -ErrorAction SilentlyContinue) {
        Remove-ItemProperty -Path $RunKey -Name $TaskName -Force
        Write-Host "已移除开机自启：$TaskName"
    } else {
        Write-Host '未安装，无需卸载'
    }
    exit 0
}

$nodeExe = $nodeCandidates[0]
$command = "`"$nodeExe`" `"$relayScript`""
Set-ItemProperty -Path $RunKey -Name $TaskName -Value $command
Write-Host "已安装开机自启：$TaskName"
Write-Host "命令：$command"
