# MarkIt Campus — Stylish Windows GUI Installation Wizard (Light & Dark Themes)
# Launches via MarkIt-Campus-Setup.vbs with zero CMD console window
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$AppRoot = $PSScriptRoot
$PkgPath = Join-Path $AppRoot 'package.json'
if (!(Test-Path -LiteralPath $PkgPath)) {
  [System.Windows.Forms.MessageBox]::Show(
    "package.json was not found in:`n$AppRoot`nPlease extract the full MarkIt-Desktop-Setup.zip folder first.",
    "MarkIt Campus Setup Wizard",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Error
  ) | Out-Null
  exit 1
}

$Pkg = Get-Content -LiteralPath $PkgPath -Raw | ConvertFrom-Json
$AppVersion = if ($Pkg.version) { $Pkg.version } else { '1.0.0' }
$LogoIco = Join-Path $AppRoot 'assets\markit_logo.ico'
$LogoJpg = Join-Path $AppRoot 'assets\markit_logo.jpg'
$DefaultInstallDir = Join-Path $env:LOCALAPPDATA 'Programs\MarkIt Campus'

# Detect Windows App Dark/Light preference cleanly
$script:IsDark = $true
try {
  $regTheme = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -Name 'AppsUseLightTheme' -ErrorAction SilentlyContinue
  if ($null -ne $regTheme -and $regTheme.AppsUseLightTheme -eq 1) {
    $script:IsDark = $false
  }
} catch {}

# Palettes (Amethyst-Violet / Indigo / Cyan — zero green, zero yellow)
$ThemeLight = @{
  SidebarBg     = [System.Drawing.Color]::FromArgb(22, 14, 64)
  SidebarCard   = [System.Drawing.Color]::FromArgb(36, 24, 96)
  SidebarText   = [System.Drawing.Color]::White
  SidebarMuted  = [System.Drawing.Color]::FromArgb(186, 200, 232)
  SidebarActive = [System.Drawing.Color]::FromArgb(103, 232, 249)
  HeaderBg      = [System.Drawing.Color]::White
  PanelBg       = [System.Drawing.Color]::FromArgb(245, 247, 255)
  CardBg        = [System.Drawing.Color]::White
  InputBg       = [System.Drawing.Color]::White
  FooterBg      = [System.Drawing.Color]::White
  Border        = [System.Drawing.Color]::FromArgb(203, 213, 235)
  TextPrimary   = [System.Drawing.Color]::FromArgb(15, 23, 42)
  TextMuted     = [System.Drawing.Color]::FromArgb(71, 85, 105)
  AccentBg      = [System.Drawing.Color]::FromArgb(91, 33, 182)
  AccentFg      = [System.Drawing.Color]::White
  SecondaryBg   = [System.Drawing.Color]::FromArgb(241, 245, 255)
  LogBg         = [System.Drawing.Color]::FromArgb(241, 245, 255)
  LogFg         = [System.Drawing.Color]::FromArgb(30, 41, 59)
}

$ThemeDark = @{
  SidebarBg     = [System.Drawing.Color]::FromArgb(12, 9, 36)
  SidebarCard   = [System.Drawing.Color]::FromArgb(28, 20, 74)
  SidebarText   = [System.Drawing.Color]::White
  SidebarMuted  = [System.Drawing.Color]::FromArgb(148, 163, 184)
  SidebarActive = [System.Drawing.Color]::FromArgb(56, 189, 248)
  HeaderBg      = [System.Drawing.Color]::FromArgb(16, 22, 52)
  PanelBg       = [System.Drawing.Color]::FromArgb(11, 16, 40)
  CardBg        = [System.Drawing.Color]::FromArgb(19, 27, 62)
  InputBg       = [System.Drawing.Color]::FromArgb(9, 13, 34)
  FooterBg      = [System.Drawing.Color]::FromArgb(14, 19, 46)
  Border        = [System.Drawing.Color]::FromArgb(59, 48, 118)
  TextPrimary   = [System.Drawing.Color]::FromArgb(244, 247, 255)
  TextMuted     = [System.Drawing.Color]::FromArgb(165, 180, 212)
  AccentBg      = [System.Drawing.Color]::FromArgb(109, 40, 217)
  AccentFg      = [System.Drawing.Color]::White
  SecondaryBg   = [System.Drawing.Color]::FromArgb(28, 36, 78)
  LogBg         = [System.Drawing.Color]::FromArgb(6, 10, 26)
  LogFg         = [System.Drawing.Color]::FromArgb(165, 243, 252)
}

# Main Wizard Form (680 x 490)
$Form = New-Object System.Windows.Forms.Form
$Form.Text = "MarkIt Campus v$AppVersion — Setup Wizard"
$Form.Size = New-Object System.Drawing.Size(680, 496)
$Form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$Form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog
$Form.MaximizeBox = $false
$Form.MinimizeBox = $true
$Form.Font = New-Object System.Drawing.Font("Segoe UI", 9.2)

if (Test-Path -LiteralPath $LogoIco) {
  try { $Form.Icon = New-Object System.Drawing.Icon($LogoIco) } catch {}
}

# Left Brand Sidebar
$Sidebar = New-Object System.Windows.Forms.Panel
$Sidebar.Location = New-Object System.Drawing.Point(0, 0)
$Sidebar.Size = New-Object System.Drawing.Size(205, 406)
$Form.Controls.Add($Sidebar)

# Logo Card + MarkIt Image
$LogoFrame = New-Object System.Windows.Forms.Panel
$LogoFrame.Location = New-Object System.Drawing.Point(22, 22)
$LogoFrame.Size = New-Object System.Drawing.Size(76, 76)
$Sidebar.Controls.Add($LogoFrame)

$PicLogo = New-Object System.Windows.Forms.PictureBox
$PicLogo.Location = New-Object System.Drawing.Point(4, 4)
$PicLogo.Size = New-Object System.Drawing.Size(68, 68)
$PicLogo.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
if (Test-Path -LiteralPath $LogoJpg) {
  try { $PicLogo.Image = [System.Drawing.Image]::FromFile($LogoJpg) } catch {}
}
$LogoFrame.Controls.Add($PicLogo)

$LblBrandTitle = New-Object System.Windows.Forms.Label
$LblBrandTitle.Text = "MarkIt Campus"
$LblBrandTitle.Font = New-Object System.Drawing.Font("Segoe UI", 12.5, [System.Drawing.FontStyle]::Bold)
$LblBrandTitle.Location = New-Object System.Drawing.Point(22, 108)
$LblBrandTitle.Size = New-Object System.Drawing.Size(166, 24)
$Sidebar.Controls.Add($LblBrandTitle)

$LblBrandSub = New-Object System.Windows.Forms.Label
$LblBrandSub.Text = "Windows Setup Wizard`nv$AppVersion (64-bit)"
$LblBrandSub.Font = New-Object System.Drawing.Font("Segoe UI", 8.4)
$LblBrandSub.Location = New-Object System.Drawing.Point(22, 134)
$LblBrandSub.Size = New-Object System.Drawing.Size(166, 32)
$Sidebar.Controls.Add($LblBrandSub)

$StepNames = @(
  "1. Welcome",
  "2. Install Location",
  "3. Ready Checks",
  "4. Installing",
  "5. Finish"
)
$StepLabels = @()
for ($i = 0; $i -lt $StepNames.Count; $i++) {
  $lbl = New-Object System.Windows.Forms.Label
  $lbl.Text = $StepNames[$i]
  $lbl.Location = New-Object System.Drawing.Point(22, 188 + ($i * 28))
  $lbl.Size = New-Object System.Drawing.Size(166, 22)
  $lbl.Font = New-Object System.Drawing.Font("Segoe UI", 8.8)
  $Sidebar.Controls.Add($lbl)
  $StepLabels += $lbl
}

$LblBackendSide = New-Object System.Windows.Forms.Label
$LblBackendSide.Text = "Live Cloud Backend:`ncollagemangementlms`n.65912.workers.dev"
$LblBackendSide.Font = New-Object System.Drawing.Font("Consolas", 7.6)
$LblBackendSide.Location = New-Object System.Drawing.Point(22, 344)
$LblBackendSide.Size = New-Object System.Drawing.Size(168, 48)
$Sidebar.Controls.Add($LblBackendSide)

# Top Header Banner + Light/Dark Theme Switch Button
$HeaderPanel = New-Object System.Windows.Forms.Panel
$HeaderPanel.Location = New-Object System.Drawing.Point(205, 0)
$HeaderPanel.Size = New-Object System.Drawing.Size(465, 68)
$Form.Controls.Add($HeaderPanel)

$LblHeaderTitle = New-Object System.Windows.Forms.Label
$LblHeaderTitle.Text = "Welcome to MarkIt Campus Setup"
$LblHeaderTitle.Font = New-Object System.Drawing.Font("Segoe UI", 11.5, [System.Drawing.FontStyle]::Bold)
$LblHeaderTitle.Location = New-Object System.Drawing.Point(20, 12)
$LblHeaderTitle.Size = New-Object System.Drawing.Size(332, 22)
$HeaderPanel.Controls.Add($LblHeaderTitle)

$LblHeaderSub = New-Object System.Windows.Forms.Label
$LblHeaderSub.Text = "Desktop installation wizard synced to your live campus portal."
$LblHeaderSub.Font = New-Object System.Drawing.Font("Segoe UI", 8.5)
$LblHeaderSub.Location = New-Object System.Drawing.Point(20, 38)
$LblHeaderSub.Size = New-Object System.Drawing.Size(338, 18)
$HeaderPanel.Controls.Add($LblHeaderSub)

$BtnTheme = New-Object System.Windows.Forms.Button
$BtnTheme.Location = New-Object System.Drawing.Point(362, 19)
$BtnTheme.Size = New-Object System.Drawing.Size(88, 28)
$BtnTheme.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$BtnTheme.Font = New-Object System.Drawing.Font("Segoe UI", 8.2, [System.Drawing.FontStyle]::Bold)
$HeaderPanel.Controls.Add($BtnTheme)

$HeaderLine = New-Object System.Windows.Forms.Panel
$HeaderLine.Location = New-Object System.Drawing.Point(205, 68)
$HeaderLine.Size = New-Object System.Drawing.Size(465, 1)
$Form.Controls.Add($HeaderLine)

# Main Content Panel
$ContentPanel = New-Object System.Windows.Forms.Panel
$ContentPanel.Location = New-Object System.Drawing.Point(205, 69)
$ContentPanel.Size = New-Object System.Drawing.Size(465, 337)
$Form.Controls.Add($ContentPanel)

# Footer Bar
$FooterLine = New-Object System.Windows.Forms.Panel
$FooterLine.Location = New-Object System.Drawing.Point(0, 406)
$FooterLine.Size = New-Object System.Drawing.Size(670, 1)
$Form.Controls.Add($FooterLine)

$FooterPanel = New-Object System.Windows.Forms.Panel
$FooterPanel.Location = New-Object System.Drawing.Point(0, 407)
$FooterPanel.Size = New-Object System.Drawing.Size(670, 52)
$Form.Controls.Add($FooterPanel)

$LblThemeHint = New-Object System.Windows.Forms.Label
$LblThemeHint.Text = "MarkIt Campus Desktop"
$LblThemeHint.Location = New-Object System.Drawing.Point(20, 17)
$LblThemeHint.Size = New-Object System.Drawing.Size(220, 18)
$LblThemeHint.Font = New-Object System.Drawing.Font("Segoe UI", 8.2)
$FooterPanel.Controls.Add($LblThemeHint)

$BtnBack = New-Object System.Windows.Forms.Button
$BtnBack.Text = "< Back"
$BtnBack.Location = New-Object System.Drawing.Point(350, 11)
$BtnBack.Size = New-Object System.Drawing.Size(90, 30)
$BtnBack.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$BtnBack.Enabled = $false
$FooterPanel.Controls.Add($BtnBack)

$BtnNext = New-Object System.Windows.Forms.Button
$BtnNext.Text = "Next >"
$BtnNext.Location = New-Object System.Drawing.Point(448, 11)
$BtnNext.Size = New-Object System.Drawing.Size(102, 30)
$BtnNext.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$BtnNext.Font = New-Object System.Drawing.Font("Segoe UI", 9, [System.Drawing.FontStyle]::Bold)
$FooterPanel.Controls.Add($BtnNext)

$BtnCancel = New-Object System.Windows.Forms.Button
$BtnCancel.Text = "Cancel"
$BtnCancel.Location = New-Object System.Drawing.Point(558, 11)
$BtnCancel.Size = New-Object System.Drawing.Size(90, 30)
$BtnCancel.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$FooterPanel.Controls.Add($BtnCancel)

# --- Step Panels ---
# Step 0: Welcome
$PanelStep0 = New-Object System.Windows.Forms.Panel
$PanelStep0.Dock = [System.Windows.Forms.DockStyle]::Fill
$ContentPanel.Controls.Add($PanelStep0)

$TxtWelcome = New-Object System.Windows.Forms.Label
$TxtWelcome.Location = New-Object System.Drawing.Point(22, 18)
$TxtWelcome.Size = New-Object System.Drawing.Size(422, 114)
$TxtWelcome.Text = "Welcome to the MarkIt Campus Desktop Setup Wizard.`n`nThis installer sets up MarkIt Desktop (Admin, Teacher & Student Portals) on your Windows computer connected directly to your live school backend (collagemangementlms.65912.workers.dev).`n`nImportant: An active internet connection is required to run MarkIt."
$PanelStep0.Controls.Add($TxtWelcome)

$BoxPkgInfo = New-Object System.Windows.Forms.Panel
$BoxPkgInfo.Location = New-Object System.Drawing.Point(22, 144)
$BoxPkgInfo.Size = New-Object System.Drawing.Size(420, 160)
$BoxPkgInfo.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$PanelStep0.Controls.Add($BoxPkgInfo)

$LblPkgHeader = New-Object System.Windows.Forms.Label
$LblPkgHeader.Location = New-Object System.Drawing.Point(14, 12)
$LblPkgHeader.Size = New-Object System.Drawing.Size(390, 18)
$LblPkgHeader.Text = "PACKAGE & INSTALLATION SUMMARY"
$LblPkgHeader.Font = New-Object System.Drawing.Font("Segoe UI", 8.5, [System.Drawing.FontStyle]::Bold)
$BoxPkgInfo.Controls.Add($LblPkgHeader)

$LblPkgDetails = New-Object System.Windows.Forms.Label
$LblPkgDetails.Location = New-Object System.Drawing.Point(14, 38)
$LblPkgDetails.Size = New-Object System.Drawing.Size(392, 110)
$LblPkgDetails.Text = "Product:         MarkIt Campus Desktop (x64)`nVersion:         $AppVersion`nEstimated Size:  ~118.4 MB on disk`nTheme Support:   Light & Dark Modes Included`nNetwork Mode:    Live Cloud Sync (Internet Required)"
$LblPkgDetails.Font = New-Object System.Drawing.Font("Consolas", 8.5)
$BoxPkgInfo.Controls.Add($LblPkgDetails)

# Step 1: Install Location
$PanelStep1 = New-Object System.Windows.Forms.Panel
$PanelStep1.Dock = [System.Windows.Forms.DockStyle]::Fill
$PanelStep1.Visible = $false
$ContentPanel.Controls.Add($PanelStep1)

$LblLocDesc = New-Object System.Windows.Forms.Label
$LblLocDesc.Location = New-Object System.Drawing.Point(22, 18)
$LblLocDesc.Size = New-Object System.Drawing.Size(420, 36)
$LblLocDesc.Text = "Choose the destination folder where Setup will install MarkIt Campus and configure shortcuts."
$PanelStep1.Controls.Add($LblLocDesc)

$BoxFolder = New-Object System.Windows.Forms.Panel
$BoxFolder.Location = New-Object System.Drawing.Point(22, 62)
$BoxFolder.Size = New-Object System.Drawing.Size(420, 74)
$BoxFolder.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$PanelStep1.Controls.Add($BoxFolder)

$LblFolderCap = New-Object System.Windows.Forms.Label
$LblFolderCap.Location = New-Object System.Drawing.Point(12, 10)
$LblFolderCap.Size = New-Object System.Drawing.Size(260, 16)
$LblFolderCap.Text = "Destination Folder"
$LblFolderCap.Font = New-Object System.Drawing.Font("Segoe UI", 8.4, [System.Drawing.FontStyle]::Bold)
$BoxFolder.Controls.Add($LblFolderCap)

$TxtInstallDir = New-Object System.Windows.Forms.TextBox
$TxtInstallDir.Location = New-Object System.Drawing.Point(12, 34)
$TxtInstallDir.Size = New-Object System.Drawing.Size(308, 24)
$TxtInstallDir.Text = $DefaultInstallDir
$BoxFolder.Controls.Add($TxtInstallDir)

$BtnBrowse = New-Object System.Windows.Forms.Button
$BtnBrowse.Text = "Browse..."
$BtnBrowse.Location = New-Object System.Drawing.Point(328, 33)
$BtnBrowse.Size = New-Object System.Drawing.Size(78, 25)
$BtnBrowse.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$BoxFolder.Controls.Add($BtnBrowse)

$ChkDesktopShortcut = New-Object System.Windows.Forms.CheckBox
$ChkDesktopShortcut.Text = "Create Desktop Shortcut (MarkIt Campus)"
$ChkDesktopShortcut.Checked = $true
$ChkDesktopShortcut.Location = New-Object System.Drawing.Point(24, 152)
$ChkDesktopShortcut.Size = New-Object System.Drawing.Size(390, 22)
$PanelStep1.Controls.Add($ChkDesktopShortcut)

$ChkBuildExe = New-Object System.Windows.Forms.CheckBox
$ChkBuildExe.Text = "Package standalone Windows EXE inside target folder"
$ChkBuildExe.Checked = $true
$ChkBuildExe.Location = New-Object System.Drawing.Point(24, 182)
$ChkBuildExe.Size = New-Object System.Drawing.Size(390, 22)
$PanelStep1.Controls.Add($ChkBuildExe)

$ChkLaunchAfter = New-Object System.Windows.Forms.CheckBox
$ChkLaunchAfter.Text = "Launch MarkIt Campus automatically on finish"
$ChkLaunchAfter.Checked = $true
$ChkLaunchAfter.Location = New-Object System.Drawing.Point(24, 212)
$ChkLaunchAfter.Size = New-Object System.Drawing.Size(390, 22)
$PanelStep1.Controls.Add($ChkLaunchAfter)

$LblDiskSpace = New-Object System.Windows.Forms.Label
$LblDiskSpace.Location = New-Object System.Drawing.Point(22, 260)
$LblDiskSpace.Size = New-Object System.Drawing.Size(420, 40)
$LblDiskSpace.Font = New-Object System.Drawing.Font("Consolas", 8.4)
$PanelStep1.Controls.Add($LblDiskSpace)

function Update-DiskSpaceLabel {
  try {
    $rootDrive = ([System.IO.Path]::GetPathRoot($TxtInstallDir.Text.Trim())).Substring(0,1)
    $drv = Get-PSDrive -Name $rootDrive -ErrorAction SilentlyContinue
    if ($drv -and $drv.Free) {
      $freeGb = [math]::Round($drv.Free / 1GB, 2)
      $LblDiskSpace.Text = "Space required: 118.4 MB  |  Available on ${rootDrive}:\: $freeGb GB"
      return
    }
  } catch {}
  $LblDiskSpace.Text = "Space required: 118.4 MB  |  Target: Windows x64"
}
Update-DiskSpaceLabel

# Step 2: Ready Checks
$PanelStep2 = New-Object System.Windows.Forms.Panel
$PanelStep2.Dock = [System.Windows.Forms.DockStyle]::Fill
$PanelStep2.Visible = $false
$ContentPanel.Controls.Add($PanelStep2)

$LblReadyTitle = New-Object System.Windows.Forms.Label
$LblReadyTitle.Location = New-Object System.Drawing.Point(22, 18)
$LblReadyTitle.Size = New-Object System.Drawing.Size(420, 36)
$LblReadyTitle.Text = "Review installation settings and click Install to begin setup."
$PanelStep2.Controls.Add($LblReadyTitle)

$TxtSummaryBox = New-Object System.Windows.Forms.TextBox
$TxtSummaryBox.Location = New-Object System.Drawing.Point(22, 64)
$TxtSummaryBox.Size = New-Object System.Drawing.Size(420, 240)
$TxtSummaryBox.Multiline = $true
$TxtSummaryBox.ReadOnly = $true
$TxtSummaryBox.Font = New-Object System.Drawing.Font("Consolas", 8.5)
$PanelStep2.Controls.Add($TxtSummaryBox)

# Step 3: Installing
$PanelStep3 = New-Object System.Windows.Forms.Panel
$PanelStep3.Dock = [System.Windows.Forms.DockStyle]::Fill
$PanelStep3.Visible = $false
$ContentPanel.Controls.Add($PanelStep3)

$LblInstallStatus = New-Object System.Windows.Forms.Label
$LblInstallStatus.Location = New-Object System.Drawing.Point(22, 18)
$LblInstallStatus.Size = New-Object System.Drawing.Size(348, 22)
$LblInstallStatus.Font = New-Object System.Drawing.Font("Segoe UI", 9.6, [System.Drawing.FontStyle]::Bold)
$LblInstallStatus.Text = "Preparing installation..."
$PanelStep3.Controls.Add($LblInstallStatus)

$LblInstallPct = New-Object System.Windows.Forms.Label
$LblInstallPct.Location = New-Object System.Drawing.Point(376, 18)
$LblInstallPct.Size = New-Object System.Drawing.Size(66, 22)
$LblInstallPct.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$LblInstallPct.Font = New-Object System.Drawing.Font("Segoe UI", 9.6, [System.Drawing.FontStyle]::Bold)
$LblInstallPct.Text = "0%"
$PanelStep3.Controls.Add($LblInstallPct)

$ProgressBar = New-Object System.Windows.Forms.ProgressBar
$ProgressBar.Location = New-Object System.Drawing.Point(22, 46)
$ProgressBar.Size = New-Object System.Drawing.Size(420, 22)
$ProgressBar.Minimum = 0
$ProgressBar.Maximum = 100
$ProgressBar.Style = [System.Windows.Forms.ProgressBarStyle]::Continuous
$PanelStep3.Controls.Add($ProgressBar)

$LblInstallSub = New-Object System.Windows.Forms.Label
$LblInstallSub.Location = New-Object System.Drawing.Point(22, 74)
$LblInstallSub.Size = New-Object System.Drawing.Size(420, 18)
$LblInstallSub.Font = New-Object System.Drawing.Font("Consolas", 8)
$LblInstallSub.Text = "Initializing Setup Wizard..."
$PanelStep3.Controls.Add($LblInstallSub)

$TxtLog = New-Object System.Windows.Forms.TextBox
$TxtLog.Location = New-Object System.Drawing.Point(22, 102)
$TxtLog.Size = New-Object System.Drawing.Size(420, 212)
$TxtLog.Multiline = $true
$TxtLog.ScrollBars = [System.Windows.Forms.ScrollBars]::Vertical
$TxtLog.ReadOnly = $true
$TxtLog.Font = New-Object System.Drawing.Font("Consolas", 8.1)
$PanelStep3.Controls.Add($TxtLog)

# Step 4: Finish
$PanelStep4 = New-Object System.Windows.Forms.Panel
$PanelStep4.Dock = [System.Windows.Forms.DockStyle]::Fill
$PanelStep4.Visible = $false
$ContentPanel.Controls.Add($PanelStep4)

$LblFinishTitle = New-Object System.Windows.Forms.Label
$LblFinishTitle.Location = New-Object System.Drawing.Point(22, 22)
$LblFinishTitle.Size = New-Object System.Drawing.Size(420, 44)
$LblFinishTitle.Font = New-Object System.Drawing.Font("Segoe UI", 10.5, [System.Drawing.FontStyle]::Bold)
$LblFinishTitle.Text = "MarkIt Campus has been installed cleanly on your computer."
$PanelStep4.Controls.Add($LblFinishTitle)

$TxtFinishInfo = New-Object System.Windows.Forms.Label
$TxtFinishInfo.Location = New-Object System.Drawing.Point(22, 78)
$TxtFinishInfo.Size = New-Object System.Drawing.Size(420, 152)
$TxtFinishInfo.Font = New-Object System.Drawing.Font("Segoe UI", 9)
$PanelStep4.Controls.Add($TxtFinishInfo)

$ChkRunFinish = New-Object System.Windows.Forms.CheckBox
$ChkRunFinish.Text = "Launch MarkIt Campus now"
$ChkRunFinish.Checked = $true
$ChkRunFinish.Location = New-Object System.Drawing.Point(22, 246)
$ChkRunFinish.Size = New-Object System.Drawing.Size(360, 24)
$PanelStep4.Controls.Add($ChkRunFinish)

$script:CurrentStep = 0
$script:LaunchedExePath = ""
$script:InstallingActive = $false

function Apply-WizardTheme {
  $T = if ($script:IsDark) { $ThemeDark } else { $ThemeLight }
  $BtnTheme.Text = if ($script:IsDark) { "Light Mode" } else { "Dark Mode" }

  $Form.BackColor = $T.PanelBg
  $Sidebar.BackColor = $T.SidebarBg
  $LogoFrame.BackColor = $T.SidebarCard
  $PicLogo.BackColor = $T.SidebarCard
  $LblBrandTitle.ForeColor = $T.SidebarText
  $LblBrandSub.ForeColor = $T.SidebarActive
  $LblBackendSide.ForeColor = $T.SidebarMuted

  $HeaderPanel.BackColor = $T.HeaderBg
  $LblHeaderTitle.ForeColor = $T.TextPrimary
  $LblHeaderSub.ForeColor = $T.TextMuted
  $HeaderLine.BackColor = $T.Border

  $BtnTheme.BackColor = $T.SecondaryBg
  $BtnTheme.ForeColor = $T.TextPrimary
  $BtnTheme.FlatAppearance.BorderColor = $T.Border

  $ContentPanel.BackColor = $T.PanelBg
  $PanelStep0.BackColor = $T.PanelBg
  $PanelStep1.BackColor = $T.PanelBg
  $PanelStep2.BackColor = $T.PanelBg
  $PanelStep3.BackColor = $T.PanelBg
  $PanelStep4.BackColor = $T.PanelBg

  $FooterLine.BackColor = $T.Border
  $FooterPanel.BackColor = $T.FooterBg
  $LblThemeHint.ForeColor = $T.TextMuted

  $BtnBack.BackColor = $T.SecondaryBg
  $BtnBack.ForeColor = $T.TextPrimary
  $BtnBack.FlatAppearance.BorderColor = $T.Border

  $BtnNext.BackColor = $T.AccentBg
  $BtnNext.ForeColor = $T.AccentFg
  $BtnNext.FlatAppearance.BorderColor = $T.AccentBg

  $BtnCancel.BackColor = $T.SecondaryBg
  $BtnCancel.ForeColor = $T.TextPrimary
  $BtnCancel.FlatAppearance.BorderColor = $T.Border

  $TxtWelcome.ForeColor = $T.TextPrimary
  $BoxPkgInfo.BackColor = $T.CardBg
  $LblPkgHeader.ForeColor = $T.AccentBg
  if ($script:IsDark) { $LblPkgHeader.ForeColor = $T.SidebarActive }
  $LblPkgDetails.ForeColor = $T.TextPrimary

  $LblLocDesc.ForeColor = $T.TextPrimary
  $BoxFolder.BackColor = $T.CardBg
  $LblFolderCap.ForeColor = if ($script:IsDark) { $T.SidebarActive } else { $T.AccentBg }
  $TxtInstallDir.BackColor = $T.InputBg
  $TxtInstallDir.ForeColor = $T.TextPrimary
  $BtnBrowse.BackColor = $T.SecondaryBg
  $BtnBrowse.ForeColor = $T.TextPrimary
  $BtnBrowse.FlatAppearance.BorderColor = $T.Border
  $ChkDesktopShortcut.ForeColor = $T.TextPrimary
  $ChkBuildExe.ForeColor = $T.TextPrimary
  $ChkLaunchAfter.ForeColor = $T.TextPrimary
  $LblDiskSpace.ForeColor = $T.TextMuted

  $LblReadyTitle.ForeColor = $T.TextPrimary
  $TxtSummaryBox.BackColor = $T.CardBg
  $TxtSummaryBox.ForeColor = $T.TextPrimary

  $LblInstallStatus.ForeColor = $T.TextPrimary
  $LblInstallPct.ForeColor = if ($script:IsDark) { $T.SidebarActive } else { $T.AccentBg }
  $LblInstallSub.ForeColor = $T.TextMuted
  $TxtLog.BackColor = $T.LogBg
  $TxtLog.ForeColor = $T.LogFg

  $LblFinishTitle.ForeColor = $T.TextPrimary
  $TxtFinishInfo.ForeColor = $T.TextMuted
  $ChkRunFinish.ForeColor = $T.TextPrimary

  for ($i = 0; $i -lt $StepLabels.Count; $i++) {
    if ($i -eq $script:CurrentStep) {
      $StepLabels[$i].ForeColor = $T.SidebarText
      $StepLabels[$i].Font = New-Object System.Drawing.Font("Segoe UI", 9, [System.Drawing.FontStyle]::Bold)
    } elseif ($i -lt $script:CurrentStep) {
      $StepLabels[$i].ForeColor = $T.SidebarActive
      $StepLabels[$i].Font = New-Object System.Drawing.Font("Segoe UI", 8.8, [System.Drawing.FontStyle]::Regular)
    } else {
      $StepLabels[$i].ForeColor = $T.SidebarMuted
      $StepLabels[$i].Font = New-Object System.Drawing.Font("Segoe UI", 8.8, [System.Drawing.FontStyle]::Regular)
    }
  }
}

$BtnTheme.Add_Click({
  $script:IsDark = -not $script:IsDark
  Apply-WizardTheme
})

function Add-InstallLog([string]$Line) {
  $ts = (Get-Date).ToString("HH:mm:ss")
  $TxtLog.AppendText("[$ts] $Line`r`n")
  [System.Windows.Forms.Application]::DoEvents()
}

function Set-ProgressState([int]$Pct, [string]$Title, [string]$Sub) {
  if ($Pct -lt 0) { $Pct = 0 }
  if ($Pct -gt 100) { $Pct = 100 }
  $ProgressBar.Value = $Pct
  $LblInstallPct.Text = "$Pct%"
  if ($Title) { $LblInstallStatus.Text = $Title }
  if ($Sub) { $LblInstallSub.Text = $Sub }
  [System.Windows.Forms.Application]::DoEvents()
}

function Run-HiddenProcess([string]$FileName, [string]$Arguments, [string]$WorkDir, [int]$StartPct, [int]$EndPct, [string]$LabelTitle) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $FileName
  $psi.Arguments = $Arguments
  $psi.WorkingDirectory = $WorkDir
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true

  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  $null = $proc.Start()

  $curPct = $StartPct
  $ticks = 0
  while (-not $proc.HasExited) {
    while (-not $proc.StandardOutput.EndOfStream) {
      $line = $proc.StandardOutput.ReadLine()
      if ($line) {
        Add-InstallLog $line
        $LblInstallSub.Text = $line.Substring(0, [Math]::Min(64, $line.Length))
      }
    }
    $ticks++
    if (($ticks % 4) -eq 0 -and $curPct -lt ($EndPct - 1)) {
      $curPct++
      Set-ProgressState $curPct $LabelTitle $LblInstallSub.Text
    }
    Start-Sleep -Milliseconds 120
    [System.Windows.Forms.Application]::DoEvents()
  }

  $remOut = $proc.StandardOutput.ReadToEnd()
  if ($remOut) {
    foreach ($ln in ($remOut -split "`r?`n")) {
      if ($ln.Trim()) { Add-InstallLog $ln.Trim() }
    }
  }
  $remErr = $proc.StandardError.ReadToEnd()
  if ($remErr) {
    foreach ($ln in ($remErr -split "`r?`n")) {
      if ($ln.Trim()) { Add-InstallLog $ln.Trim() }
    }
  }
  return $proc.ExitCode
}

function Create-Shortcut([string]$ShortcutPath, [string]$TargetPath, [string]$Arguments, [string]$WorkDir, [string]$IconPath) {
  $wsh = New-Object -ComObject WScript.Shell
  $sc = $wsh.CreateShortcut($ShortcutPath)
  $sc.TargetPath = $TargetPath
  if ($Arguments) { $sc.Arguments = $Arguments }
  $sc.WorkingDirectory = $WorkDir
  if (Test-Path -LiteralPath $IconPath) { $sc.IconLocation = $IconPath }
  $sc.Description = "MarkIt Campus Desktop App"
  $sc.Save()
}

function Show-Step([int]$StepIndex) {
  $script:CurrentStep = $StepIndex
  $PanelStep0.Visible = ($StepIndex -eq 0)
  $PanelStep1.Visible = ($StepIndex -eq 1)
  $PanelStep2.Visible = ($StepIndex -eq 2)
  $PanelStep3.Visible = ($StepIndex -eq 3)
  $PanelStep4.Visible = ($StepIndex -eq 4)

  switch ($StepIndex) {
    0 {
      $LblHeaderTitle.Text = "Welcome to MarkIt Campus Setup"
      $LblHeaderSub.Text = "Desktop installation wizard synced to your live campus portal."
      $BtnBack.Enabled = $false
      $BtnNext.Enabled = $true
      $BtnNext.Text = "Next >"
      $BtnCancel.Enabled = $true
    }
    1 {
      $LblHeaderTitle.Text = "Choose Install Location"
      $LblHeaderSub.Text = "Select destination directory, shortcuts & EXE packaging."
      $BtnBack.Enabled = $true
      $BtnNext.Enabled = $true
      $BtnNext.Text = "Next >"
      $BtnCancel.Enabled = $true
      Update-DiskSpaceLabel
    }
    2 {
      $LblHeaderTitle.Text = "Ready Checks"
      $LblHeaderSub.Text = "Confirm configuration before starting Setup."
      $BtnBack.Enabled = $true
      $BtnNext.Enabled = $true
      $BtnNext.Text = "Install"
      $BtnCancel.Enabled = $true

      $targetDir = $TxtInstallDir.Text.Trim()
      $TxtSummaryBox.Text = @(
        "Destination Folder:",
        "  $targetDir",
        "",
        "Installed Components:",
        "  [+] MarkIt Campus Desktop Shell (Electron x64)",
        "  [+] MarkIt Brand Icon & Shortcuts",
        "  [+] Live Cloud API: https://collagemangementlms.65912.workers.dev/",
        "  [+] Live WebSocket: wss://collagemangementlms.65912.workers.dev/ws",
        $(if ($ChkBuildExe.Checked) { "  [+] Package MarkIt Campus EXE inside folder" } else { "  [-] Fast App Mode (Skip EXE packaging)" }),
        $(if ($ChkDesktopShortcut.Checked) { "  [+] Create Desktop Shortcut" } else { "  [-] No Desktop Shortcut" }),
        "",
        "Estimated Disk Space Required: ~118.4 MB"
      ) -join "`r`n"
    }
    3 {
      $LblHeaderTitle.Text = "Installing MarkIt Campus"
      $LblHeaderSub.Text = "Copying files and packaging MarkIt Desktop in the background..."
      $BtnBack.Enabled = $false
      $BtnNext.Enabled = $false
      $BtnCancel.Enabled = $false
    }
    4 {
      $LblHeaderTitle.Text = "Setup Complete"
      $LblHeaderSub.Text = "MarkIt Campus Desktop is ready to launch."
      $BtnBack.Enabled = $false
      $BtnNext.Enabled = $true
      $BtnNext.Text = "Finish"
      $BtnCancel.Enabled = $false
      $ChkRunFinish.Checked = $ChkLaunchAfter.Checked
    }
  }
  Apply-WizardTheme
}

$BtnBrowse.Add_Click({
  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
  $dlg.Description = "Choose Destination Folder for MarkIt Campus"
  $dlg.SelectedPath = $TxtInstallDir.Text.Trim()
  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $sel = $dlg.SelectedPath
    if (-not $sel.EndsWith("MarkIt Campus")) {
      $sel = Join-Path $sel "MarkIt Campus"
    }
    $TxtInstallDir.Text = $sel
    Update-DiskSpaceLabel
  }
})

$BtnBack.Add_Click({
  if ($script:CurrentStep -gt 0 -and -not $script:InstallingActive) {
    Show-Step ($script:CurrentStep - 1)
  }
})

$BtnCancel.Add_Click({
  if (-not $script:InstallingActive) {
    $Form.Close()
  }
})

$BtnNext.Add_Click({
  if ($script:CurrentStep -lt 2) {
    Show-Step ($script:CurrentStep + 1)
    return
  }

  if ($script:CurrentStep -eq 4) {
    if ($ChkRunFinish.Checked -and $script:LaunchedExePath) {
      try {
        if ($script:LaunchedExePath -like "*.exe") {
          Start-Process -FilePath $script:LaunchedExePath
        } else {
          Start-Process -FilePath "wscript.exe" -ArgumentList "`"$($script:LaunchedExePath)`""
        }
      } catch {}
    }
    $Form.Close()
    return
  }

  $script:InstallingActive = $true
  Show-Step 3

  $TargetDir = $TxtInstallDir.Text.Trim()
  if (-not $TargetDir) { $TargetDir = $DefaultInstallDir }

  try {
    Set-ProgressState 5 "Checking Node.js prerequisites..." "Target: $TargetDir"
    Add-InstallLog "Target folder: $TargetDir"

    $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
    $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $nodeCmd -or -not $npmCmd) {
      Add-InstallLog "ERROR: Node.js LTS is required on this PC to package the Desktop EXE."
      $LblFinishTitle.Text = "Node.js Required to Complete Setup"
      $TxtFinishInfo.Text = "Please install Node.js LTS (https://nodejs.org) once on this computer, then double-click MarkIt-Campus-Setup.vbs again."
      $ChkRunFinish.Visible = $false
      [System.Windows.Forms.MessageBox]::Show(
        "Node.js LTS was not detected on this computer.`n`nPlease install Node.js from https://nodejs.org and re-open MarkIt-Campus-Setup.vbs.",
        "MarkIt Campus Setup Wizard",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Warning
      ) | Out-Null
      $script:InstallingActive = $false
      Show-Step 4
      return
    }
    Add-InstallLog "Detected Node.js: $($nodeCmd.Source)"

    Set-ProgressState 14 "Copying MarkIt Campus application files..." $TargetDir
    if (!(Test-Path -LiteralPath $TargetDir)) {
      New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
    }
    $ItemsToCopy = @('main.js', 'preload.js', 'splash.html', 'onboarding.html', 'offline.html', 'package.json', 'package-lock.json', 'build-setup.ps1', 'README.md')
    foreach ($item in $ItemsToCopy) {
      $srcItem = Join-Path $AppRoot $item
      if (Test-Path -LiteralPath $srcItem) {
        Copy-Item -LiteralPath $srcItem -Destination (Join-Path $TargetDir $item) -Force
      }
    }
    $srcAssets = Join-Path $AppRoot 'assets'
    $dstAssets = Join-Path $TargetDir 'assets'
    if (Test-Path -LiteralPath $srcAssets) {
      if (!(Test-Path -LiteralPath $dstAssets)) { New-Item -ItemType Directory -Path $dstAssets -Force | Out-Null }
      Copy-Item -Path (Join-Path $srcAssets '*') -Destination $dstAssets -Recurse -Force
    }
    Add-InstallLog "Copied core desktop files and MarkIt icons."

    Set-ProgressState 24 "Installing Electron runtime dependencies (background)..." "npm ci --no-audit"
    if (!(Test-Path -LiteralPath (Join-Path $TargetDir 'node_modules'))) {
      $rc = Run-HiddenProcess "cmd.exe" "/c npm.cmd ci --no-audit --loglevel=error" $TargetDir 24 65 "Installing Electron runtime..."
      if ($rc -ne 0) { throw "npm ci failed with exit code $rc" }
    } else {
      Add-InstallLog "Existing node_modules detected; skipping download."
    }

    $unpackedExe = Join-Path $TargetDir 'dist\win-unpacked\MarkIt Campus.exe'
    $setupExe = Join-Path $TargetDir ("dist\MarkIt-Setup-" + $AppVersion + "-x64.exe")

    if ($ChkBuildExe.Checked) {
      Set-ProgressState 66 "Packaging standalone Windows EXE..." "electron-builder --dir + NSIS"
      Add-InstallLog "Building Windows desktop executable..."
      $rcBuild = Run-HiddenProcess "cmd.exe" "/c npm.cmd run pack:dir && npm.cmd run build:win:nsis" $TargetDir 66 92 "Building Windows EXE..."
      if ($rcBuild -ne 0) {
        Add-InstallLog "NSIS packaging warning (code $rcBuild); creating direct desktop launcher..."
      }
    }

    Set-ProgressState 94 "Creating shortcuts & finalizing..." $TargetDir
    $TargetIcon = Join-Path $TargetDir 'assets\markit_logo.ico'
    $DesktopDir = [Environment]::GetFolderPath("Desktop")
    $StartMenuDir = Join-Path ([Environment]::GetFolderPath("StartMenu")) "Programs"

    if (Test-Path -LiteralPath $unpackedExe) {
      $script:LaunchedExePath = $unpackedExe
    } elseif (Test-Path -LiteralPath $setupExe) {
      $script:LaunchedExePath = $setupExe
    } else {
      $silentVbs = Join-Path $TargetDir 'Launch-MarkIt-Desktop.vbs'
      $vbsBody = "Set sh = CreateObject(""WScript.Shell"")`r`nsh.CurrentDirectory = ""$TargetDir""`r`nsh.Run ""cmd /c npx electron ."", 0, False`r`n"
      Set-Content -LiteralPath $silentVbs -Value $vbsBody -Encoding ASCII
      $script:LaunchedExePath = $silentVbs
    }

    if ($ChkDesktopShortcut.Checked) {
      $deskLnk = Join-Path $DesktopDir 'MarkIt Campus.lnk'
      if ($script:LaunchedExePath -like "*.exe") {
        Create-Shortcut $deskLnk $script:LaunchedExePath "" (Split-Path $script:LaunchedExePath -Parent) $TargetIcon
      } else {
        Create-Shortcut $deskLnk "wscript.exe" "`"$($script:LaunchedExePath)`"" $TargetDir $TargetIcon
      }
      Add-InstallLog "Desktop shortcut created: $deskLnk"
    }

    $smLnk = Join-Path $StartMenuDir 'MarkIt Campus.lnk'
    if ($script:LaunchedExePath -like "*.exe") {
      Create-Shortcut $smLnk $script:LaunchedExePath "" (Split-Path $script:LaunchedExePath -Parent) $TargetIcon
    } else {
      Create-Shortcut $smLnk "wscript.exe" "`"$($script:LaunchedExePath)`"" $TargetDir $TargetIcon
    }
    Add-InstallLog "Start Menu shortcut created."

    Set-ProgressState 100 "Installation Complete!" "Ready: $($script:LaunchedExePath)"
    Add-InstallLog "Completed successfully."

    $TxtFinishInfo.Text = "Location:`n$TargetDir`n`nExecutable:`n$($script:LaunchedExePath)`n`nBackend Sync:`nhttps://collagemangementlms.65912.workers.dev/ (Internet Required)"
    $script:InstallingActive = $false
    Show-Step 4
  } catch {
    Add-InstallLog "ERROR: $($_.Exception.Message)"
    $script:InstallingActive = $false
    $LblInstallStatus.Text = "Installation encountered an error."
    $BtnBack.Enabled = $true
    $BtnCancel.Enabled = $true
    [System.Windows.Forms.MessageBox]::Show(
      "Installation error:`n$($_.Exception.Message)",
      "MarkIt Campus Setup Wizard",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Error
    ) | Out-Null
  }
})

Show-Step 0
[void]$Form.ShowDialog()
