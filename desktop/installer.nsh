; Every install starts clean. The old version's own uninstaller has just run; whatever it left behind goes too.
; Only a folder with our own name is ever removed. Saves are kept elsewhere, in %APPDATA%\Climate Change Saves.
!macro customUnInstallCheck
  StrLen $R8 "\${APP_FILENAME}"
  StrCpy $R9 $INSTDIR "" -$R8
  ${If} $R9 == "\${APP_FILENAME}"
    ClearErrors
    RMDir /r "$INSTDIR"
    ${If} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      MessageBox MB_OK|MB_ICONEXCLAMATION "The old version could not be removed. Close Climate Change and run this again." /SD IDOK
      SetErrorLevel 2
      Quit
    ${EndIf}
  ${EndIf}
!macroend
