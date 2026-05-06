# Force delete script
$targetPath = ".claude\worktrees\brave-mestorf-422c95"

# Try to take ownership and delete
takeown /f $targetPath /r /d Y
icacls $targetPath /grant administrators:F /t
Remove-Item -Path $targetPath -Recurse -Force -ErrorAction SilentlyContinue

# Check if still exists
if (Test-Path $targetPath) {
    Write-Host "Directory still exists, trying alternative method..."
    # Try using robocopy to purge
    robocopy "empty_temp" $targetPath /purge
    Remove-Item -Path "empty_temp" -Recurse -Force -ErrorAction SilentlyContinue
} else {
    Write-Host "Directory deleted successfully!"
}
