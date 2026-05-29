# LMF-TR: Inferență Asimetrică TinyML pentru Sisteme de Putere

Acest document definește specificațiile arhitecturale și structurile de cod sursă în **Rust (`#![no_std]`)** necesare implementării conceptului de *Inferență Asimetrică*. Modulul LMF-TR rulează inferența nativ pe controlerul industrial (Edge), în timp ce antrenarea și optimizarea (MLOps) au loc exclusiv pe server (Cloud/AutoML).

Limbajul Rust este utilizat pentru a oferi siguranță matematică a memoriei (*memory safety* fără garbage collector) și pentru a garanta timpi de execuție $O(1)$ prin eliminarea completă a alocării dinamice de memorie (`alloc`).

---

## 1. Adaptare pentru Serii de Timp (Sliding Window Static)

**Context Academic:** Un tranzient electric (ex. oscilația tensiunii) nu poate fi clasificat drept atac doar prin analiza unui singur eșantion. Modelul TinyML necesită un context temporal. 
**Arhitectură:** Se utilizează o fereastră glisantă (*Sliding Window*) alocată static pe stack sau în BSS. Aceasta păstrează ultimele $N$ eșantioane de telemetrie, funcționând ca un buffer circular de mică adâncime ($O(1)$ la inserție și citire).

```rust
#![no_std]

/// Dimensiunea ferestrei glisante (ex. 16 eșantioane pentru analiza tranzienților rapizi)
const WINDOW_SIZE: usize = 16;

/// Structură optimizată pentru memoria alocată a unui PLC/RTU
#[derive(Clone, Copy, Default)]
pub struct PowerGridSample {
    pub timestamp_us: u64,
    pub voltage: f32,
    pub phase_angle: f32,
    pub breaker_status: u8,      // 0 = Deschis, 1 = Închis
    pub memory_hash_delta: u16,  // Deviație fină a amprentei memoriei
    pub cycle_time_jitter: u16,  // Jitter-ul timpului de execuție (microsecunde)
}

/// Fereastră glisantă strict $O(1)$, fără alocare pe Heap
pub struct TimeSeriesWindow {
    samples: [PowerGridSample; WINDOW_SIZE],
    head: usize,
    is_full: bool,
}

impl TimeSeriesWindow {
    pub const fn new() -> Self {
        Self {
            samples: [PowerGridSample {
                timestamp_us: 0,
                voltage: 0.0,
                phase_angle: 0.0,
                breaker_status: 0,
                memory_hash_delta: 0,
                cycle_time_jitter: 0,
            }; WINDOW_SIZE],
            head: 0,
            is_full: false,
        }
    }

    /// Adaugă un eșantion în O(1)
    pub fn push(&mut self, sample: PowerGridSample) {
        self.samples[self.head] = sample;
        self.head = (self.head + 1) % WINDOW_SIZE;
        if self.head == 0 {
            self.is_full = true;
        }
    }

    /// Verifică dacă există suficient istoric pentru o inferență validă
    pub fn is_ready_for_inference(&self) -> bool {
        self.is_full
    }
    
    /// Returnează buffer-ul intern pentru calcule (ex. medie, varianță, model)
    pub fn get_buffer(&self) -> &[PowerGridSample; WINDOW_SIZE] {
        &self.samples
    }
}
```

---

## 2. Inferență TinyML Co-rezidentă (Pre-antrenată)

**Context Academic:** Antrenarea (AutoML) se realizează offline/asimetric. Controlerul rezident execută doar faza de **Inferență (Scoring)**. Un model bazat pe arbori (ex. Isolation Forest simplificat) se pretează ideal mediilor embedded: deciziile if-else sunt rapide, iar dimensiunea modelului este constantă și cunoscută la compilare.

**Arhitectură:** Se definește o funcție pură, deterministă. Grație lipsei buclelor cu număr necunoscut de iterații, compilatorul poate garanta un *Worst-Case Execution Time (WCET)* predictibil, protejând ciclul de control al echipamentului de putere.

```rust
/// Definiția statică a unui nod din Isolation Forest (exportat de pipeline-ul AutoML)
pub struct IforestNode {
    pub feature_idx: u8,
    pub threshold: f32,
    pub left_child: i16,  // Index relativ; -1 indică nod frunză (anomalie)
    pub right_child: i16, // Index relativ; -2 indică nod frunză (normal)
}

/// Model pre-antrenat exportat sub formă de array static în Flash/ROM (Program Memory)
static PRETRAINED_IFOREST: [IforestNode; 3] = [
    IforestNode { feature_idx: 1, threshold: 245.0, left_child: 1, right_child: 2 }, // Verifică tensiunea
    IforestNode { feature_idx: 4, threshold: 5.0, left_child: -2, right_child: -1 }, // Verifică hash_delta
    IforestNode { feature_idx: 5, threshold: 100.0, left_child: -2, right_child: -1 },// Verifică jitter-ul
];

/// Motor de inferență $O(1)$ - Parcurge arborele fără recursivitate
pub fn run_tinyml_inference(window: &TimeSeriesWindow) -> f32 {
    if !window.is_ready_for_inference() {
        return 0.0; // Nu există suficient context
    }

    let samples = window.get_buffer();
    
    // Feature Extraction simplificat (O(WINDOW_SIZE))
    // În realitate, se calculează mediile glisante, energia tranzientului, etc.
    let current_sample = &samples[window.head.saturating_sub(1) % WINDOW_SIZE];
    
    let features: [f32; 6] = [
        current_sample.timestamp_us as f32,
        current_sample.voltage,
        current_sample.phase_angle,
        current_sample.breaker_status as f32,
        current_sample.memory_hash_delta as f32,
        current_sample.cycle_time_jitter as f32,
    ];

    let mut current_node_idx = 0;
    
    // Traversare garantată să nu depășească adâncimea maximă a arborelui
    // Lipsa recursivității previne Stack Overflow în medii embedded
    for _ in 0..10 { // Max depth for safety
        let node = &PRETRAINED_IFOREST[current_node_idx as usize];
        let val = features[node.feature_idx as usize];
        
        let next_node = if val < node.threshold { node.left_child } else { node.right_child };
        
        if next_node == -1 {
            return 1.0; // Anomalie detectată (Scor Z/Anomalie maxim)
        } else if next_node == -2 {
            return 0.0; // Comportament normal
        } else {
            current_node_idx = next_node;
        }
    }
    
    0.5 // Fallback/Uncertainty dacă depășește adâncimea
}
```

---

## 3. Pipeline de Date MLOps (Buffer Circular Lock-Free)

**Context Academic:** Un principiu fundamental al izolării proceselor (Process Isolation) în OT este decuplarea căii critice de control (Producer) de calea de rețea (Consumer). Folosirea Mutex-urilor sau a Semafoarelor este strict interzisă, deoarece poate cauza **Inversiuni de Prioritate (Priority Inversion)**, rezultând în defecțiuni catastrofale ale releului de protecție.

**Arhitectură:** Structura `heapless::spsc::Queue` garantează o comunicare *wait-free*. Modulul TinyML calculează scorul și scrie asincron în buffer, iar task-ul MQTT/OPC UA preia pachetele strict atunci când rețeaua are lățime de bandă disponibilă.

```rust
use heapless::spsc::{Queue, Producer, Consumer};

/// Structura de export, optimizată pe byte-alignment
#[derive(Clone, Copy)]
pub struct MlOpsExportPayload {
    pub anomaly_score: f32,
    pub cycle_jitter_us: u16,
    pub primary_voltage: f32,
}

const EXPORT_BUFFER_SIZE: usize = 128;
static mut MLOPS_QUEUE: Queue<MlOpsExportPayload, EXPORT_BUFFER_SIZE> = Queue::new();

/// Funcție de inițializare apelată la boot-ul RTOS-ului
pub unsafe fn init_mlops_pipeline() -> (
    Producer<'static, MlOpsExportPayload, EXPORT_BUFFER_SIZE>,
    Consumer<'static, MlOpsExportPayload, EXPORT_BUFFER_SIZE>
) {
    MLOPS_QUEUE.split()
}

/// (1) Producer: Apelat de modulul de securitate, imediat după execuția `run_tinyml_inference`.
/// Complexitate garantată O(1) și comportament Non-Blocking.
pub fn enqueue_telemetry(
    producer: &mut Producer<'static, MlOpsExportPayload, EXPORT_BUFFER_SIZE>, 
    score: f32, 
    sample: &PowerGridSample
) {
    let payload = MlOpsExportPayload {
        anomaly_score: score,
        cycle_jitter_us: sample.cycle_time_jitter,
        primary_voltage: sample.voltage,
    };
    
    // Dacă buffer-ul e plin din cauza congestiei de rețea (MQTT deconectat),
    // datele se pierd (Silent Drop) pentru a proteja integritatea PLC-ului.
    let _ = producer.enqueue(payload);
}

/// (2) Consumer: Rulează într-un thread sau task de prioritate minimă (Idle Task).
/// Preia datele din bufferul lock-free și serializează către Cloud/Platforma Server.
pub fn dequeue_and_export(consumer: &mut Consumer<'static, MlOpsExportPayload, EXPORT_BUFFER_SIZE>) {
    // Extrage rapid toate mesajele folosind iteratorul wait-free
    while let Some(payload) = consumer.dequeue() {
        // Serializare JSON/Binară fără alocare (vezi lmf_tr_telemetry_serialization_rust.md)
        // mqtt_client.publish("/lmf-tr/mlops/telemetry", format_to_stack(payload));
    }
}
```

---

## Concluzie pentru Cercetare (Doctorat)
Prin adoptarea **Rust (`no_std`)**, arhitectura propusă elimină vulnerabilitățile comune din C (Memory Corruption) și asigură **Determinism Total**. 
Modelul TinyML implementat preia evaluarea contextuală a seriilor de timp (`TimeSeriesWindow`) direct pe Edge, demonstrând eficiența **Inferenței Asimetrice**: funcții grele (Training/AutoML) în Cloud, și funcții critice $O(1)$ executate sigur, non-intruziv și izolat în hardware-ul de putere.
