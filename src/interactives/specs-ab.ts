import {
  bandwidthFromRise,
  cameraLinkBudget,
  canBitTiming,
  capImpedance,
  criticalLength,
  i2cPullup,
  I2C_MODES,
  i2sClocks,
  interfaceThroughput,
  jitterSnr,
  kneeFrequency,
  measuredRise,
  noiseMargins,
  pcieBandwidth,
  PCIE_GENS,
  rcCharge,
  rcRise3070,
  reflectionCoeff,
  selfResonance,
  spiMaxSclk,
  targetImpedance,
  uartBaud,
} from '../lib/formulas';
import { eng } from '../components/ui';
import type { RigPart, Spec } from './specs';

const FAMILIES = [
  { label: 'LVCMOS 3.3 V (VOH 2.4 / VOL 0.4 / VIH 2.0 / VIL 0.8)', value: 0 },
  { label: 'LVCMOS 1.8 V (0.75·VDD / 0.25·VDD out; 0.65/0.35·VDD in)', value: 1 },
  { label: '5 V TTL (VOH 2.4 / VOL 0.4 / VIH 2.0 / VIL 0.8)', value: 2 },
  { label: '5 V CMOS (VOH 4.4 / VOL 0.5 / VIH 3.5 / VIL 1.5)', value: 3 },
];
const FAM = [
  { voh: 2.4, vol: 0.4, vih: 2.0, vil: 0.8 },
  { voh: 1.35, vol: 0.45, vih: 1.17, vil: 0.63 },
  { voh: 2.4, vol: 0.4, vih: 2.0, vil: 0.8 },
  { voh: 4.4, vol: 0.5, vih: 3.5, vil: 1.5 },
];

export const specsAB: Record<string, Spec> = {
  // ---------------- A1 ----------------
  'calc-noise-margin': {
    kind: 'calc',
    title: 'Noise-margin checker',
    intro: 'Pick a driver family and a receiver family. Negative margins mean the receiver can misread a valid driver level. Typical datasheet values; always use the actual part limits.',
    inputs: [
      { key: 'drv', label: 'Driver', default: 0, options: FAMILIES },
      { key: 'rcv', label: 'Receiver', default: 3, options: FAMILIES },
    ],
    outputs: [
      { label: 'NM_H = VOH,min − VIH,min', unit: 'V', format: 'fixed', digits: 2, value: (v) => noiseMargins(FAM[v.drv].voh, FAM[v.drv].vol, FAM[v.rcv].vih, FAM[v.rcv].vil).nmh, check: (v) => { const m = noiseMargins(FAM[v.drv].voh, FAM[v.drv].vol, FAM[v.rcv].vih, FAM[v.rcv].vil).nmh; return { ok: m > 0, msg: m > 0 ? 'OK' : 'FAIL: needs a level shifter' }; } },
      { label: 'NM_L = VIL,max − VOL,max', unit: 'V', format: 'fixed', digits: 2, value: (v) => noiseMargins(FAM[v.drv].voh, FAM[v.drv].vol, FAM[v.rcv].vih, FAM[v.rcv].vil).nml, check: (v) => { const m = noiseMargins(FAM[v.drv].voh, FAM[v.drv].vol, FAM[v.rcv].vih, FAM[v.rcv].vil).nml; return { ok: m > 0, msg: m > 0 ? 'OK' : 'FAIL' }; } },
    ],
    note: 'Also check absolute-maximum ratings: a 5 V driver into a 3.3 V-only input (e.g. Raspberry Pi GPIO) forward-biases the clamp diode even when margins look fine.',
  },
  'sim-open-drain': {
    kind: 'sim',
    title: 'Open-drain edge: Rp and Cb',
    intro: 'The rising edge of an open-drain line is an RC charge through the pull-up. Compare the 30→70 % rise time with the I2C mode limits.',
    params: [
      { key: 'rp', label: 'Pull-up Rp', min: 0.5, max: 10, step: 0.1, default: 4.7, unit: 'kΩ', scale: 1e3 },
      { key: 'cb', label: 'Bus capacitance Cb', min: 10, max: 550, step: 5, default: 200, unit: 'pF', scale: 1e-12 },
      { key: 'vdd', label: 'VDD', min: 1.8, max: 5, step: 0.1, default: 3.3, unit: 'V' },
    ],
    compute: ({ rp, cb, vdd }) => {
      const tau = rp * cb;
      const tEnd = Math.max(6 * tau, 1.2e-6);
      const pts: [number, number][] = Array.from({ length: 120 }, (_, i) => {
        const t = (i / 119) * tEnd;
        return [t * 1e9, vdd * rcCharge(t, rp, cb)];
      });
      const tr = rcRise3070(rp, cb);
      return {
        series: [{ name: 'SDA/SCL', points: pts }],
        hlines: [
          { y: 0.7 * vdd, label: 'VIH = 0.7·VDD' },
          { y: 0.3 * vdd, label: 'VIL = 0.3·VDD', color: '#7c3aed' },
        ],
        xLabel: 'time (ns)',
        yLabel: 'V',
        readouts: [
          { label: 't_r (30→70 %)', value: eng(tr, 's') },
          { label: 'Sm ≤ 1000 ns', value: tr <= 1000e-9 ? 'pass' : 'fail', ok: tr <= 1000e-9 },
          { label: 'Fm ≤ 300 ns', value: tr <= 300e-9 ? 'pass' : 'fail', ok: tr <= 300e-9 },
          { label: 'Fm+ ≤ 120 ns', value: tr <= 120e-9 ? 'pass' : 'fail', ok: tr <= 120e-9 },
        ],
      };
    },
  },
  'matrix-translators': {
    kind: 'table',
    title: 'Level-translator classes vs bus type',
    columns: ['Translator class', 'Push-pull SPI/UART', 'Open-drain I2C', 'Notes'],
    rows: [
      ['Single N-MOSFET (NXP AN10441)', 'Slow edges (pull-up limited)', '**Best fit**', 'Bidirectional, cheap; rise time set by pull-ups on each side'],
      ['TXB01xx auto-direction (edge accelerator)', '**Good** up to tens of Mb/s', 'Poor: fails with strong pull-ups (< ~50 kΩ)', 'Weak 4 kΩ buffers fight external pull-ups'],
      ['TXS01xx (open-drain friendly)', 'OK, modest speed', '**Good**', 'Integrated 10 kΩ pull-ups and one-shots'],
      ['LVC/AXC with DIR pin', '**Best**: fast, defined direction', 'No (needs direction control)', 'Use for SPI, parallel buses, JTAG'],
    ],
    note: 'Check speed ratings and pull-up constraints in the specific TI/NXP datasheets (TI SCEA043, SCYB018).',
  },
  // ---------------- A2 ----------------
  'sim-reflection': {
    kind: 'sim',
    title: 'Reflection and termination lab',
    intro: 'Step response at the far end of a lossless line driven through a source resistance (bounce diagram). Series termination sets R_s ≈ Z0; parallel termination sets R_L ≈ Z0.',
    params: [
      { key: 'z0', label: 'Line impedance Z0', min: 30, max: 120, step: 1, default: 50, unit: 'Ω' },
      { key: 'rs', label: 'Source resistance R_s (driver + series R)', min: 5, max: 120, step: 1, default: 15, unit: 'Ω' },
      { key: 'rl', label: 'Load R_L (CMOS input ≈ 10 MΩ)', min: 20, max: 10000, step: 10, default: 10000, unit: 'Ω' },
      { key: 'td', label: 'One-way delay', min: 0.1, max: 3, step: 0.05, default: 1, unit: 'ns', scale: 1e-9 },
      { key: 'tr', label: 'Driver rise time', min: 0.1, max: 3, step: 0.05, default: 0.3, unit: 'ns', scale: 1e-9 },
    ],
    compute: ({ z0, rs, rl, td, tr }) => {
      const gs = reflectionCoeff(rs, z0),
        gl = reflectionCoeff(rl, z0);
      const vin = z0 / (z0 + rs);
      const tEnd = 12 * td + 3 * tr;
      const ramp = (t: number) => (t <= 0 ? 0 : t >= tr ? 1 : t / tr);
      const pts: [number, number][] = Array.from({ length: 300 }, (_, i) => {
        const t = (i / 299) * tEnd;
        let v = 0;
        // far-end voltage: arrivals at (2k+1)·td with amplitude vin·(1+gl)·(gl·gs)^k
        for (let k = 0; k < 40; k++) v += vin * (1 + gl) * Math.pow(gl * gs, k) * ramp(t - (2 * k + 1) * td);
        return [t * 1e9, v];
      });
      const final = rl / (rl + rs);
      return {
        series: [{ name: 'far-end V (normalized)', points: pts }],
        hlines: [{ y: final, label: 'DC level' }],
        xLabel: 'time (ns)',
        yLabel: 'V / V_step',
        readouts: [
          { label: 'Γ_source', value: gs.toFixed(3) },
          { label: 'Γ_load', value: gl.toFixed(3) },
          { label: 'First overshoot', value: `${((vin * (1 + gl) / final - 1) * 100).toFixed(0)} %`, ok: Math.abs(vin * (1 + gl) / final - 1) < 0.1 },
          { label: 'Line? (td > tr/6)', value: td > tr / 6 ? 'yes: terminate' : 'lumped', ok: !(td > tr / 6) || Math.abs(gs) < 0.15 || Math.abs(gl) < 0.15 },
        ],
      };
    },
  },
  'calc-decoupling': {
    kind: 'calc',
    title: 'Decoupling: target impedance and capacitor SRF',
    inputs: [
      { key: 'vdd', label: 'Rail voltage', unit: 'V', default: 1.0 },
      { key: 'ripple', label: 'Allowed ripple', unit: '%', default: 3, scale: 0.01 },
      { key: 'di', label: 'Transient current step ΔI', unit: 'A', default: 2 },
      { key: 'c', label: 'Capacitor C', unit: 'nF', default: 100, scale: 1e-9 },
      { key: 'esl', label: 'Mounted ESL (cap + vias)', unit: 'nH', default: 0.8, scale: 1e-9 },
      { key: 'esr', label: 'ESR', unit: 'mΩ', default: 20, scale: 1e-3 },
    ],
    outputs: [
      { label: 'Z_target = V·ripple/ΔI', unit: 'Ω', value: (v) => targetImpedance(v.vdd, v.ripple, v.di) },
      { label: 'Self-resonant frequency', unit: 'Hz', value: (v) => selfResonance(v.esl, v.c) },
      { label: '|Z| at 100 MHz', unit: 'Ω', value: (v) => capImpedance(100e6, v.c, v.esr, v.esl), check: (v) => { const ok = capImpedance(100e6, v.c, v.esr, v.esl) < targetImpedance(v.vdd, v.ripple, v.di); return { ok, msg: ok ? 'below target' : 'above target: add parallel caps / reduce ESL' }; } },
      { label: 'Caps in parallel needed at SRF (≈ESR-limited)', format: 'raw', value: (v) => Math.ceil(v.esr / targetImpedance(v.vdd, v.ripple, v.di)) },
    ],
    note: 'Above SRF the capacitor is an inductor: mounting inductance (via length, pad layout) dominates, not capacitance.',
  },
  'walk-esd': {
    kind: 'walk',
    title: 'ESD current path: connector to die',
    nodes: ['Connector pin', 'TVS diode', 'Series R / ferrite', 'PCB trace', 'IC pad clamp', 'Core'],
    steps: [
      { title: 'IEC 61000-4-2 discharge', text: 'A system-level strike (up to ±8 kV contact / ±15 kV air at level 4) injects a ~1 ns rise, tens-of-amps current pulse into the connector pin.', active: 0 },
      { title: 'TVS clamps first', text: 'A low-capacitance TVS placed **at the connector** diverts most current to chassis/ground. Its clamping voltage and the return-path inductance set the residual voltage ($V = L\\,di/dt$ adds volts per nH).', active: 1 },
      { title: 'Series impedance splits the current', text: 'A small series resistor or ferrite between TVS and IC raises the impedance of the path into the chip, so the TVS carries the energy.', active: 2 },
      { title: 'Trace inductance helps', text: 'Some trace length between TVS and IC is useful: the IC clamp sees a delayed, smaller residual pulse.', active: 3 },
      { title: 'On-chip clamp is rated for HBM/CDM only', text: 'Chip HBM (e.g. 2 kV) and CDM ratings cover handling in a factory, not a user touching a connector. Never rely on them for system-level robustness.', active: 4 },
      { title: 'Core survives', text: 'With TVS + layout done right, the core rail sees a small disturbance. Verify with an ESD gun test per IEC 61000-4-2.', active: 5 },
    ],
  },
  // ---------------- A3 ----------------
  'calc-scope-rise': {
    kind: 'calc',
    title: 'Measured rise time through scope and probe',
    inputs: [
      { key: 'sig', label: 'Signal rise time', unit: 'ns', default: 1, scale: 1e-9 },
      { key: 'bw', label: 'Scope bandwidth', unit: 'MHz', default: 350, scale: 1e6 },
      { key: 'pbw', label: 'Probe bandwidth', unit: 'MHz', default: 500, scale: 1e6 },
    ],
    outputs: [
      { label: 'Scope rise time ≈ 0.35/BW', unit: 's', value: (v) => 0.35 / v.bw },
      { label: 'Probe rise time ≈ 0.35/BW', unit: 's', value: (v) => 0.35 / v.pbw },
      { label: 'Displayed rise time (RSS)', unit: 's', value: (v) => measuredRise(v.sig, 0.35 / v.bw, 0.35 / v.pbw) },
      { label: 'Error vs true edge', format: 'pct', digits: 1, value: (v) => (measuredRise(v.sig, 0.35 / v.bw, 0.35 / v.pbw) / v.sig - 1) * 100, check: (v) => { const e = measuredRise(v.sig, 0.35 / v.bw, 0.35 / v.pbw) / v.sig - 1; return { ok: e < 0.05, msg: e < 0.05 ? '<5 %' : 'need more bandwidth' }; } },
      { label: 'Signal bandwidth ≈ 0.35/t_r', unit: 'Hz', value: (v) => bandwidthFromRise(v.sig) },
      { label: 'Knee frequency ≈ 0.5/t_r', unit: 'Hz', value: (v) => kneeFrequency(v.sig) },
    ],
    note: '0.35/BW assumes a Gaussian-like response; many modern scopes are flatter (≈0.4–0.45/BW).',
  },
  'walk-la-replay': {
    kind: 'walk',
    title: 'Logic-analyser replay: decoding an I2C write',
    intro: 'A captured transaction stepped through the way a protocol decoder (sigrok/PulseView or Saleae Logic 2) interprets it.',
    steps: [
      { title: 'Raw capture', text: 'Two channels sampled at ≥4× the bit rate (here 400 kHz Fm → sample at ≥ 2 MS/s; 10× is comfortable). The decoder first finds START: SDA falls while SCL is high.', wave: [{ name: 'SCL', wave: '1.0101010101010101010101.' }, { name: 'SDA', wave: '10.1.0.1.0.0.0.1.0.1.0.1' }], highlight: [0, 2] },
      { title: 'Address byte', text: '7 address bits + R/W are sampled on each SCL rising edge, MSB first. Here 0x76 (BME280) with W = 0.', wave: [{ name: 'SCL', wave: '1.0101010101010101010101.' }, { name: 'SDA', wave: '10.1.0.1.0.0.0.1.0.1.0.1' }, { name: 'decode', wave: 'x.=...............x.....', data: ['ADDR 0x76 W'] }], highlight: [2, 18] },
      { title: 'ACK', text: 'The target pulls SDA low during the 9th clock. A NACK (SDA high) here means no device at that address, a busy device, or a wiring/pull-up fault.', wave: [{ name: 'SCL', wave: '1.0101010101010101010101.' }, { name: 'SDA', wave: '10.1.0.1.0.0.0.1.0.1.0.1' }, { name: 'decode', wave: 'x.=...............=.x...', data: ['ADDR 0x76 W', 'ACK'] }], highlight: [18, 20] },
      { title: 'Compare with the ideal diagram', text: 'Overlay the decoded frame with the ideal timing (WaveDrom) to spot slow rise times, glitches, or clock stretching. Analog view on a scope confirms edge quality the logic analyser cannot show.' },
    ],
  },
  'matrix-la-tools': {
    kind: 'table',
    title: 'Logic-analyser software',
    columns: ['Tool', 'Licence', 'Hardware', 'Extending decoders', 'Notes'],
    rows: [
      ['sigrok / PulseView', 'GPLv3', 'Many (fx2lafw clones, DSLogic, scopes)', 'Python protocol decoders, stackable', 'Huge decoder library; keep GPL code out of proprietary apps'],
      ['Saleae Logic 2', 'Proprietary (free software, paid hardware)', 'Saleae Logic 8/Pro 8/Pro 16', 'High-Level Analyzer (Python) extensions', 'Analog + digital on Pro units; very polished UX'],
    ],
    note: 'Saleae hardware line-up for 2026 was not verified.',
  },
  // ---------------- B1 ----------------
  'calc-uart': {
    kind: 'calc',
    title: 'UART baud-rate error',
    inputs: [
      { key: 'f', label: 'Peripheral clock', unit: 'MHz', default: 16, scale: 1e6 },
      { key: 'baud', label: 'Target baud', default: 115200, options: [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1000000].map((b) => ({ label: String(b), value: b })) },
      { key: 'os', label: 'Oversampling', default: 16, options: [{ label: '×16 (normal)', value: 16 }, { label: '×8 (AVR U2X / STM32 OVER8)', value: 8 }] },
    ],
    outputs: [
      { label: 'Divisor N = round(f/(OS·baud))', format: 'raw', value: (v) => uartBaud(v.f, v.baud, v.os).divisor },
      { label: 'Actual baud', format: 'fixed', digits: 1, value: (v) => uartBaud(v.f, v.baud, v.os).actual },
      { label: 'Error', format: 'pct', digits: 2, value: (v) => uartBaud(v.f, v.baud, v.os).errorPct, check: (v) => { const e = Math.abs(uartBaud(v.f, v.baud, v.os).errorPct); return { ok: e <= 2, msg: e <= 1 ? 'excellent' : e <= 2 ? 'marginal (budget both ends)' : 'too high' }; } },
    ],
    note: 'Integer-divisor model (AVR, 16550). STM32/ESP32 USARTs have fractional dividers and do much better. Try 14.7456 MHz: it divides evenly into all standard rates.',
  },
  'sim-uart-drift': {
    kind: 'sim',
    title: 'Sample-point drift across a frame',
    intro: 'The receiver resynchronizes on the start-bit edge, then samples mid-bit using its own clock. Mismatch accumulates bit by bit until the stop bit.',
    params: [
      { key: 'err', label: 'Total clock mismatch (TX vs RX)', min: -8, max: 8, step: 0.1, default: 3.5, unit: '%' },
      { key: 'bits', label: 'Bits after start (data+parity+stop)', min: 9, max: 11, step: 1, default: 9 },
    ],
    compute: ({ err, bits }) => {
      const pts: [number, number][] = [];
      for (let b = 0; b <= bits; b++) pts.push([b, (b + 0.5) * (err / 100) * 100]);
      const last = (bits + 0.5) * err;
      return {
        series: [{ name: 'sample offset (% of bit)', points: pts }],
        hlines: [
          { y: 50, label: 'bit edge (+50 %)' },
          { y: -50, label: 'bit edge (−50 %)' },
        ],
        xLabel: 'bit index after start',
        yLabel: 'offset from bit centre (% bit)',
        yMin: -60,
        yMax: 60,
        readouts: [
          { label: 'Offset at stop bit', value: `${last.toFixed(1)} %`, ok: Math.abs(last) < 40 },
          { label: 'Max mismatch (ideal, 10 bits)', value: '≈ ±4.7 %' },
          { label: 'Practical per-side budget', value: '≈ ±2 %' },
        ],
      };
    },
    note: 'Ideal limit ignores edge-detection granularity (1/16 bit) and noise, hence the conservative ±2 % per side rule.',
  },
  'dnd-rs485': rs485Builder(),
  // ---------------- B2 ----------------
  'walk-i2c': {
    kind: 'walk',
    title: 'I2C transaction animator: register read',
    intro: 'Reading register 0xD0 (chip-ID) from a BME280 at 0x76: write the register pointer, repeated START, then read one byte.',
    steps: [
      { title: 'START', text: 'Controller pulls SDA low while SCL is high. This is the only time SDA changes with SCL high, apart from STOP and repeated START.', wave: [{ name: 'SCL', wave: '1.0.' }, { name: 'SDA', wave: '10..' }], highlight: [0, 2] },
      { title: 'Address + W', text: '0x76 << 1 | 0 = 0xEC is shifted out MSB-first; data changes while SCL is low and is sampled on SCL rising.', wave: [{ name: 'SCL', wave: '1.010101010101010101.' }, { name: 'SDA', wave: '10=...............x.', data: ['0x76 + W'] }], highlight: [2, 18] },
      { title: 'ACK from target', text: 'Controller releases SDA; the target drives it low on the 9th clock. No ACK ⇒ NACK ⇒ controller sends STOP and reports an error.', wave: [{ name: 'SCL', wave: '1.010101010101010101.' }, { name: 'SDA', wave: '10=...............0.', data: ['0x76 + W'] }], highlight: [18, 20] },
      { title: 'Register pointer 0xD0 + ACK', text: 'The first data byte of a write selects the register. Many devices auto-increment the pointer for burst reads.', wave: [{ name: 'SCL', wave: '0101010101010101010' }, { name: 'SDA', wave: '=...............0..', data: ['0xD0'] }] },
      { title: 'Repeated START', text: 'Instead of STOP + START, the controller issues Sr to keep bus ownership (important on multi-controller buses) and switch direction.', wave: [{ name: 'SCL', wave: '01..0' }, { name: 'SDA', wave: '01.0.' }], highlight: [1, 4] },
      { title: 'Address + R, ACK', text: '0xED. Now the target owns SDA for the data phase. It may hold SCL low (clock stretching) while it prepares data.', wave: [{ name: 'SCL', wave: '0101010101010101010.' }, { name: 'SDA', wave: '=...............0...', data: ['0x76 + R'] }] },
      { title: 'Data byte from target, NACK from controller', text: 'Target returns 0x60 (BME280 ID). The controller NACKs the last byte to tell the target to release SDA, so it can generate STOP.', wave: [{ name: 'SCL', wave: '0101010101010101010.' }, { name: 'SDA', wave: '=...............1...', data: ['0x60 (from target)'] }] },
      { title: 'STOP', text: 'SDA rises while SCL is high. Bus is free. If a reset interrupts a transaction, a target can be left holding SDA low: clock SCL up to 9 times until SDA releases, then send STOP.', wave: [{ name: 'SCL', wave: '01..' }, { name: 'SDA', wave: '0.1.' }], highlight: [1, 3] },
    ],
  },
  'sim-i2c-pullup': {
    kind: 'calc',
    title: 'I2C pull-up designer',
    intro: 'Rp must be large enough that the weakest driver can pull below VOL, and small enough that Cb charges within the mode rise-time limit.',
    inputs: [
      { key: 'vdd', label: 'VDD', unit: 'V', default: 3.3 },
      { key: 'iol', label: 'Driver sink current I_OL', unit: 'mA', default: 3, scale: 1e-3 },
      { key: 'cb', label: 'Bus capacitance C_b', unit: 'pF', default: 200, scale: 1e-12 },
      { key: 'mode', label: 'Mode', default: 1, options: [{ label: 'Standard 100 kHz (t_r ≤ 1000 ns)', value: 0 }, { label: 'Fast 400 kHz (t_r ≤ 300 ns)', value: 1 }, { label: 'Fast-mode Plus 1 MHz (t_r ≤ 120 ns, I_OL 20 mA)', value: 2 }] },
    ],
    outputs: [
      { label: 'Rp,min = (VDD − 0.4 V)/I_OL', unit: 'Ω', value: (v) => i2cPullup(v.vdd, 0.4, v.iol, 1, 1).rpMin },
      { label: 'Rp,max = t_r/(0.8473·C_b)', unit: 'Ω', value: (v) => i2cPullup(v.vdd, 0.4, v.iol, Object.values(I2C_MODES)[v.mode].trMax, v.cb).rpMax },
      { label: 'Feasible?', value: (v) => { const r = i2cPullup(v.vdd, 0.4, v.iol, Object.values(I2C_MODES)[v.mode].trMax, v.cb); return r.rpMin <= r.rpMax ? `yes: pick ${eng(Math.sqrt(r.rpMin * r.rpMax), 'Ω', 2)} (geometric mean)` : 'NO: reduce C_b, use a bus buffer, or a stronger driver'; } },
      { label: 'C_b within spec?', value: (v) => (v.cb <= Object.values(I2C_MODES)[v.mode].cbMax ? 'yes' : 'no: exceeds mode C_b limit'), check: (v) => ({ ok: v.cb <= Object.values(I2C_MODES)[v.mode].cbMax, msg: v.cb <= Object.values(I2C_MODES)[v.mode].cbMax ? 'OK' : 'over' }) },
    ],
    note: 'Worked example (UM10204 / TI SLVA689): 3.3 V, 3 mA, Fm, 200 pF → Rp,min ≈ 967 Ω, Rp,max ≈ 1.77 kΩ.',
  },
  'dnd-i2c-address': i2cAddressBuilder(),
  // ---------------- B3 ----------------
  'sim-spi-modes': { kind: 'custom', title: 'SPI mode explorer (CPOL/CPHA)', component: 'SpiModes' },
  'calc-spi-sclk': {
    kind: 'calc',
    title: 'SPI SCLK limit from MISO round trip',
    intro: 'The target launches MISO on one SCLK edge and the host samples it half a period later, so the round trip must fit in T/2.',
    inputs: [
      { key: 'len', label: 'Trace/cable length (one way)', unit: 'cm', default: 30, scale: 0.01 },
      { key: 'vp', label: 'Propagation delay', unit: 'ps/cm', default: 70, scale: 1e-12 / 0.01 },
      { key: 'buf', label: 'Buffer/isolator delay (round trip)', unit: 'ns', default: 0, scale: 1e-9 },
      { key: 'tco', label: 'Target clock-to-output t_co', unit: 'ns', default: 8, scale: 1e-9 },
      { key: 'tsu', label: 'Host input setup t_su', unit: 'ns', default: 3, scale: 1e-9 },
    ],
    outputs: [
      { label: 'Round-trip propagation', unit: 's', value: (v) => 2 * v.len * v.vp + v.buf },
      { label: 'Max SCLK', unit: 'Hz', value: (v) => spiMaxSclk(2 * v.len * v.vp + v.buf, v.tco, v.tsu) },
    ],
    note: '~70 ps/cm ≈ 180 ps/in for FR-4 stripline. Digital isolators add 10–30 ns each way and are a classic hidden limit. Some MCUs offer a delayed-sample option to recover margin.',
  },
  // ---------------- B4 ----------------
  'walk-can-arb': {
    kind: 'walk',
    title: 'CAN arbitration race (11-bit IDs)',
    intro: 'Three nodes start transmitting simultaneously. Dominant (0) overwrites recessive (1) on the wired-AND bus; a node that sends 1 but reads 0 stops transmitting, without destroying the frame.',
    steps: [
      { title: 'SOF', text: 'All three nodes send the dominant start-of-frame bit and synchronize. IDs: A = 0x65A, B = 0x659, C = 0x6C0.', wave: [{ name: 'A 0x65A', wave: '0' }, { name: 'B 0x659', wave: '0' }, { name: 'C 0x6C0', wave: '0' }, { name: 'bus', wave: '0' }] },
      { title: 'ID10..ID7 identical so far: 1100', text: 'All send 1,1,0,0. Bus equals what each node sent, so all continue.', wave: [{ name: 'A 0x65A', wave: '01.0.' }, { name: 'B 0x659', wave: '01.0.' }, { name: 'C 0x6C0', wave: '01.0.' }, { name: 'bus', wave: '01.0.' }], highlight: [1, 5] },
      { title: 'ID6: C sends 1, bus is 0 → C loses', text: '0x6C0 has bit 6 = 1, the others have 0. C reads dominant while sending recessive and drops to receiver mode. It will retry automatically after the frame.', wave: [{ name: 'A 0x65A', wave: '01.0.0' }, { name: 'B 0x659', wave: '01.0.0' }, { name: 'C 0x6C0', wave: '01.0.1' }, { name: 'bus', wave: '01.0.0' }], highlight: [5, 6] },
      { title: 'ID5..ID2: A and B still tied', text: 'Both send 1,1,0,1 (0x65x). Bits keep matching.', wave: [{ name: 'A 0x65A', wave: '01.0.01.01' }, { name: 'B 0x659', wave: '01.0.01.01' }, { name: 'bus', wave: '01.0.01.01' }], highlight: [6, 10] },
      { title: 'ID1: A sends 1, B sends 0 → B wins', text: '0x65A ends …10, 0x659 ends …01. At ID1 A sends recessive, sees dominant, and backs off. Lowest numeric ID = highest priority. B transmits its frame uninterrupted.', wave: [{ name: 'A 0x65A', wave: '01.0.01.011' }, { name: 'B 0x659', wave: '01.0.01.010' }, { name: 'bus', wave: '01.0.01.010' }], highlight: [10, 11] },
      { title: 'Why it works physically', text: 'Arbitration needs every node to see the bit within one bit time including the round-trip delay, which caps bit-rate × bus length (≈ 1 Mbit/s at ~40 m for classic CAN). CAN FD switches to a faster bit rate only after arbitration.' },
    ],
  },
  'calc-can-timing': {
    kind: 'calc',
    title: 'CAN bit-timing solver',
    inputs: [
      { key: 'f', label: 'CAN clock', unit: 'MHz', default: 40, scale: 1e6 },
      { key: 'brp', label: 'Prescaler BRP', default: 1, step: 1 },
      { key: 'prop', label: 'PROP_SEG (tq)', default: 69, step: 1 },
      { key: 'ps1', label: 'PHASE_SEG1 (tq)', default: 0, step: 1 },
      { key: 'ps2', label: 'PHASE_SEG2 (tq)', default: 10, step: 1 },
    ],
    outputs: [
      { label: 'Time quantum t_q', unit: 's', value: (v) => canBitTiming(v.f, v.brp, v.prop, v.ps1, v.ps2).tq },
      { label: 'Bit length (tq)', format: 'raw', value: (v) => canBitTiming(v.f, v.brp, v.prop, v.ps1, v.ps2).ntq },
      { label: 'Bit rate', unit: 'bit/s', value: (v) => canBitTiming(v.f, v.brp, v.prop, v.ps1, v.ps2).bitrate },
      { label: 'Sample point', format: 'pct', digits: 1, value: (v) => canBitTiming(v.f, v.brp, v.prop, v.ps1, v.ps2).samplePoint * 100, check: (v) => { const sp = canBitTiming(v.f, v.brp, v.prop, v.ps1, v.ps2).samplePoint; return { ok: sp >= 0.75 && sp <= 0.9, msg: sp >= 0.75 && sp <= 0.9 ? 'typical 75–90 %' : 'unusual' }; } },
    ],
    note: 'Worked example: 40 MHz, BRP 1, 1+69+0+10 = 80 tq → 500 kbit/s, SP 87.5 % (CiA recommendation for classic CAN). Many controllers merge PROP+PS1 into one TSEG1 field.',
  },
  'dnd-can-bus': {
    kind: 'rig',
    title: 'CAN bus builder: termination check',
    intro: 'A CAN bus needs exactly two 120 Ω terminators at the physical ends (60 Ω seen between CANH and CANL). Add nodes and terminators.',
    parts: [
      { id: 'node', name: 'ECU node (transceiver)', group: 'Nodes', props: { term: 0 } },
      { id: 'nodeT', name: 'Node with on-board 120 Ω jumper set', group: 'Nodes', props: { term: 120 } },
      { id: 't120', name: '120 Ω terminator', group: 'Termination', props: { term: 120 } },
      { id: 'split', name: 'Split termination 2×60 Ω + 4.7 nF', group: 'Termination', props: { term: 120 } },
      { id: 'stub', name: 'Long stub (> 0.3 m at 1 Mbit/s)', group: 'Wiring', props: { stub: 1 } },
    ],
    initial: ['t120', 'node', 'node', 'node'],
    evaluate: (sel) => {
      const terms = sel.filter((p) => Number(p.props.term) > 0);
      const nodes = sel.filter((p) => p.id.startsWith('node')).length;
      const rEq = terms.length ? 1 / terms.reduce((s, p) => s + 1 / Number(p.props.term), 0) : Infinity;
      return {
        checks: [
          { ok: terms.length === 2, msg: terms.length === 2 ? 'Exactly two terminations' : `${terms.length} termination(s): need exactly 2, at both ends` },
          { ok: nodes >= 2, msg: nodes >= 2 ? `${nodes} nodes` : 'Need at least two nodes to communicate' },
          { ok: !sel.some((p) => p.props.stub), msg: sel.some((p) => p.props.stub) ? 'Long stubs cause reflections at high bit rates' : 'No long stubs' },
        ],
        summary: [{ label: 'CANH–CANL resistance (powered off)', value: isFinite(rEq) ? `${rEq.toFixed(0)} Ω` : 'open' }],
      };
    },
  },
  // ---------------- B5 ----------------
  'calc-i2s': {
    kind: 'calc',
    title: 'Audio clock-tree calculator',
    inputs: [
      { key: 'fs', label: 'Sample rate', default: 48000, options: [8000, 16000, 44100, 48000, 96000, 192000].map((v) => ({ label: `${v} Hz`, value: v })) },
      { key: 'bits', label: 'Slot width (bits)', default: 32, options: [16, 24, 32].map((v) => ({ label: String(v), value: v })) },
      { key: 'ch', label: 'Channels/slots', default: 2, options: [1, 2, 4, 8, 16].map((v) => ({ label: String(v), value: v })) },
      { key: 'ratio', label: 'MCLK ratio', default: 256, options: [128, 256, 384, 512].map((v) => ({ label: `${v}·fs`, value: v })) },
      { key: 'fin', label: 'Signal frequency for jitter check', unit: 'kHz', default: 20, scale: 1e3 },
      { key: 'res', label: 'Target resolution (SNR = 6.02N+1.76)', unit: 'bit', default: 24 },
    ],
    outputs: [
      { label: 'BCLK = fs × bits × channels', unit: 'Hz', value: (v) => i2sClocks(v.fs, v.bits, v.ch, v.ratio).bclk },
      { label: 'MCLK', unit: 'Hz', value: (v) => i2sClocks(v.fs, v.bits, v.ch, v.ratio).mclk },
      { label: 'MCLK/BCLK integer?', value: (v) => { const c = i2sClocks(v.fs, v.bits, v.ch, v.ratio); return Number.isInteger(c.mclk / c.bclk) ? `yes (${c.mclk / c.bclk})` : 'no: choose another ratio'; } },
      { label: 'Max clock jitter for target SNR', unit: 's', value: (v) => Math.pow(10, -(6.02 * v.res + 1.76) / 20) / (2 * Math.PI * v.fin) },
      { label: 'SNR with 100 ps jitter', unit: 'dB', format: 'fixed', digits: 1, value: (v) => jitterSnr(v.fin, 100e-12) },
    ],
    note: '24-bit / 20 kHz needs ≈ 6 ps rms jitter on the sampling clock — far beyond a typical MCU PLL. Real converters rely on a clean MCLK and on-chip PLLs.',
  },
  'walk-onewire': {
    kind: 'walk',
    title: '1-Wire reset, presence and ROM search',
    steps: [
      { title: 'Reset pulse', text: 'Host pulls the line low for ≥ 480 µs (standard speed), then releases; the pull-up returns it high.', wave: [{ name: 'DQ', wave: '1.0....1.' }], highlight: [2, 7] },
      { title: 'Presence pulse', text: 'Each device waits 15–60 µs, then pulls low for 60–240 µs. Any low in this window ⇒ at least one device is present.', wave: [{ name: 'DQ', wave: '1.0....1.0..1' }], highlight: [9, 12] },
      { title: 'Write/read time slots', text: 'Each bit is a ~60 µs slot started by a host low pulse. Write-1: release quickly; write-0: hold low. Read: release and sample within ~15 µs while the device holds low for 0.', wave: [{ name: 'DQ', wave: '10.1..0....1..0.1...' }] },
      { title: 'Search ROM (0xF0): one bit at a time', text: 'For each of the 64 ROM bits, all devices send the bit and its complement (wired-AND). 01/10 = all agree; 00 = conflict (devices differ here); 11 = no devices. The host picks a branch and writes it; devices that disagree drop out.' },
      { title: 'Binary tree walk', text: 'The host remembers the last discrepancy position and repeats the search, taking the other branch, until every 64-bit ROM ID (family code + 48-bit serial + CRC8) is enumerated. Cost: 64 × 3 slots per device found.' },
    ],
  },
  // ---------------- B6 ----------------
  'walk-usbpd': {
    kind: 'walk',
    title: 'USB-C attach and Power Delivery contract',
    nodes: ['Attach (CC)', 'Default 5 V', 'Source_Capabilities', 'Request', 'Accept', 'PS_RDY'],
    steps: [
      { title: 'CC detection', text: 'Source presents Rp pull-ups on CC1/CC2; sink presents Rd = 5.1 kΩ to ground. The source sees a voltage on one CC (orientation) and only then enables VBUS. No Rd ⇒ no VBUS: the classic missing-resistor bug on DIY Type-C boards.', active: 0 },
      { title: 'Rp advertises current', text: 'The Rp value tells the sink "Default USB", 1.5 A or 3.0 A at 5 V before any PD messaging (Type-C Current).', active: 1 },
      { title: 'Source_Capabilities', text: 'A PD source sends its PDOs over BMC-coded CC: e.g. 5 V 3 A, 9 V 3 A, 15 V 3 A, 20 V 5 A (5 A needs an e-marked cable). Raspberry Pi 5 asks for 5.1 V 5 A, which generic chargers do not offer.', active: 2 },
      { title: 'Request', text: 'Sink requests one PDO (object position + operating current). A Pi 5 on a 3 A supply falls back and limits USB peripheral current (configurable).', active: 3 },
      { title: 'Accept', text: 'Source acknowledges and transitions the supply.', active: 4 },
      { title: 'PS_RDY', text: 'Source signals the new voltage is stable; sink may draw the contracted power. SPR goes to 100 W (20 V × 5 A); EPR extends to 240 W at 48 V. Verify message names and timing against the USB PD spec.', active: 5 },
    ],
  },
  'calc-pd-budget': {
    kind: 'calc',
    title: 'USB-PD power budget',
    inputs: [
      { key: 'v', label: 'Contract voltage', unit: 'V', default: 5.1 },
      { key: 'i', label: 'Contract current', unit: 'A', default: 5 },
      { key: 'load', label: 'Board load', unit: 'W', default: 12 },
      { key: 'usb', label: 'USB peripherals', unit: 'W', default: 6 },
      { key: 'hat', label: 'HAT / NVMe', unit: 'W', default: 4 },
    ],
    outputs: [
      { label: 'Available power', unit: 'W', format: 'fixed', digits: 1, value: (v) => v.v * v.i },
      { label: 'Total demand', unit: 'W', format: 'fixed', digits: 1, value: (v) => v.load + v.usb + v.hat },
      { label: 'Headroom', unit: 'W', format: 'fixed', digits: 1, value: (v) => v.v * v.i - (v.load + v.usb + v.hat), check: (v) => { const h = v.v * v.i - (v.load + v.usb + v.hat); return { ok: h > 0.15 * v.v * v.i, msg: h > 0.15 * v.v * v.i ? '≥15 % margin' : 'insufficient margin' }; } },
    ],
  },
  'matrix-usb': {
    kind: 'table',
    title: 'USB generations and encodings',
    columns: ['Mode', 'Signalling rate', 'Encoding', 'Notes'],
    rows: [
      ['USB 2.0 Low/Full Speed', '1.5 / 12 Mbit/s', 'NRZI + bit stuffing', 'Voltage-mode, D+/D− single-ended states'],
      ['USB 2.0 High Speed', '480 Mbit/s', 'NRZI + bit stuffing', 'Current-mode (17.78 mA into 45 Ω), chirp handshake'],
      ['USB 3.2 Gen 1', '5 Gbit/s', '8b/10b', 'Separate SuperSpeed pairs'],
      ['USB 3.2 Gen 2', '10 Gbit/s', '128b/132b', ''],
      ['USB 3.2 Gen 2×2', '20 Gbit/s', '128b/132b ×2 lanes', 'Type-C only'],
      ['USB4 v1', '20 / 40 Gbit/s', '64b/66b (+RS-FEC at Gen 3)', 'Tunnels PCIe/DP'],
      ['USB4 v2', '80 Gbit/s (120 asymmetric)', 'PAM3', 'Announced Oct 2022'],
    ],
    note: 'Verify encodings against the USB-IF specifications before publishing.',
  },
  // ---------------- B7 ----------------
  'walk-rgmii': {
    kind: 'walk',
    title: 'RGMII bring-up: the 2 ns delay',
    intro: 'RGMII sends 4 data bits on both edges of a 125 MHz clock, edge-aligned at the source. The receiver needs the clock shifted ~1.5–2 ns (≈ 90°) to sample mid-eye.',
    steps: [
      { title: 'Edge-aligned at the source', text: 'TXC and TXD change together. Sampling here would land on transitions.', wave: [{ name: 'TXC', wave: '01010101' }, { name: 'TXD', wave: '========', data: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }] },
      { title: 'Option 1: PCB delay', text: 'Lengthen the clock trace by ~2 ns (≈ 28–30 cm on FR-4). Rarely done today.' },
      { title: 'Option 2: MAC internal delay', text: 'Many MACs (e.g. on RK3588, i.MX) can add TX/RX clock delay. In Linux DT: `phy-mode = "rgmii-id"` tells the **PHY** to add both delays; `"rgmii-txid"` / `"rgmii-rxid"` only one; `"rgmii"` means the delay is already on the PCB or in the MAC.' },
      { title: 'Option 3: PHY internal delay', text: 'Most gigabit PHYs (e.g. TI DP83867, Realtek RTL8211F) have strap- or MDIO-configurable RX/TX delays.' },
      { title: 'The classic bug: delay added twice (or never)', text: 'MAC adds 2 ns **and** PHY adds 2 ns ⇒ ~4 ns ≈ half a 8 ns period ⇒ sampling on the edges again. Symptom: link up, autoneg fine, but CRC errors or no traffic at 1000 Mb/s while 100 Mb/s works.' },
    ],
  },
  'matrix-eth-mii': {
    kind: 'table',
    title: 'MAC–PHY interfaces',
    columns: ['Interface', 'Width × clock', 'Pins (data path)', 'Notes'],
    rows: [
      ['MII', '4 bit × 25 MHz (100 Mb/s)', '16', 'Separate TX/RX clocks from PHY'],
      ['RMII', '2 bit × 50 MHz', '7–8', 'Single 50 MHz ref clock; common on MCUs (ESP32, STM32)'],
      ['RGMII', '4 bit DDR × 125 MHz', '12', 'Needs ~2 ns clock skew; most SBC gigabit designs'],
      ['SGMII', '1.25 Gbaud serial, 8b/10b', '4 (2 diff pairs)', 'SerDes; used with switches/FPGAs'],
      ['10BASE-T1S', '10 Mb/s multidrop single pair', '—', 'IEEE 802.3cg, PLCA, automotive/industrial'],
      ['10BASE-T1L', '10 Mb/s single pair, up to ~1 km', '—', 'IEEE 802.3cg, process automation (APL)'],
    ],
  },
  // ---------------- B8 ----------------
  'calc-pcie': {
    kind: 'calc',
    title: 'PCIe throughput',
    inputs: [
      { key: 'gen', label: 'Generation', default: 3, options: Object.entries(PCIE_GENS).map(([g, d]) => ({ label: `Gen${g} — ${d.gts} GT/s, ${d.enc}`, value: Number(g) })) },
      { key: 'lanes', label: 'Lanes', default: 1, options: [1, 2, 4, 8, 16].map((l) => ({ label: `x${l}`, value: l })) },
      { key: 'ovh', label: 'Packet/protocol overhead', unit: '%', default: 15, scale: 0.01 },
    ],
    outputs: [
      { label: 'Raw bandwidth per direction', unit: 'B/s', value: (v) => pcieBandwidth(v.gen, v.lanes) },
      { label: 'Usable after TLP/DLLP overhead', unit: 'B/s', value: (v) => pcieBandwidth(v.gen, v.lanes) * (1 - v.ovh) },
      { label: 'Encoding', value: (v) => PCIE_GENS[v.gen].enc },
    ],
    note: 'Gen1–5 values: 250 MB/s, 500 MB/s, ≈985 MB/s, ≈1.97 GB/s, ≈3.94 GB/s per lane. Gen6/7 FLIT efficiency here is an approximation. Pi 5: external x1 at Gen2 officially (Gen3 can be enabled, unsupported).',
  },
  'sim-eye-pam4': { kind: 'custom', title: 'NRZ vs PAM4 eye and bathtub', component: 'EyeSim' },
  'walk-ltssm': {
    kind: 'walk',
    title: 'PCIe LTSSM and the Gen1 fallback',
    nodes: ['Detect', 'Polling', 'Configuration', 'L0 (Gen1)', 'Recovery / EQ', 'L0 (target Gen)'],
    steps: [
      { title: 'Detect', text: 'TX detects a receiver by the RC time constant of the far-end termination on each lane.', active: 0 },
      { title: 'Polling', text: 'TS1/TS2 ordered sets at 2.5 GT/s establish bit/symbol lock and polarity; lanes exchange supported rates.', active: 1 },
      { title: 'Configuration', text: 'Link width and lane numbering are negotiated (lane reversal allowed). A missing lane makes an x4 link train as x2 or x1.', active: 2 },
      { title: 'L0 at Gen1', text: 'The link always comes up at 2.5 GT/s first. Software or hardware then requests a speed change.', active: 3 },
      { title: 'Recovery and equalization', text: 'For Gen3+ the link runs EQ phases 0–3: TX presets (FFE pre/post-cursor), RX CTLE/DFE adaptation, evaluated by BER/eye metrics. Marginal channels fail EQ and drop back.', active: 4 },
      { title: 'Debug case: SpacemiT K3 NVMe at Gen1', text: 'Early K3 tests reported a Gen3 x4 slot training at Gen1. Check in order: `lspci -vv` LnkCap vs LnkSta, refclk quality and SSC settings, firmware/driver support for speed change, EQ preset tables, and channel loss. Usually a software/firmware maturity issue on new SoCs, not physics.', active: [4, 5] },
    ],
  },
  // ---------------- B9 ----------------
  'walk-dphy': {
    kind: 'walk',
    title: 'MIPI D-PHY: LP to HS transition',
    intro: 'Each lane switches between low-power single-ended signalling (1.2 V LVCMOS-like) and high-speed differential SLVS (~200 mV swing, terminated).',
    steps: [
      { title: 'LP-11 (stop state)', text: 'Both wires high (Dp = Dn = 1) in low-power mode. Termination off.', wave: [{ name: 'Dp', wave: '1...' }, { name: 'Dn', wave: '1...' }] },
      { title: 'LP-01 (HS request)', text: 'Dp drops: the transmitter announces a high-speed burst.', wave: [{ name: 'Dp', wave: '1.0.' }, { name: 'Dn', wave: '1...' }], highlight: [2, 4] },
      { title: 'LP-00 (bridge)', text: 'Both low. The receiver enables its 100 Ω differential termination (T_HS-SETTLE window).', wave: [{ name: 'Dp', wave: '1.0...' }, { name: 'Dn', wave: '1...0.' }], highlight: [4, 6] },
      { title: 'HS-0, sync sequence', text: 'Differential HS-0 for HS-ZERO time, then the sync byte 0xB8 (00011101 LSB first) aligns the deserializer.', wave: [{ name: 'Dp', wave: '1.0...x=..' , data: ['HS diff'] }, { name: 'Dn', wave: '1...0.x=..', data: ['HS diff'] }], highlight: [6, 10] },
      { title: 'Payload, trail, back to LP-11', text: 'Packets (CSI-2 long/short packets) follow. After HS-TRAIL the TX returns to LP-11. The clock lane may stay in HS (continuous) or drop to LP between bursts (non-continuous).' },
    ],
  },
  'calc-camera': {
    kind: 'calc',
    title: 'Camera MIPI lane budget',
    inputs: [
      { key: 'w', label: 'Width', unit: 'px', default: 3840 },
      { key: 'h', label: 'Height', unit: 'px', default: 2160 },
      { key: 'fps', label: 'Frame rate', unit: 'fps', default: 60 },
      { key: 'bpp', label: 'Bits per pixel', default: 10, options: [{ label: 'RAW8', value: 8 }, { label: 'RAW10', value: 10 }, { label: 'RAW12', value: 12 }, { label: 'YUV422 8-bit (16)', value: 16 }, { label: 'RGB888 (24)', value: 24 }] },
      { key: 'blank', label: 'Blanking/protocol overhead', unit: '%', default: 20, scale: 0.01 },
      { key: 'lanes', label: 'Lanes', default: 4, options: [1, 2, 4].map((l) => ({ label: String(l), value: l })) },
      { key: 'rate', label: 'Lane rate', unit: 'Gb/s', default: 1.5, scale: 1e9 },
    ],
    outputs: [
      { label: 'Required bit rate', unit: 'bit/s', value: (v) => cameraLinkBudget(v.w, v.h, v.fps, v.bpp, v.blank, v.lanes, v.rate).required },
      { label: 'Available', unit: 'bit/s', value: (v) => cameraLinkBudget(v.w, v.h, v.fps, v.bpp, v.blank, v.lanes, v.rate).available },
      { label: 'Utilization', format: 'pct', digits: 0, value: (v) => cameraLinkBudget(v.w, v.h, v.fps, v.bpp, v.blank, v.lanes, v.rate).utilization * 100, check: (v) => { const u = cameraLinkBudget(v.w, v.h, v.fps, v.bpp, v.blank, v.lanes, v.rate).utilization; return { ok: u <= 1, msg: u <= 1 ? 'fits' : 'does not fit' }; } },
      { label: 'Lanes needed at this lane rate', format: 'raw', value: (v) => cameraLinkBudget(v.w, v.h, v.fps, v.bpp, v.blank, v.lanes, v.rate).lanesNeeded },
    ],
    note: '4Kp60 RAW10 ≈ 6 Gb/s with 20 % overhead: 4 lanes at ≥1.5 Gb/s. Pi 5 MIPI rates and the D-PHY version per SoC must come from the vendor docs.',
  },
  // ---------------- B10 ----------------
  'walk-jtag': { kind: 'custom', title: 'JTAG TAP state-machine stepper', component: 'JtagTap' },
  'calc-storage': {
    kind: 'calc',
    title: 'Storage-interface throughput',
    inputs: [
      { key: 'mode', label: 'Interface preset', default: 2, options: [
        { label: 'SD Default Speed (25 MHz, 4-bit SDR)', value: 0 },
        { label: 'SD High Speed (50 MHz, 4-bit SDR)', value: 1 },
        { label: 'UHS-I SDR104 (208 MHz, 4-bit, 1.8 V)', value: 2 },
        { label: 'eMMC HS200 (200 MHz, 8-bit SDR)', value: 3 },
        { label: 'eMMC HS400 (200 MHz, 8-bit DDR)', value: 4 },
      ] },
    ],
    outputs: [
      { label: 'Bus throughput', unit: 'B/s', value: (v) => [interfaceThroughput(25e6, 4, false), interfaceThroughput(50e6, 4, false), interfaceThroughput(208e6, 4, false), interfaceThroughput(200e6, 8, false), interfaceThroughput(200e6, 8, true)][v.mode] },
    ],
    note: 'Card/flash internals usually limit before the bus does. Compare: PCIe Gen2 x1 NVMe ≈ 500 MB/s raw.',
  },
};

function rs485Builder(): Spec {
  return {
    kind: 'rig',
    title: 'RS-485 bus builder',
    intro: 'Daisy-chain topology, 120 Ω at both physical ends, failsafe bias in exactly one place, and the 32 unit-load limit.',
    parts: [
      { id: 'tx', name: 'Transceiver, 1 UL', group: 'Nodes', props: { ul: 1 } },
      { id: 'tx18', name: 'Transceiver, 1/8 UL', group: 'Nodes', props: { ul: 0.125 } },
      { id: 't120', name: '120 Ω terminator', group: 'Network', props: { term: 120 } },
      { id: 'bias', name: 'Failsafe bias network (pull-up A / pull-down B)', group: 'Network', props: { bias: 1 } },
      { id: 'stub', name: 'Long stub / star branch', group: 'Wiring', props: { stub: 1 } },
    ],
    initial: ['t120', 'tx', 'tx', 'tx'],
    evaluate: (sel: RigPart[]) => {
      const terms = sel.filter((p) => p.props.term).length;
      const ul = sel.reduce((s, p) => s + Number(p.props.ul ?? 0), 0);
      const bias = sel.filter((p) => p.props.bias).length;
      return {
        checks: [
          { ok: terms === 2, msg: terms === 2 ? 'Two terminators (one per end)' : `${terms} terminator(s): need 2` },
          { ok: ul <= 32, msg: ul <= 32 ? `${ul} unit loads (≤ 32)` : `${ul} unit loads exceeds 32` },
          { ok: bias === 1, msg: bias === 1 ? 'Failsafe bias present once' : bias === 0 ? 'No failsafe bias: idle bus floats (unless receivers have true failsafe)' : 'Multiple bias networks overload drivers' },
          { ok: !sel.some((p) => p.props.stub), msg: sel.some((p) => p.props.stub) ? 'Star/long stubs: reflections' : 'Daisy chain, short stubs' },
        ],
        summary: [
          { label: 'Differential load (terminators)', value: terms ? `${(120 / terms).toFixed(0)} Ω` : 'open' },
          { label: 'Driver must give ≥ 1.5 V into', value: '54 Ω (spec load)' },
        ],
      };
    },
  };
}

function i2cAddressBuilder(): Spec {
  return {
    kind: 'rig',
    title: 'I2C address-conflict checker',
    intro: 'Add breakout boards to one bus. Default 7-bit addresses from vendor datasheets; many have an address-select pin (alternate shown).',
    parts: [
      { id: 'bme', name: 'BME280 (0x76)', group: 'Sensors', props: { addr: 0x76, alt: '0x77', cap: 10 } },
      { id: 'bme2', name: 'BME280 alt (0x77)', group: 'Sensors', props: { addr: 0x77, cap: 10 } },
      { id: 'imu', name: 'LSM6DSO IMU (0x6A)', group: 'Sensors', props: { addr: 0x6a, alt: '0x6B', cap: 10 } },
      { id: 'tof', name: 'VL53L1X ToF (0x29)', group: 'Sensors', props: { addr: 0x29, cap: 10 } },
      { id: 'oled', name: 'SSD1306 OLED (0x3C)', group: 'Displays', props: { addr: 0x3c, alt: '0x3D', cap: 15 } },
      { id: 'eeprom', name: '24C32 EEPROM (0x50)', group: 'Memory', props: { addr: 0x50, cap: 8 } },
      { id: 'rtc', name: 'DS3231 RTC (0x68)', group: 'Timing', props: { addr: 0x68, cap: 10 } },
      { id: 'mpu', name: 'MPU-6050 (0x68, end-of-life)', group: 'Sensors', props: { addr: 0x68, cap: 10 } },
      { id: 'mux', name: 'TCA9548A mux (0x70)', group: 'Bus', props: { addr: 0x70, cap: 10, mux: 1 } },
      { id: 'cable', name: '30 cm Qwiic cable', group: 'Bus', props: { cap: 30 } },
    ],
    initial: ['bme', 'oled', 'rtc'],
    evaluate: (sel: RigPart[]) => {
      const addrs = sel.filter((p) => p.props.addr !== undefined).map((p) => Number(p.props.addr));
      const dup = addrs.filter((a, i) => addrs.indexOf(a) !== i);
      const cap = sel.reduce((s, p) => s + Number(p.props.cap ?? 0), 0) + 20;
      const hasMux = sel.some((p) => p.props.mux);
      return {
        checks: [
          { ok: dup.length === 0 || hasMux, msg: dup.length ? `Address conflict at ${[...new Set(dup)].map((a) => '0x' + a.toString(16).toUpperCase()).join(', ')}${hasMux ? ' (OK only if placed on different mux channels)' : ': use the address pin or a TCA9548A'}` : 'All addresses unique' },
          { ok: cap <= 400, msg: cap <= 400 ? `Estimated C_b ≈ ${cap} pF (≤ 400 pF)` : `C_b ≈ ${cap} pF exceeds 400 pF: buffer or split the bus` },
          { ok: !sel.some((p) => p.id === 'mpu'), msg: sel.some((p) => p.id === 'mpu') ? 'MPU-6050 is end-of-life: prefer ICM-42688-P / LSM6DSO' : 'No end-of-life parts' },
        ],
        summary: [
          { label: 'Devices', value: String(addrs.length) },
          { label: 'Est. bus capacitance', value: `${cap} pF (incl. 20 pF host)` },
        ],
      };
    },
  };
}

export const _criticalLengthHelper = criticalLength; // re-export for docs/tests
