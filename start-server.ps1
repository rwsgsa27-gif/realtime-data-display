param(
  [int]$Port = 8080
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port"

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $requestPath = $context.Request.Url.AbsolutePath.TrimStart("/")
  if ([string]::IsNullOrWhiteSpace($requestPath)) { $requestPath = "index.html" }
  $localPath = Join-Path $root $requestPath

  if (-not (Test-Path $localPath)) {
    $context.Response.StatusCode = 404
    $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $context.Response.Close()
    continue
  }

  $ext = [System.IO.Path]::GetExtension($localPath).ToLowerInvariant()
  $contentType = switch ($ext) {
    ".html" { "text/html" }
    ".css" { "text/css" }
    ".js" { "application/javascript" }
    ".json" { "application/json" }
    ".png" { "image/png" }
    ".jpg" { "image/jpeg" }
    ".jpeg" { "image/jpeg" }
    ".xlsx" { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }
    ".pptx" { "application/vnd.openxmlformats-officedocument.presentationml.presentation" }
    default { "application/octet-stream" }
  }

  $context.Response.ContentType = $contentType
  $fileBytes = [System.IO.File]::ReadAllBytes($localPath)
  $context.Response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
  $context.Response.Close()
}
