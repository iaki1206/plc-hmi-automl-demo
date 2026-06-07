/**
 * OT Device Registry — Vendor-Agnostic
 * ---------------------------------------------------------------------------
 * Registru complet al producătorilor majori de echipamente industriale:
 * PLC, HMI, RTU, DCS, Safety Controllers.
 *
 * Acoperire:
 *   Siemens · Rockwell · Schneider Electric · ABB · Honeywell · GE Vernova
 *   Mitsubishi · Omron · Beckhoff · Phoenix Contact · Yokogawa · Emerson
 *
 * Fingerprinting bazat pe:
 *   - OUI (primii 3 octeți ai adresei MAC)
 *   - Porturi OT deschise (Modbus 502, S7 102, EtherNet/IP 44818, DNP3 20000...)
 *   - Banner-uri de versiune (din nmap -sV)
 *   - Hostname patterns (DNS/NetBIOS)
 */

// ─── Tipuri universale ────────────────────────────────────────────────────────

export type OtVendor =
  | "Siemens"
  | "Rockwell"
  | "Schneider"
  | "ABB"
  | "Honeywell"
  | "GE_Vernova"
  | "Mitsubishi"
  | "Omron"
  | "Beckhoff"
  | "Phoenix_Contact"
  | "Yokogawa"
  | "Emerson"
  | "Moxa"
  | "Advantech"
  | "Unknown";

export type OtDeviceClass =
  | "PLC" // Programmable Logic Controller
  | "HMI" // Human-Machine Interface
  | "RTU" // Remote Terminal Unit
  | "DCS" // Distributed Control System Controller
  | "Safety" // Safety Instrumented System / Safety PLC
  | "Gateway" // Protocol converter / Industrial gateway
  | "Switch" // Industrial managed switch
  | "Historian" // Data historian / SCADA server
  | "Unknown";

export type OtProtocol =
  | "Modbus_TCP"
  | "Modbus_RTU"
  | "S7comm"
  | "EtherNet_IP"
  | "DNP3"
  | "IEC_60870_5_104"
  | "IEC_60870_5_101"
  | "PROFINET"
  | "EtherCAT"
  | "OPC_UA"
  | "FINS" // Omron
  | "MC_Protocol" // Mitsubishi SLMP/MC
  | "MQTT"
  | "BACnet"
  | "PROFIBUS"
  | "DeviceNet"
  | "FF_HSE" // Foundation Fieldbus HSE
  | "SRTP" // GE SRTP
  | "Sparkplug_B";

export type SecurityLevel =
  | "SL0" // No security requirements
  | "SL1" // Protection against unintentional or coincidental violation
  | "SL2" // Protection against intentional violation using simple means (IEC 62443)
  | "SL3" // Protection against sophisticated attack
  | "SL4"; // Protection against state-sponsored attack

export interface OtDeviceProfile {
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
  modelFamily: string; // ex: "S7-1500", "ControlLogix", "M340"
  modelPattern?: RegExp; // Pattern pentru a match variante (ex: /CPU\s*1[25]\d{2}/)
  protocols: OtProtocol[];
  defaultPorts: number[]; // Porturi asociate tipic cu acest dispozitiv
  iec62443Level: SecurityLevel; // Nivel IEC 62443 tipic al familiei
  firmwareEol?: boolean; // True dacă familia este EoL
  notes?: string;
}

// ─── Mapare OUI → Vendor ───────────────────────────────────────────────────

/** Primii 6 caractere hex (fără separatori) ai MAC-ului */
export const OUI_TO_VENDOR: Record<string, OtVendor> = {
  // Siemens AG
  "001B1B": "Siemens",
  "0800060": "Siemens",
  AC64DD: "Siemens",
  "001C06": "Siemens",
  "080006": "Siemens",
  "001C0B": "Siemens",
  EC3D81: "Siemens",
  "001094": "Siemens",

  // Rockwell Automation / Allen-Bradley
  "00000C": "Rockwell",
  "00609C": "Rockwell",
  "00E0B1": "Rockwell",
  D4AD20: "Rockwell",
  "000165": "Rockwell",
  "001DC9": "Rockwell",
  B0C5CA: "Rockwell",
  "001E94": "Rockwell",

  // Schneider Electric (incl. Modicon, APC)
  "00802F": "Schneider",
  "5413EF": "Schneider",
  "001DB9": "Schneider",
  A4C3F0: "Schneider",
  "000A3D": "Schneider",
  D8D385: "Schneider",
  "00104F": "Schneider",
  "001BD4": "Schneider",

  // ABB
  "0010AB": "ABB",
  "001395": "ABB",
  "00904E": "ABB",
  "001321": "ABB",
  "001CA6": "ABB",
  C4F3C6: "ABB",

  // Honeywell
  "0090F9": "Honeywell",
  "00D019": "Honeywell",
  "001CB1": "Honeywell",
  FCAA14: "Honeywell",

  // GE (now GE Vernova / Emerson)
  "0090FA": "GE_Vernova",
  "001CF0": "GE_Vernova",
  "0003A1": "GE_Vernova",

  // Mitsubishi Electric
  "00E0E3": "Mitsubishi",
  "0000E3": "Mitsubishi",
  "08002B": "Mitsubishi",
  "001C62": "Mitsubishi",
  A4CF12: "Mitsubishi",

  // Omron
  "00000A": "Omron",
  "0000F4": "Omron",
  "00203C": "Omron",
  "001BD2": "Omron",
  "000A35": "Omron",
  A46706: "Omron",

  // Beckhoff Automation
  "001DD8": "Beckhoff",
  "0003FA": "Beckhoff",
  A4436D: "Beckhoff",

  // Phoenix Contact
  "000A54": "Phoenix_Contact",
  "00A0A5": "Phoenix_Contact",
  "00001C": "Phoenix_Contact",
  A8974E: "Phoenix_Contact",

  // Yokogawa
  "0002A4": "Yokogawa",
  "00105E": "Yokogawa",
  "0060BA": "Yokogawa",

  // Emerson (Fisher, DeltaV)
  "001002": "Emerson",
  "001DB5": "Emerson",
  "001C4B": "Emerson",

  // Moxa (industrial gateways)
  "0090E8": "Moxa",
  "001344": "Moxa",
  "28D244": "Moxa",

  // Advantech
  "000194": "Advantech",
  "0010F3": "Advantech",
};

// ─── Port → Protocol mapping ──────────────────────────────────────────────────

export const PORT_PROTOCOL_MAP: Record<number, OtProtocol[]> = {
  102: ["S7comm"],
  502: ["Modbus_TCP"],
  4840: ["OPC_UA"],
  20000: ["DNP3"],
  44818: ["EtherNet_IP"],
  2222: ["EtherNet_IP"],
  34962: ["PROFINET"],
  34963: ["PROFINET"],
  34964: ["PROFINET"],
  47808: ["BACnet"],
  9600: ["FINS"],
  9610: ["MC_Protocol"],
  2404: ["IEC_60870_5_104"],
  1883: ["MQTT"],
  8883: ["MQTT"],
  48898: ["Modbus_TCP"], // Schneider variant
  1089: ["FF_HSE"],
  18245: ["SRTP"], // GE SRTP
  18246: ["SRTP"],
};

// ─── Registru complet al dispozitivelor per vendor ────────────────────────────

export const OT_DEVICE_REGISTRY: OtDeviceProfile[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // SIEMENS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Siemens",
    deviceClass: "PLC",
    modelFamily: "S7-1500",
    modelPattern: /S7-?15\d{2}|CPU\s*15\d{2}/i,
    protocols: ["S7comm", "PROFINET", "OPC_UA", "Modbus_TCP"],
    defaultPorts: [102, 34962, 34963, 4840, 443],
    iec62443Level: "SL2",
  },
  {
    vendor: "Siemens",
    deviceClass: "PLC",
    modelFamily: "S7-1200",
    modelPattern: /S7-?12\d{2}|CPU\s*12\d{2}/i,
    protocols: ["S7comm", "PROFINET", "Modbus_TCP"],
    defaultPorts: [102, 34962, 34963, 502],
    iec62443Level: "SL1",
  },
  {
    vendor: "Siemens",
    deviceClass: "PLC",
    modelFamily: "S7-300/400",
    modelPattern: /S7-?[34]\d{2}|CPU\s*3\d{2}|CPU\s*4\d{2}/i,
    protocols: ["S7comm", "PROFIBUS", "PROFINET"],
    defaultPorts: [102],
    iec62443Level: "SL1",
    firmwareEol: true,
    notes: "EoL — migrare S7-1500 recomandată",
  },
  {
    vendor: "Siemens",
    deviceClass: "Safety",
    modelFamily: "S7-1500F / SIMATIC Safety",
    modelPattern: /S7-?15\d{2}F|SIMATIC\s*Safety/i,
    protocols: ["S7comm", "PROFINET", "OPC_UA"],
    defaultPorts: [102, 34962, 4840],
    iec62443Level: "SL3",
  },
  {
    vendor: "Siemens",
    deviceClass: "HMI",
    modelFamily: "SIMATIC HMI / WinCC",
    modelPattern: /WinCC|KTP\d+|TP\d+|MP\d+/i,
    protocols: ["S7comm", "OPC_UA", "PROFINET"],
    defaultPorts: [102, 4840, 80, 443],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ROCKWELL AUTOMATION / ALLEN-BRADLEY
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Rockwell",
    deviceClass: "PLC",
    modelFamily: "ControlLogix",
    modelPattern: /ControlLogix|1756-L/i,
    protocols: ["EtherNet_IP", "DeviceNet", "PROFIBUS"],
    defaultPorts: [44818, 2222],
    iec62443Level: "SL2",
  },
  {
    vendor: "Rockwell",
    deviceClass: "PLC",
    modelFamily: "CompactLogix",
    modelPattern: /CompactLogix|1769-L/i,
    protocols: ["EtherNet_IP"],
    defaultPorts: [44818, 2222],
    iec62443Level: "SL2",
  },
  {
    vendor: "Rockwell",
    deviceClass: "PLC",
    modelFamily: "GuardLogix (Safety)",
    modelPattern: /GuardLogix|1756-LS/i,
    protocols: ["EtherNet_IP"],
    defaultPorts: [44818, 2222],
    iec62443Level: "SL3",
  },
  {
    vendor: "Rockwell",
    deviceClass: "PLC",
    modelFamily: "MicroLogix / SLC 500",
    modelPattern: /MicroLogix|SLC\s*500|1764-|1747-/i,
    protocols: ["EtherNet_IP", "Modbus_TCP"],
    defaultPorts: [44818, 502],
    iec62443Level: "SL0",
    firmwareEol: true,
    notes: "EoL — migrare CompactLogix recomandată",
  },
  {
    vendor: "Rockwell",
    deviceClass: "HMI",
    modelFamily: "PanelView",
    modelPattern: /PanelView|2711P|2711R/i,
    protocols: ["EtherNet_IP"],
    defaultPorts: [44818, 80, 443],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SCHNEIDER ELECTRIC
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Schneider",
    deviceClass: "PLC",
    modelFamily: "Modicon M340",
    modelPattern: /M340|BMX[A-Z]/i,
    protocols: ["Modbus_TCP", "EtherNet_IP", "PROFIBUS"],
    defaultPorts: [502, 44818],
    iec62443Level: "SL1",
  },
  {
    vendor: "Schneider",
    deviceClass: "PLC",
    modelFamily: "Modicon M580",
    modelPattern: /M580|BMEP\d/i,
    protocols: ["Modbus_TCP", "EtherNet_IP", "OPC_UA"],
    defaultPorts: [502, 44818, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "Schneider",
    deviceClass: "PLC",
    modelFamily: "Modicon Quantum",
    modelPattern: /Quantum|140CPU/i,
    protocols: ["Modbus_TCP", "Modbus_RTU"],
    defaultPorts: [502],
    iec62443Level: "SL0",
    firmwareEol: true,
    notes: "EoL — vulnerabilitate critică CVE-2021-22763",
  },
  {
    vendor: "Schneider",
    deviceClass: "RTU",
    modelFamily: "SCADAPack",
    modelPattern: /SCADAPack|TBUP/i,
    protocols: ["DNP3", "Modbus_TCP", "IEC_60870_5_104"],
    defaultPorts: [20000, 502, 2404],
    iec62443Level: "SL1",
  },
  {
    vendor: "Schneider",
    deviceClass: "HMI",
    modelFamily: "Magelis / Vijeo",
    modelPattern: /Magelis|Vijeo|HMIG/i,
    protocols: ["Modbus_TCP", "EtherNet_IP"],
    defaultPorts: [502, 80, 443],
    iec62443Level: "SL1",
  },
  {
    vendor: "Schneider",
    deviceClass: "Safety",
    modelFamily: "Modicon Safety / Preventa",
    modelPattern: /XPSMC|Preventa|BMXSAF/i,
    protocols: ["Modbus_TCP"],
    defaultPorts: [502],
    iec62443Level: "SL3",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ABB
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "ABB",
    deviceClass: "PLC",
    modelFamily: "AC500",
    modelPattern: /AC500|PM5[0-9]{2}/i,
    protocols: ["Modbus_TCP", "EtherNet_IP", "PROFINET", "OPC_UA"],
    defaultPorts: [502, 44818, 34962, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "ABB",
    deviceClass: "Safety",
    modelFamily: "AC500-S Safety",
    modelPattern: /AC500-S|PM5\d{2}FD/i,
    protocols: ["Modbus_TCP", "PROFINET"],
    defaultPorts: [502, 34962],
    iec62443Level: "SL3",
  },
  {
    vendor: "ABB",
    deviceClass: "RTU",
    modelFamily: "RTU560",
    modelPattern: /RTU560|RTU5\d{2}/i,
    protocols: ["IEC_60870_5_104", "IEC_60870_5_101", "DNP3", "Modbus_TCP"],
    defaultPorts: [2404, 20000, 502],
    iec62443Level: "SL2",
  },
  {
    vendor: "ABB",
    deviceClass: "DCS",
    modelFamily: "System 800xA",
    modelPattern: /800xA|AC800M|PM891/i,
    protocols: ["OPC_UA", "PROFINET", "FF_HSE"],
    defaultPorts: [4840, 34962, 1089],
    iec62443Level: "SL2",
  },
  {
    vendor: "ABB",
    deviceClass: "HMI",
    modelFamily: "CP600 HMI",
    modelPattern: /CP6[0-9]{2}|ABB\s*HMI/i,
    protocols: ["Modbus_TCP", "OPC_UA"],
    defaultPorts: [502, 4840, 80],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // HONEYWELL
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Honeywell",
    deviceClass: "DCS",
    modelFamily: "Experion PKS",
    modelPattern: /Experion|PKS|C300/i,
    protocols: ["OPC_UA", "Modbus_TCP", "FF_HSE"],
    defaultPorts: [4840, 502, 1089],
    iec62443Level: "SL2",
  },
  {
    vendor: "Honeywell",
    deviceClass: "PLC",
    modelFamily: "ControlEdge",
    modelPattern: /ControlEdge|HC900/i,
    protocols: ["Modbus_TCP", "EtherNet_IP", "OPC_UA"],
    defaultPorts: [502, 44818, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "Honeywell",
    deviceClass: "RTU",
    modelFamily: "RTU2020",
    modelPattern: /RTU2020|SCADA\s*RTU/i,
    protocols: ["DNP3", "IEC_60870_5_104", "Modbus_TCP"],
    defaultPorts: [20000, 2404, 502],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // GE VERNOVA (fostă GE Digital / GE Automation)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "GE_Vernova",
    deviceClass: "PLC",
    modelFamily: "PACSystems RX3i",
    modelPattern: /RX3i|IC695|IC694/i,
    protocols: ["EtherNet_IP", "SRTP", "Modbus_TCP", "OPC_UA"],
    defaultPorts: [44818, 18245, 502, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "GE_Vernova",
    deviceClass: "PLC",
    modelFamily: "VersaMax",
    modelPattern: /VersaMax|IC200|IC693/i,
    protocols: ["SRTP", "Modbus_TCP"],
    defaultPorts: [18245, 502],
    iec62443Level: "SL0",
    firmwareEol: true,
  },
  {
    vendor: "GE_Vernova",
    deviceClass: "RTU",
    modelFamily: "D20 / D25",
    modelPattern: /D20[Ee]|D25\d?/i,
    protocols: ["DNP3", "Modbus_TCP", "IEC_60870_5_104"],
    defaultPorts: [20000, 502, 2404],
    iec62443Level: "SL1",
  },
  {
    vendor: "GE_Vernova",
    deviceClass: "HMI",
    modelFamily: "iFIX / CIMPLICITY",
    modelPattern: /iFIX|CIMPLICITY/i,
    protocols: ["OPC_UA", "SRTP"],
    defaultPorts: [4840, 18245, 80, 443],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MITSUBISHI ELECTRIC
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Mitsubishi",
    deviceClass: "PLC",
    modelFamily: "MELSEC iQ-R",
    modelPattern: /iQ-R|R[0-9]{2}CPU|RJ71/i,
    protocols: ["MC_Protocol", "EtherNet_IP", "OPC_UA", "PROFINET"],
    defaultPorts: [9610, 44818, 4840, 34962],
    iec62443Level: "SL2",
  },
  {
    vendor: "Mitsubishi",
    deviceClass: "PLC",
    modelFamily: "MELSEC Q Series",
    modelPattern: /MELSEC\s*Q|QJ71|Q[0-9]{2}[A-Z]CPU/i,
    protocols: ["MC_Protocol", "Modbus_TCP"],
    defaultPorts: [9610, 502],
    iec62443Level: "SL1",
  },
  {
    vendor: "Mitsubishi",
    deviceClass: "PLC",
    modelFamily: "MELSEC FX Series",
    modelPattern: /MELSEC\s*FX|FX[0-9]N|FX5/i,
    protocols: ["MC_Protocol"],
    defaultPorts: [9610],
    iec62443Level: "SL0",
    firmwareEol: true,
    notes: "FX3 EoL",
  },
  {
    vendor: "Mitsubishi",
    deviceClass: "HMI",
    modelFamily: "GOT2000 / GOT Series",
    modelPattern: /GOT[0-9]|GS2[0-9]{3}/i,
    protocols: ["MC_Protocol"],
    defaultPorts: [9610, 80],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // OMRON
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Omron",
    deviceClass: "PLC",
    modelFamily: "NX / NJ Series",
    modelPattern: /NX[0-9]{3}|NJ[0-9]{3}|NX1P|NX7/i,
    protocols: ["FINS", "EtherNet_IP", "OPC_UA", "EtherCAT"],
    defaultPorts: [9600, 44818, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "Omron",
    deviceClass: "PLC",
    modelFamily: "CJ2 / CP1 Series",
    modelPattern: /CJ2[MH]|CP1[LHEW]/i,
    protocols: ["FINS", "Modbus_TCP"],
    defaultPorts: [9600, 502],
    iec62443Level: "SL1",
  },
  {
    vendor: "Omron",
    deviceClass: "Safety",
    modelFamily: "G9SP / NX-SL",
    modelPattern: /G9SP|NX-SL/i,
    protocols: ["FINS", "EtherNet_IP"],
    defaultPorts: [9600, 44818],
    iec62443Level: "SL3",
  },
  {
    vendor: "Omron",
    deviceClass: "HMI",
    modelFamily: "NS / NB Series",
    modelPattern: /NS[0-9]+[A-Z]|NB[0-9]+[A-Z]/i,
    protocols: ["FINS"],
    defaultPorts: [9600, 80],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BECKHOFF
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Beckhoff",
    deviceClass: "PLC",
    modelFamily: "CX Series (TwinCAT)",
    modelPattern: /CX[0-9]{4}|TwinCAT/i,
    protocols: ["EtherCAT", "EtherNet_IP", "Modbus_TCP", "OPC_UA"],
    defaultPorts: [48898, 44818, 502, 4840],
    iec62443Level: "SL2",
  },
  {
    vendor: "Beckhoff",
    deviceClass: "Gateway",
    modelFamily: "EK / EL Series",
    modelPattern: /EK[0-9]{4}|EL[0-9]{4}/i,
    protocols: ["EtherCAT"],
    defaultPorts: [],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // PHOENIX CONTACT
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Phoenix_Contact",
    deviceClass: "PLC",
    modelFamily: "PLCnext",
    modelPattern: /PLCnext|AXC\s*F|RFC\s*4[78]/i,
    protocols: ["OPC_UA", "PROFINET", "Modbus_TCP", "MQTT"],
    defaultPorts: [4840, 34962, 502, 1883],
    iec62443Level: "SL2",
  },
  {
    vendor: "Phoenix_Contact",
    deviceClass: "PLC",
    modelFamily: "ILC Series",
    modelPattern: /ILC\s*[0-9]{3}/i,
    protocols: ["PROFINET", "Modbus_TCP"],
    defaultPorts: [34962, 502],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // YOKOGAWA
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Yokogawa",
    deviceClass: "DCS",
    modelFamily: "CENTUM VP",
    modelPattern: /CENTUM|FCS[A-Z][0-9]/i,
    protocols: ["OPC_UA", "FF_HSE", "Modbus_TCP"],
    defaultPorts: [4840, 1089, 502],
    iec62443Level: "SL2",
  },
  {
    vendor: "Yokogawa",
    deviceClass: "RTU",
    modelFamily: "STARDOM / StarField",
    modelPattern: /STARDOM|StarField|FCN|FCJ/i,
    protocols: ["Modbus_TCP", "DNP3", "IEC_60870_5_104"],
    defaultPorts: [502, 20000, 2404],
    iec62443Level: "SL1",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // EMERSON
  // ═══════════════════════════════════════════════════════════════════════════
  {
    vendor: "Emerson",
    deviceClass: "DCS",
    modelFamily: "DeltaV",
    modelPattern: /DeltaV|DELTA-V/i,
    protocols: ["OPC_UA", "Modbus_TCP", "FF_HSE"],
    defaultPorts: [4840, 502, 1089],
    iec62443Level: "SL2",
  },
  {
    vendor: "Emerson",
    deviceClass: "RTU",
    modelFamily: "ROC / FB Series",
    modelPattern: /ROC[0-9]{3}|ROC\s*800|FB107/i,
    protocols: ["Modbus_TCP", "DNP3"],
    defaultPorts: [502, 20000],
    iec62443Level: "SL1",
  },
];

// ─── Fingerprinting engine ────────────────────────────────────────────────────

export interface FingerprintResult {
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
  modelFamily: string;
  confidence: number; // 0.0 – 1.0
  protocols: OtProtocol[];
  iec62443Level: SecurityLevel;
  firmwareEol: boolean;
  matchedBy: string[]; // Ce a determinat match-ul: "OUI", "port:102", "banner"
  notes?: string;
}

/**
 * Fingerprinting principal: combină OUI, porturi și banner
 * pentru a identifica vendor-ul și modelul dispozitivului.
 */
export function fingerprintDevice(opts: {
  mac?: string | null;
  openPorts?: number[];
  banner?: string | null;
  hostname?: string | null;
}): FingerprintResult {
  const { mac, openPorts = [], banner, hostname } = opts;
  const matchedBy: string[] = [];
  let vendorFromOui: OtVendor | null = null;
  let confidenceBonus = 0;

  // 1. OUI lookup
  if (mac) {
    const oui = mac
      .replace(/[:\-\.]/g, "")
      .toUpperCase()
      .slice(0, 6);
    vendorFromOui = OUI_TO_VENDOR[oui] ?? null;
    if (vendorFromOui) matchedBy.push(`OUI:${oui}`);
  }

  // 2. Scorare candidați
  const scores: Array<{
    profile: OtDeviceProfile;
    score: number;
    matched: string[];
  }> = [];

  for (const profile of OT_DEVICE_REGISTRY) {
    let score = 0;
    const matched: string[] = [];

    // Bonus OUI
    if (vendorFromOui && profile.vendor === vendorFromOui) {
      score += 30;
      matched.push(`OUI:${vendorFromOui}`);
    }

    // Porturi deschise
    for (const port of openPorts) {
      if (profile.defaultPorts.includes(port)) {
        score += 20;
        matched.push(`port:${port}`);
      }
    }

    // Banner/hostname matching
    const textToSearch = [banner, hostname].filter(Boolean).join(" ");
    if (textToSearch && profile.modelPattern) {
      if (profile.modelPattern.test(textToSearch)) {
        score += 50;
        matched.push(`banner:${profile.modelFamily}`);
      }
    }

    // Hostname prefix match
    if (hostname) {
      const hn = hostname.toLowerCase();
      const vendorKeywords: Record<OtVendor, string[]> = {
        Siemens: ["simatic", "s7-", "siemens"],
        Rockwell: ["ab-", "allen", "controllogix", "compactlogix"],
        Schneider: ["modicon", "schneider", "scadapack", "m340", "m580"],
        ABB: ["ac500", "rtu560", "800xa", "abb-"],
        Honeywell: ["experion", "honeywell", "c300"],
        GE_Vernova: ["rx3i", "pacs", "versamax", "ge-"],
        Mitsubishi: ["melsec", "got-", "mitsubishi"],
        Omron: ["cj2-", "nx-", "nj-", "omron"],
        Beckhoff: ["cx-", "twincat", "beckhoff"],
        Phoenix_Contact: ["plcnext", "ilc-", "phoenix"],
        Yokogawa: ["centum", "stardom", "yokogawa"],
        Emerson: ["deltav", "roc-", "emerson"],
        Moxa: ["moxa-", "nport"],
        Advantech: ["advantech", "adam-"],
        Unknown: [],
      };
      const keywords = vendorKeywords[profile.vendor] ?? [];
      if (keywords.some(kw => hn.includes(kw))) {
        score += 15;
        matched.push(`hostname:${profile.vendor}`);
      }
    }

    if (score > 0) scores.push({ profile, score, matched });
  }

  // Sortare descrescătoare
  scores.sort((a, b) => b.score - a.score);
  const best = scores[0];

  if (!best || best.score < 15) {
    // Fallback: detectăm cel puțin protocolul
    const detectedProtocols: OtProtocol[] = [];
    for (const port of openPorts) {
      const protos = PORT_PROTOCOL_MAP[port] ?? [];
      detectedProtocols.push(...protos);
    }
    return {
      vendor: vendorFromOui ?? "Unknown",
      deviceClass: "Unknown",
      modelFamily: "Unknown",
      confidence: vendorFromOui ? 0.2 : 0.05,
      protocols: [...new Set(detectedProtocols)],
      iec62443Level: "SL0",
      firmwareEol: false,
      matchedBy: matchedBy.length > 0 ? matchedBy : ["none"],
    };
  }

  const protocols: OtProtocol[] = [
    ...new Set([
      ...best.profile.protocols,
      ...openPorts.flatMap(p => PORT_PROTOCOL_MAP[p] ?? []),
    ]),
  ];

  const maxScore = 30 + openPorts.length * 20 + 50 + 15;
  const confidence = Math.min(
    0.99,
    best.score / Math.max(maxScore, 1) + confidenceBonus
  );

  return {
    vendor: best.profile.vendor,
    deviceClass: best.profile.deviceClass,
    modelFamily: best.profile.modelFamily,
    confidence: Math.round(confidence * 100) / 100,
    protocols,
    iec62443Level: best.profile.iec62443Level,
    firmwareEol: best.profile.firmwareEol ?? false,
    matchedBy: [...matchedBy, ...best.matched],
    notes: best.profile.notes,
  };
}

/**
 * Returnează lista completă de porturi OT ce trebuie scanate
 * (pentru a genera profilul PORT_PROFILES.OT din nmapScanner.ts)
 */
export function getAllOtPorts(): number[] {
  const ports = new Set<number>();
  for (const profile of OT_DEVICE_REGISTRY) {
    for (const port of profile.defaultPorts) ports.add(port);
  }
  for (const port of Object.keys(PORT_PROTOCOL_MAP)) ports.add(Number(port));
  return Array.from(ports).sort((a, b) => a - b);
}

/**
 * Returnează toate profilele pentru un vendor dat.
 */
export function getProfilesByVendor(vendor: OtVendor): OtDeviceProfile[] {
  return OT_DEVICE_REGISTRY.filter(p => p.vendor === vendor);
}

/**
 * Returnează toate profilele EoL — pentru audit de vulnerabilitate.
 */
export function getEolProfiles(): OtDeviceProfile[] {
  return OT_DEVICE_REGISTRY.filter(p => p.firmwareEol);
}
