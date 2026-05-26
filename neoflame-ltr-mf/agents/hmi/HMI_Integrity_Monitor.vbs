' NeoFlame LTR-MF - HMI Integrity Monitor (VBScript for WinCC / FactoryTalk)
' Periodically computes checksum of screen configurations and reports active user actions.

Option Explicit

Dim fso, WshShell, gatewayIP, gatewayPort
Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")
gatewayIP = "192.168.1.100"
gatewayPort = 8080

Function GetMD5Hash(filePath)
    Dim stream, hash, objMD5
    Set objMD5 = CreateObject("System.Security.Cryptography.MD5CryptoServiceProvider")
    Set stream = CreateObject("ADODB.Stream")
    stream.Type = 1 ' adTypeBinary
    stream.Open
    stream.LoadFromFile filePath
    
    hash = objMD5.ComputeHash_2(stream.Read)
    Dim hexStr, i
    hexStr = ""
    For i = 1 To LenB(hash)
        hexStr = hexStr & Right("0" & Hex(AscB(MidB(hash, i, 1))), 2)
    Next
    stream.Close
    GetMD5Hash = LCase(hexStr)
End Function

Sub SendTelemetry(payload)
    Dim http
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    On Error Resume Next
    http.Open "POST", "http://" & gatewayIP & ":" & gatewayPort & "/api/hmi", False
    http.setRequestHeader "Content-Type", "application/json"
    http.send payload
    On Error GoTo 0
End Sub

' Main Loop (Run via HMI global script timer every 5s)
Sub MonitorHMI()
    Dim targetFile, currentHash, currentUser, payload
    targetFile = "C:\HMI_Runtime\MainScreen.pdl"
    
    If fso.FileExists(targetFile) Then
        currentHash = GetMD5Hash(targetFile)
        ' Normally retrieve this from HMI tags system
        currentUser = "Admin"
        
        payload = "{""agent"":""HMI"",""user"":""" & currentUser & """,""screen_hash"":""" & currentHash & """}"
        SendTelemetry payload
    End If
End Sub

MonitorHMI()
