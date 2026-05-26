// NeoFlame LTR-MF - Codesys V3 Telemetry Agent
// Uses CAA Net Base Services for TCP Client

PROGRAM Agent_Lite_Codesys
VAR
    xEnable: BOOL := TRUE;
    tcpClient: NBS.TCP_Client;
    tcpWrite: NBS.TCP_Write;
    sIP: STRING := '192.168.1.100';
    uiPort: UINT := 8080;
    
    sPayload: STRING(255);
    rProcessVal1: REAL := 25.4;
    
    iState: INT := 0;
    tonDelay: TON;
END_VAR

IF NOT xEnable THEN
    tcpClient(xEnable := FALSE);
    iState := 0;
    RETURN;
END_IF

CASE iState OF
    0: // Init
        tcpClient(xEnable := TRUE, ipAddr := NBS.IPv4_TO_UDINT(sIP), uiPort := uiPort);
        IF tcpClient.xActive THEN
            iState := 1;
        ELSIF tcpClient.xError THEN
            tcpClient(xEnable := FALSE);
        END_IF
        
    1: // Build Payload
        sPayload := CONCAT('{"agent":"CodesysV3","val":', REAL_TO_STRING(rProcessVal1));
        sPayload := CONCAT(sPayload, '}');
        iState := 2;
        
    2: // Transmit
        tcpWrite(xExecute := TRUE, hConnection := tcpClient.hConnection, 
                 pData := ADR(sPayload), szSize := INT_TO_UDINT(LEN(sPayload)));
        IF tcpWrite.xDone THEN
            tcpWrite(xExecute := FALSE);
            iState := 3;
        ELSIF tcpWrite.xError THEN
            tcpWrite(xExecute := FALSE);
            tcpClient(xEnable := FALSE);
            iState := 0;
        END_IF
        
    3: // Delay 500ms
        tonDelay(IN := TRUE, PT := T#500MS);
        IF tonDelay.Q THEN
            tonDelay(IN := FALSE);
            iState := 1;
        END_IF
END_CASE
