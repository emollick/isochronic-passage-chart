# make-zip.ps1 — zips dist/ into dist-site.zip with forward-slash entry names
# (Netlify cannot serve backslash entries from .NET's CreateFromDirectory).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $root 'dist'
$zipPath = Join-Path $root 'dist-site.zip'
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
$base = $distDir + [IO.Path]::DirectorySeparatorChar
Get-ChildItem $distDir -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($base.Length).Replace([IO.Path]::DirectorySeparatorChar, '/')
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null
}
$zip.Dispose()
$len = (Get-Item $zipPath).Length
if ($len -lt 500000) { Write-Error "zip too small: $len bytes" }
Write-Output "zip ok: $len bytes"
