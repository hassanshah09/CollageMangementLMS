; MarkIt Campus — Windows Desktop Installation Wizard (Zero-Console Dark GUI)
Unicode True
!include "LogicLib.nsh"

!define APP_NAME "MarkIt Campus"
!define APP_VERSION "1.1.0"
!define APP_PUBLISHER "MarkIt Campus"
!define APP_EXE "MarkIt Campus.exe"
!ifndef APP_ASAR_PATH
  !define APP_ASAR_PATH "dist/win-unpacked/resources/app.asar"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "../public/downloads/MarkIt-Setup-x64.exe"
!endif

Name "${APP_NAME} v${APP_VERSION}"
OutFile "${OUT_FILE}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SilentInstall silent
AutoCloseWindow true
Icon "assets/markit_logo.ico"

VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "MarkIt Campus Desktop"
VIAddVersionKey "FileDescription" "MarkIt Campus Installation Wizard"
VIAddVersionKey "CompanyName" "MarkIt Campus"
VIAddVersionKey "LegalCopyright" "MarkIt Campus"
VIAddVersionKey "FileVersion" "1.1.0.0"
VIAddVersionKey "ProductVersion" "1.1.0.0"

Section "Main"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "assets/MarkItWizardHost.exe"
  File "SetupWizard.ps1"
  File "assets/markit_logo.ico"
  File "assets/markit_logo.jpg"
  File /oname=app.asar "${APP_ASAR_PATH}"

  ExecWait '"$PLUGINSDIR\MarkItWizardHost.exe"' $0
SectionEnd
