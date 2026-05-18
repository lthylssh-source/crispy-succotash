$ErrorActionPreference = "Stop"

$envPath = Join-Path $PSScriptRoot ".env"
if (Test-Path $envPath) {
  Get-Content $envPath | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#") -or -not $line.Contains("=")) {
      return
    }

    $name, $value = $line.Split("=", 2)
    $name = $name.Trim()
    $value = $value.Trim().Trim('"').Trim("'")
    if ($name) {
      Set-Item -Path "Env:$name" -Value $value
    }
  }
}

if (-not $env:OPENAI_API_KEY) {
  Write-Host "OPENAI_API_KEY is not set."
  Write-Host "Create a .env file in this folder with:"
  Write-Host "OPENAI_API_KEY=sk-your-real-key-here"
  exit 1
}

$python = "C:\Users\L14\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if (-not (Test-Path $python)) {
  $python = "python"
}

& $python server.py
