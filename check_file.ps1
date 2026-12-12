$content = Get-Content src/views/StudioDesktopView.tsx -Encoding Byte
$text = [System.Text.Encoding]::UTF8.GetString($content)
$lines = $text.Split("`n")
for ($i = 345; $i -le 355; $i++) {
    if ($i -lt $lines.Length) {
        Write-Host ("Line {0}: \"{1}\" (len={2})" -f ($i+1), $lines[$i].Replace("`r",''))
    }
}