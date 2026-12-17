; MarkIt Campus — Windows Desktop Installation Wizard (NSIS MUI2)
Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"

!define APP_NAME "MarkIt Campus"
!define APP_VERSION "1.1.0"
!define APP_PUBLISHER "School Markaz / MarkIt"
!define APP_EXE "MarkIt Campus.exe"
!define REG_UNINSTALL "Software\Microsoft\Windows\CurrentVersion\Uninstall\MarkItCampus"

Name "${APP_NAME} v${APP_VERSION}"
OutFile "..\public\downloads\MarkIt-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\MarkIt Campus"
InstallDirRegKey HKCU "Software\MarkItCampus" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show
ShowUninstDetails show

!define MUI_ABORTWARNING
!define MUI_ICON "assets\markit_logo.ico"
!define MUI_UNICON "assets\markit_logo.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "assets\installer-header.bmp"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_WELCOMEFINISHPAGE_BITMAP "assets\installer-sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "assets\installer-sidebar.bmp"

!define MUI_WELCOMEPAGE_TITLE "Welcome to ${APP_NAME} Setup Wizard"
!define MUI_WELCOMEPAGE_TEXT "This wizard will install ${APP_NAME} Desktop (v${APP_VERSION} x64) on your computer.$\r$\n$\r$\nConnected directly to your live campus backend (collagemangementlms.65912.workers.dev).$\r$\n$\r$\nNote: An active internet connection is required to run ${APP_NAME}. Click Next to continue."

!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Launch ${APP_NAME} now"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "${APP_NAME} Desktop App (Required)" SecCore
  SectionIn RO
  InitPluginsDir
  SetOutPath "$INSTDIR"
  File "assets\markit_logo.ico"

  SetOutPath "$PLUGINSDIR"
  File "runtime.ps1"

  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXE}"
    DetailPrint "Preparing MarkIt Campus Desktop runtime (active internet required)..."
    System::Call 'kernel32::SetEnvironmentVariable(t "MARKIT_TMP", t "$PLUGINSDIR")'
    System::Call 'kernel32::SetEnvironmentVariable(t "MARKIT_DST", t "$INSTDIR")'
    nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\runtime.ps1"'
    Pop $0
    ${If} $0 != 0
      MessageBox MB_ICONSTOP|MB_OK "Could not download the desktop runtime. Please verify your internet connection and run MarkIt-Setup-x64.exe again."
      Abort
    ${EndIf}
  ${EndIf}

  SetOutPath "$INSTDIR\resources"
  File "dist\win-unpacked\resources\app.asar"

  SetOutPath "$INSTDIR"
  WriteRegStr HKCU "Software\MarkItCampus" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${REG_UNINSTALL}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${REG_UNINSTALL}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${REG_UNINSTALL}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "${REG_UNINSTALL}" "DisplayIcon" "$INSTDIR\markit_logo.ico"
  WriteRegStr HKCU "${REG_UNINSTALL}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\markit_logo.ico" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Uninstall ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\markit_logo.ico" 0
SectionEnd

Section "Desktop Shortcut" SecDesktop
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\markit_logo.ico" 0
SectionEnd

LangString DESC_SecCore ${LANG_ENGLISH} "Installs the sealed MarkIt Campus Desktop runtime and live cloud client."
LangString DESC_SecDesktop ${LANG_ENGLISH} "Places a MarkIt Campus shortcut icon on your Windows Desktop."

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCore} $(DESC_SecCore)
  !insertmacro MUI_DESCRIPTION_TEXT ${SecDesktop} $(DESC_SecDesktop)
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APP_NAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\MarkItCampus"
  DeleteRegKey HKCU "${REG_UNINSTALL}"
SectionEnd
