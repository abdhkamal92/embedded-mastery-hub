import { eng } from '../components/ui';
import {
  amat,
  crystalLoadCaps,
  fspl,
  hbridgeLoss,
  jitterSnr,
  modelFootprint,
  oversamplingGainBits,
  pllOut,
  pwmSolve,
  rangeForLoss,
  rmaBound,
  rtcDriftSecondsPerDay,
  watchdogTimeout,
  ws2812FrameTime,
} from '../lib/formulas';
import type { Board3DSpec, RigPart, Spec } from './specs';

const PI5: Board3DSpec = {
  kind: '3d',
  title: 'Raspberry Pi 5 + HAT+ stack-up (schematic)',
  board: { w: 85, h: 56, color: '#166534', label: 'Raspberry Pi 5' },
  parts: [
    { name: 'BCM2712 SoC', x: 26, y: 20, w: 15, h: 15, d: 1.6, color: '#94a3b8', desc: '4× Cortex-A76 @ 2.4 GHz, 16 nm' },
    { name: 'LPDDR4X', x: 44, y: 22, w: 12, h: 12, d: 1.2, color: '#1e293b', desc: '32-bit bus, ≈17 GB/s peak' },
    { name: 'RP1 southbridge', x: 62, y: 30, w: 10, h: 10, d: 1.2, color: '#475569', desc: 'I/O controller on internal PCIe 2.0 x4: USB, Ethernet MAC, GPIO, MIPI' },
    { name: '40-pin GPIO header', x: 7, y: 1, w: 51, h: 5, d: 8.5, color: '#111827', desc: '3.3 V logic, NOT 5 V tolerant' },
    { name: 'USB 3 ×2 / USB 2 ×2', x: 70, y: 2, w: 15, h: 33, d: 15, color: '#9ca3af' },
    { name: 'Gigabit Ethernet', x: 66, y: 38, w: 19, h: 16, d: 13, color: '#d1d5db' },
    { name: 'PCIe FFC (x1)', x: 2, y: 24, w: 3, h: 16, d: 2, color: '#f59e0b', desc: 'External PCIe 2.0 x1 for M.2 HAT+' },
    { name: 'MIPI CSI/DSI ×2', x: 45, y: 46, w: 18, h: 3, d: 3, color: '#fbbf24', desc: 'Two 4-lane camera/display connectors' },
    { name: 'USB-C power (5.1 V/5 A PD)', x: 8, y: 50, w: 9, h: 6, d: 3, color: '#64748b' },
    { name: 'Fan header + RTC battery', x: 58, y: 6, w: 8, h: 4, d: 2, color: '#ef4444' },
    { name: 'Active Cooler', x: 22, y: 14, w: 36, h: 30, d: 6, color: '#cbd5e1', layer: 1, desc: 'Needs 15–16 mm spacers under a HAT+' },
    { name: 'HAT+ board', x: 0, y: 0, w: 65, h: 56, d: 1.6, color: '#1d4ed8', layer: 3, desc: 'ID EEPROM at 0x50, 16-bit addressing, ≤100 kHz' },
    { name: 'microSD (underside)', x: 0, y: 22, w: 12, h: 12, d: 1.5, color: '#334155', layer: -1 },
  ],
};

export const BOARDS_MCU: Board3DSpec = {
  kind: '3d',
  title: 'Raspberry Pi Pico 2 (schematic)',
  board: { w: 51, h: 21, color: '#15803d', label: 'Pico 2' },
  parts: [
    { name: 'RP2350A', x: 22, y: 7, w: 7, h: 7, d: 1, color: '#334155', desc: 'Dual Cortex-M33 or dual Hazard3 RISC-V @150 MHz, 520 KB SRAM, 3 PIO blocks' },
    { name: 'QSPI flash (4 MB)', x: 32, y: 8, w: 5, h: 5, d: 1, color: '#1e293b', desc: 'Code executes in place (XIP) through a 16 KB cache' },
    { name: '12 MHz crystal', x: 15, y: 9, w: 3, h: 2, d: 0.8, color: '#e5e7eb' },
    { name: 'SMPS (buck-boost)', x: 8, y: 6, w: 4, h: 4, d: 1, color: '#475569', desc: 'RT6154-class; PS pin selects PWM for low ripple (verify part)' },
    { name: 'Micro-USB', x: 0, y: 6, w: 6, h: 8, d: 3, color: '#9ca3af', desc: 'USB 1.1 device/host' },
    { name: 'BOOTSEL button', x: 12, y: 13, w: 3, h: 3, d: 1.5, color: '#f8fafc' },
    { name: 'SWD header', x: 47, y: 7, w: 3, h: 7, d: 2, color: '#111827' },
    { name: 'Castellated pins ×40', x: 2, y: 0, w: 47, h: 1.5, d: 0.6, color: '#fbbf24' },
    { name: 'Castellated pins (other side)', x: 2, y: 19.5, w: 47, h: 1.5, d: 0.6, color: '#fbbf24' },
    { name: 'LED (GP25)', x: 4, y: 15, w: 1.5, h: 1, d: 0.6, color: '#22c55e' },
  ],
};

function partitionBuilder(): Spec {
  return {
    kind: 'rig',
    title: 'Flash partition builder (MCUboot A/B)',
    intro: 'Build a 1 MB internal-flash layout. Partitions are appended in order; the checker validates alignment (4 KB erase sectors), fit, and that the two image slots match.',
    parts: [
      { id: 'boot', name: 'MCUboot 48 KB', group: 'Partitions', props: { size: 48 } },
      { id: 'slot0', name: 'Slot 0 (primary) 448 KB', group: 'Partitions', props: { size: 448, slot: 0 } },
      { id: 'slot1', name: 'Slot 1 (secondary) 448 KB', group: 'Partitions', props: { size: 448, slot: 1 } },
      { id: 'slot1s', name: 'Slot 1 (secondary) 400 KB', group: 'Partitions', props: { size: 400, slot: 1 } },
      { id: 'scratch', name: 'Scratch 32 KB (swap-scratch)', group: 'Partitions', props: { size: 32 } },
      { id: 'nvs', name: 'Settings/NVS 24 KB', group: 'Partitions', props: { size: 24 } },
      { id: 'odd', name: 'Calibration 3 KB', group: 'Partitions', props: { size: 3 } },
    ],
    initial: ['boot', 'slot0', 'slot1', 'scratch', 'nvs'],
    evaluate: (sel: RigPart[]) => {
      const total = sel.reduce((s, p) => s + Number(p.props.size), 0);
      const s0 = sel.find((p) => p.props.slot === 0);
      const s1 = sel.find((p) => p.props.slot === 1);
      let off = 0;
      const misaligned = sel.filter((p) => {
        const bad = off % 4 !== 0;
        off += Number(p.props.size);
        return bad || Number(p.props.size) % 4 !== 0;
      });
      return {
        checks: [
          { ok: total <= 1024, msg: total <= 1024 ? `Uses ${total} of 1024 KB` : `Overflows flash by ${total - 1024} KB` },
          { ok: !!sel.find((p) => p.id === 'boot') && sel[0]?.id === 'boot', msg: sel[0]?.id === 'boot' ? 'Bootloader at offset 0' : 'MCUboot must sit at the reset vector (offset 0)' },
          { ok: !!s0 && !!s1 && s0.props.size === s1.props.size, msg: s0 && s1 ? (s0.props.size === s1.props.size ? 'Slots equal size (swap possible)' : 'Slot sizes differ: swap upgrade impossible') : 'Need both slots for A/B (or use single-slot RAM-load)' },
          { ok: misaligned.length === 0, msg: misaligned.length ? `Not 4 KB aligned: ${misaligned.map((p) => p.name).join(', ')}` : 'All partitions sector-aligned' },
        ],
        summary: sel.reduce(
          (acc, p) => {
            acc.rows.push({ label: p.name, value: `0x${(acc.off * 1024).toString(16).padStart(6, '0')}` });
            acc.off += Number(p.props.size);
            return acc;
          },
          { off: 0, rows: [] as { label: string; value: string }[] },
        ).rows,
      };
    },
  };
}

function rigBuilder(): Spec {
  return {
    kind: 'rig',
    title: 'Pi 5 rig builder: power, I2C and voltage domains',
    intro: 'Assemble a Raspberry Pi 5 rig. The checker budgets 5 V power from the supply, flags I2C address collisions and 5 V logic on 3.3 V GPIO, and HAT+ stacking rules.',
    parts: [
      { id: 'psu27', name: '27 W PD supply (5.1 V/5 A)', group: 'Power', props: { supply: 25.5 } },
      { id: 'psu15', name: 'Generic 15 W USB-C (5 V/3 A)', group: 'Power', props: { supply: 15 } },
      { id: 'pi5', name: 'Pi 5 under load', group: 'Boards', props: { w: 8 } },
      { id: 'nvme', name: 'M.2 HAT+ with NVMe SSD', group: 'HAT+', props: { w: 4, hat: 'pcie' } },
      { id: 'ai', name: 'AI HAT+ (PCIe)', group: 'HAT+', props: { w: 3, hat: 'pcie' } },
      { id: 'poe', name: 'PoE+ HAT (Power HAT+)', group: 'HAT+', props: { w: 0, supply: 20, hat: 'power' } },
      { id: 'sense', name: 'Sense-type HAT (I2C 0x5C, 0x6A)', group: 'HAT+', props: { w: 0.5, addrs: '0x5C,0x6A', hat: 'std' } },
      { id: 'cam', name: 'Camera Module 3', group: 'Peripherals', props: { w: 1 } },
      { id: 'ssd', name: 'USB 3 SSD', group: 'Peripherals', props: { w: 4.5 } },
      { id: 'bme', name: 'BME280 on Qwiic (0x76)', group: 'Peripherals', props: { w: 0.01, addrs: '0x76' } },
      { id: 'imu', name: 'LSM6DSO breakout (0x6A)', group: 'Peripherals', props: { w: 0.01, addrs: '0x6A' } },
      { id: 'uno5v', name: '5 V Arduino UART wired to GPIO14/15', group: 'Peripherals', props: { w: 0, v5: 1 } },
    ],
    initial: ['psu27', 'pi5', 'nvme', 'cam'],
    evaluate: (sel: RigPart[]) => {
      const supply = sel.reduce((s, p) => s + Number(p.props.supply ?? 0), 0);
      const load = sel.reduce((s, p) => s + Number(p.props.w ?? 0), 0);
      const addrs = sel.flatMap((p) => (p.props.addrs ? String(p.props.addrs).split(',') : []));
      const dup = addrs.filter((a, i) => addrs.indexOf(a) !== i);
      const pcie = sel.filter((p) => p.props.hat === 'pcie').length;
      return {
        checks: [
          { ok: supply > 0, msg: supply > 0 ? 'Power source present' : 'Add a power source' },
          { ok: load <= supply * 0.85, msg: load <= supply * 0.85 ? 'Power headroom ≥ 15 %' : `Load ${load.toFixed(1)} W vs ${supply.toFixed(1)} W supply` },
          { ok: !sel.some((p) => p.id === 'psu15') || load < 12, msg: sel.some((p) => p.id === 'psu15') ? 'On a 3 A supply the Pi 5 limits USB current to 600 mA total by default' : 'Full USB current available (5 A PD)' },
          { ok: dup.length === 0, msg: dup.length ? `I2C conflict at ${[...new Set(dup)].join(', ')}` : 'No I2C address conflicts' },
          { ok: pcie <= 1, msg: pcie <= 1 ? 'PCIe x1 shared by at most one HAT' : 'Two PCIe HATs on one x1 lane need a PCIe switch HAT' },
          { ok: !sel.some((p) => p.props.v5), msg: sel.some((p) => p.props.v5) ? '5 V UART on 3.3 V GPIO: add a level shifter (not 5 V tolerant)' : 'All logic at 3.3 V' },
        ],
        summary: [
          { label: 'Supply', value: `${supply.toFixed(1)} W` },
          { label: 'Load', value: `${load.toFixed(1)} W` },
        ],
      };
    },
  };
}

export const specsCD: Record<string, Spec> = {
  // ---------------- C1 ----------------
  'matrix-connectors': {
    kind: 'table',
    title: 'Expansion-connector Rosetta stone',
    columns: ['System', 'Connector / pitch', 'Logic voltage', 'Buses', 'ID mechanism', 'Spec licence'],
    rows: [
      ['Raspberry Pi HAT+', '40-pin 2.54 mm header (+ PCIe FFC on Pi 5)', '3.3 V (5 V power pins)', 'GPIO, I2C, SPI, UART, PCM/I2S', 'ID EEPROM at 0x50 (16-bit addr)', 'CC BY-ND 4.0 (redistributable unmodified)'],
      ['Arduino Uno R3/R4 shield', '2.54 mm headers, IOREF pin', '5 V (R3) / 5 V (R4 Minima)', 'GPIO, I2C, SPI, UART', 'none', 'Open hardware docs'],
      ['Adafruit Feather', '16 + 12 pin 2.54 mm', '3.3 V', 'I2C, SPI, UART, GPIO', 'none', 'Learn guide'],
      ['SparkFun Qwiic / Adafruit STEMMA QT', 'JST-SH 4-pin 1.0 mm', '3.3 V', 'I2C only', 'I2C address', 'Vendor docs (interchangeable)'],
      ['Seeed Grove', '4-pin 2.0 mm', '3.3 / 5 V', 'Digital, analog, I2C, UART', 'none', 'Wiki'],
      ['Digilent Pmod', '6-pin or 12-pin 2.54 mm', '3.3 V', 'GPIO, SPI, I2C, UART (typed)', 'none', 'Pmod spec 1.3.1'],
      ['MikroElektronika mikroBUS', '2 × 8-pin 2.54 mm', '3.3 / 5 V', 'SPI, I2C, UART, PWM, AN, INT', 'none (ClickID on newer boards)', 'mikroBUS standard'],
    ],
  },
  '3d-pi-hat': PI5,
  'walk-hat-eeprom': {
    kind: 'walk',
    title: 'HAT+ EEPROM to device tree',
    nodes: ['Power-on', 'Firmware reads EEPROM', 'Parse atoms', 'Load overlay', 'Kernel probes drivers'],
    steps: [
      { title: 'Power-on, STANDBY tolerance', text: 'HAT+ boards must tolerate STANDBY: 5 V present, 3.3 V off. Design for no back-powering through GPIO.', active: 0 },
      { title: 'EEPROM read on the ID I2C pins', text: 'Firmware reads a 3.3 V 24Cxx EEPROM at 0x50 with **16-bit addressing**, at ≤ 100 kHz, without clock stretching (HAT+ Rel. 2).', active: 1 },
      { title: 'Vendor, product and overlay atoms', text: 'The image holds vendor/product IDs, a UUID, and the device-tree overlay name (or blob).', active: 2 },
      { title: 'Overlay applied', text: 'The firmware applies the named overlay from /boot/firmware/overlays, the same as a `dtoverlay=` line in config.txt.', active: 3 },
      { title: 'Drivers bind', text: 'The kernel matches `compatible` strings in the overlay to drivers; I2C/SPI/GPIO devices appear without user configuration.', active: 4 },
    ],
  },
  'dnd-rig': rigBuilder(),
  // ---------------- C2 ----------------
  'calc-hbridge': {
    kind: 'calc',
    title: 'H-bridge dissipation: bipolar L298N vs MOSFET DRV8833',
    inputs: [
      { key: 'i', label: 'Motor current', unit: 'A', default: 1 },
      { key: 'vd', label: 'Bipolar total drop (upper + lower)', unit: 'V', default: 3.2 },
      { key: 'rds', label: 'MOSFET R_DS(on) per switch (HS+LS sum ÷ 2)', unit: 'Ω', default: 0.36 },
      { key: 'vm', label: 'Supply voltage', unit: 'V', default: 5 },
    ],
    outputs: [
      { label: 'Bipolar loss ≈ V_drop·I', unit: 'W', format: 'fixed', digits: 2, value: (v) => hbridgeLoss(v.i, v.vd, v.rds).bipolar },
      { label: 'MOSFET loss ≈ 2·I²·R_DS(on)', unit: 'W', format: 'fixed', digits: 2, value: (v) => hbridgeLoss(v.i, v.vd, v.rds).mosfet },
      { label: 'Voltage left for the motor (bipolar)', unit: 'V', format: 'fixed', digits: 2, value: (v) => v.vm - v.vd, check: (v) => ({ ok: v.vm - v.vd > 0.6 * v.vm, msg: v.vm - v.vd > 0.6 * v.vm ? 'OK' : 'most of the supply is lost' }) },
    ],
    note: 'Defaults are illustrative; take V_CE(sat) and R_DS(on) at temperature from the datasheets.',
  },
  'calc-ws2812': {
    kind: 'calc',
    title: 'WS2812 / servo timing',
    inputs: [
      { key: 'n', label: 'LEDs in chain', default: 300 },
      { key: 'pulse', label: 'Servo pulse width', unit: 'ms', default: 1.5, scale: 1e-3 },
    ],
    outputs: [
      { label: 'Frame time (24 bits × 1.25 µs + 280 µs reset)', unit: 's', value: (v) => ws2812FrameTime(v.n) },
      { label: 'Max refresh rate', unit: 'Hz', value: (v) => 1 / ws2812FrameTime(v.n) },
      { label: 'Peak current at full white (≈60 mA/LED)', unit: 'A', value: (v) => v.n * 0.06 },
      { label: 'Servo duty at 50 Hz', format: 'pct', digits: 1, value: (v) => (v.pulse / 0.02) * 100 },
    ],
  },
  'code-mcu': { kind: 'custom', title: 'Virtual-board code sandbox', component: 'CodeSandbox' },
  // ---------------- D1 ----------------
  'matrix-mcu-family': {
    kind: 'table',
    title: '2026 MCU family map',
    columns: ['Family', 'Core / ISA', 'Radio', 'Status (Dec 2026)', 'Notes'],
    rows: [
      ['RP2350 (Pico 2)', '2× Cortex-M33 or 2× Hazard3 RISC-V, 150 MHz', '— (Pico 2 W adds CYW43439)', 'Current; production to ≥ 2045', '3 PIO / 12 SMs, 520 KB SRAM, signed boot, OTP'],
      ['RP2040', '2× Cortex-M0+, 133 MHz', '—', '**Superseded** by RP2350 for new designs', 'Still huge ecosystem'],
      ['ESP32-C5', 'RISC-V 240 MHz', 'Dual-band Wi-Fi 6, BLE 5, 802.15.4', 'Mass production since May 2025', '384 KB SRAM'],
      ['ESP32-C6 / H2', 'RISC-V', 'Wi-Fi 6 + BLE + 802.15.4 / BLE + 802.15.4', 'Current', 'Matter/Thread targets'],
      ['ESP32-P4', '2× RISC-V 400 MHz', '**None** (companion via ESP-Hosted)', 'Current', 'MIPI CSI/DSI, ISP, H.264, USB HS'],
      ['ESP32-S31 / E22 / H21', 'RISC-V', 'Wi-Fi 6 / 6E / BLE', 'Announced 2026 (production status unverified)', 'S31: GbE, PUF'],
      ['ESP32 / ESP32-S3', 'Xtensa LX6 / LX7', 'Wi-Fi 4, BT', '**Legacy ISA** (still sold)', 'Newer Espressif parts are RISC-V'],
      ['STM32N6', 'Cortex-M55 800 MHz + Neural-ART NPU', '—', 'Current', 'No internal flash; 4.2 MB RAM; NPU rating inconsistent (600 GOPS vs "TOPS")'],
      ['STM32 G4 / U5 / H7 / C0', 'M4F / M33 / M7 / M0+', '—', 'Current', 'G4: analog-rich; U5: low power; C0: cheapest'],
      ['nRF54L15', 'Cortex-M33 + RISC-V coprocessor', 'BLE 6 / 802.15.4', 'Volume since Dec 2024', 'Replaces nRF52 for new designs'],
      ['nRF52', 'Cortex-M4F', 'BLE 5', '**Superseded** by nRF54L', ''],
      ['ATmega328P', 'AVR 8-bit 16/20 MHz', '—', 'Teaching baseline', 'Arduino Uno R3'],
      ['Renesas RA4M1 (Uno R4)', 'Cortex-M4 48 MHz', '— (WiFi variant uses ESP32-S3)', 'Current', '14-bit ADC (headline), 12-bit DAC'],
    ],
    note: 'Sources: vendor product pages fetched Dec 2026; see the library. Verify per-part specs in datasheets.',
  },
  '3d-pico2': BOARDS_MCU,
  // ---------------- D2 ----------------
  'dnd-nvic': { kind: 'custom', title: 'NVIC preemption and tail-chaining timeline', component: 'NvicTimeline' },
  // ---------------- D3 ----------------
  'sim-cache': {
    kind: 'sim',
    title: 'XIP cache-hit visualiser',
    intro: 'Execute-in-place from QSPI flash through a small cache. When the hot loop no longer fits, average access time collapses toward flash latency.',
    params: [
      { key: 'cache', label: 'Cache size', min: 4, max: 64, step: 4, default: 16, unit: 'KB' },
      { key: 'loop', label: 'Hot loop footprint', min: 1, max: 128, step: 1, default: 12, unit: 'KB' },
      { key: 'miss', label: 'Miss penalty (QSPI line fill)', min: 10, max: 200, step: 5, default: 60, unit: 'cycles' },
    ],
    compute: ({ cache, loop, miss }) => {
      const hitFor = (fp: number) => (fp <= cache ? 0.995 : Math.max(0.2, cache / fp) * 0.9);
      const pts: [number, number][] = Array.from({ length: 64 }, (_, i) => {
        const fp = 1 + i * 2;
        return [fp, amat(hitFor(fp), 1, miss)];
      });
      const h = hitFor(loop);
      return {
        series: [{ name: 'AMAT', points: pts }],
        hlines: [{ y: amat(h, 1, miss), label: `your loop: ${amat(h, 1, miss).toFixed(1)} cyc` }],
        xLabel: 'code footprint (KB)',
        yLabel: 'avg cycles per fetch',
        readouts: [
          { label: 'Hit rate', value: `${(h * 100).toFixed(1)} %`, ok: h > 0.95 },
          { label: 'Effective MHz at 150 MHz', value: `${(150 / amat(h, 1, miss)).toFixed(0)} MHz` },
        ],
      };
    },
    note: 'Toy model: hit rate ≈ cache/footprint beyond capacity (LRU thrashing is worse). Put ISRs and hot loops in SRAM (e.g. `__not_in_flash_func` on Pico) for determinism.',
  },
  // ---------------- D4 ----------------
  'calc-crystal': {
    kind: 'calc',
    title: 'Crystal load capacitors and PLL',
    inputs: [
      { key: 'cl', label: 'Crystal C_L (datasheet)', unit: 'pF', default: 12, scale: 1e-12 },
      { key: 'cs', label: 'Stray (pins + PCB)', unit: 'pF', default: 4, scale: 1e-12 },
      { key: 'fin', label: 'PLL input (HSE)', unit: 'MHz', default: 8, scale: 1e6 },
      { key: 'm', label: 'PLL M (input divider)', default: 2 },
      { key: 'n', label: 'PLL N (multiplier)', default: 85 },
      { key: 'p', label: 'PLL P/R (output divider)', default: 2 },
    ],
    outputs: [
      { label: 'C1 = C2 = 2(C_L − C_stray)', unit: 'F', value: (v) => crystalLoadCaps(v.cl, v.cs) },
      { label: 'f_VCO = f_in·N/M', unit: 'Hz', value: (v) => pllOut(v.fin, v.m, v.n, v.p).fvco },
      { label: 'f_out = f_VCO/P', unit: 'Hz', value: (v) => pllOut(v.fin, v.m, v.n, v.p).fout },
    ],
    note: 'Defaults reproduce a common STM32G4 setup: 8 MHz / 2 × 85 = 340 MHz VCO, / 2 = 170 MHz SYSCLK. VCO input and output ranges and flash wait states must be checked in the reference manual for your part.',
  },
  'sim-jitter-snr': {
    kind: 'sim',
    title: 'Clock jitter vs ADC SNR',
    params: [
      { key: 'tj', label: 'Sampling-clock jitter (rms)', min: 1, max: 1000, step: 1, default: 50, unit: 'ps', scale: 1e-12 },
      { key: 'bits', label: 'ADC resolution', min: 8, max: 18, step: 1, default: 12 },
    ],
    compute: ({ tj, bits }) => {
      const pts: [number, number][] = Array.from({ length: 80 }, (_, i) => {
        const lf = 2 + (i / 79) * 6;
        return [lf, jitterSnr(Math.pow(10, lf), tj)];
      });
      const corner = Math.pow(10, -(6.02 * bits + 1.76) / 20) / (2 * Math.PI * tj);
      return {
        series: [{ name: 'jitter-limited SNR', points: pts }],
        hlines: [{ y: 6.02 * bits + 1.76, label: `quantization SNR (${bits} bit)` }],
        xLabel: 'log10(f_in / Hz)',
        yLabel: 'SNR (dB)',
        readouts: [{ label: 'Jitter dominates above', value: eng(corner, 'Hz') }],
      };
    },
  },
  // ---------------- D5 ----------------
  'calc-pwm': {
    kind: 'calc',
    title: 'Timer PSC/ARR solver',
    inputs: [
      { key: 'f', label: 'Timer clock', unit: 'MHz', default: 170, scale: 1e6 },
      { key: 'target', label: 'Target PWM frequency', unit: 'kHz', default: 20, scale: 1e3 },
    ],
    outputs: [
      { label: 'PSC', format: 'raw', value: (v) => pwmSolve(v.f, v.target)?.psc ?? '—' },
      { label: 'ARR', format: 'raw', value: (v) => pwmSolve(v.f, v.target)?.arr ?? '—' },
      { label: 'Actual frequency', unit: 'Hz', value: (v) => pwmSolve(v.f, v.target)?.actual ?? NaN },
      { label: 'Frequency error', format: 'pct', digits: 3, value: (v) => pwmSolve(v.f, v.target)?.errorPct ?? NaN },
      { label: 'Duty resolution = log2(ARR+1)', unit: 'bit', format: 'fixed', digits: 2, value: (v) => pwmSolve(v.f, v.target)?.bits ?? NaN },
    ],
    note: 'f_PWM = f_TIM/((PSC+1)(ARR+1)). The solver uses the smallest PSC, maximizing resolution. 170 MHz / 20 kHz → ARR = 8499, ≈13 bits. Phase-correct (center-aligned) mode halves the frequency.',
  },
  // ---------------- D6 ----------------
  'sim-adc': { kind: 'custom', title: 'SAR ADC error-budget lab', component: 'AdcLab' },
  'calc-oversample': {
    kind: 'calc',
    title: 'Oversampling and decimation planner',
    inputs: [
      { key: 'n', label: 'Native resolution', unit: 'bit', default: 12 },
      { key: 'want', label: 'Target resolution', unit: 'bit', default: 16 },
      { key: 'fs', label: 'Max ADC sample rate', unit: 'kS/s', default: 1000, scale: 1e3 },
      { key: 'noise', label: 'Input-referred noise', unit: 'LSB rms', default: 0.7 },
    ],
    outputs: [
      { label: 'OSR needed = 4^(Δbits)', format: 'raw', value: (v) => Math.pow(4, v.want - v.n) },
      { label: 'Output data rate', unit: 'S/s', value: (v) => v.fs / Math.pow(4, v.want - v.n) },
      { label: 'Bits gained at that OSR', unit: 'bit', format: 'fixed', digits: 1, value: (v) => oversamplingGainBits(Math.pow(4, v.want - v.n)) },
      { label: 'Valid?', value: (v) => (v.noise >= 0.5 ? 'yes: noise dithers the quantizer' : 'NO: noise < ~0.5 LSB, add dither'), check: (v) => ({ ok: v.noise >= 0.5, msg: v.noise >= 0.5 ? 'dithered' : 'undithered' }) },
    ],
    note: 'Oversampling cannot fix INL/DNL or correlated errors; it trades bandwidth for white-noise reduction only.',
  },
  'code-enob': { kind: 'custom', title: 'ENOB from a captured buffer (sandbox)', component: 'CodeSandboxEnob' },
  // ---------------- D7 ----------------
  'calc-watchdog': {
    kind: 'calc',
    title: 'Watchdog timeout and RTC drift',
    inputs: [
      { key: 'pre', label: 'IWDG prescaler', default: 64, options: [4, 8, 16, 32, 64, 128, 256].map((p) => ({ label: `/${p}`, value: p })) },
      { key: 'rl', label: 'Reload value (12-bit)', default: 4095 },
      { key: 'lsi', label: 'LSI nominal', unit: 'kHz', default: 32, scale: 1e3 },
      { key: 'tol', label: 'LSI tolerance (±)', unit: '%', default: 15, scale: 0.01 },
      { key: 'ppm', label: 'RTC crystal error', unit: 'ppm', default: 20 },
    ],
    outputs: [
      { label: 'Nominal timeout', unit: 's', value: (v) => watchdogTimeout(v.pre, v.rl, v.lsi) },
      { label: 'Shortest timeout (fast LSI)', unit: 's', value: (v) => watchdogTimeout(v.pre, v.rl, v.lsi * (1 + v.tol)) },
      { label: 'Longest timeout (slow LSI)', unit: 's', value: (v) => watchdogTimeout(v.pre, v.rl, v.lsi * (1 - v.tol)) },
      { label: 'RTC drift', unit: 's/day', format: 'fixed', digits: 2, value: (v) => rtcDriftSecondsPerDay(v.ppm) },
      { label: 'RTC drift per year', unit: 'min', format: 'fixed', digits: 1, value: (v) => (rtcDriftSecondsPerDay(v.ppm) * 365) / 60 },
    ],
    note: 'Kick the watchdog well inside the shortest timeout. LSI tolerance varies widely by family; take it from the datasheet.',
  },
  // ---------------- D8 ----------------
  'code-pio': { kind: 'custom', title: 'PIO assembler and cycle emulator', component: 'PioSandbox' },
  'walk-pio': {
    kind: 'walk',
    title: 'WS2812 PIO program, instruction by instruction',
    intro: 'T1 = 2, T2 = 5, T3 = 3 cycles: every bit is 10 state-machine cycles, so the SM clock is 8 MHz for 800 kHz (divider 18.75 at 150 MHz).',
    steps: [
      { title: '`out x, 1 side 0 [2]`', text: 'Shift the next data bit (MSB first) into X; drive the pin low via side-set; wait 3 cycles total. If the FIFO is empty the SM stalls here with the pin low = the WS2812 reset/latch.', wave: [{ name: 'pin', wave: '0..1.......0..' }], highlight: [0, 3] },
      { title: '`jmp !x do_zero side 1 [1]`', text: 'Rising edge for every bit (side 1), hold 2 cycles, branch on the bit value.', wave: [{ name: 'pin', wave: '0..1.......0..' }], highlight: [3, 5] },
      { title: 'Bit = 1: `jmp bitloop side 1 [4]`', text: 'Stay high 5 more cycles: T1H = 7 cycles = 875 ns at 8 MHz, low 3 cycles = 375 ns.', wave: [{ name: 'pin', wave: '0..1......0...' }], highlight: [5, 10] },
      { title: 'Bit = 0: `nop side 0 [4]`', text: 'Drop low after 2 cycles: T0H = 250 ns, low 8 cycles = 1 µs. Check against your LED datasheet (WS2812B T0H 0.4 µs ±150 ns: 250 ns is at the edge; many parts accept it).', wave: [{ name: 'pin', wave: '0..1.0........' }], highlight: [5, 10] },
      { title: 'Autopull every 24 bits', text: 'With autopull at threshold 24 and left shift, each 32-bit FIFO word supplies one GRB pixel in its top 24 bits (`pixel << 8`). DMA can feed the FIFO for long strips with no CPU load.' },
    ],
  },
  // ---------------- D9 ----------------
  'calc-link-budget': {
    kind: 'calc',
    title: 'Radio link budget and range',
    inputs: [
      { key: 'ptx', label: 'TX power', unit: 'dBm', default: 8 },
      { key: 'gt', label: 'TX antenna gain', unit: 'dBi', default: 0 },
      { key: 'gr', label: 'RX antenna gain', unit: 'dBi', default: 0 },
      { key: 'sens', label: 'RX sensitivity', unit: 'dBm', default: -96 },
      { key: 'margin', label: 'Fade/wall margin', unit: 'dB', default: 20 },
      { key: 'f', label: 'Frequency', unit: 'GHz', default: 2.44, scale: 1e9 },
      { key: 'd', label: 'Distance to evaluate', unit: 'm', default: 30 },
    ],
    outputs: [
      { label: 'FSPL at distance', unit: 'dB', format: 'fixed', digits: 1, value: (v) => fspl(v.d, v.f) },
      { label: 'Received power', unit: 'dBm', format: 'fixed', digits: 1, value: (v) => v.ptx + v.gt + v.gr - fspl(v.d, v.f) },
      { label: 'Link margin', unit: 'dB', format: 'fixed', digits: 1, value: (v) => v.ptx + v.gt + v.gr - fspl(v.d, v.f) - v.sens, check: (v) => { const m = v.ptx + v.gt + v.gr - fspl(v.d, v.f) - v.sens; return { ok: m >= v.margin, msg: m >= v.margin ? 'meets margin' : 'below margin' }; } },
      { label: 'Free-space range with margin', unit: 'm', value: (v) => rangeForLoss(v.ptx + v.gt + v.gr - v.sens - v.margin, v.f) },
    ],
    note: 'Free-space only. At equal link margin, 5 GHz has ≈ 6.2 dB more FSPL than 2.4 GHz (≈ half the range); walls add more.',
  },
  'matrix-radio': {
    kind: 'table',
    title: 'Radio SoCs by band and protocol',
    columns: ['SoC', 'Bands / protocols', 'Core', 'SDK'],
    rows: [
      ['ESP32-C5', '2.4 + 5 GHz Wi-Fi 6, BLE 5, 802.15.4', 'RISC-V 240 MHz', 'ESP-IDF v6.x'],
      ['ESP32-C6', '2.4 GHz Wi-Fi 6, BLE 5, 802.15.4', 'RISC-V', 'ESP-IDF'],
      ['ESP32-E22', 'Tri-band Wi-Fi 6E 2×2, BLE 6.0', 'RISC-V 500 MHz', 'ESP-IDF (announced CES 2026)'],
      ['nRF54L15', 'BLE 6 (Channel Sounding), 802.15.4, 2.4 GHz proprietary', 'Cortex-M33', 'nRF Connect SDK (Zephyr)'],
      ['nRF54LM20B', 'BLE, Thread/Matter + Axon NPU', 'Cortex-M33', 'NCS 3.3'],
      ['ESP32-P4 + C6 companion', 'via ESP-Hosted over SDIO/SPI', 'RISC-V 400 MHz host', 'ESP-IDF'],
    ],
  },
  // ---------------- D10 ----------------
  'calc-rma': {
    kind: 'calc',
    title: 'Rate-monotonic schedulability',
    intro: 'Up to four periodic tasks (C = WCET, T = period, deadline = period).',
    inputs: [
      { key: 'c1', label: 'Task 1 C', unit: 'ms', default: 1 },
      { key: 't1', label: 'Task 1 T', unit: 'ms', default: 4 },
      { key: 'c2', label: 'Task 2 C', unit: 'ms', default: 2 },
      { key: 't2', label: 'Task 2 T', unit: 'ms', default: 10 },
      { key: 'c3', label: 'Task 3 C', unit: 'ms', default: 3 },
      { key: 't3', label: 'Task 3 T', unit: 'ms', default: 20 },
      { key: 'c4', label: 'Task 4 C (0 = unused)', unit: 'ms', default: 0 },
      { key: 't4', label: 'Task 4 T', unit: 'ms', default: 50 },
    ],
    outputs: [
      { label: 'Utilization U = ΣC/T', format: 'fixed', digits: 3, value: (v) => [1, 2, 3, 4].reduce((s, k) => s + (v[`c${k}`] > 0 ? v[`c${k}`] / v[`t${k}`] : 0), 0) },
      { label: 'Liu–Layland bound n(2^{1/n}−1)', format: 'fixed', digits: 3, value: (v) => rmaBound([1, 2, 3, 4].filter((k) => v[`c${k}`] > 0).length) },
      { label: 'Verdict', value: (v) => { const n = [1, 2, 3, 4].filter((k) => v[`c${k}`] > 0).length; const u = [1, 2, 3, 4].reduce((s, k) => s + (v[`c${k}`] > 0 ? v[`c${k}`] / v[`t${k}`] : 0), 0); return u <= rmaBound(n) ? 'Schedulable (sufficient test)' : u <= 1 ? 'Inconclusive: run response-time analysis' : 'Not schedulable (U > 1)'; } },
    ],
    note: 'The bound is sufficient, not necessary. The sandbox example "RMA schedulability" runs exact response-time analysis.',
  },
  'walk-prio-inversion': {
    kind: 'walk',
    title: 'Priority inversion and priority inheritance',
    nodes: ['Low task holds mutex', 'High task blocks', 'Medium preempts Low', 'High starves', 'Inheritance fixes it'],
    steps: [
      { title: 'L locks the mutex', text: 'Low-priority task L takes a mutex protecting a shared SPI bus.', active: 0 },
      { title: 'H needs the mutex', text: 'High-priority H wakes, preempts L, tries the mutex, blocks. Expected: L finishes quickly and releases.', active: 1 },
      { title: 'M preempts L', text: 'Medium-priority M (no mutex needed) becomes ready and preempts L. Now H waits for M, a lower-priority task: **unbounded priority inversion** (the 1997 Mars Pathfinder reset bug).', active: 2 },
      { title: 'Deadline miss', text: 'H misses its deadline; a watchdog resets the system.', active: 3 },
      { title: 'Priority inheritance', text: 'With a priority-inheritance mutex (FreeRTOS mutexes, Zephyr k_mutex), L temporarily inherits H priority while holding the lock, so M cannot preempt it. Alternatives: priority ceiling, or avoid sharing.', active: 4 },
    ],
  },
  // ---------------- D11 ----------------
  'walk-swd': {
    kind: 'walk',
    title: 'SWD packet anatomy',
    steps: [
      { title: 'Request (8 bits, host drives)', text: 'Start(1), APnDP, RnW, A[2:3], Parity (even over the four), Stop(0), Park(1). Bits are driven on falling SWCLK and sampled by the target on rising edges, LSB first.', wave: [{ name: 'SWCLK', wave: '0101010101010101' }, { name: 'SWDIO', wave: '=.=.=.=.=.=.=.=.', data: ['Start', 'APnDP', 'RnW', 'A2', 'A3', 'Par', 'Stop', 'Park'] }] },
      { title: 'Turnaround', text: 'One cycle (default) where neither side drives SWDIO so the target can take over.', wave: [{ name: 'SWCLK', wave: '01' }, { name: 'SWDIO', wave: 'z.' }] },
      { title: 'ACK (3 bits, target drives)', text: 'OK = 0b001 (LSB first: 1,0,0), WAIT = 0b010, FAULT = 0b100. WAIT means retry; FAULT needs a sticky-error clear in DP ABORT.', wave: [{ name: 'SWCLK', wave: '010101' }, { name: 'SWDIO', wave: '1.0...' }] },
      { title: 'Data (32 bits) + parity', text: 'For a read the target drives 32 data bits plus parity, then turnaround. For a write there is a turnaround first, then the host drives data. Typical flow to read memory: write DP SELECT, write AP CSW/TAR, read AP DRW (posted: read DP RDBUFF for the result).' },
    ],
  },
  'walk-hardfault': {
    kind: 'walk',
    title: 'Diagnosing a HardFault in a (simulated) GDB session',
    steps: [
      { title: 'Breakpoint in HardFault_Handler', text: '`(gdb) bt` shows `<signal handler called>`. The core stacked 8 words on exception entry: R0–R3, R12, LR, **PC**, xPSR.' },
      { title: 'Which stack?', text: 'EXC_RETURN in LR tells you: bit 2 = 0 → MSP, 1 → PSP (threads in an RTOS). `(gdb) p/x $lr` → 0xFFFFFFFD means thread mode, PSP.' },
      { title: 'Read the stacked frame', text: '`(gdb) x/8wx $psp` → the 7th word is the faulting PC, e.g. 0x08001A3C. `(gdb) info symbol 0x08001A3C` → `sensor_read + 18`.' },
      { title: 'Ask the fault status registers', text: 'On v7-M/v8-M Mainline read CFSR (0xE000ED28): PRECISERR + BFARVALID with BFAR = 0x00000000 → NULL pointer dereference. (Cortex-M0+ has no CFSR; you rely on the stacked PC alone.)' },
      { title: 'Watchpoint on the culprit', text: '`(gdb) watch sensor_ctx->dev` uses a DWT comparator to stop when the pointer is overwritten. Typical root cause: stack overflow into a neighbouring object; enable stack canaries/MPU guard regions.' },
    ],
  },
  // ---------------- D12 ----------------
  'calc-battery': {
    kind: 'timeline',
    title: 'Battery-life timeline builder',
    intro: 'A sensor node that wakes once a minute. Edit currents/times or add phases. Defaults are illustrative; use datasheet currents for your part.',
    blocks: [
      { name: 'Deep sleep', currentMa: 0.004, durationS: 59.2 },
      { name: 'Wake + sense', currentMa: 5, durationS: 0.5 },
      { name: 'BLE TX burst', currentMa: 6, durationS: 0.3 },
    ],
    library: [
      { name: 'Wi-Fi connect + send', currentMa: 120, durationS: 2 },
      { name: 'ADC sample burst', currentMa: 2, durationS: 0.05 },
      { name: 'Flash write', currentMa: 8, durationS: 0.02 },
      { name: 'LED blink', currentMa: 5, durationS: 0.05 },
    ],
  },
  'matrix-sleep': {
    kind: 'table',
    title: 'Per-chip sleep currents (to be sourced)',
    columns: ['Device', 'Deepest sleep with RTC', 'Notes'],
    rows: [
      ['RP2350', 'source from datasheet', 'Dormant/sleep modes; external flash and regulator add Iq'],
      ['ESP32-C5/C6', 'source from datasheet', 'LP core can run while HP core is off'],
      ['nRF54L15', 'source from datasheet', 'System ON idle vs System OFF'],
      ['STM32U5', 'source from datasheet', 'Stop 2 / Standby / Shutdown'],
    ],
    note: 'Deliberately empty: the research did not capture verified sleep currents. Fill from the current datasheet revision before publishing.',
  },
  // ---------------- D13 ----------------
  'walk-secure-boot': {
    kind: 'walk',
    title: 'Secure boot chain and MCUboot swap',
    nodes: ['Mask ROM', 'Verify bootloader sig', 'MCUboot', 'Verify image', 'Swap / revert', 'Application'],
    steps: [
      { title: 'Immutable root of trust', text: 'Mask ROM runs first. On RP2350 it verifies a signed image against a key fingerprint stored in OTP (secure boot enabled by fuse).', active: 0 },
      { title: 'Signature check', text: 'The ROM checks the bootloader signature (RP2350: secp256k1 ECDSA + SHA-256, verify in datasheet). Failure → refuse to boot. Glitch detectors make fault-injection skipping of this check harder.', active: 1 },
      { title: 'MCUboot starts', text: 'Second-stage bootloader with its own public key. It owns the flash layout: primary slot, secondary slot, optional scratch.', active: 2 },
      { title: 'New image in slot 1', text: 'OTA downloaded a new image into the secondary slot. MCUboot verifies its hash and signature before using it.', active: 3 },
      { title: 'Swap, test, confirm or revert', text: 'Swap-move/swap-scratch copies the new image into the primary slot and keeps the old one. The app must confirm (mark OK) after self-test; otherwise the next reset reverts. Single-slot RAM-load (supported in NCS 3.3) avoids the second slot but loses rollback unless the old image is kept elsewhere.', active: 4 },
      { title: 'Application runs', text: 'With TrustZone-M, secure firmware (keys, crypto) is isolated from the non-secure app; calls go through non-secure-callable veneers.', active: 5 },
    ],
  },
  'dnd-partitions': partitionBuilder(),
  // ---------------- D14 ----------------
  'calc-model-fit': {
    kind: 'calc',
    title: 'Will my model fit (and how fast)?',
    inputs: [
      { key: 'params', label: 'Parameters', unit: 'M', default: 1, scale: 1e6 },
      { key: 'bpp', label: 'Precision', default: 1, options: [{ label: 'INT8 (1 B)', value: 1 }, { label: 'INT4 (0.5 B)', value: 0.5 }, { label: 'FP16 (2 B)', value: 2 }, { label: 'FP32 (4 B)', value: 4 }] },
      { key: 'act', label: 'Peak activation memory', unit: 'KB', default: 300, scale: 1024 },
      { key: 'sram', label: 'Available RAM', unit: 'KB', default: 4200, scale: 1024 },
      { key: 'macs', label: 'MACs per inference', unit: 'M', default: 60, scale: 1e6 },
      { key: 'peak', label: 'Accelerator peak', unit: 'GOPS', default: 600, scale: 1e9 },
      { key: 'util', label: 'Utilization', unit: '%', default: 30, scale: 0.01 },
    ],
    outputs: [
      { label: 'Weights', unit: 'B', value: (v) => v.params * v.bpp },
      { label: 'Weights + activations', unit: 'B', value: (v) => modelFootprint(v.params, v.bpp, v.act), check: (v) => ({ ok: modelFootprint(v.params, v.bpp, v.act) <= v.sram, msg: modelFootprint(v.params, v.bpp, v.act) <= v.sram ? 'fits in RAM' : 'weights must stream from flash/XIP' }) },
      { label: 'Ops = 2 × MACs', unit: 'op', value: (v) => 2 * v.macs },
      { label: 'Latency ≈ ops/(peak·util)', unit: 's', value: (v) => (2 * v.macs) / (v.peak * v.util) },
    ],
    note: 'Default 600 GOPS reflects ST body text for STM32N6, which conflicts with its "TOPS" metadata: verify before relying on it.',
  },
  'matrix-npu-mcu': {
    kind: 'table',
    title: 'MCUs with neural accelerators',
    columns: ['Device', 'Accelerator', 'Memory', 'Status'],
    rows: [
      ['STM32N6', 'Neural-ART NPU (600 GOPS per ST text; "TOPS" in metadata: unresolved)', '4.2 MB RAM, external flash', 'Current'],
      ['nRF54LM20B', '"Axon NPU" (specs to source)', '—', 'Supported in NCS 3.3 (Apr 2026)'],
      ['ESP32-P4', 'AI/vector instruction extensions', '768 KB SRAM + PSRAM', 'Current'],
    ],
  },
  // ---------------- D15 ----------------
  'matrix-mcu-select': {
    kind: 'matrix',
    title: 'MCU selection trade study',
    intro: 'Adjust weights to your project. Scores are editorial (1–5) based on the 2026 landscape; re-score for your constraints.',
    criteria: [
      { name: 'Compute', weight: 3 },
      { name: 'Analog (ADC)', weight: 3 },
      { name: 'Wireless', weight: 2 },
      { name: 'Low power', weight: 3 },
      { name: 'Flexible I/O', weight: 2 },
      { name: 'Security', weight: 2 },
      { name: 'Ecosystem/SDK', weight: 3 },
      { name: 'Longevity', weight: 2 },
      { name: 'Cost', weight: 2 },
    ],
    options: [
      { name: 'RP2350 (Pico 2)', scores: [3, 2, 1, 3, 5, 4, 5, 5, 5], note: 'PIO, signed boot, production to 2045' },
      { name: 'ESP32-C5/C6', scores: [3, 2, 5, 3, 3, 4, 5, 4, 5], note: 'Wi-Fi 6 + BLE + 802.15.4' },
      { name: 'STM32G4', scores: [3, 5, 1, 2, 3, 3, 5, 5, 4], note: 'Analog-rich: fast ADCs, op-amps, comparators' },
      { name: 'STM32U5', scores: [3, 4, 1, 5, 3, 5, 5, 5, 3], note: 'Low power + TrustZone' },
      { name: 'nRF54L15', scores: [3, 3, 5, 5, 2, 5, 4, 4, 4], note: 'BLE 6, Zephyr/NCS' },
      { name: 'STM32N6', scores: [5, 3, 1, 2, 3, 4, 4, 4, 2], note: 'NPU, no internal flash', badge: 'MPU-like' },
      { name: 'ATmega328P', scores: [1, 2, 1, 3, 1, 1, 5, 3, 4], note: 'Teaching baseline', badge: 'legacy' },
    ],
  },
};
