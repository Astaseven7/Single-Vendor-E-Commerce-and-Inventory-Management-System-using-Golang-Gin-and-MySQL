param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$exe = Join-Path $env:TEMP 'mono-recovery.exe'
$listener = Get-NetTCPConnection -State Listen -LocalPort 8080 -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue
if ($listener) {
    $old = Get-Process -Id $listener.OwningProcess
    if ($old.Path -ne $exe) { throw 'Port 8080 digunakan proses lain. Hentikan backend MONO lama terlebih dahulu.' }
}
$config = Join-Path $HOME '.mono-recovery.env'
if (Test-Path -LiteralPath $config) { throw "Konfigurasi sudah ada di $config. Periksa file tersebut agar pengaturan lama tidak tertimpa." }
if ($CheckOnly) { Write-Output 'Pemeriksaan selesai.'; return }
$sender = (Read-Host 'Gmail PENGIRIM OTP MONO').Trim()
if ($sender -notmatch '^[a-zA-Z0-9._+-]+@gmail\.com$') { throw 'Masukkan alamat Gmail pengirim yang valid.' }
Write-Host 'Buat sandi aplikasi di https://myaccount.google.com/apppasswords dengan akun pengirim. Aktifkan Verifikasi 2 Langkah terlebih dahulu.'
while ($true) {
    $secret = Read-Host 'Tempel sandi aplikasi Google 16 karakter (bukan OTP atau password login). Enter kosong untuk batal' -AsSecureString
    if ($secret.Length -eq 0) { $secret.Dispose(); return }
    $credentials = [PSCredential]::new($sender,$secret)
    $pass = $credentials.GetNetworkCredential().Password -replace '\s',''
    if ($pass -match '^[A-Za-z0-9]{16}$') { break }
    Write-Warning "Terbaca $($pass.Length) karakter tanpa spasi. Salin semua 16 karakter dari Google lalu coba lagi."
    $pass = $null
    $credentials = $null
    $secret.Dispose()
}
try {
    $file = New-Item -Path $config -ItemType File
    $acl = Get-Acl -LiteralPath $config
    $acl.SetAccessRuleProtection($true,$false)
    $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl.SetAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','Allow'))
    Set-Acl -LiteralPath $config -AclObject $acl
    Set-Content -LiteralPath $config -Encoding ascii -Value @("MONO_GMAIL=$sender","MONO_GMAIL_APP_PASSWORD=$pass")
} finally {
    $pass = $null
    $credentials = $null
    $secret.Dispose()
}
if (!$listener) {
    go build -buildvcs=false -o $exe .
    if ($LASTEXITCODE -ne 0) { throw 'Build gagal. Konfigurasi sudah tersimpan.' }
} else {
    Stop-Process -InputObject $old -ErrorAction Stop
    $old.WaitForExit()
}
Start-Process -FilePath $exe -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
Start-Sleep -Seconds 2
$health = Invoke-RestMethod 'http://127.0.0.1:8080/api/health'
Write-Output "Konfigurasi tersimpan. Status backend $($health.status). Coba Send code di halaman Forgot Password."
