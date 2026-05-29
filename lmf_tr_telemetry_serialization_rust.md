# LMF-TR: Serializare și Export OPC UA / MQTT în Rust `no_std`

Acest document detaliază arhitectura consumatorului (Network Task) din modulul LMF-TR. Rolul său este să extragă telemetria din coada Lock-Free `heapless::spsc::Queue` și să o transmită în rețea. 

Într-un mediu `no_std` (fără alocator de memorie - heap), crearea payload-urilor trebuie făcută in-place, folosind buffere statice sau pe stack, prevenind complet fragmentarea memoriei - o cauză principală a crash-urilor în sistemele embedded pe termen lung.

---

## 1. Serializare MQTT (JSON fără alocare)

Pentru platforme IoT sau colectoare Cloud, formatul JSON prin MQTT este standardul. Deși biblioteca standard `serde_json` necesită alocare (`String`), vom folosi **`serde_json_core`**, care serializează direct într-un slice de memorie pre-alocat (ex: array pe stack `[u8; 256]`).

```rust
#![no_std]

use serde::Serialize;
use serde_json_core::to_slice;

// Definim exact aceeasi structura scoasa din SPSC Queue, 
// dar adaugam derivarea macro-ului Serialize
#[derive(Clone, Copy, Serialize)]
pub struct PowerGridTelemetry {
    pub timestamp_us: u64,
    pub integrity_score: u32,
    pub z_score: f32,
    pub event_code: u32,
}

pub struct MqttExporter {
    // Aici s-ar tine starea conexiunii MQTT (ex: prin libraria minimq)
}

impl MqttExporter {
    pub fn publish_telemetry(&mut self, telemetry: &PowerGridTelemetry) {
        // Buffer alocat static pe stack. Un JSON pentru 4 campuri nu depaseste 128 bytes.
        let mut buffer: [u8; 128] = [0; 128];

        // Serializare in-place (fara alloc). to_slice returneaza numarul de bytes scrisi.
        match to_slice(telemetry, &mut buffer) {
            Ok(bytes_written) => {
                let payload = &buffer[..bytes_written];
                
                // Trimite payload-ul prin MQTT
                // minimq_client.publish("lmftr/telemetry/device123", payload, QoS::AtMostOnce, ...);
            },
            Err(_) => {
                // Bufferul a fost prea mic (buffer overflow evitat la compilare/runtime safe)
                // hw_log_error("MQTT JSON serialization failed");
            }
        }
    }
}
```

**Avantaje:**
- **Zero-allocation:** Nu se fragmentează memoria SRAM.
- **Siguranță temporală:** Timpul de serializare este $O(1)$ legat de dimensiunea structurii.

---

## 2. Export prin OPC UA PubSub (UADP / UDP Binar)

În medii de putere stricte (Substații IEC 61850), MQTT / TCP este considerat prea lent din cauza resend-urilor și a handshake-ului (aprox. 3-way handshake).
**OPC UA PubSub (UADP)** peste protocolul UDP (User Datagram Protocol) este preferat: modulul doar "aruncă" un pachet binar pe rețea în regim de Broadcast/Multicast (Fire-and-Forget). 

Serializarea binară este trivială în Rust și extrem de rapidă.

```rust
// Formatul UADP NetworkMessage Header (simplificat pentru exemplu)
const UADP_VERSION: u8 = 1;
const UADP_PUBLISHER_ID: u16 = 0xLMF; // ID Unic Echipament
const UADP_WRITER_GROUP: u16 = 1;

pub struct OpcUaPubSubExporter {
    sequence_number: u16,
}

impl OpcUaPubSubExporter {
    pub fn publish_telemetry(&mut self, telemetry: &PowerGridTelemetry) {
        // Un pachet UADP binar pentru structura noastra are ~24 bytes (vs ~100 bytes JSON)
        let mut buffer: [u8; 32] = [0; 32];
        let mut offset = 0;

        // 1. Scriere UADP Header
        buffer[offset] = UADP_VERSION; offset += 1; // Bit 0-3: Version
        
        // Publisher ID (u16 -> Little Endian)
        buffer[offset..offset+2].copy_from_slice(&UADP_PUBLISHER_ID.to_le_bytes());
        offset += 2;

        // Sequence Number (prevenire replay attacks / drop detection)
        buffer[offset..offset+2].copy_from_slice(&self.sequence_number.to_le_bytes());
        offset += 2;
        self.sequence_number = self.sequence_number.wrapping_add(1);

        // 2. Scriere Payload (Serializare directa memorie-la-byte)
        buffer[offset..offset+8].copy_from_slice(&telemetry.timestamp_us.to_le_bytes());
        offset += 8;

        buffer[offset..offset+4].copy_from_slice(&telemetry.integrity_score.to_le_bytes());
        offset += 4;

        // Serializarea IEEE 754 f32 ca bytes
        buffer[offset..offset+4].copy_from_slice(&telemetry.z_score.to_le_bytes());
        offset += 4;

        buffer[offset..offset+4].copy_from_slice(&telemetry.event_code.to_le_bytes());
        offset += 4;

        let uadp_packet = &buffer[..offset];

        // Trimite pachetul UDP Multicast pe reteaua IT/OT
        // smoltcp_socket.send_slice(uadp_packet, endpoint_multicast);
    }
}
```

**Avantaje OPC UA PubSub (UDP):**
- **Overhead minim:** Binar pur (fără tag-uri JSON/XML). Câteva zeci de instrucțiuni de procesor pentru pregătirea pachetului.
- **Fire-and-Forget:** Nu blochează niciodată așteptând ACK de la server (ca în TCP). Dacă rețeaua e congestionată, pachetul se pierde, dar echipamentul industrial nu este încetinit.
- **Microsecunde:** Generarea unui astfel de payload în Rust bare-metal durează mai puțin de $1\mu s$.

---

## 3. Asamblarea consumatorului în stack-ul rețelei (smoltcp)

Pentru ca acest modul să funcționeze într-un releu independent de OS, Rust folosește des ecosistemul `smoltcp` (un stack TCP/IP implementat nativ în Rust, tot fără heap).

Consumatorul (rețeaua) rulează asincron sau într-un loop de mai mică prioritate:

```rust
use heapless::spsc::Consumer;

// Această funcție este chemată de Scheduler-ul RTOS, de exemplu la fiecare 10ms (100Hz),
// sau în funcția `idle` a procesorului.
pub fn network_export_task(
    consumer: &mut Consumer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>,
    mqtt_exporter: &mut MqttExporter,
    opcua_exporter: &mut OpcUaPubSubExporter
) {
    // Consumăm absolut toate datele adunate în coadă din ultimul tick
    // Pop() este lock-free O(1)
    while let Some(telemetry) = consumer.dequeue() {
        
        // Decizie de rutare: Cloud vs Local SCADA
        // Exportam spre IT Data Lake / AutoML
        mqtt_exporter.publish_telemetry(&telemetry);
        
        // Exportam spre OT DCS / Sistem SCADA Local
        opcua_exporter.publish_telemetry(&telemetry);
    }
}
```

## Rezumat de performanță (Cercetare)
Abordarea Rust `no_std` demonstrează pentru lucrarea ta:
1. **Zero Heap Allocation:** Absența garbage collection-ului sau a defragmentării memoriei.
2. **Deterministic Data Transfer:** Preluarea cu `Consumer::dequeue()` și formatarea se execută într-un număr predictibil de cicluri CPU.
3. **Izolare:** Căderea rețelei, deconectarea MQTT sau congestia UDP nu pot propaga blocaje (`backpressure`) către `Producer` (care este bucla vitală a controlerului), deoarece singura legătură este bufferul prealocat din care Producerul pur și simplu face `drop` la pachete noi dacă e plin.
