import { eng } from '../components/ui';
import {
  axiThroughput,
  bram36Count,
  dspThroughput,
  dynamicPower,
  encodingOverhead,
  hlsLatency,
  junctionTemp,
  memBandwidth,
  mmcmSolve,
  mtbf,
  normalizeTops,
  qFromBer,
  roofline,
  setupSlack,
  timeToThrottle,
  totalJitter,
} from '../lib/formulas';
import type { Board3DSpec, Spec } from './specs';

const BOARD_PRESETS = [
  { label: 'Raspberry Pi 5 (BCM2712): 4267 MT/s × 32-bit', mts: 4267, width: 32, peak: 0.1e12 },
  { label: 'Jetson Orin Nano Super: 6400 MT/s × 128-bit', mts: 6400, width: 128, peak: 33e12 },
  { label: 'Jetson AGX Thor: 8533 MT/s × 256-bit', mts: 8533, width: 256, peak: 500e12 },
  { label: 'SpacemiT K3: 6400 MT/s × 64-bit (width inferred)', mts: 6400, width: 64, peak: 30e12 },
];

const CLB: Board3DSpec = {
  kind: '3d',
  title: '7-series CLB exploded (schematic)',
  intro: 'One CLB = two slices. Each slice: four 6-input LUTs, eight storage elements, a carry chain and wide-function muxes. SLICEM LUTs can also act as distributed RAM or shift registers (SRL). Explode to separate the layers.',
  board: { w: 60, h: 40, t: 1, color: '#1e293b', label: 'CLB' },
  parts: [
    { name: 'Slice 0: LUT6 ×4', x: 4, y: 4, w: 22, h: 14, d: 3, color: '#2563eb', layer: 1, desc: '64-bit ROM each; fracturable into two LUT5 with shared inputs' },
    { name: 'Slice 0: carry chain (CARRY4)', x: 4, y: 20, w: 22, h: 4, d: 2, color: '#f59e0b', layer: 2, desc: 'Dedicated fast ripple-carry for adders/counters, cascades vertically' },
    { name: 'Slice 0: 8 flip-flops/latches', x: 4, y: 26, w: 22, h: 10, d: 2, color: '#16a34a', layer: 3, desc: 'Shared clock enable and set/reset per slice: mixing control sets costs packing efficiency' },
    { name: 'Slice 1 (SLICEM): LUT/RAM/SRL ×4', x: 34, y: 4, w: 22, h: 14, d: 3, color: '#7c3aed', layer: 1, desc: 'Distributed RAM (64×1 per LUT) or SRL32 shift registers' },
    { name: 'Slice 1: carry chain', x: 34, y: 20, w: 22, h: 4, d: 2, color: '#f59e0b', layer: 2 },
    { name: 'Slice 1: 8 flip-flops/latches', x: 34, y: 26, w: 22, h: 10, d: 2, color: '#16a34a', layer: 3 },
    { name: 'Switch matrix (routing)', x: 27, y: 2, w: 6, h: 36, d: 4, color: '#64748b', layer: 0, desc: 'Most of the delay and area of an FPGA is routing, not logic' },
  ],
  note: 'Structure per AMD UG474 (7-series CLB); counts must be checked against the UG before publishing.',
};

const FPGA_BOARD: Board3DSpec = {
  kind: '3d',
  title: 'iCE40 learner board (schematic, iCEBreaker-like)',
  board: { w: 80, h: 50, color: '#1e3a8a', label: 'iCE40UP5K board' },
  parts: [
    { name: 'iCE40UP5K FPGA', x: 34, y: 18, w: 7, h: 7, d: 1, color: '#334155', desc: '5280 LUT4, 1 Mb SPRAM, 8 DSP (verify), fully open toolchain' },
    { name: 'SPI configuration flash', x: 46, y: 20, w: 5, h: 4, d: 1, color: '#111827', desc: 'Bitstream loads from flash at power-up (SRAM-based FPGA)' },
    { name: 'FTDI FT2232H', x: 10, y: 18, w: 8, h: 8, d: 1, color: '#475569', desc: 'USB programmer + UART' },
    { name: 'USB connector', x: 0, y: 19, w: 6, h: 7, d: 3, color: '#9ca3af' },
    { name: '12 MHz oscillator', x: 26, y: 20, w: 3, h: 3, d: 1, color: '#e5e7eb' },
    { name: 'Pmod port 1A', x: 66, y: 2, w: 12, h: 5, d: 8, color: '#111827' },
    { name: 'Pmod port 1B', x: 66, y: 43, w: 12, h: 5, d: 8, color: '#111827' },
    { name: 'Pmod port 2', x: 40, y: 43, w: 12, h: 5, d: 8, color: '#111827' },
    { name: 'RGB LED + buttons', x: 54, y: 30, w: 6, h: 4, d: 1.5, color: '#ef4444' },
  ],
};

export const specsEFG: Record<string, Spec> = {
  // ---------------- E1 ----------------
  'calc-tops': {
    kind: 'calc',
    title: 'TOPS normaliser',
    intro: 'Convert headline AI throughput to a dense INT8-equivalent figure. Rule-of-thumb factors: sparse → dense ÷2 (NVIDIA 2:4 convention); INT4/FP4 → INT8 ÷2; FP16 → INT8 ×2. Not a benchmark.',
    inputs: [
      { key: 'v', label: 'Headline figure', unit: 'TOPS/TFLOPS', default: 2070 },
      { key: 'prec', label: 'Precision', default: 0, options: [{ label: 'FP4', value: 0 }, { label: 'INT4', value: 1 }, { label: 'FP8', value: 2 }, { label: 'INT8', value: 3 }, { label: 'FP16', value: 4 }] },
      { key: 'sparse', label: 'Sparse?', default: 1, options: [{ label: 'yes (2:4 sparsity)', value: 1 }, { label: 'no (dense)', value: 0 }] },
      { key: 'w', label: 'Power at that figure', unit: 'W', default: 130 },
    ],
    outputs: [
      { label: 'Dense INT8-equivalent', unit: 'TOPS', format: 'fixed', digits: 1, value: (v) => normalizeTops(v.v, (['FP4', 'INT4', 'FP8', 'INT8', 'FP16'] as const)[v.prec], !!v.sparse) },
      { label: 'TOPS/W (dense INT8-eq.)', format: 'fixed', digits: 2, value: (v) => normalizeTops(v.v, (['FP4', 'INT4', 'FP8', 'INT8', 'FP16'] as const)[v.prec], !!v.sparse) / v.w },
    ],
    note: 'Example: Thor 2070 FP4 sparse → ≈ 518 dense INT8-eq.; Orin Nano Super 67 INT8 sparse → ≈ 33.5. Real throughput is often memory-bound: see the roofline.',
  },
  'matrix-sbc': {
    kind: 'table',
    title: '2026 SBC landscape (seed rows)',
    columns: ['Board', 'SoC / CPU', 'Memory', 'AI (as quoted)', 'Power', 'Status'],
    rows: [
      ['Raspberry Pi 5', 'BCM2712, 4× A76 2.4 GHz, 16 nm', 'LPDDR4X 32-bit, ≈17 GB/s, 1–16 GB', '— (AI HAT+ / HAT+ 2 via PCIe)', '5.1 V/5 A PD', 'Current; 16 GB $120 → $220 (Oct 2026)'],
      ['Jetson Orin Nano Super', '6× A78AE + Ampere GPU', '8 GB LPDDR5, 102 GB/s', '67 TOPS INT8 sparse', '7–25 W', 'Current (JetPack 6.2)'],
      ['Jetson AGX Thor', '14× Neoverse-V3AE + Blackwell GPU', '128 GB LPDDR5X, 273 GB/s', '2070 TFLOPS FP4 sparse', '40–130 W', 'Dev kit from $3,499 (Aug 2025)'],
      ['Milk-V Jupiter 2', 'SpacemiT K3: 8× X100 + 8× A100 (RVA23)', 'LPDDR5-6400, 51 GB/s', '60 TOPS INT4', '—', 'Preliminary; early Linux uses 8 of 16 cores'],
      ['BeagleY-AI', 'TI AM67A, 4× A53 + C7x DSP + R5F', 'LPDDR4', '4 TOPS', '—', 'Current'],
      ['RK3588 boards (Orange Pi 5, Rock 5B)', '4× A76 + 4× A55', 'LPDDR4X/5 up to 32 GB', '6 TOPS NPU', '—', 'Current; RK3688 announced, no shipping board confirmed'],
    ],
    note: 'Figures as quoted by vendors/press in 2025–2026 (see library). Not normalized: use the TOPS normaliser.',
  },
  // ---------------- E2 ----------------
  '3d-pi5': {
    kind: '3d',
    title: 'Raspberry Pi 5 board (schematic)',
    board: { w: 85, h: 56, color: '#166534', label: 'Raspberry Pi 5' },
    parts: [
      { name: 'BCM2712 SoC', x: 26, y: 20, w: 15, h: 15, d: 1.6, color: '#94a3b8', desc: '4× A76, 512 KB L2 per core, 2 MB shared L3, VideoCore VII' },
      { name: 'LPDDR4X', x: 44, y: 22, w: 12, h: 12, d: 1.2, color: '#1e293b' },
      { name: 'RP1 I/O controller', x: 62, y: 30, w: 10, h: 10, d: 1.2, color: '#475569', desc: 'Connected via PCIe 2.0 x4; hosts USB, GbE MAC, GPIO, MIPI' },
      { name: 'PMIC', x: 16, y: 40, w: 6, h: 6, d: 1, color: '#334155', desc: 'Power-management IC (part to verify)' },
      { name: 'PCIe FFC', x: 2, y: 24, w: 3, h: 16, d: 2, color: '#f59e0b', desc: 'External PCIe x1' },
      { name: '2× MIPI 4-lane', x: 45, y: 46, w: 18, h: 3, d: 3, color: '#fbbf24' },
      { name: 'Fan header', x: 58, y: 6, w: 4, h: 3, d: 2, color: '#ef4444' },
      { name: 'RTC battery connector', x: 63, y: 6, w: 4, h: 3, d: 2, color: '#a855f7' },
      { name: 'UART debug header', x: 52, y: 6, w: 4, h: 3, d: 2, color: '#0ea5e9' },
      { name: 'Power button', x: 2, y: 46, w: 3, h: 3, d: 2, color: '#f8fafc' },
      { name: '40-pin GPIO', x: 7, y: 1, w: 51, h: 5, d: 8.5, color: '#111827' },
      { name: 'USB / Ethernet block', x: 66, y: 2, w: 19, h: 52, d: 15, color: '#9ca3af' },
    ],
  },
  'sim-roofline': {
    kind: 'sim',
    title: 'Roofline model',
    intro: 'Attainable throughput = min(peak compute, bandwidth × arithmetic intensity). Left of the ridge point you are memory-bound: a faster NPU does not help.',
    params: [
      { key: 'board', label: 'Preset', min: 0, max: 3, step: 1, default: 1, options: BOARD_PRESETS.map((b, i) => ({ label: b.label, value: i })) },
      { key: 'eff', label: 'Achievable DRAM efficiency', min: 0.3, max: 1, step: 0.05, default: 0.7 },
      { key: 'ai', label: 'Your kernel intensity', min: 0.1, max: 500, step: 0.1, default: 8, unit: 'op/B' },
    ],
    compute: ({ board, eff, ai }) => {
      const b = BOARD_PRESETS[board];
      const bw = memBandwidth(b.mts, b.width) * eff;
      const pts: [number, number][] = Array.from({ length: 60 }, (_, i) => {
        const x = -1 + (i / 59) * 4; // 0.1 .. 1000 op/B
        return [x, Math.log10(roofline(b.peak, bw, Math.pow(10, x)))];
      });
      const att = roofline(b.peak, bw, ai);
      return {
        series: [{ name: 'roofline', points: pts }],
        hlines: [{ y: Math.log10(att), label: `your kernel: ${eng(att, 'op/s')}` }],
        xLabel: 'log10(arithmetic intensity, op/byte)',
        yLabel: 'log10(op/s)',
        readouts: [
          { label: 'Effective bandwidth', value: eng(bw, 'B/s') },
          { label: 'Ridge point', value: `${(b.peak / bw).toFixed(1)} op/B` },
          { label: 'Bound', value: ai < b.peak / bw ? 'memory-bound' : 'compute-bound', ok: ai >= b.peak / bw },
        ],
      };
    },
    note: 'Peak compute values are rough dense-equivalent placeholders for the presets (CPU-only for Pi 5); edit to your accelerator.',
  },
  'walk-soc': {
    kind: 'walk',
    title: 'SoC floorplan explorer: BCM2712 + RP1',
    nodes: ['CPU cluster', 'Caches + DSU', 'Interconnect', 'DRAM ctrl', 'GPU/ISP', 'PCIe → RP1', 'RP1 I/O'],
    steps: [
      { title: 'CPU cluster', text: 'Four Cortex-A76 cores (out-of-order, Armv8.2-A), 64 KB I + 64 KB D L1 each.', active: 0 },
      { title: 'Caches and DynamIQ Shared Unit', text: '512 KB private L2 per core, 2 MB shared L3 in the DSU; snoop control keeps caches coherent.', active: 1 },
      { title: 'Interconnect', text: 'AXI/ACE-class fabric links CPU, GPU, video, display and DMA masters to memory; the SMMU translates device DMA addresses for isolation.', active: 2 },
      { title: 'DRAM controller', text: '32-bit LPDDR4X ≈ 4267 MT/s → ≈ 17 GB/s peak. Shared by CPU and GPU: graphics and AI workloads compete for it.', active: 3 },
      { title: 'VideoCore VII and ISP', text: 'GPU (Vulkan 1.2/OpenGL ES 3.1), HEVC decode, camera ISP on the SoC.', active: 4 },
      { title: 'PCIe 2.0 x4 to RP1', text: 'Most low-speed and medium-speed I/O moved off the SoC onto RP1. Benefit: reuse across products and a documented peripheral set; cost: I/O latency over PCIe and some legacy /dev/mem GPIO tricks breaking (verify).', active: 5 },
      { title: 'RP1 peripherals', text: '2× USB 3 + 2× USB 2, Gigabit Ethernet MAC, MIPI CSI/DSI ×2, GPIO/UART/SPI/I2C/PWM, documented in the RP1 peripherals PDF.', active: 6 },
    ],
  },
  // ---------------- E3 ----------------
  'sim-membw': {
    kind: 'sim',
    title: 'Memory bandwidth: peak vs achievable',
    params: [
      { key: 'mts', label: 'Data rate', min: 1600, max: 9600, step: 1, default: 4267, unit: 'MT/s' },
      { key: 'w', label: 'Bus width', min: 16, max: 256, step: 16, default: 32, unit: 'bit' },
      { key: 'eff', label: 'Efficiency (refresh, bank conflicts, page misses)', min: 0.1, max: 1, step: 0.01, default: 0.7 },
    ],
    compute: ({ mts, w, eff }) => {
      const peak = memBandwidth(mts, w);
      return {
        bars: { bars: [{ label: 'achievable', value: (peak * eff) / 1e9 }, { label: 'lost', value: (peak * (1 - eff)) / 1e9, color: '#94a3b8' }], limit: { value: peak / 1e9, label: 'peak' }, unit: 'GB/s' },
        readouts: [
          { label: 'Peak = MT/s × width/8', value: eng(peak, 'B/s') },
          { label: 'Achievable', value: eng(peak * eff, 'B/s') },
          { label: 'K3 measured memcpy', value: '≈ 5.9 GB/s (of 51 peak)' },
        ],
      };
    },
    note: 'Checks: BCM2712 4267 × 4 B ≈ 17 GB/s; Orin Nano Super 6400 × 16 B ≈ 102 GB/s; Thor 8533 × 32 B ≈ 273 GB/s. memcpy reads and writes, so it reports at most ~half the bus bandwidth.',
  },
  // ---------------- E4 ----------------
  'walk-gen1-debug': {
    kind: 'walk',
    title: 'Lane contention and a link stuck at Gen1',
    steps: [
      { title: 'One x1 lane, two wishes', text: 'Pi 5 exposes a single PCIe x1 lane. NVMe + AI HAT+ at the same time needs a PCIe packet switch HAT (bandwidth is then shared).' },
      { title: 'Check what trained', text: '`sudo lspci -vv` → compare **LnkCap** (what the device supports) with **LnkSta** (what trained): e.g. Speed 8GT/s Width x4 vs Speed 2.5GT/s Width x4 (downgraded).' },
      { title: 'Firmware/DT limits', text: 'Pi 5: `dtparam=pciex1_gen=3` in config.txt enables Gen3 (not officially certified). New SoCs often cap speed in device tree or driver until EQ is validated.' },
      { title: 'Physical layer', text: 'Refclk (100 MHz HCSL, SSC compatibility), FFC/cable loss, connectors, AC-coupling caps, and the EQ preset tables. A Gen3 failure with Gen2 success points to EQ/channel loss.' },
      { title: 'Measure throughput', text: '`fio` sequential read on NVMe: Gen2 x1 ≈ 400–450 MB/s usable; Gen3 x1 ≈ 800–900 MB/s. If Gen3 is unstable (AER errors in dmesg), fall back to Gen2.' },
    ],
  },
  // ---------------- E5 ----------------
  'sim-thermal': {
    kind: 'sim',
    title: 'Thermal RC transient to throttle',
    intro: 'Single-pole thermal model T(t) = T_a + P·R_th·(1 − e^{−t/τ}). θ values here are illustrative (vendors rarely publish them for SBCs).',
    params: [
      { key: 'p', label: 'SoC power', min: 1, max: 15, step: 0.5, default: 7, unit: 'W' },
      { key: 'ta', label: 'Ambient', min: 0, max: 60, step: 1, default: 25, unit: '°C' },
      { key: 'rth', label: 'Total R_th junction→air', min: 2, max: 20, step: 0.5, default: 9, unit: '°C/W' },
      { key: 'cth', label: 'Thermal capacitance', min: 5, max: 200, step: 5, default: 40, unit: 'J/°C' },
      { key: 'lim', label: 'Throttle threshold (verify)', min: 70, max: 95, step: 1, default: 80, unit: '°C' },
    ],
    compute: ({ p, ta, rth, cth, lim }) => {
      const tau = rth * cth;
      const tEnd = 5 * tau;
      const pts: [number, number][] = Array.from({ length: 100 }, (_, i) => {
        const t = (i / 99) * tEnd;
        return [t, ta + p * rth * (1 - Math.exp(-t / tau))];
      });
      const tt = timeToThrottle(ta, p, rth, cth, lim);
      return {
        series: [{ name: 'T_j', points: pts }],
        hlines: [{ y: lim, label: 'throttle' }],
        xLabel: 'time (s)',
        yLabel: '°C',
        readouts: [
          { label: 'Steady state', value: `${junctionTemp(ta, p, [rth]).toFixed(1)} °C`, ok: junctionTemp(ta, p, [rth]) < lim },
          { label: 'τ = R·C', value: `${tau.toFixed(0)} s` },
          { label: 'Time to throttle', value: isFinite(tt) ? `${tt.toFixed(0)} s` : 'never' },
        ],
      };
    },
  },
  'sim-orin-modes': {
    kind: 'sim',
    title: 'Orin Nano power modes (JetPack 6.2)',
    params: [{ key: 'mode', label: 'Mode', min: 0, max: 3, step: 1, default: 3, options: [{ label: '7 W', value: 0 }, { label: '15 W', value: 1 }, { label: '25 W', value: 2 }, { label: 'MAXN SUPER', value: 3 }] }],
    compute: ({ mode }) => {
      // Orin Nano 8GB: 40 TOPS (original) → 67 TOPS (Super); memory 68 → 102 GB/s. Intermediate rows are interpolations: verify in NVIDIA docs.
      const rows = [
        { w: 7, tops: 20, bw: 68, note: 'interpolated' },
        { w: 15, tops: 40, bw: 68, note: 'original max' },
        { w: 25, tops: 67, bw: 102, note: 'Super' },
        { w: 25, tops: 67, bw: 102, note: 'MAXN SUPER (uncapped, board-limited)' },
      ];
      const r = rows[mode];
      return {
        bars: { bars: [{ label: `${r.tops} TOPS`, value: r.tops }], limit: { value: 67, label: 'Super peak' }, unit: 'TOPS (INT8 sparse)' },
        readouts: [
          { label: 'Power', value: `${r.w} W` },
          { label: 'Memory BW', value: `${r.bw} GB/s` },
          { label: 'TOPS/W', value: (r.tops / r.w).toFixed(2) },
          { label: 'Row status', value: r.note },
        ],
      };
    },
    note: 'Only the 40 → 67 TOPS and 68 → 102 GB/s endpoints are from NVIDIA\'s JetPack 6.2 blog; per-mode values must be checked in the power-mode table.',
  },
  'calc-power-budget': {
    kind: 'calc',
    title: 'SBC system power budget',
    inputs: [
      { key: 'board', label: 'Board (load)', unit: 'W', default: 8 },
      { key: 'nvme', label: 'NVMe SSD (active)', unit: 'W', default: 3.5 },
      { key: 'usb', label: 'USB devices', unit: 'W', default: 2.5 },
      { key: 'cam', label: 'Camera', unit: 'W', default: 1 },
      { key: 'fan', label: 'Fan', unit: 'W', default: 0.7 },
      { key: 'sup', label: 'Supply rating', unit: 'W', default: 25.5 },
    ],
    outputs: [
      { label: 'Total', unit: 'W', format: 'fixed', digits: 1, value: (v) => v.board + v.nvme + v.usb + v.cam + v.fan },
      { label: 'Headroom', format: 'pct', digits: 0, value: (v) => (1 - (v.board + v.nvme + v.usb + v.cam + v.fan) / v.sup) * 100, check: (v) => { const h = 1 - (v.board + v.nvme + v.usb + v.cam + v.fan) / v.sup; return { ok: h >= 0.15, msg: h >= 0.15 ? 'OK' : 'too tight: brownouts under peaks' }; } },
    ],
  },
  // ---------------- E6 ----------------
  'walk-boot': {
    kind: 'walk',
    title: 'Two boot paths: Raspberry Pi vs Arm-standard (TF-A + U-Boot)',
    nodes: ['Boot ROM', 'DDR init (SPL / EEPROM bootloader)', 'TF-A BL31 / OpenSBI', 'OP-TEE (opt.)', 'U-Boot / firmware', 'Kernel + DTB', 'initramfs → rootfs'],
    steps: [
      { title: 'Boot ROM (both)', text: 'Mask ROM on the SoC runs at the highest exception level (EL3). It finds the next stage on SPI flash, eMMC, SD or USB per strap/OTP settings.', active: 0 },
      { title: 'Raspberry Pi: EEPROM bootloader', text: 'Pi 4/5: the ROM loads a bootloader from an on-board SPI EEPROM (updatable with rpi-eeprom). It initializes SDRAM and loads firmware from SD/USB/NVMe/network.', active: 1 },
      { title: 'Arm-standard: SPL/TPL + DDR blob', text: 'Rockchip: idbloader (TPL + SPL) with a vendor DDR-init blob. TI AM62x: tiboot3.bin on the R5F boots the device-manager core, then tispl.bin. DDR training happens here.', active: 1 },
      { title: 'TF-A BL31 (or OpenSBI on RISC-V)', text: 'Resident EL3 firmware providing PSCI (CPU on/off, suspend) and secure-monitor calls. RISC-V equivalent: OpenSBI in M-mode providing SBI.', active: 2 },
      { title: 'OP-TEE (optional)', text: 'Trusted OS in Secure EL1 for keys/DRM/secure storage.', active: 3 },
      { title: 'U-Boot (or Pi firmware + config.txt)', text: 'U-Boot proper at EL2: loads kernel, DTB and initramfs via extlinux.conf or UEFI. On Pi, the firmware reads config.txt, applies dtoverlays and hands off to the kernel directly.', active: 4 },
      { title: 'Kernel + device tree', text: 'The kernel decompresses, parses the DTB (or ACPI), and probes drivers by `compatible` string.', active: 5 },
      { title: 'initramfs, then rootfs', text: 'Early userspace mounts the real root filesystem and starts init (systemd).', active: 6 },
    ],
  },
  'dnd-boot-order': {
    kind: 'sort',
    title: 'Order the Arm-standard boot stages',
    items: ['Boot ROM (EL3)', 'SPL/TPL with DDR init', 'TF-A BL31 secure monitor', 'OP-TEE (optional)', 'U-Boot proper (EL2)', 'Linux kernel + DTB', 'initramfs → root filesystem'],
    explain: 'DDR must be up before anything large can load; BL31 stays resident at EL3 after handing off.',
  },
  // ---------------- E7 ----------------
  'matrix-buildsys': {
    kind: 'matrix',
    title: 'Embedded Linux build systems',
    criteria: [
      { name: 'Reproducibility', weight: 4 },
      { name: 'Small image', weight: 3 },
      { name: 'Build time', weight: 2 },
      { name: 'Package breadth', weight: 3 },
      { name: 'OTA/updates', weight: 3 },
      { name: 'Learning curve', weight: 2 },
    ],
    options: [
      { name: 'Yocto / OpenEmbedded', scores: [5, 4, 1, 4, 4, 1], note: 'Layers, SDKs, license manifests; industry standard' },
      { name: 'Buildroot', scores: [4, 5, 3, 3, 2, 4], note: 'Simple Kconfig, whole-image rebuilds' },
      { name: 'Debian / Raspberry Pi OS', scores: [2, 1, 5, 5, 3, 5], note: 'apt; great for prototyping' },
      { name: 'Armbian', scores: [3, 2, 5, 5, 3, 4], note: 'Debian/Ubuntu for many non-Pi SBCs' },
    ],
  },
  'walk-iio': {
    kind: 'walk',
    title: 'IIO driver probe from device tree',
    steps: [
      { title: 'DT node', text: 'An SPI ADC described as `adc@0 { compatible = "ti,ads1118"; reg = <0>; spi-max-frequency = <4000000>; };` in an overlay.' },
      { title: 'Bus match', text: 'The SPI core creates a device; the driver whose `of_match_table` lists "ti,ads1118" is probed.' },
      { title: 'probe()', text: 'Driver allocates an `iio_dev`, sets up channels (`iio_chan_spec`), and often uses **regmap** for register I/O.' },
      { title: 'Userspace', text: 'Channels appear under /sys/bus/iio/devices/iio:deviceN/in_voltage0_raw with _scale; buffered capture via /dev/iio:deviceN with triggers.' },
      { title: 'GPIO the modern way', text: 'Use libgpiod v2 (character device /dev/gpiochipN) instead of deprecated sysfs GPIO. Lines are requested with consumers, edge events are timestamped.' },
    ],
  },
  // ---------------- E8 ----------------
  'sim-rt-latency': {
    kind: 'sim',
    title: 'Latency histogram: stock vs PREEMPT_RT (synthetic)',
    intro: 'Synthetic distributions shaped like typical cyclictest results under load. Numbers are illustrative only; measure your board.',
    params: [
      { key: 'load', label: 'Background load', min: 0, max: 1, step: 0.05, default: 0.7 },
      { key: 'budget', label: 'Your deadline', min: 20, max: 1000, step: 10, default: 100, unit: 'µs' },
    ],
    compute: ({ load, budget }) => {
      const bins = Array.from({ length: 60 }, (_, i) => 5 * Math.pow(1.11, i));
      const dist = (median: number, tail: number) => bins.map((x) => [Math.log10(x), Math.max(1e-7, Math.exp(-Math.pow(Math.log(x / median), 2) / 0.3) + 1e-4 * Math.exp(-x / tail))] as [number, number]);
      const stock = dist(15 + 30 * load, 200 + 2000 * load);
      const rt = dist(10 + 5 * load, 15 + 20 * load);
      const worstStock = 80 + 3000 * load,
        worstRt = 40 + 40 * load;
      return {
        series: [
          { name: 'stock kernel', points: stock },
          { name: 'PREEMPT_RT', points: rt },
        ],
        hlines: [],
        xLabel: 'log10(latency / µs)',
        yLabel: 'relative count',
        logY: true,
        yMin: 1e-7,
        yMax: 2,
        readouts: [
          { label: 'Worst case (stock, synthetic)', value: `${worstStock.toFixed(0)} µs`, ok: worstStock < budget },
          { label: 'Worst case (RT, synthetic)', value: `${worstRt.toFixed(0)} µs`, ok: worstRt < budget },
        ],
      };
    },
  },
  'matrix-rt': {
    kind: 'table',
    title: 'Real-time strategies on SBCs',
    columns: ['Approach', 'Typical worst-case', 'Pros', 'Cons'],
    rows: [
      ['PREEMPT_RT Linux (mainline since 6.12)', 'tens of µs (board-dependent)', 'One OS, POSIX, full Linux stack', 'Needs tuning: CPU isolation, IRQ affinity, no SMIs/firmware stalls'],
      ['Remote core (TI AM6x R5F, i.MX M-core) via remoteproc/RPMsg', 'sub-µs to µs', 'Deterministic, independent of Linux', 'Two codebases, IPC design'],
      ['External MCU (e.g. Arduino UNO Q: Linux + STM32U585)', 'sub-µs to µs', 'Isolation, simple RT firmware', 'Extra BOM, link latency'],
    ],
  },
  // ---------------- E9 ----------------
  'calc-ai-throughput': {
    kind: 'calc',
    title: 'Model throughput estimator',
    inputs: [
      { key: 'gops', label: 'Model compute per frame', unit: 'GOP', default: 8.7, scale: 1e9 },
      { key: 'mb', label: 'DRAM traffic per frame', unit: 'MB', default: 30, scale: 1e6 },
      { key: 'peak', label: 'Accelerator dense peak', unit: 'TOPS', default: 33, scale: 1e12 },
      { key: 'bw', label: 'DRAM bandwidth (effective)', unit: 'GB/s', default: 70, scale: 1e9 },
      { key: 'util', label: 'Compute utilization', unit: '%', default: 40, scale: 0.01 },
    ],
    outputs: [
      { label: 'Arithmetic intensity', unit: 'op/B', format: 'fixed', digits: 1, value: (v) => v.gops / v.mb },
      { label: 'Compute-limited fps', format: 'fixed', digits: 0, value: (v) => (v.peak * v.util) / v.gops },
      { label: 'Memory-limited fps', format: 'fixed', digits: 0, value: (v) => v.bw / v.mb },
      { label: 'Expected fps (min)', format: 'fixed', digits: 0, value: (v) => Math.min((v.peak * v.util) / v.gops, v.bw / v.mb) },
      { label: 'Bound by', value: (v) => ((v.peak * v.util) / v.gops < v.bw / v.mb ? 'compute' : 'memory: bigger NPU will not help') },
    ],
  },
  // ---------------- E10 ----------------
  'matrix-riscv': {
    kind: 'table',
    title: 'RISC-V SoCs: profile and software status',
    columns: ['SoC', 'Profile', 'Distro support', 'Notes'],
    rows: [
      ['SpacemiT K3', '**RVA23**', 'Ubuntu (Canonical announced Feb 2026)', '8 X100 + 8 A100 cores; drivers still landing (Linux 7.1)'],
      ['SpacemiT K1', 'RVA22 + RVV 1.0 (not RVA23)', 'Vendor Bianbu; not generic Ubuntu ≥ 25.10', 'Banana Pi BPI-F3, Milk-V Jupiter'],
      ['StarFive JH7110', 'RV64GC (no vector)', 'Debian/Ubuntu images (older)', 'VisionFive 2; good mainline progress'],
    ],
    note: 'Ubuntu 25.10+ requires RVA23 (Canonical). Check current kernel versions for driver status.',
  },
  // ---------------- E12 ----------------
  'matrix-sbc-select': {
    kind: 'matrix',
    title: 'SBC selection trade study',
    criteria: [
      { name: 'CPU', weight: 3 },
      { name: 'AI (normalized)', weight: 2 },
      { name: 'Memory BW', weight: 2 },
      { name: 'PCIe/IO', weight: 2 },
      { name: 'Mainline kernel', weight: 4 },
      { name: 'Open docs (TRM)', weight: 3 },
      { name: 'Power', weight: 2 },
      { name: 'Price stability', weight: 2 },
      { name: 'Lifecycle', weight: 3 },
    ],
    options: [
      { name: 'Raspberry Pi 5', scores: [3, 1, 2, 2, 5, 4, 4, 2, 5], note: 'Docs, ecosystem; DRAM-driven price rises' },
      { name: 'RK3588 board', scores: [4, 2, 3, 4, 3, 2, 3, 3, 3], note: 'I/O and NPU, vendor BSP' },
      { name: 'TI AM67A (BeagleY-AI)', scores: [2, 2, 2, 2, 4, 5, 4, 4, 4], note: 'Open TRMs, R5F real-time cores' },
      { name: 'Jetson Orin Nano Super', scores: [3, 4, 4, 3, 2, 2, 3, 3, 4], note: 'CUDA/TensorRT, closed BSP' },
      { name: 'SpacemiT K3 (Jupiter 2)', scores: [3, 3, 3, 3, 1, 3, 3, 3, 2], note: 'RVA23, immature drivers', badge: 'early' },
    ],
  },
  // ---------------- F1 ----------------
  'matrix-fpga-vendors': {
    kind: 'table',
    title: '2026 FPGA refresh',
    columns: ['Family', 'Node / status', 'Transceivers', 'Memory / hard IP', 'Notes'],
    rows: [
      ['AMD Spartan UltraScale+ (SU200P)', 'Volume production Jul 2026, lifecycle 2045+', '8× GTH 16.3 Gb/s', 'LPDDR5X 4266 Mb/s, PCIe Gen4 x8', 'PQC secure boot'],
      ['AMD Kintex UltraScale+ Gen 2', 'Samples Q4 2026, production H1 2027, to ≥2045', 'GTY (rate not stated)', 'Hard memory controllers', 'XC2KU030P/040P/050P'],
      ['AMD Versal Prime Gen 2', '8-core parts shipping; smaller in 2027', 'GTYP', 'A78AE + R52, NoC', 'Vivado 2026.2 support'],
      ['Altera Agilex 3 / 5', 'In production (Altera independent since Sep 2025)', 'Up to ~17–28 Gb/s (verify)', 'DDR5/LPDDR5, Arm HPS (Agilex 5)', 'Agilex 5 D-Series up to 1.6M LE'],
      ['Lattice Certus-N2 (Nexus 2)', '16 nm', '8 SerDes, 128 Gb/s aggregate', '—', '64K–220K LC'],
      ['Efinix Titanium Edge', '16 nm, launched Jun 2026', 'Ti375: 16 Gb/s', 'SEU detect/correct', 'Ti40–Ti125'],
      ['Microchip PolarFire 2', '"Coming soon" (no public specs)', '—', '—', 'Flash-based, SEU-immune config'],
      ['Teaching platforms', 'Artix-7, iCE40, ECP5, Gowin GW1N/GW2A', 'GTP 6.6 Gb/s (Artix-7) / none', '—', 'Cheap boards, open flows for iCE40/ECP5/Gowin'],
    ],
  },
  // ---------------- F2 ----------------
  '3d-clb': CLB,
  'code-lut': { kind: 'custom', title: 'LUT truth-table → INIT editor', component: 'LutEditor' },
  'calc-dsp-bram': {
    kind: 'calc',
    title: 'DSP throughput and BRAM tiling',
    inputs: [
      { key: 'ndsp', label: 'DSP slices used', default: 1872 },
      { key: 'f', label: 'Clock (assumed)', unit: 'MHz', default: 500, scale: 1e6 },
      { key: 'pack', label: 'MACs per DSP per cycle', default: 1, options: [{ label: '1 (INT18/27-bit)', value: 1 }, { label: '2 (INT8 packing)', value: 2 }] },
      { key: 'depth', label: 'Memory depth', default: 4096 },
      { key: 'width', label: 'Memory width (bits)', default: 72 },
    ],
    outputs: [
      { label: 'Peak MAC/s', unit: 'MAC/s', value: (v) => dspThroughput(v.ndsp, v.f, v.pack) },
      { label: 'Peak ops/s (2 per MAC)', unit: 'op/s', value: (v) => 2 * dspThroughput(v.ndsp, v.f, v.pack) },
      { label: 'BRAM36 needed (best aspect ratio)', format: 'raw', value: (v) => bram36Count(v.depth, v.width) },
    ],
    note: 'XC2KU050P: 1,872 DSP at an assumed 500 MHz ≈ 0.94 TMAC/s. BRAM aspect ratios per 7-series (32K×1 … 512×72); UltraScale+ also has UltraRAM (288 Kb, 4K×72).',
  },
  // ---------------- F3 ----------------
  'calc-mmcm': {
    kind: 'calc',
    title: 'MMCM/PLL M/D/O solver',
    intro: 'Searches integer M, D, O for the closest output within the VCO range. Enter the VCO limits for your speed grade from the datasheet (defaults are placeholders).',
    inputs: [
      { key: 'fin', label: 'Input clock', unit: 'MHz', default: 100 },
      { key: 'fout', label: 'Target output', unit: 'MHz', default: 148.5 },
      { key: 'vmin', label: 'VCO min (from datasheet)', unit: 'MHz', default: 600 },
      { key: 'vmax', label: 'VCO max (from datasheet)', unit: 'MHz', default: 1200 },
    ],
    outputs: [
      { label: 'M / D / O', value: (v) => { const r = mmcmSolve(v.fin, v.fout, v.vmin, v.vmax); return r ? `${r.m} / ${r.d} / ${r.o}` : 'no solution'; } },
      { label: 'f_VCO', unit: 'MHz', format: 'fixed', digits: 3, value: (v) => mmcmSolve(v.fin, v.fout, v.vmin, v.vmax)?.fvco ?? NaN },
      { label: 'f_out', unit: 'MHz', format: 'fixed', digits: 4, value: (v) => mmcmSolve(v.fin, v.fout, v.vmin, v.vmax)?.fout ?? NaN },
      { label: 'Error', unit: 'ppm', format: 'fixed', digits: 1, value: (v) => mmcmSolve(v.fin, v.fout, v.vmin, v.vmax)?.errPpm ?? NaN },
    ],
    note: 'Integer-only search; real MMCMs also offer fractional M and O (1/8 steps on CLKOUT0) and phase-detector input limits. With the defaults the best integer setting lands about 480 ppm off 148.5 MHz; a fractional M = 37.125 with D = 5, O = 5 (VCO 742.5 MHz) hits it exactly. Check fractional-mode rules for your family in UG472/UG572.',
  },
  'sim-io-window': {
    kind: 'sim',
    title: 'Source-synchronous capture window and IDELAY sweep',
    params: [
      { key: 'rate', label: 'Data rate (DDR)', min: 200, max: 1600, step: 50, default: 800, unit: 'Mb/s' },
      { key: 'skew', label: 'Board + pin skew', min: 0, max: 300, step: 5, default: 80, unit: 'ps' },
      { key: 'jit', label: 'Jitter (pk-pk)', min: 0, max: 300, step: 5, default: 100, unit: 'ps' },
      { key: 'su', label: 'Setup + hold', min: 50, max: 400, step: 5, default: 150, unit: 'ps' },
      { key: 'tap', label: 'IDELAY tap (78 ps/tap @ 200 MHz ref, 7-series; verify)', min: 0, max: 31, step: 1, default: 8 },
    ],
    compute: ({ rate, skew, jit, su, tap }) => {
      const ui = 1e6 / rate; // ps
      const win = ui - (skew + jit + su);
      const pos = tap * 78;
      const center = ui / 2;
      const pts: [number, number][] = Array.from({ length: 32 }, (_, t) => {
        const p = (t * 78) % ui;
        const ok = Math.abs(p - center) <= win / 2;
        return [t, ok ? 1 : 0];
      });
      return {
        series: [{ name: 'pass (1) / fail (0)', points: pts }],
        xLabel: 'IDELAY tap',
        yLabel: 'capture OK',
        yMin: -0.1,
        yMax: 1.1,
        readouts: [
          { label: 'UI', value: `${ui.toFixed(0)} ps` },
          { label: 'Valid window', value: `${win.toFixed(0)} ps`, ok: win > 0 },
          { label: 'Your tap position', value: `${pos} ps (${Math.abs((pos % ui) - center) <= win / 2 ? 'inside' : 'outside'})`, ok: Math.abs((pos % ui) - center) <= win / 2 },
        ],
      };
    },
  },
  // ---------------- F4 ----------------
  'sim-bathtub': { kind: 'custom', title: 'Eye and bathtub', component: 'EyeSim' },
  'calc-gt': {
    kind: 'calc',
    title: 'Transceiver line-rate and jitter calculator',
    inputs: [
      { key: 'payload', label: 'Payload rate', unit: 'Gb/s', default: 10, scale: 1e9 },
      { key: 'enc', label: 'Encoding', default: 1, options: [{ label: '8b/10b', value: 0 }, { label: '64b/66b', value: 1 }, { label: '128b/130b', value: 2 }] },
      { key: 'ref', label: 'Reference clock', unit: 'MHz', default: 156.25, scale: 1e6 },
      { key: 'dj', label: 'Deterministic jitter DJ (pk-pk)', unit: 'UI', default: 0.15 },
      { key: 'rj', label: 'Random jitter RJ (rms)', unit: 'UI', default: 0.01 },
      { key: 'ber', label: 'Target BER', default: 1e-12, options: [{ label: '1e-9', value: 1e-9 }, { label: '1e-12', value: 1e-12 }, { label: '1e-15', value: 1e-15 }] },
    ],
    outputs: [
      { label: 'Line rate', unit: 'b/s', value: (v) => v.payload * (1 + encodingOverhead(...([[8, 10], [64, 66], [128, 130]][v.enc] as [number, number]))) },
      { label: 'UI', unit: 's', value: (v) => 1 / (v.payload * (1 + encodingOverhead(...([[8, 10], [64, 66], [128, 130]][v.enc] as [number, number])))) },
      { label: 'Line rate / refclk', format: 'fixed', digits: 3, value: (v) => (v.payload * (1 + encodingOverhead(...([[8, 10], [64, 66], [128, 130]][v.enc] as [number, number])))) / v.ref },
      { label: 'Q(BER)', format: 'fixed', digits: 2, value: (v) => qFromBer(v.ber) },
      { label: 'TJ = DJ + 2·Q·RJ', unit: 'UI', format: 'fixed', digits: 3, value: (v) => totalJitter(v.dj, v.rj, v.ber) },
      { label: 'Horizontal eye opening', unit: 'UI', format: 'fixed', digits: 3, value: (v) => 1 - totalJitter(v.dj, v.rj, v.ber), check: (v) => { const o = 1 - totalJitter(v.dj, v.rj, v.ber); return { ok: o > 0.3, msg: o > 0.3 ? 'healthy' : o > 0 ? 'marginal' : 'closed' }; } },
    ],
    note: '10GBASE-R: 10 Gb/s × 66/64 = 10.3125 Gb/s = 66 × 156.25 MHz. Q(1e-12) ≈ 7.03. Take TX/RX jitter specs from the GT datasheet only.',
  },
  // ---------------- F5/F6 ----------------
  'code-verilog': { kind: 'custom', title: 'In-browser Yosys synthesis', component: 'VerilogSandbox' },
  // ---------------- F7 ----------------
  'sim-timing': {
    kind: 'sim',
    title: 'Timing-path waterfall',
    intro: 'Setup check against the clock period. Notice that hold slack does not depend on frequency.',
    params: [
      { key: 'f', label: 'Clock frequency', min: 50, max: 600, step: 5, default: 250, unit: 'MHz' },
      { key: 'levels', label: 'LUT levels', min: 1, max: 12, step: 1, default: 4 },
      { key: 'route', label: 'Route delay per level', min: 0.1, max: 1, step: 0.05, default: 0.45, unit: 'ns' },
      { key: 'skew', label: 'Clock skew (capture − launch)', min: -0.3, max: 0.3, step: 0.01, default: 0.05, unit: 'ns' },
    ],
    compute: ({ f, levels, route, skew }) => {
      const T = 1e3 / f; // ns
      const tcq = 0.3,
        tlut = 0.12,
        tsu = 0.1,
        unc = 0.1,
        th = 0.05;
      const logic = levels * tlut,
        r = levels * route;
      const slack = setupSlack(T, skew, unc, tcq, logic + r, tsu);
      const hold = tcq + tlut + 0.1 - (th + skew);
      return {
        bars: { bars: [{ label: 'clk→q', value: tcq }, { label: 'logic', value: logic }, { label: 'route', value: r, color: '#64748b' }, { label: 'setup', value: tsu }, { label: 'unc.', value: unc, color: '#d97706' }], limit: { value: T + skew, label: 'period + skew' }, unit: 'ns' },
        readouts: [
          { label: 'Setup slack', value: `${slack.toFixed(3)} ns`, ok: slack >= 0 },
          { label: 'Hold slack (min path)', value: `${hold.toFixed(3)} ns`, ok: hold >= 0 },
          { label: 'Fmax estimate', value: `${(1e3 / (T - slack)).toFixed(0)} MHz` },
          { label: 'Route share', value: `${((r / (logic + r)) * 100).toFixed(0)} %` },
        ],
      };
    },
    note: 'Delay values are illustrative, not from a speed file. Fix setup by pipelining or reducing logic levels; fix hold by adding delay on the fast path (tools do this automatically).',
  },
  'calc-mtbf': {
    kind: 'calc',
    title: 'Synchronizer MTBF',
    intro: 'MTBF = e^{t_r/τ}/(T_0·f_clk·f_data). τ and T_0 below are illustrative orders of magnitude for modern FPGAs, not datasheet values.',
    inputs: [
      { key: 'fclk', label: 'Destination clock', unit: 'MHz', default: 300, scale: 1e6 },
      { key: 'fdata', label: 'Data toggle rate', unit: 'MHz', default: 10, scale: 1e6 },
      { key: 'stages', label: 'Synchronizer flip-flops', default: 2, options: [{ label: '2', value: 2 }, { label: '3', value: 3 }, { label: '4', value: 4 }] },
      { key: 'tau', label: 'τ (resolution time constant)', unit: 'ps', default: 20, scale: 1e-12 },
      { key: 't0', label: 'T_0 (metastability window)', unit: 'ps', default: 50, scale: 1e-12 },
      { key: 'ovh', label: 'Per-stage t_clk→q + t_su + route', unit: 'ns', default: 0.6, scale: 1e-9 },
    ],
    outputs: [
      { label: 'Resolution time t_r', unit: 's', value: (v) => (v.stages - 1) * (1 / v.fclk - v.ovh) },
      { label: 'MTBF', unit: 's', value: (v) => mtbf((v.stages - 1) * (1 / v.fclk - v.ovh), v.tau, v.t0, v.fclk, v.fdata) },
      { label: 'MTBF (years)', value: (v) => { const m = mtbf((v.stages - 1) * (1 / v.fclk - v.ovh), v.tau, v.t0, v.fclk, v.fdata) / 3.156e7; return m > 1e30 ? '> 1e30 (effectively never)' : m.toExponential(2); } },
    ],
    note: 'Each extra stage multiplies MTBF by about e^{(T_clk − overhead)/τ}. Use ASYNC_REG attributes so tools place the flops adjacently.',
  },
  'walk-blinky-timing': {
    kind: 'walk',
    title: 'From blinky to timing closure (free-tier flow)',
    steps: [
      { title: 'Write RTL + constraints', text: 'A counter driving an LED. Constraints: `create_clock -period 10 [get_ports clk]` and pin/IO standard assignments (XDC/SDC/PCF).' },
      { title: 'Synthesize', text: 'Check the utilization and the critical path estimate. Warnings about latches or unconstrained clocks are real bugs.' },
      { title: 'Place and route', text: 'Read the timing summary: WNS (worst negative slack) for setup, WHS for hold, TNS total. All ≥ 0 = met.' },
      { title: 'Push frequency', text: 'Tighten the clock until WNS < 0. Inspect the failing path: logic levels vs routing. Pipeline, retime, or restructure.' },
      { title: 'Add a CDC', text: 'Bring a button input (asynchronous) in through a 2-flop synchronizer and declare it (ASYNC_REG / set_false_path or set_max_delay -datapath_only). Run the CDC report.' },
      { title: 'Program and verify', text: 'Generate bitstream, program via JTAG (openFPGALoader or vendor tool), and confirm on hardware.' },
    ],
  },
  // ---------------- F8 ----------------
  'matrix-fpga-tools': {
    kind: 'table',
    title: 'FPGA tools, free tiers and coverage (Dec 2026)',
    columns: ['Tool', 'Free tier', 'Devices covered free', 'OS'],
    rows: [
      ['AMD Vivado 2026.x', 'BASIC (free, annual renewal) from 2026.1', 'All 7-series, Spartan/Artix US+, KU3P/KU5P, Zynq US+ ZU1–ZU7, Kria', 'Windows + Linux per AMD page (May 2026 report claimed Linux removal: re-check)'],
      ['Altera Quartus Prime', 'Lite / Pro free tiers (device list to verify)', 'Cyclone, MAX 10; some Agilex 3/5 in Pro (verify)', 'Windows, Linux'],
      ['Lattice Radiant / Diamond', 'Free licence for many devices (verify)', 'iCE40, ECP5 (Diamond), Nexus (Radiant)', 'Windows, Linux'],
      ['Gowin EDA', 'Education edition', 'GW1N/GW2A', 'Windows, Linux'],
      ['Efinix Efinity 2026.1', 'Free with registration', 'Trion, Titanium', 'Windows, Linux'],
      ['Yosys + nextpnr (open)', 'Open source (ISC)', 'iCE40, ECP5, Nexus, Gowin; partial Artix-7', 'Any (also WebAssembly via YoWASP)'],
    ],
  },
  'walk-fpga-flow': {
    kind: 'walk',
    title: 'FPGA implementation flow',
    nodes: ['RTL', 'Synthesis', 'Place', 'Route', 'STA', 'Bitstream', 'Program'],
    steps: [
      { title: 'RTL', text: 'Verilog/SystemVerilog/VHDL plus constraints. Simulate first (Icarus/Verilator/GHDL, cocotb).', active: 0 },
      { title: 'Synthesis', text: 'Elaborate, optimize, and map to device primitives (LUT, FF, CARRY, BRAM, DSP). Yosys: `synth_ice40`; Vivado: `synth_design`.', active: 1 },
      { title: 'Placement', text: 'Assign each primitive to a physical site, minimizing wirelength and timing cost (simulated annealing / analytic placers).', active: 2 },
      { title: 'Routing', text: 'Connect nets through the programmable interconnect, negotiating congestion (PathFinder-style).', active: 3 },
      { title: 'Static timing analysis', text: 'Compute setup/hold slack on every constrained path using the device speed file. Iterate if negative.', active: 4 },
      { title: 'Bitstream', text: 'Configuration frames for LUT INITs, routing PIPs and IO settings. icepack (iCE40), ecppack (ECP5), write_bitstream (Vivado).', active: 5 },
      { title: 'Program', text: 'Load over JTAG into SRAM (volatile) or write the configuration flash.', active: 6 },
    ],
  },
  // ---------------- F9 ----------------
  'walk-axi': {
    kind: 'walk',
    title: 'AXI handshake and burst',
    steps: [
      { title: 'VALID/READY rule', text: 'A transfer happens on a clock edge where both VALID and READY are high. A source must not wait for READY before asserting VALID (deadlock rule); a sink may wait for VALID.', wave: [{ name: 'ACLK', wave: '01010101010' }, { name: 'VALID', wave: '0.1.....0..' }, { name: 'READY', wave: '0...1...0..' }, { name: 'DATA', wave: 'x.=...=.x..', data: ['D0', 'D1'] }], highlight: [4, 8] },
      { title: 'Five channels', text: 'AW (write address), W (write data), B (write response), AR (read address), R (read data + response). Each has its own VALID/READY, so addresses and data can overlap.' },
      { title: 'Burst', text: 'AWLEN = beats − 1, AWSIZE = bytes per beat, AWBURST = INCR/WRAP/FIXED. WLAST marks the final beat. A 4 KB boundary must not be crossed by an INCR burst.' },
      { title: 'AXI4-Stream', text: 'TVALID/TREADY/TDATA/TLAST (+TKEEP/TUSER). No addresses. A deasserted TREADY anywhere back-pressures every stage upstream: size FIFOs where rates differ.' },
      { title: 'AXI4-Lite', text: 'Single-beat, 32/64-bit, for control registers (PS → PL register maps).' },
    ],
  },
  'calc-axi': {
    kind: 'calc',
    title: 'AXI throughput',
    inputs: [
      { key: 'w', label: 'Data width', unit: 'bit', default: 128 },
      { key: 'f', label: 'ACLK', unit: 'MHz', default: 250, scale: 1e6 },
      { key: 'eff', label: 'Efficiency (bursts, bubbles)', unit: '%', default: 80, scale: 0.01 },
    ],
    outputs: [
      { label: 'Throughput per direction', unit: 'B/s', value: (v) => axiThroughput(v.w, v.f, v.eff) },
      { label: 'Theoretical peak', unit: 'B/s', value: (v) => axiThroughput(v.w, v.f, 1) },
    ],
  },
  'dnd-axi-map': {
    kind: 'rig',
    title: 'Block design: AXI address map checker',
    intro: 'Add AXI peripherals to a Zynq-style PS–PL design. Each takes the next aligned window in the PL GP0 range starting at 0x4000_0000; the checker flags overlaps and alignment.',
    parts: [
      { id: 'gpio', name: 'AXI GPIO (64 KB)', group: 'AXI4-Lite', props: { size: 64 } },
      { id: 'uart', name: 'AXI UART Lite (64 KB)', group: 'AXI4-Lite', props: { size: 64 } },
      { id: 'timer', name: 'AXI Timer (64 KB)', group: 'AXI4-Lite', props: { size: 64 } },
      { id: 'dma', name: 'AXI DMA control (64 KB)', group: 'AXI4-Lite', props: { size: 64, dma: 1 } },
      { id: 'bram', name: 'AXI BRAM controller (256 KB)', group: 'AXI4 memory', props: { size: 256 } },
      { id: 'custom', name: 'Custom IP (4 KB)', group: 'AXI4-Lite', props: { size: 4 } },
      { id: 'fifo', name: 'AXI-Stream FIFO (no address)', group: 'AXI4-Stream', props: { size: 0, stream: 1 } },
    ],
    initial: ['gpio', 'uart', 'dma', 'fifo'],
    evaluate: (sel) => {
      let base = 0x40000000;
      const rows: { label: string; value: string }[] = [];
      let misaligned = false;
      for (const p of sel) {
        const size = Number(p.props.size) * 1024;
        if (!size) {
          rows.push({ label: p.name, value: 'stream (no address)' });
          continue;
        }
        if (base % size !== 0) {
          misaligned = true;
          base = Math.ceil(base / size) * size;
        }
        rows.push({ label: p.name, value: `0x${base.toString(16).toUpperCase()}` });
        base += size;
      }
      const hasDma = sel.some((p) => p.props.dma);
      const hasStream = sel.some((p) => p.props.stream);
      return {
        checks: [
          { ok: base <= 0x80000000, msg: base <= 0x80000000 ? 'Fits in the GP0 window' : 'Exceeds window' },
          { ok: !misaligned, msg: misaligned ? 'Windows re-aligned to their size (gaps inserted): AXI decoders need size-aligned bases' : 'All windows size-aligned' },
          { ok: !hasDma || hasStream, msg: hasDma && !hasStream ? 'DMA without a stream peripheral: connect MM2S/S2MM to an AXI-Stream IP' : 'Data path complete' },
        ],
        summary: rows,
      };
    },
  },
  // ---------------- F10 ----------------
  'sim-hls': {
    kind: 'sim',
    title: 'HLS pragma explorer',
    intro: 'A loop over N elements reading two arrays. Unrolling multiplies work per cycle; array partitioning adds memory ports; the achievable II is limited by ports.',
    params: [
      { key: 'n', label: 'Trip count N', min: 64, max: 4096, step: 64, default: 1024 },
      { key: 'unroll', label: 'UNROLL factor', min: 1, max: 16, step: 1, default: 4 },
      { key: 'part', label: 'ARRAY_PARTITION factor', min: 1, max: 16, step: 1, default: 2 },
      { key: 'depth', label: 'Pipeline depth', min: 2, max: 30, step: 1, default: 8 },
      { key: 'f', label: 'Clock', min: 100, max: 500, step: 10, default: 300, unit: 'MHz' },
    ],
    compute: ({ n, unroll, part, depth, f }) => {
      const portsNeeded = unroll; // per array, 1 read per unrolled copy
      const portsAvail = 2 * part; // dual-port BRAM × partitions
      const ii = Math.max(1, Math.ceil(portsNeeded / portsAvail));
      const iters = Math.ceil(n / unroll);
      const lat = hlsLatency(ii, iters, depth);
      const pts: [number, number][] = Array.from({ length: 16 }, (_, k) => {
        const u = k + 1;
        const i2 = Math.max(1, Math.ceil(u / portsAvail));
        return [u, hlsLatency(i2, Math.ceil(n / u), depth)];
      });
      return {
        series: [{ name: 'latency vs unroll', points: pts }],
        hlines: [{ y: lat, label: `current: ${lat} cycles` }],
        xLabel: 'unroll factor',
        yLabel: 'latency (cycles)',
        readouts: [
          { label: 'Achieved II', value: String(ii), ok: ii === 1 },
          { label: 'Latency', value: `${lat} cyc = ${eng(lat / (f * 1e6), 's')}` },
          { label: 'Throughput', value: `${eng((f * 1e6 * unroll) / ii, 'elem/s')}` },
          { label: 'DSP/LUT cost ∝ unroll', value: `${unroll}×` },
        ],
      };
    },
  },
  // ---------------- F11 ----------------
  'sim-fpga-power': {
    kind: 'sim',
    title: 'FPGA power: static vs dynamic',
    params: [
      { key: 'alpha', label: 'Toggle rate α', min: 0.01, max: 0.5, step: 0.01, default: 0.125 },
      { key: 'c', label: 'Switched capacitance', min: 1, max: 100, step: 1, default: 20, unit: 'nF', scale: 1e-9 },
      { key: 'v', label: 'Core voltage', min: 0.72, max: 1.0, step: 0.01, default: 0.85, unit: 'V' },
      { key: 'f', label: 'Clock', min: 50, max: 500, step: 10, default: 250, unit: 'MHz', scale: 1e6 },
      { key: 'tj', label: 'Junction temperature', min: 0, max: 110, step: 1, default: 60, unit: '°C' },
      { key: 'ps25', label: 'Static power at 25 °C', min: 0.05, max: 3, step: 0.05, default: 0.4, unit: 'W' },
    ],
    compute: ({ alpha, c, v, f, tj, ps25 }) => {
      const pd = dynamicPower(alpha, c, v, f);
      const ps = ps25 * Math.pow(2, (tj - 25) / 25); // leakage roughly doubles every ~25 °C (illustrative)
      return {
        bars: { bars: [{ label: 'static', value: ps, color: '#7c3aed' }, { label: 'dynamic', value: pd }], unit: 'W' },
        readouts: [
          { label: 'Dynamic α·C·V²·f', value: `${pd.toFixed(2)} W` },
          { label: 'Static (leakage, T-dependent)', value: `${ps.toFixed(2)} W` },
          { label: 'Total', value: `${(pd + ps).toFixed(2)} W` },
        ],
      };
    },
    note: 'Leakage temperature law is an illustrative rule of thumb; use the vendor power estimator (XPE / Power Analyzer) for real numbers.',
  },
  'matrix-fpga-config': {
    kind: 'table',
    title: 'Configuration technology and security',
    columns: ['Technology', 'Examples', 'SEU behaviour', 'Security features'],
    rows: [
      ['SRAM-based', 'AMD 7-series/US+, Altera Agilex, Lattice ECP5, Efinix', 'Config upsets possible: use SEU detect/correct (scrubbing)', 'Bitstream encryption (AES-GCM), authentication, PUF (newer), PQC secure boot (Spartan US+, Agilex 5 D)'],
      ['Flash-based', 'Microchip PolarFire, IGLOO2', 'Configuration immune to SEU', 'Instant-on, no external config flash, tamper features'],
      ['SRAM + on-die flash', 'Lattice MachXO, Gowin GW1N, Altera MAX 10', 'SRAM fabric, internal flash loads at boot', 'Single-chip, instant-on'],
      ['Antifuse (OTP)', 'Microchip RTAX (space)', 'Immune, one-time programmable', 'No bitstream to steal after programming'],
    ],
  },
  // ---------------- F12 ----------------
  'matrix-fpga-boards': {
    kind: 'matrix',
    title: 'FPGA learner boards',
    criteria: [
      { name: 'Open toolchain', weight: 3 },
      { name: 'Free vendor tool', weight: 2 },
      { name: 'Logic size', weight: 2 },
      { name: 'Transceivers', weight: 2 },
      { name: 'SoC (Arm/Linux)', weight: 2 },
      { name: 'Cost', weight: 3 },
      { name: 'Docs/community', weight: 3 },
    ],
    options: [
      { name: 'iCEBreaker (iCE40UP5K)', scores: [5, 3, 1, 1, 1, 5, 5], note: 'Fully open flow' },
      { name: 'Tang Nano / Primer (Gowin)', scores: [4, 4, 2, 1, 1, 5, 3], note: 'Very cheap; Apicula open flow' },
      { name: 'ULX3S (ECP5)', scores: [5, 3, 3, 1, 1, 3, 4] },
      { name: 'Arty A7 / Basys 3 (Artix-7)', scores: [2, 5, 3, 1, 1, 3, 5], note: 'Vivado BASIC' },
      { name: 'Zybo Z7 (Zynq-7000)', scores: [1, 5, 3, 1, 4, 3, 4] },
      { name: 'DE10-Nano (Cyclone V SoC)', scores: [1, 4, 4, 2, 4, 3, 4] },
      { name: 'Kria KV260 (Zynq US+)', scores: [1, 5, 5, 3, 5, 3, 4], note: 'Now covered by Vivado BASIC' },
      { name: 'Artix US+ AU7P Explorer', scores: [1, 5, 3, 4, 1, 2, 2], note: '4× 12.5G GTH (verified)' },
    ],
    note: 'Prices and availability not verified for Dec 2026.',
  },
  '3d-fpga-board': FPGA_BOARD,
  // ---------------- G ----------------
  'matrix-partition': {
    kind: 'matrix',
    title: 'System partitioning: MCU vs SBC vs FPGA vs hybrid',
    criteria: [
      { name: 'Hard real-time latency', weight: 4 },
      { name: 'Throughput', weight: 3 },
      { name: 'Power', weight: 3 },
      { name: 'BOM cost', weight: 2 },
      { name: 'Software ecosystem', weight: 3 },
      { name: 'Dev effort (inverse)', weight: 3 },
    ],
    options: [
      { name: 'MCU only', scores: [5, 1, 5, 5, 3, 4] },
      { name: 'SBC (Linux) only', scores: [2, 4, 2, 3, 5, 4] },
      { name: 'FPGA only', scores: [5, 5, 2, 2, 2, 1] },
      { name: 'SBC + MCU (UNO Q, AM67A R5F)', scores: [5, 4, 3, 3, 5, 3] },
      { name: 'SoC FPGA (Zynq/Agilex 5)', scores: [5, 5, 2, 2, 4, 2] },
    ],
  },
  'dnd-pipeline': {
    kind: 'rig',
    title: 'Camera pipeline builder',
    intro: 'Pick a sensor mode, link, processor and model. The checker chains the B9 lane budget, E3 memory bandwidth and E9 compute budget.',
    parts: [
      { id: 's1080', name: 'Sensor 1080p60 RAW10', group: 'Sensor', props: { bps: 1920 * 1080 * 60 * 10 * 1.2, px: 1920 * 1080 * 60 } },
      { id: 's4k', name: 'Sensor 4Kp30 RAW10', group: 'Sensor', props: { bps: 3840 * 2160 * 30 * 10 * 1.2, px: 3840 * 2160 * 30 } },
      { id: 'l2', name: 'MIPI 2 lanes × 1.5 Gb/s', group: 'Link', props: { link: 3e9 } },
      { id: 'l4', name: 'MIPI 4 lanes × 1.5 Gb/s', group: 'Link', props: { link: 6e9 } },
      { id: 'pi5', name: 'Pi 5 ISP + CPU (≈17 GB/s DRAM)', group: 'Processor', props: { bw: 17e9, ops: 0.1e12 } },
      { id: 'orin', name: 'Orin Nano Super (102 GB/s, ~33 dense TOPS)', group: 'Processor', props: { bw: 102e9, ops: 33e12 } },
      { id: 'fpga', name: 'Zynq US+ PL preprocessing + DPU', group: 'Processor', props: { bw: 19e9, ops: 1.2e12 } },
      { id: 'yolo', name: 'Detector ≈ 8.7 GOP/frame @ 640×640', group: 'Model', props: { gop: 8.7e9 } },
      { id: 'tiny', name: 'Tiny classifier ≈ 0.6 GOP/frame', group: 'Model', props: { gop: 0.6e9 } },
    ],
    initial: ['s1080', 'l2', 'pi5', 'yolo'],
    evaluate: (sel) => {
      const s = sel.find((p) => p.group === 'Sensor');
      const l = sel.find((p) => p.group === 'Link');
      const pr = sel.find((p) => p.group === 'Processor');
      const m = sel.find((p) => p.group === 'Model');
      const checks = [] as { ok: boolean; msg: string }[];
      const summary = [] as { label: string; value: string }[];
      if (!s || !l || !pr || !m) return { checks: [{ ok: false, msg: 'Pick one sensor, link, processor and model' }], summary };
      const fps = s.id === 's4k' ? 30 : 60;
      const linkOk = Number(s.props.bps) <= Number(l.props.link);
      checks.push({ ok: linkOk, msg: linkOk ? 'Link carries the sensor stream' : 'Sensor stream exceeds the MIPI link' });
      const dramNeed = Number(s.props.px) * 2 * 3; // write raw + ISP read/write YUV (≈3 passes × 2 B)
      const dramOk = dramNeed < 0.5 * Number(pr.props.bw);
      checks.push({ ok: dramOk, msg: dramOk ? 'DRAM traffic < 50 % of bandwidth' : 'ISP/DRAM traffic too high: crop, bin or use a smaller mode' });
      const fpsCompute = (Number(pr.props.ops) * 0.4) / Number(m.props.gop);
      const compOk = fpsCompute >= fps;
      checks.push({ ok: compOk, msg: compOk ? `Inference keeps up (${fpsCompute.toFixed(0)} fps ≥ ${fps})` : `Inference bottleneck: ${fpsCompute.toFixed(1)} fps < ${fps}` });
      summary.push({ label: 'Sensor stream', value: eng(Number(s.props.bps), 'b/s') }, { label: 'DRAM traffic (est.)', value: eng(dramNeed, 'B/s') }, { label: 'Inference fps (40 % util.)', value: fpsCompute.toFixed(1) });
      return { checks, summary };
    },
  },
  'sim-daq-chain': {
    kind: 'sim',
    title: 'Mixed-signal DAQ: where ENOB is lost',
    params: [
      { key: 'src', label: 'Sensor + AFE noise', min: 0.5, max: 200, step: 0.5, default: 20, unit: 'µV rms' },
      { key: 'ref', label: 'Reference noise', min: 0.5, max: 100, step: 0.5, default: 10, unit: 'µV rms' },
      { key: 'bits', label: 'ADC bits', min: 10, max: 24, step: 1, default: 16 },
      { key: 'fs', label: 'Full scale', min: 1, max: 5, step: 0.1, default: 3.3, unit: 'V' },
      { key: 'tj', label: 'Clock jitter', min: 1, max: 1000, step: 1, default: 200, unit: 'ps' },
      { key: 'fin', label: 'Signal frequency', min: 0.01, max: 100, step: 0.01, default: 1, unit: 'kHz' },
    ],
    compute: ({ src, ref, bits, fs, tj, fin }) => {
      const sig = fs / (2 * Math.SQRT2);
      const q = fs / Math.pow(2, bits) / Math.sqrt(12);
      const nj = sig * 2 * Math.PI * fin * 1e3 * tj * 1e-12;
      const terms = [
        { label: 'AFE', value: src * 1e-6 },
        { label: 'ref', value: ref * 1e-6 },
        { label: 'quant.', value: q },
        { label: 'jitter', value: nj },
      ];
      const tot = Math.sqrt(terms.reduce((s, t) => s + t.value * t.value, 0));
      const snr = 20 * Math.log10(sig / tot);
      return {
        bars: { bars: terms.map((t) => ({ label: t.label, value: (t.value * t.value) / (tot * tot) * 100 })), unit: '% of noise power' },
        readouts: [
          { label: 'Total noise', value: eng(tot, 'V') },
          { label: 'SNR', value: `${snr.toFixed(1)} dB` },
          { label: 'ENOB', value: `${((snr - 1.76) / 6.02).toFixed(2)} of ${bits}`, ok: (snr - 1.76) / 6.02 > bits - 2 },
          { label: 'Dominant term', value: terms.reduce((a, b) => (b.value > a.value ? b : a)).label },
        ],
      };
    },
  },
  'walk-link-bringup': {
    kind: 'walk',
    title: 'High-speed link bring-up fault tree',
    nodes: ['Refclk', 'PLL lock', 'Electrical idle / detect', 'CDR lock', 'Alignment', 'Training / L0', 'BER test'],
    steps: [
      { title: 'Refclk present and clean?', text: 'Measure frequency and phase noise; check HCSL/LVDS termination and SSC settings match on both sides. QPLL/CPLL lock indicator low ⇒ stop here.', active: 0 },
      { title: 'PLL lock', text: 'Lock requires the refclk within the PLL input range and the right divider settings from the wizard (line rate / refclk ratio).', active: 1 },
      { title: 'Receiver detect / electrical idle', text: 'Wrong polarity or missing AC-coupling caps break detect. Check lane swaps and polarity inversion settings.', active: 2 },
      { title: 'CDR lock', text: 'Signal too attenuated or too much ISI: enable DFE vs LPM appropriately, adjust TX FFE (pre/post-cursor).', active: 3 },
      { title: 'Word alignment / gearbox', text: 'Comma detection (8b/10b) or sync headers (64b/66b) must lock; elastic buffer over/underflow means clock correction is misconfigured.', active: 4 },
      { title: 'Training to L0', text: 'For PCIe: LTSSM reaches L0, possibly at Gen1. Check speed-change and EQ phases.', active: 5 },
      { title: 'BER and eye margin', text: 'Run PRBS31 with IBERT/eye scan: target BER ≤ 1e-12 with margin. Compare the bathtub with the TJ budget.', active: 6 },
    ],
  },
};
