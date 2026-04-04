$keyPath = "H:\4ubilling\pms\.tauri_keys\myapp.key"
if (Test-Path $keyPath) {
    # Set the path variable (Tauri v2 CLI will read the file and its comment)
    $env:TAURI_SIGNING_PRIVATE_KEY_PATH = $keyPath
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
    Write-Host "Signing key path set: $keyPath"
    npm run tauri build
} else {
    Write-Error "Private key not found at $keyPath"
}
