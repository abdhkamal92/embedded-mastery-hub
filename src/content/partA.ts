import type { Chapter } from './types';

export const partA: Chapter[] = [
  {
    id: 'A1',
    part: 'A',
    title: 'Logic families, I/O structures and level translation',
    summary: 'Thresholds, noise margins, push-pull vs open-drain, back-powering, and how to pick a level translator.',
    objectives: [
      'Tabulate VIH/VIL for TTL, LVCMOS 3.3 V, 1.8 V LVCMOS (0.65/0.35·VDD) and I2C (0.7/0.3·VDD).',
      'Distinguish push-pull from open-drain outputs and what each implies for bus sharing.',
      'Diagnose back-powering through ESD clamp diodes when one domain is unpowered.',
      'Choose between single-FET, TXB, TXS and DIR-controlled translators for a given bus.',
    ],
    sections: [
      {
        h: 'Digital is analog with thresholds',
        p: [
          'A CMOS input is an inverter biased somewhere between the rails. The datasheet guarantees a logic 1 only above $V_{IH,min}$ and a 0 only below $V_{IL,max}$; between them the output is undefined and the input stage draws crowbar current. A driver guarantees $V_{OH,min}$ and $V_{OL,max}$ at a stated load current. The gap between those guarantees is the **noise margin**, and it is the budget for ground bounce, crosstalk, IR drop and reflections.',
          'Families matter because thresholds are defined differently. Classic TTL and LVTTL use fixed 2.0/0.8 V input levels. JEDEC 1.8 V LVCMOS (JESD8-7A) scales them with supply: 0.65·VDD and 0.35·VDD. I2C uses 0.7/0.3·VDD. A 3.3 V LVCMOS output (VOH ≥ 2.4 V) driving a 5 V CMOS input (VIH ≥ 3.5 V) fails even though "3.3 V into 5 V" sounds harmless.',
        ],
      },
      {
        h: 'Output structures and the clamp-diode trap',
        p: [
          '**Push-pull** outputs actively drive both levels: fast, strong, but two push-pull drivers on one wire fight. **Open-drain/open-collector** outputs only pull low; a resistor pulls high. That gives wired-AND behaviour, which I2C, SMBus, 1-Wire and interrupt lines exploit for arbitration and sharing, at the cost of RC-limited rising edges.',
          'Nearly every pin has ESD diodes to its own VDD and GND. If a powered 3.3 V device drives a pin of an unpowered device, current flows through the upper clamp into the unpowered rail and can partially power it ("back-powering"): latch-up risk, brown-out states, and failed power sequencing. The same diode makes a non-5 V-tolerant input conduct when driven from 5 V. The Raspberry Pi 40-pin header is 3.3 V only for this reason.',
          'Translator choice follows the bus. Single N-MOSFET shifters (NXP AN10441) are ideal for open-drain I2C. TXB auto-direction parts use weak keepers and edge accelerators, which fight strong pull-ups, so they misbehave on I2C. TXS parts integrate pull-ups and one-shots for open-drain buses. LVC/AXC translators with a DIR pin are the robust choice for push-pull SPI, UART and parallel buses.',
        ],
      },
    ],
    equations: [
      { label: 'Noise margins', tex: 'NM_H = V_{OH,min} - V_{IH,min},\\quad NM_L = V_{IL,max} - V_{OL,max}', std: true },
      { label: 'Open-drain 30→70 % rise time', tex: 't_r = \\ln\\tfrac{0.7}{0.3}\\,R_pC = 0.8473\\,R_pC_b', note: 'Used by the I2C specification (UM10204).' },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-noise-margin' },
      { type: 'SIM', id: 'sim-open-drain' },
      { type: 'MATRIX', id: 'matrix-translators' },
    ],
    quiz: [
      { q: 'A 3.3 V LVCMOS output (VOH,min = 2.4 V) drives a 5 V CMOS input (VIH,min = 3.5 V). What is NM_H?', options: ['+0.9 V', '−1.1 V', '+1.1 V', '0 V'], answer: 1, explain: 'NM_H = 2.4 − 3.5 = −1.1 V: a valid high may be read as undefined. Use a translator or a TTL-threshold (HCT/AHCT) receiver.' },
      { q: 'Why do TXB-type auto-direction translators often fail on I2C?', options: ['They are too slow', 'Their weak output keepers cannot overcome strong external pull-ups', 'They do not support 1.8 V', 'They invert the signal'], answer: 1, explain: 'TXB parts sense direction through ~4 kΩ series buffers; typical I2C pull-ups (1–10 kΩ) overpower them, so the edge accelerators misfire.' },
      { q: 'A 5 V Arduino TX pin is wired directly to a Raspberry Pi RX pin. The most likely failure mechanism is:', options: ['Noise margin too small', 'Current through the Pi pin\'s upper ESD clamp into its 3.3 V rail', 'Baud-rate mismatch', 'Ground loop'], answer: 1, explain: 'The Pi GPIO is not 5 V tolerant; the clamp diode conducts, stressing the pin and back-feeding the rail.' },
      { q: 'When is a single-MOSFET bidirectional shifter the right answer?', options: ['50 MHz SPI', 'Open-drain I2C between 1.8 V and 3.3 V', 'LVDS', 'Driving a relay coil'], answer: 1, explain: 'It relies on pull-ups on both sides and naturally preserves open-drain semantics; edge rate is pull-up limited, fine for I2C.' },
    ],
    library: ['jedec-jesd8c', 'jedec-jesd8-7a', 'nxp-an10441', 'ti-scea043', 'ti-scyb018', 'rpi-hatplus'],
  },
  {
    id: 'A2',
    part: 'A',
    title: 'Signal integrity, power integrity and ESD',
    summary: 'When a trace is a transmission line, how to terminate it, how to size decoupling, and why chip ESD ratings do not protect connectors.',
    objectives: [
      'Decide when a trace must be treated as a transmission line from its rise time and length.',
      'Choose series, parallel, Thevenin or AC termination.',
      'Size a decoupling network from a target impedance and capacitor self-resonance.',
      'Explain the difference between component-level (HBM/CDM) and system-level (IEC 61000-4-2) ESD.',
    ],
    sections: [
      {
        h: 'Rise time, not clock frequency, sets the physics',
        p: [
          'A 10 MHz SPI clock with 1 ns edges has spectral content far above 10 MHz: the knee frequency $f_{knee} \\approx 0.5/t_r$ is 500 MHz. The line regime begins once the one-way delay exceeds roughly $t_r/6$ to $t_r/4$ (authors differ); on FR-4 stripline (~180 ps/in, ~70 ps/cm) a 1 ns edge becomes a line problem beyond ~2–3 cm. Below that, lumped RC thinking is fine.',
          'Termination matches a discontinuity to $Z_0$. Series termination (driver impedance + R ≈ Z0) is cheap and power-free, ideal for point-to-point CMOS; the far end sees one clean step after the reflection returns. Parallel and Thevenin termination at the load suit multi-drop or long lines but burn DC power; AC (RC) termination trades that for edge-rate dependence. Use the bounce-diagram simulation to see reflections with $\\Gamma = (Z_L - Z_0)/(Z_L + Z_0)$.',
        ],
      },
      {
        h: 'Power integrity and ESD in one paragraph each',
        p: [
          'PDN design starts from $Z_{target} = V_{DD}\\cdot\\text{ripple}/\\Delta I$. Each capacitor is a series RLC: below its self-resonant frequency $1/(2\\pi\\sqrt{ESL\\,C})$ it is capacitive, above it inductive. Above SRF, **mounted** inductance (pads, vias, plane spreading) dominates, which is why many small caps with short via pairs beat one big cap, and why mid-frequency decoupling relies on the plane pair.',
          'Chip HBM (e.g. ±2 kV) and CDM ratings describe handling in an ESD-controlled factory. A user touching a USB connector is an IEC 61000-4-2 event: up to ±8 kV contact / ±15 kV air, sub-ns rise, tens of amps. Protect at the connector with a low-capacitance TVS, a short low-inductance ground return, and some series impedance before the IC.',
        ],
      },
    ],
    equations: [
      { label: 'Knee frequency and bandwidth', tex: 'f_{knee} \\approx \\frac{0.5}{t_r},\\qquad BW \\approx \\frac{0.35}{t_r}', std: true },
      { label: 'Reflection coefficient', tex: '\\Gamma = \\frac{Z_L - Z_0}{Z_L + Z_0}', std: true },
      { label: 'Target impedance', tex: 'Z_{target} = \\frac{V_{DD}\\cdot \\text{ripple}}{\\Delta I}', std: true },
      { label: 'Capacitor SRF and bulk sizing', tex: 'f_{SRF} = \\frac{1}{2\\pi\\sqrt{ESL\\cdot C}},\\qquad C \\ge \\frac{I\\,\\Delta t}{\\Delta V}', std: true },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-reflection' },
      { type: 'CALC', id: 'calc-decoupling' },
      { type: 'WALK', id: 'walk-esd' },
    ],
    quiz: [
      { q: 'For a 1 ns edge on FR-4 stripline (~180 ps/in), roughly beyond what length should you consider termination (delay > t_r/6)?', options: ['~0.1 in', '~1 in', '~10 in', '~100 in'], answer: 1, explain: 't_r/6 ≈ 167 ps → ≈ 0.9 in (2.3 cm). Use the range t_r/6–t_r/4 → about 0.9–1.4 in.' },
      { q: 'Above its self-resonant frequency a decoupling capacitor behaves as:', options: ['A resistor', 'An inductor', 'A larger capacitor', 'An open circuit'], answer: 1, explain: 'The ESL term dominates; impedance rises with frequency. Mounting inductance is the lever.' },
      { q: 'An IC rated 2 kV HBM is placed directly behind a USB connector with no TVS. What is the risk?', options: ['None, 2 kV is plenty', 'IEC 61000-4-2 system-level strikes (8 kV contact) far exceed component ratings', 'HBM is stricter than IEC', 'Only CDM matters'], answer: 1, explain: 'HBM covers handling; system-level ESD has much higher energy and faster edges.' },
      { q: 'Series termination works best for:', options: ['Multi-drop buses with loads along the line', 'Point-to-point links with a single receiver at the far end', 'DC power rails', 'Differential pairs only'], answer: 1, explain: 'The half-amplitude wave doubles at the open far end; intermediate loads would see a staircase.' },
    ],
    library: ['adi-mt101', 'ti-scaa082', 'ti-sszb130'],
  },
  {
    id: 'A3',
    part: 'A',
    title: 'Instruments: scopes, probes, logic analysers and decoders',
    summary: 'Choosing bandwidth and probes, avoiding measurement artefacts, and decoding buses with sigrok or Saleae.',
    objectives: [
      'Pick oscilloscope and probe bandwidth for a given edge rate.',
      'Recognise ground-lead ringing as a measurement artefact.',
      'Decode protocols with sigrok/PulseView (GPLv3) or Saleae Logic 2 (HLA extensions).',
    ],
    sections: [
      {
        h: 'Your scope is part of the circuit',
        p: [
          'Rise times add roughly in quadrature: $t_{r,meas} \\approx \\sqrt{t_{r,sig}^2 + t_{r,scope}^2 + t_{r,probe}^2}$. To measure a 1 ns edge within ~5 %, the system rise time must be ~3× faster, i.e. ≥ ~1 GHz of bandwidth. A 350 MHz scope reports ~1.4 ns.',
          'A 15 cm ground clip is ~150 nH; with the probe input capacitance it forms a resonance in the low hundreds of MHz that rings on every fast edge. Use the spring ground tip or a solder-in probe. For USB, MIPI and CAN, use a differential probe or the two-channel math difference carefully (common-mode rejection degrades at high frequency).',
        ],
      },
      {
        h: 'Logic analysers and protocol decoders',
        p: [
          'A logic analyser samples thresholds, not waveforms. Sample at ≥4× (preferably 10×) the fastest bit rate and verify analog edge quality separately on a scope. sigrok/PulseView offers stackable Python decoders for hundreds of protocols (GPLv3, so keep it out of proprietary binaries). Saleae Logic 2 adds polished analog+digital capture and Python High-Level Analyzers.',
        ],
      },
    ],
    equations: [
      { label: 'Bandwidth from rise time', tex: 'BW_{scope} \\approx \\frac{0.35}{t_r}', std: true, note: '0.35 assumes a Gaussian response; brick-wall scopes are closer to 0.4–0.45.' },
      { label: 'Cascaded rise time', tex: 't_{r,meas} \\approx \\sqrt{t_{r,sig}^2 + t_{r,scope}^2 + t_{r,probe}^2}', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-scope-rise' },
      { type: 'WALK', id: 'walk-la-replay' },
      { type: 'MATRIX', id: 'matrix-la-tools' },
    ],
    quiz: [
      { q: 'A true 1 ns edge viewed on a 350 MHz scope with a 500 MHz probe displays approximately:', options: ['1.0 ns', '1.3 ns', '1.5 ns', '2.0 ns'], answer: 2, explain: 'Scope 1.0 ns, probe 0.7 ns: √(1 + 1 + 0.49) ≈ 1.58 ns.' },
      { q: 'Which captures normally require a differential probe?', options: ['I2C', 'UART TTL', 'USB HS, MIPI D-PHY HS, CAN', 'GPIO LED'], answer: 2, explain: 'These are differential links; single-ended probing distorts or misses the signal.' },
      { q: 'Large ringing appears on every edge only when using the long ground clip. This is:', options: ['A real reflection', 'Probe ground-lead resonance', 'Clock jitter', 'Crosstalk'], answer: 1, explain: 'The ground-lead inductance and probe capacitance form an LC resonator.' },
    ],
    library: ['sigrok-wiki', 'saleae-support', 'tek-abc-probes', 'keysight-an1588'],
  },
];
