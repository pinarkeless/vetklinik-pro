param(
    [int]$Port = 8080
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $RootDir "data"
$DbPath = Join-Path $DataDir "db.json"

if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

function Get-MimeType([string]$Path) {
    switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
        ".html" { return "text/html; charset=utf-8" }
        ".css"  { return "text/css; charset=utf-8" }
        ".js"   { return "application/javascript; charset=utf-8" }
        ".json" { return "application/json; charset=utf-8" }
        ".svg"  { return "image/svg+xml" }
        ".png"  { return "image/png" }
        ".ico"  { return "image/x-icon" }
        default { return "application/octet-stream" }
    }
}

function Send-JsonResponse($Response, [int]$StatusCode, [string]$JsonBody) {
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Bytes = [System.Text.Encoding]::UTF8.GetBytes($JsonBody)
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Response.OutputStream.Close()
}

function Read-RequestBody($Request) {
    $Reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
    try {
        return $Reader.ReadToEnd()
    } finally {
        $Reader.Close()
    }
}

$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)

try {
    $Listener.Start()
} catch {
    Write-Host "HATA: $Prefix başlatılamadı. Port kullanımda olabilir. Detay: $_" -ForegroundColor Red
    exit 1
}

Write-Host "VetKlinik Pro sunucusu çalışıyor: $Prefix" -ForegroundColor Green
Write-Host "Durdurmak için Ctrl+C tuşlarına basın." -ForegroundColor Gray

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response
        $Response.Headers.Add("Cache-Control", "no-store")

        $RawPath = $Request.Url.AbsolutePath
        $Method = $Request.HttpMethod.ToUpperInvariant()

        try {
            if ($RawPath -eq "/api/health" -and $Method -eq "GET") {
                Send-JsonResponse $Response 200 '{"ok":true,"server":"powershell-http","mode":"file-db"}'
                continue
            }

            if ($RawPath -eq "/api/db") {
                if ($Method -eq "GET") {
                    if (Test-Path $DbPath) {
                        $Content = [System.IO.File]::ReadAllText($DbPath, [System.Text.Encoding]::UTF8)
                        Send-JsonResponse $Response 200 $Content
                    } else {
                        Send-JsonResponse $Response 404 '{"error":"not_initialized"}'
                    }
                    continue
                }
                if ($Method -eq "PUT" -or $Method -eq "POST") {
                    $Body = Read-RequestBody $Request
                    # Validate JSON before writing
                    $null = $Body | ConvertFrom-Json
                    [System.IO.File]::WriteAllText($DbPath, $Body, [System.Text.UTF8Encoding]::new($false))
                    Send-JsonResponse $Response 200 '{"ok":true}'
                    continue
                }
            }

            if ($RawPath -eq "/api/reset" -and $Method -eq "POST") {
                if (Test-Path $DbPath) {
                    Remove-Item $DbPath -Force
                }
                Send-JsonResponse $Response 200 '{"ok":true}'
                continue
            }

            # Static file serving
            $RelPath = $RawPath.TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($RelPath)) {
                $RelPath = "index.html"
            }
            $RelPath = $RelPath -replace '/', [System.IO.Path]::DirectorySeparatorChar
            $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $RelPath))

            if (-not $FullPath.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
                $Response.StatusCode = 403
                $Response.OutputStream.Close()
                continue
            }

            if ((Test-Path $FullPath) -and -not (Get-Item $FullPath).PSIsContainer) {
                $Response.StatusCode = 200
                $Response.ContentType = Get-MimeType $FullPath
                $FileBytes = [System.IO.File]::ReadAllBytes($FullPath)
                $Response.ContentLength64 = $FileBytes.Length
                $Response.OutputStream.Write($FileBytes, 0, $FileBytes.Length)
                $Response.OutputStream.Close()
            } else {
                Send-JsonResponse $Response 404 '{"error":"not_found"}'
            }
        } catch {
            $ErrMsg = ($_ | Out-String) -replace '"', '\"' -replace "`r`n", ' ' -replace "`n", ' '
            Send-JsonResponse $Response 500 "{`"error`":`"$ErrMsg`"}"
        }
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
