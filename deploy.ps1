param(
    [string]$TomcatHome = "C:\Users\hp\Downloads\apache-tomcat-10.1.61-windows-x64\apache-tomcat-10.1.61",
    [string]$DbPath = "C:\Users\hp\techcert-data\techcert.db"
)

$ErrorActionPreference = "Stop"

if (-not $env:TECHCERT_ADMIN_API_KEY) {
    Write-Host "Set TECHCERT_ADMIN_API_KEY first." -ForegroundColor Red
    exit 1
}
if ($env:TECHCERT_ADMIN_API_KEY.Length -lt 16) {
    Write-Host "Warning: the admin API key is shorter than 16 characters (fine for local tests only)." -ForegroundColor Yellow
}
if (-not (Test-Path "$TomcatHome\bin\catalina.bat")) {
    Write-Host "Tomcat not found in $TomcatHome" -ForegroundColor Red
    exit 1
}

mvn clean package
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed." -ForegroundColor Red
    exit 1
}

$env:CATALINA_HOME = $TomcatHome
$env:TECHCERT_DB_PATH = $DbPath

# The test timer must never reach a real deployment.
Remove-Item Env:TECHCERT_TEST_ATTEMPT_SECONDS -ErrorAction SilentlyContinue

Remove-Item "$TomcatHome\webapps\techcert-api*" -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item target\techcert-api.war "$TomcatHome\webapps\"

& "$TomcatHome\bin\startup.bat"
