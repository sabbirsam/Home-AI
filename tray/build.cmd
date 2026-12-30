@rem Makes "Home AI.exe" and runtime\pick.exe again. Only needed when a file in this folder was changed. Quit Home AI first.
cd /d "%~dp0.."
set C=C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe -nologo -target:winexe -optimize+ -codepage:65001 -win32icon:tray\icon.ico -r:System.Windows.Forms.dll -r:System.Drawing.dll -r:System.Core.dll -r:Microsoft.CSharp.dll
%C% -out:runtime\pick.exe tray\Pick.cs
%C% -out:Reset.exe tray\Reset.cs
if not "%1"=="pick" %C% "-out:Home AI.exe" tray\HomeAI.cs
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" -nologo -target:winexe -optimize+ -out:..\runtime\thumb.exe -r:System.Drawing.dll Thumb.cs
