#define UNICODE
#define _UNICODE
#include <windows.h>
#include <stdio.h>

static int file_exists(const wchar_t *path) {
  DWORD attr = GetFileAttributesW(path);
  return (attr != INVALID_FILE_ATTRIBUTES) && !(attr & FILE_ATTRIBUTE_DIRECTORY);
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR lpCmd, int nShow) {
  (void)hInst; (void)hPrev; (void)lpCmd; (void)nShow;

  wchar_t dir[MAX_PATH * 2];
  DWORD len = GetModuleFileNameW(NULL, dir, MAX_PATH * 2);
  if (len == 0 || len >= MAX_PATH * 2) return 1;
  wchar_t *slash = wcsrchr(dir, L'\\');
  if (slash) *slash = L'\0';

  wchar_t scriptPath[MAX_PATH * 2];
  wsprintfW(scriptPath, L"%s\\SetupWizard.ps1", dir);
  if (!file_exists(scriptPath)) return 2;

  wchar_t winDir[MAX_PATH];
  GetWindowsDirectoryW(winDir, MAX_PATH);

  wchar_t psExe[MAX_PATH * 2];
  wsprintfW(psExe, L"%s\\Sysnative\\WindowsPowerShell\\v1.0\\powershell.exe", winDir);
  if (!file_exists(psExe)) {
    wsprintfW(psExe, L"%s\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", winDir);
  }
  if (!file_exists(psExe)) {
    lstrcpyW(psExe, L"powershell.exe");
  }

  wchar_t cmdLine[MAX_PATH * 6];
  wsprintfW(
    cmdLine,
    L"\"%s\" -NoProfile -STA -ExecutionPolicy Bypass -File \"%s\" -SourceDir \"%s\" -AppVersion \"1.1.0\"",
    psExe,
    scriptPath,
    dir
  );

  STARTUPINFOW si;
  ZeroMemory(&si, sizeof(si));
  si.cb = sizeof(si);
  /* Do NOT set STARTF_USESHOWWINDOW / SW_HIDE so WPF wizard window opens visibly right away. */

  PROCESS_INFORMATION pi;
  ZeroMemory(&pi, sizeof(pi));

  BOOL ok = CreateProcessW(
    file_exists(psExe) ? psExe : NULL,
    cmdLine,
    NULL,
    NULL,
    FALSE,
    CREATE_NO_WINDOW,
    NULL,
    dir,
    &si,
    &pi
  );

  if (!ok) {
    MessageBoxW(
      NULL,
      L"Could not start the MarkIt Campus Setup Wizard.",
      L"MarkIt Campus Setup",
      MB_ICONERROR | MB_OK
    );
    return 3;
  }

  WaitForSingleObject(pi.hProcess, INFINITE);
  DWORD exitCode = 0;
  GetExitCodeProcess(pi.hProcess, &exitCode);
  CloseHandle(pi.hThread);
  CloseHandle(pi.hProcess);
  return (int)exitCode;
}
