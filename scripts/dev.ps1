[CmdletBinding()]
param(
    [ValidateSet("help", "infra", "app", "web", "all", "build", "down", "logs", "check", "python-syntax", "frontend-meta")]
    [string] $Command = "help",

    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]] $Service
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Invoke-External {
    param(
        [Parameter(Mandatory = $true)]
        [string] $FilePath,

        [Parameter(Mandatory = $true)]
        [string[]] $Arguments
    )

    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$FilePath $($Arguments -join ' ') exited with code $LASTEXITCODE"
    }
}

function Invoke-PythonSyntaxCheck {
    $python = Get-Command python -ErrorAction SilentlyContinue
    if ($null -ne $python) {
        Invoke-External "python" @("scripts/check-python-syntax.py")
        return
    }

    $py = Get-Command py -ErrorAction SilentlyContinue
    if ($null -ne $py) {
        Invoke-External "py" @("-3", "scripts/check-python-syntax.py")
        return
    }

    throw "Python was not found on PATH."
}

function Show-Help {
    @"
JobScraper developer commands

Usage:
  .\scripts\dev.ps1 infra          Start backing services
  .\scripts\dev.ps1 app            Build and start api + scraper + ai
  .\scripts\dev.ps1 web            Build and start web profile
  .\scripts\dev.ps1 all            Start infra, app, and web profiles
  .\scripts\dev.ps1 build          Build api + scraper images
  .\scripts\dev.ps1 down           Stop compose services
  .\scripts\dev.ps1 logs [service] Follow compose logs
  .\scripts\dev.ps1 check          Run no-network local checks
"@
}

switch ($Command) {
    "infra" {
        Invoke-External "docker" @("compose", "up", "-d", "postgres", "redis", "rabbitmq", "opensearch", "weaviate", "minio")
    }
    "app" {
        $services = if ($Service.Count -gt 0) { $Service } else { @("api", "scraper", "ai") }
        Invoke-External "docker" (@("compose", "--profile", "app", "up", "--build") + $services)
    }
    "web" {
        Invoke-External "docker" @("compose", "--profile", "app", "--profile", "web", "up", "--build", "web")
    }
    "all" {
        Invoke-External "docker" @("compose", "--profile", "app", "--profile", "web", "up", "--build")
    }
    "build" {
        $services = if ($Service.Count -gt 0) { $Service } else { @("api", "scraper", "ai") }
        Invoke-External "docker" (@("compose", "--profile", "app", "build") + $services)
    }
    "down" {
        Invoke-External "docker" @("compose", "--profile", "app", "--profile", "web", "down")
    }
    "logs" {
        Invoke-External "docker" (@("compose", "logs", "--tail", "100", "-f") + $Service)
    }
    "frontend-meta" {
        Invoke-External "node" @("scripts/check-frontend-metadata.mjs")
    }
    "python-syntax" {
        Invoke-PythonSyntaxCheck
    }
    "check" {
        Invoke-External "node" @("scripts/check-frontend-metadata.mjs")
        Invoke-PythonSyntaxCheck
    }
    default {
        Show-Help
    }
}
