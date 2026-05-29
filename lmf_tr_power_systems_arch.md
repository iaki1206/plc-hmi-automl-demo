# LMF-TR: Arhitectură Nativă pentru Sisteme de Putere (Rust `no_std`)

Acest document definește specificațiile tehnice și arhitectura de cod în **Rust (embedded, `#![no_std]`)** pentru modulul de securitate co-rezident **LMF-TR**.

Limbajul Rust garantează la nivel de compilare (prin *borrow checker* și *ownership*) absența vulnerabilităților de memorie (data races, buffer overflows), făcându-l ideal pentru securizarea infrastructurilor critice de putere (ex: relee IEC 61850).

Mediul de execuție exclude alocările dinamice (`no_alloc`), bazându-se pe structuri alocate static pe stack sau pe BSS.

---

## 1. Profilarea deterministă a execuției (Fragmentare Temporală)

**Provocare:** Bucla de protecție a releului are latențe stricte (ex: sub 4ms). Modulul trebuie să măsoare timpul consumat și să predea controlul în siguranță dacă atinge limita (Worst-Case Execution Time).
**Soluție în Rust:** Folosim stări explicite (`enum`) și păstrăm un context mutabil (`&mut ScanState`) între apeluri, asigurând că scanarea se reia exact de unde a rămas, fără a bloca firul de execuție principal.

```rust
#![no_std]

use core::time::Duration;

// Buget maxim alocat per ciclu de scanare
const LMF_TR_MAX_WCET_US: u64 = 150;

pub struct MemoryRegion {
    pub base_addr: usize,
    pub size: usize,
}

pub struct ScanState {
    pub current_region_idx: usize,
    pub current_offset: usize,
    pub scan_complete: bool,
}

impl ScanState {
    pub const fn new() -> Self {
        Self {
            current_region_idx: 0,
            current_offset: 0,
            scan_complete: false,
        }
    }
}

// Funcție externă mock pentru a obține timpul hardware (ex: timer DWT)
extern "Rust" {
    fn hw_get_time_us() -> u64;
    fn calculate_integrity_chunk(addr: usize, size: usize);
}

/// Funcție apelată din bucla principală a PLC-ului/Releului
pub fn inspect_memory_chunk(state: &mut ScanState, regions: &[MemoryRegion]) {
    let start_time = unsafe { hw_get_time_us() };

    if state.scan_complete {
        state.current_region_idx = 0;
        state.current_offset = 0;
        state.scan_complete = false;
    }

    while state.current_region_idx < regions.len() {
        let region = &regions[state.current_region_idx];
        
        // Citim în chunk-uri de 32 de bytes
        let mut chunk_size = 32;
        if state.current_offset + chunk_size > region.size {
            chunk_size = region.size - state.current_offset;
        }

        let chunk_addr = region.base_addr + state.current_offset;
        
        // Execută logica grea de hashing/CRC
        unsafe { calculate_integrity_chunk(chunk_addr, chunk_size) };

        state.current_offset += chunk_size;

        if state.current_offset >= region.size {
            state.current_region_idx += 1;
            state.current_offset = 0;
        }

        // Verificare deterministă a timpului consumat
        let elapsed = unsafe { hw_get_time_us() } - start_time;
        if elapsed >= LMF_TR_MAX_WCET_US {
            // Predăm controlul înapoi RTOS-ului/buclei principale
            return; 
        }
    }

    state.scan_complete = true;
}
```

---

## 2. Exportul de telemetrie izolat (Lock-Free Ring Buffer)

**Provocare:** Publicarea datelor prin OPC UA PubSub sau MQTT nu trebuie să blocheze task-ul critic de control.
**Soluție în Rust:** Folosim ecosistemul `heapless` (standardul de facto pentru `no_std`). Structura `heapless::spsc::Queue` oferă o coadă lock-free garantată matematic, alocată static, fără riscul de a bloca producatorul (Releul).

```rust
use heapless::spsc::{Queue, Producer, Consumer};

const TELEMETRY_BUFFER_SIZE: usize = 256;

#[derive(Clone, Copy, Default)]
pub struct PowerGridTelemetry {
    pub timestamp_us: u64,
    pub memory_integrity_score: u32,
    pub statistical_deviation_zscore: f32,
    pub security_event_code: u32,
}

// Coada lock-free alocată static
static mut TELEMETRY_QUEUE: Queue<PowerGridTelemetry, TELEMETRY_BUFFER_SIZE> = Queue::new();

pub struct TelemetryExport {
    producer: Producer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>,
}

impl TelemetryExport {
    /// Inițializează coada și returnează producătorul. 
    /// Consumatorul va fi dat task-ului de rețea.
    pub unsafe fn init() -> (
        Producer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>,
        Consumer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>
    ) {
        TELEMETRY_QUEUE.split()
    }

    /// Push lock-free, O(1). Apelat din bucla RTOS de înaltă prioritate.
    pub fn push_data(producer: &mut Producer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>, data: PowerGridTelemetry) {
        // În caz de buffer full, preferăm drop la datele noi (Err)
        // decât să blocăm (block) sistemul critic.
        let _ = producer.enqueue(data);
    }
}

/// Task cu prioritate joasă (ex: MQTT Export Thread)
pub fn network_export_task(consumer: &mut Consumer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>) {
    // Pop lock-free, O(1)
    if let Some(telemetry) = consumer.dequeue() {
        // Serializare și trimitere rețea
        // send_to_mqtt(telemetry);
    }
}
```

---

## 3. Calibrarea analizei pentru infrastructuri de putere

**Provocare:** Parametrii grid-ului (tensiune, frecvență) variază brusc la manevre (ex: anclanșări). Welford clasic ar da alarme false.
**Soluție în Rust:** Un calcul de deviație EWMA (Exponentially Weighted Moving Average) implementat eficient. Rust forțează specificarea clară a tipurilor (`f32`), prevenind erori matematice ascunse.

```rust
// Evităm funcțiile din standard library math (std::f32),
// folosind o librărie no_std precum `libm`
use libm::{sqrtf, fabsf};

pub struct PowerDynamicState {
    pub ewma_mean: f32,
    pub ewma_variance: f32,
    pub alpha: f32, // Rata de uitare
}

impl Default for PowerDynamicState {
    fn default() -> Self {
        Self {
            ewma_mean: 0.0,
            ewma_variance: 0.0,
            alpha: 0.05, // Adaptare optimizată pentru dinamica stațiilor de putere
        }
    }
}

impl PowerDynamicState {
    /// Evaluează tranzienții rețelei de putere
    pub fn update_grid_deviation(&mut self, new_value: f32, breaker_recently_operated: bool) -> f32 {
        if breaker_recently_operated {
            // Lărgim artificial varianța pe durata regimului tranzitoriu
            // pentru a anula zgomotul
            self.ewma_variance *= 1.5;
            return 0.0;
        }

        // EWMA Mean Update
        let delta = new_value - self.ewma_mean;
        self.ewma_mean += self.alpha * delta;

        // EWMA Variance Update
        let var_delta = (delta * delta) - self.ewma_variance;
        self.ewma_variance += self.alpha * var_delta;

        // Z-score calculation
        let std_dev = sqrtf(self.ewma_variance);
        
        if std_dev > 0.0001 {
            fabsf(new_value - self.ewma_mean) / std_dev
        } else {
            0.0
        }
    }
}
```

---

## 4. Izolarea proceselor și toleranța la defecte (Watchdog)

**Provocare:** Un bug în LMF-TR nu are voie să "ia cu el" tot echipamentul.
**Soluție în Rust:** Folosim conceptul de `State Machine` encodat în Type System. Modulul poate tranzita între `Active` și `Bypassed`. Dacă watchdog-ul detectează un număr maxim de erori, modulul intră definitiv în starea `Bypassed`, ignorând execuțiile viitoare fără penalități de CPU.

```rust
#[derive(PartialEq, Clone, Copy)]
pub enum LmfTrHealthState {
    Active,
    Degraded,
    Bypassed,
}

pub struct LmfTrWatchdog {
    pub current_state: LmfTrHealthState,
    pub failed_cycles: u32,
    pub max_allowed_failures: u32,
    pub last_kick_time_us: u64,
}

impl LmfTrWatchdog {
    pub const fn new(max_failures: u32) -> Self {
        Self {
            current_state: LmfTrHealthState::Active,
            failed_cycles: 0,
            max_allowed_failures: max_failures,
            last_kick_time_us: 0,
        }
    }

    /// Executat înaintea scanării pentru a verifica dacă modulul mai are voie să ruleze
    pub fn tick(&mut self, current_time_us: u64, max_wcet: u64) {
        if self.current_state == LmfTrHealthState::Bypassed {
            return;
        }

        // Detectare starvation (dacă funcția a durat mult prea mult într-un ciclu precedent)
        if current_time_us.saturating_sub(self.last_kick_time_us) > (max_wcet * 2) {
            self.failed_cycles += 1;
        }

        if self.failed_cycles >= self.max_allowed_failures {
            // FAIL-SAFE TRIGGERED
            self.current_state = LmfTrHealthState::Bypassed;
            
            // Logăm critic doar prima dată când se declanșează bypass-ul
            unsafe { hw_log_critical_error("LMF-TR CPU Starvation -> Entering BYPASS mode."); }
        }
    }

    /// Resetare sănătate după un ciclu finalizat curat
    pub fn kick(&mut self, current_time_us: u64) {
        if self.current_state != LmfTrHealthState::Bypassed {
            self.last_kick_time_us = current_time_us;
            self.failed_cycles = 0;
        }
    }
}

extern "Rust" {
    fn hw_log_critical_error(msg: &str);
}
```

---

## Integrare Finală (Main RTOS Loop / Bare-metal)

Exemplu de integrare neintruzivă într-o buclă infinită `RTIC` (Real-Time Interrupt-driven Concurrency) sau `loop` chior bare-metal:

```rust
fn rtos_protection_relay_task(
    mut scan_state: ScanState,
    mut watchdog: LmfTrWatchdog,
    mut grid_state: PowerDynamicState,
    mut producer: heapless::spsc::Producer<'static, PowerGridTelemetry, TELEMETRY_BUFFER_SIZE>,
    memory_map: &[MemoryRegion]
) -> ! {
    loop {
        // 1. Citește intrări fizice (Tensiuni, Curenți, PMU)
        read_grid_inputs();
        
        // 2. Protecții critice (Distanță, Diferențială) - PRIORITATE MAXIMĂ
        run_protection_algorithms();
        
        // 3. Ieșiri (Comenzi Breaker)
        update_breaker_outputs();

        // 4. LMF-TR Modul (Timp alocat strict, nu va preampta protecțiile)
        if watchdog.current_state == LmfTrHealthState::Active {
            let current_time = unsafe { hw_get_time_us() };
            watchdog.tick(current_time, LMF_TR_MAX_WCET_US);
            
            // Dacă tick-ul nu ne-a oprit, continuăm
            if watchdog.current_state != LmfTrHealthState::Bypassed {
                // Fragmentare temporală
                inspect_memory_chunk(&mut scan_state, memory_map);
                
                // Calcul deviație Smart Grid
                let current_voltage = get_latest_voltage();
                let z_score = grid_state.update_grid_deviation(current_voltage, false);
                
                // Export de date Lock-Free (fără a bloca bucla)
                TelemetryExport::push_data(&mut producer, PowerGridTelemetry {
                    timestamp_us: unsafe { hw_get_time_us() },
                    memory_integrity_score: 100,
                    statistical_deviation_zscore: z_score,
                    security_event_code: 0,
                });
                
                // Sănătate confirmată
                watchdog.kick(unsafe { hw_get_time_us() });
            }
        }

        // 5. Așteaptă timer / întrerupere pentru următorul ciclu (ex: 4ms pt GOOSE)
        wait_next_cycle();
    }
}

// Functii mock pt a trece compilarea in acest snippet
fn read_grid_inputs() {}
fn run_protection_algorithms() {}
fn update_breaker_outputs() {}
fn wait_next_cycle() {}
fn get_latest_voltage() -> f32 { 230.0 }
```
