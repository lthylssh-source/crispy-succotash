$ErrorActionPreference = "Stop"

if (-not $env:OPENAI_API_KEY) {
  Write-Host "OPENAI_API_KEY is not set."
  Write-Host "Set it first, for example:"
  Write-Host '$env:OPENAI_API_KEY = "sk-..."'
  exit 1
}

$python = "C:\Users\L14\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if (-not (Test-Path $python)) {
  $python = "python"
}

& $python server.py
