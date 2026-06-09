<#
.SYNOPSIS
Uploads the local datasets directory to the VPS via SCP.

.DESCRIPTION
This script safely transfers the large `datasets/` folder to the remote VPS 
over the Tailscale network. It bypasses GitHub Actions to prevent CI/CD timeouts.

.EXAMPLE
.\upload-datasets.ps1 -Host "root@100.103.7.46" -KeyPath "~/.ssh/id_rsa"
#>

param (
    [string]$HostUrl = "root@100.103.7.46",
    [string]$KeyPath = "$HOME\.ssh\id_rsa",
    [string]$TargetDir = "/root/plc-hmi-automl-demo"
)

$LocalDatasetsPath = Join-Path -Path $PSScriptRoot -ChildPath "..\datasets"

if (-Not (Test-Path $LocalDatasetsPath)) {
    Write-Error "Could not find the local datasets folder at: $LocalDatasetsPath"
    exit 1
}

if (-Not (Test-Path $KeyPath)) {
    Write-Warning "SSH Key not found at $KeyPath. Assuming SCP will use agent or password auth."
    $KeyArg = ""
} else {
    $KeyArg = "-i `"$KeyPath`""
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "🚀 Starting Universal ICS Data Library Upload to VPS" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Source: $LocalDatasetsPath"
Write-Host "Destination: ${HostUrl}:${TargetDir}"
Write-Host ""

# Ensure target directory exists
Write-Host "[1/2] Ensuring remote directory exists..." -ForegroundColor Yellow
$mkdirCmd = "ssh -o StrictHostKeyChecking=no $KeyArg $HostUrl `"mkdir -p $TargetDir`""
Invoke-Expression $mkdirCmd

# Start SCP transfer
Write-Host "[2/2] Initiating SCP transfer. This may take a while depending on your upload speed (approx 5.5GB)..." -ForegroundColor Yellow
$scpCmd = "scp -o StrictHostKeyChecking=no -r $KeyArg `"$LocalDatasetsPath`" `"${HostUrl}:${TargetDir}/`""

Write-Host "Running: $scpCmd" -ForegroundColor DarkGray
Invoke-Expression $scpCmd

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Upload completed successfully!" -ForegroundColor Green
    Write-Host "The datasets are now available on the VPS." -ForegroundColor Green
} else {
    Write-Error "❌ Upload failed. Please check your SSH connection and try again."
}
