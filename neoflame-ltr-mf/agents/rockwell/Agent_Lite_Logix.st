// NeoFlame LTR-MF - Rockwell Automation ControlLogix Telemetry Agent
// Add-On Instruction (AOI) Logic for streaming JSON payloads via Socket (MSG)

IF NOT Enable THEN
    State := 0;
    RETURN;
END_IF;

CASE State OF
    0: // Create Socket
       MSG_Create.Parameters := '<port>8080</port><ip>192.168.1.100</ip>';
       MSG_Create.REQ := 1;
       IF MSG_Create.DN THEN
           Socket_ID := MSG_Create.Response;
           MSG_Create.REQ := 0;
           State := 1;
       END_IF;
       
    1: // Connect Socket
       MSG_Connect.Parameters := Socket_ID;
       MSG_Connect.REQ := 1;
       IF MSG_Connect.DN THEN
           MSG_Connect.REQ := 0;
           State := 2;
       END_IF;

    2: // Build JSON Payload
       // Pack critical tag data into JSON string
       DTOS(Critical_Tag_1, String_Val_1);
       DTOS(Critical_Tag_2, String_Val_2);
       
       JSON_Payload := '{"agent":"ControlLogix","v1":' + String_Val_1 + ',"v2":' + String_Val_2 + '}';
       State := 3;

    3: // Send Data
       MSG_Write.Parameters := Socket_ID;
       MSG_Write.Data := JSON_Payload;
       MSG_Write.REQ := 1;
       
       IF MSG_Write.DN THEN
           MSG_Write.REQ := 0;
           State := 4;
       ELSIF MSG_Write.ER THEN
           MSG_Write.REQ := 0;
           Error_Code := MSG_Write.ERR;
           State := 0; // Re-create connection on error
       END_IF;
       
    4: // Timer delay (e.g. 500ms)
       TON_Delay.IN := 1;
       TON_Delay.PRE := 500;
       IF TON_Delay.DN THEN
           TON_Delay.IN := 0;
           State := 2;
       END_IF;
END_CASE;
