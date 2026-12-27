; Every install starts clean. The old version's own uninstaller has just run; whatever it left behind goes too.
; Only a folder with our own name is ever removed. Saves are kept elsewhere, in %APPDATA%\Climate Change Saves.
!macro customUnInstallCheck
  StrLen $R8 "\${APP_FILENAME}"
  StrCpy $R9 $INSTDIR "" -$R8
  ${If} $R9 == "\${APP_FILENAME}"
    ; Windows can hold a file for a few seconds, for example while a virus scanner reads it. Keep trying for 20 seconds.
    StrCpy $R7 0
    ${Do}
      ClearErrors
      RMDir /r "$INSTDIR"
      ${IfNot} ${FileExists} "$INSTDIR\*.*"
        ${ExitDo}
      ${EndIf}
      IntOp $R7 $R7 + 1
      Sleep 500
    ${LoopUntil} $R7 >= 40
    ClearErrors
    ${If} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      MessageBox MB_OK|MB_ICONEXCLAMATION "The old version could not be removed. Close Climate Change and run this again." /SD IDOK
      SetErrorLevel 2
      Quit
    ${EndIf}
  ${EndIf}
!macroend
