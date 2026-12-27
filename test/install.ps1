# Installs, leaves a stray file behind, installs again, and checks what is left. Windows only.
param([string]$setup)
$ErrorActionPreference = "Stop"; $dir = "$env:LOCALAPPDATA\Programs\climate-change"; $exe = "$dir\Climate Change.exe"; $saves = "$env:APPDATA\Climate Change Saves"
function Ok($x, $what) { if (-not $x) { throw "FAILED: $what" }; Write-Host "ok    $what" }
function Install { $t = Get-Date; $p = Start-Process $setup -ArgumentList "/S" -PassThru -Wait; Ok ($p.ExitCode -eq 0) "installer finished with code $($p.ExitCode) in $([int]((Get-Date) - $t).TotalSeconds)s"; Ok (Test-Path $exe) "the game is in $dir" }
Install; $n = (Get-ChildItem $dir -Recurse -File).Count
Set-Content "$dir\left-over.txt" "old"; New-Item -ItemType Directory "$dir\old-folder" | Out-Null; Set-Content "$dir\old-folder\a.txt" "old"; New-Item -ItemType Directory -Force $saves | Out-Null; Set-Content "$saves\keep-me.txt" "save"
$run = Start-Process $exe -PassThru; Start-Sleep 6; Ok (-not $run.HasExited) "the installed game starts and stays open"
Install; Ok (-not (Test-Path "$dir\left-over.txt")) "a stray file from before is gone"; Ok (-not (Test-Path "$dir\old-folder")) "a stray folder from before is gone"
Ok ((Get-ChildItem $dir -Recurse -File).Count -eq $n) "exactly the same $n files as a first install"; Ok (Test-Path "$saves\keep-me.txt") "saves are kept"
foreach ($i in 1..3) { Remove-Item "$dir\Uninstall Climate Change.exe"; Set-Content "$dir\left-over.txt" "old"; Install; Ok (-not (Test-Path "$dir\left-over.txt")) "a broken old install is cleared too" }
Ok (Test-Path "$([Environment]::GetFolderPath('Desktop'))\Climate Change.lnk") "there is a desktop shortcut"
Remove-Item "$saves\keep-me.txt"
