function Reformat-Key($path) {
    if (Test-Path $path) {
        $content = Get-Content -Path $path -Raw
        $content = $content.Trim()
        try {
            $decoded = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($content))
            Set-Content -Path $path -Value $decoded -NoNewline
            Write-Host "Reformatted $path"
        } catch {
            Write-Host "$path is already reformatted or invalid base64."
        }
    }
}

Reformat-Key "H:\4ubilling\pms\.tauri_keys\myapp.key"
Reformat-Key "H:\4ubilling\pms\.tauri_keys\myapp.key.pub"
