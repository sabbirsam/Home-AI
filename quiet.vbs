Set s = CreateObject("WScript.Shell")
f = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
s.CurrentDirectory = f
s.Run """" & f & "\runtime\node.exe"" """ & f & "\src\main.js"" start", 0, False
