#Requires -Version 5.1
#Requires -RunAsAdministrator
<# Asset-only IIS update. Preserves the active backend/task/private configuration.
   Stage and validate the supplied public files locally before calling this script.
   Rollback restores the exact file backup; never changes the account database. #>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [ValidateSet('Publish','Rollback')] [string] $Mode = 'Publish',
    [ValidatePattern('^[A-Za-z0-9 ._-]+$')] [string] $SiteName = 'UOLedu',
    [string] $InstallRoot = 'C:\Apps\LiberlandAtlas',
    [ValidatePattern('^[0-9a-f]{40}$')] [string] $SourceCommit,
    [string] $RollbackRecord
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Import-Module WebAdministration
$mutex = New-Object Threading.Mutex($false, ('Global\LiberlandAtlas-' + $SiteName))
try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
if (-not $locked) { $mutex.Dispose(); throw 'Another deployment for this IIS site is running.' }
try {
$source = Split-Path $PSScriptRoot -Parent
$releases = (Resolve-Path -LiteralPath (Join-Path $InstallRoot 'releases')).Path
$site = Get-Item -LiteralPath "IIS:\Sites\$SiteName"
$gateway = (Resolve-Path -LiteralPath ([Environment]::ExpandEnvironmentVariables([string] $site.physicalPath))).Path
$active = Split-Path $gateway -Parent
if ((Split-Path $gateway -Leaf) -ne 'iis' -or (Split-Path $active -Parent) -ne $releases) { throw 'The active site is not a managed Atlas release.' }
$metadata = Get-Content -LiteralPath (Join-Path $active 'deployment.json') -Raw | ConvertFrom-Json
if ($metadata.siteName -ne $SiteName -or $metadata.release -ne (Split-Path $active -Leaf)) { throw 'Release metadata does not match IIS.' }
$task = Get-ScheduledTask -TaskName "LiberlandAtlas-$SiteName"
if ($task.Actions.WorkingDirectory -ne $active -or [string]$task.State -ne 'Running') { throw 'IIS and the running backend task do not match.' }
function Get-TextHash([string] $Path) {
    $text = [IO.File]::ReadAllText($Path).Replace("`r`n", "`n")
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($text)))).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}
function File-Hash([string] $Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Save-Json($Data, [string] $Path) { [IO.File]::WriteAllText($Path, ($Data | ConvertTo-Json -Depth 10), (New-Object Text.UTF8Encoding($false))) }
function Replace-File([string] $From, [string] $To) {
    New-Item -ItemType Directory -Path (Split-Path $To -Parent) -Force | Out-Null
    $temp = $To + '.atlas-' + [guid]::NewGuid().ToString('N')
    Copy-Item -LiteralPath $From -Destination $temp
    try {
        if (Test-Path -LiteralPath $To) {
            # Windows PowerShell 5.1 coerces a null string argument to an empty
            # path. Supply a real temporary backup path to File.Replace instead.
            $previous = $To + '.atlas-previous-' + [guid]::NewGuid().ToString('N')
            [IO.File]::Replace($temp, $To, $previous)
            Remove-Item -LiteralPath $previous -Force
        }
        else { [IO.File]::Move($temp, $To) }
    } finally { if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force } }
}
function Restore-Files($Record, [string] $Backup) {
    foreach ($entry in $Record.files) {
        $target = Join-Path $active $entry.path
        if ($entry.existed) { Replace-File (Join-Path $Backup $entry.path) $target }
        elseif (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
    }
}
if ($Mode -eq 'Rollback') {
    $RollbackRecord = (Resolve-Path -LiteralPath $RollbackRecord).Path
    $backup = Split-Path $RollbackRecord -Parent
    $backupRoot = (Resolve-Path -LiteralPath (Join-Path $InstallRoot 'private\backups')).Path
    if ((Split-Path $backup -Parent) -ne $backupRoot) { throw 'Rollback record must be inside an Atlas private backup.' }
    $record = Get-Content -LiteralPath $RollbackRecord -Raw | ConvertFrom-Json
    if ($record.siteName -ne $SiteName -or $record.activeRelease -ne $active) { throw 'Rollback record targets a different release.' }
    $marker = Get-Content -LiteralPath (Join-Path $active 'public\atlas-premium-assets.json') -Raw | ConvertFrom-Json
    if ($marker.update -ne $record.update) { throw 'A later asset update is active. Review before rollback.' }
    foreach ($entry in $record.expected) {
        if ((File-Hash (Join-Path $active $entry.path)) -ne $entry.sha256) { throw 'Active assets changed after this update. Review before rollback.' }
    }
    foreach ($entry in $record.files) {
        if ($entry.existed -and (File-Hash (Join-Path $backup $entry.path)) -ne $entry.previousSha256) { throw "Backup checksum failed: $($entry.path)" }
    }
    if ($PSCmdlet.ShouldProcess($SiteName, "Restore asset backup $($record.update)")) { Restore-Files $record $backup; Write-Host 'Previous public assets restored. Backend/task/database were retained.' }
    return
}
if (-not $SourceCommit) { throw 'Supply the reviewed full SourceCommit SHA.' }
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'premium-assets-manifest.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest.baseline) {
    $file = Join-Path $active $entry.path
    $hash = if ($entry.text) { Get-TextHash $file } else { File-Hash $file }
    if ($hash -ne $entry.sha256) { throw "Active baseline differs: $($entry.path). Review server edits before publishing." }
}
foreach ($entry in $manifest.files) {
    if ($entry.path -notmatch '^public/(?:certificates\.js|study\.css|images/(?:cropped-liberland-512x512-1\.png|atlas-premium-v3/[a-z-]+-master\.(?:svg|png)))$') { throw 'Unexpected deployment file.' }
    if ((File-Hash (Join-Path $source $entry.path)) -ne $entry.sha256) { throw "Source checksum failed: $($entry.path). Use the reviewed commit ZIP without line-ending conversion." }
}
$origin = [string]$metadata.publicOrigin
$beforeConfig = Invoke-RestMethod -Uri "$origin/api/config" -TimeoutSec 15
$beforeCourses = Invoke-RestMethod -Uri "$origin/api/courses" -TimeoutSec 15
if ($beforeConfig.payments.mode -ne 'test' -or $beforeConfig.demoMode -ne $false) { throw 'Unexpected public payment/account configuration. Review before publishing.' }
if (-not $PSCmdlet.ShouldProcess($SiteName, 'Back up and publish only Premium V3 public assets; verify HTTPS checksums')) { return }
$id = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-premium-assets-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$backup = Join-Path $InstallRoot "private\backups\$id"
New-Item -ItemType Directory -Path $backup | Out-Null
$paths = @($manifest.files | ForEach-Object { $_.path }) + @('public/atlas-premium-assets.json')
$previous = @()
foreach ($file in $paths) {
    $target = Join-Path $active $file
    $existed = Test-Path -LiteralPath $target -PathType Leaf
    $hash = $null
    if ($existed) {
        $copy = Join-Path $backup $file
        New-Item -ItemType Directory -Path (Split-Path $copy -Parent) -Force | Out-Null
        Copy-Item -LiteralPath $target -Destination $copy
        $hash = File-Hash $target
        if ((File-Hash $copy) -ne $hash) { throw "Backup verification failed: $file" }
    }
    $previous += @{path=$file;existed=$existed;previousSha256=$hash}
}
$record = @{update=$id;siteName=$SiteName;activeRelease=$active;sourceCommit=$SourceCommit;files=$previous;expected=$manifest.files}
$recordPath = Join-Path $backup 'rollback.json'
Save-Json $record $recordPath
Write-Host "Verified asset backup and rollback record: $recordPath"
# Images, CSS, then renderer: no interval with new markup and missing assets.
$ordered = @($manifest.files | Where-Object { $_.path -like 'public/images/*' }) + @($manifest.files | Where-Object { $_.path -eq 'public/study.css' }) + @($manifest.files | Where-Object { $_.path -eq 'public/certificates.js' })
try {
    foreach ($entry in $ordered) { Replace-File (Join-Path $source $entry.path) (Join-Path $active $entry.path) }
    Save-Json @{update=$id;sourceCommit=$SourceCommit;deployedAt=[DateTime]::UtcNow.ToString('o')} (Join-Path $active 'public\atlas-premium-assets.json')
    $nonce = [guid]::NewGuid().ToString('N')
    $download = Join-Path $backup 'verify-download'
    foreach ($entry in $manifest.files) {
        $url = "$origin/" + $entry.path.Substring(7) + "?v=$nonce"
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $download -TimeoutSec 30
        if ((File-Hash $download) -ne $entry.sha256) { throw "Public asset checksum failed: $($entry.path)" }
    }
    Remove-Item -LiteralPath $download -Force
    $marker = Invoke-RestMethod -Uri "$origin/atlas-premium-assets.json?v=$nonce" -TimeoutSec 15
    $afterConfig = Invoke-RestMethod -Uri "$origin/api/config?v=$nonce" -TimeoutSec 15
    $afterCourses = Invoke-RestMethod -Uri "$origin/api/courses?v=$nonce" -TimeoutSec 15
    if ($marker.sourceCommit -ne $SourceCommit -or ($beforeConfig | ConvertTo-Json -Depth 8 -Compress) -ne ($afterConfig | ConvertTo-Json -Depth 8 -Compress) -or ($beforeCourses | ConvertTo-Json -Depth 8 -Compress) -ne ($afterCourses | ConvertTo-Json -Depth 8 -Compress)) { throw 'Public marker, account/payment settings or catalogue changed unexpectedly.' }
    foreach ($page in @('index.html','portal.html','checkout.html','payment-return.html')) {
        $response = Invoke-WebRequest -UseBasicParsing -Uri "$origin/${page}?v=$nonce" -TimeoutSec 15
        if ($response.StatusCode -ne 200) { throw "Public route failed: $page" }
    }
} catch {
    $failure = $_.Exception.Message
    Restore-Files $record $backup
    throw "Asset publish failed; previous files restored: $failure. Rollback record: $recordPath"
}
Write-Host "Premium V3 assets verified over HTTPS. Source commit: $SourceCommit"
Write-Host "Rollback record: $recordPath"
} finally { $mutex.ReleaseMutex(); $mutex.Dispose() }
