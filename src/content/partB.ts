import type { Chapter } from './types';

export const partB: Chapter[] = [
  {
    id: 'B1',
    part: 'B',
    title: 'GPIO, UART, RS-232 and RS-485',
    summary: 'Asynchronous framing, baud-rate error budgets, and the electrical layers that carry UART over distance.',
    objectives: [
      'Frame UART: idle-high, start bit, 5–9 data bits LSB-first, optional parity, stop bits (8N1 = 10 bit-times).',
      'Budget clock mismatch for ×16 oversampling (≈ ±2 % per side in practice).',
      'Contrast RS-232 (inverted, ±3 V thresholds) with RS-485 (differential, −7 to +12 V common mode, 32 unit loads).',
      'Build a correctly terminated and biased RS-485 bus.',
    ],
    sections: [
      {
        h: 'Asynchronous means the clocks are only "close enough"',
        p: [
          'A UART receiver detects the falling start edge, waits half a bit, then samples each subsequent bit using its own clock (typically by majority vote of 3 samples around the centre of 16). Any frequency mismatch accumulates: by the stop bit of an 8N1 frame (9.5 bit-times after the start edge) the sample must still be inside the bit. The ideal limit is ±50 %/9.5 ≈ ±5 % total; edge-detection granularity and noise bring the practical budget to about ±2 % per side.',
          'Integer baud divisors cause the classic failure: 16 MHz / (16 × 115200) = 8.68, rounded to 9, gives 111111 baud (−3.55 %). The fixes are a double-speed mode (×8 oversampling: −3.55 % becomes +2.1 %), a fractional divider (STM32, ESP32), or a "baud-rate crystal" such as 14.7456 MHz that divides exactly.',
        ],
      },
      {
        h: 'Physical layers: RS-232 vs RS-485',
        p: [
          'RS-232 is single-ended and inverted: a logic 1 (mark) is a negative voltage, receivers switch around ±3 V, and drivers swing ±5 to ±15 V. Never connect it directly to 3.3 V logic; use a MAX3232-class transceiver.',
          'RS-485 is differential and multidrop: drivers deliver ≥ 1.5 V into a 54 Ω load (two 120 Ω terminators in parallel with 32 unit loads), receivers resolve ±200 mV over a −7 to +12 V common-mode range. Daisy-chain the cable, terminate both physical ends, keep stubs short, and add **failsafe bias** (pull-up on A, pull-down on B) once, so an idle bus reads as a defined state.',
        ],
      },
    ],
    equations: [
      { label: 'Divisor and baud error (×16)', tex: 'N = \\operatorname{round}\\left(\\frac{f_{clk}}{16\\,\\text{baud}}\\right),\\quad e = \\frac{f_{clk}/(16N) - \\text{baud}}{\\text{baud}}', std: true },
      { label: 'Worked example', tex: '16\\,\\text{MHz},\\ 115200 \\Rightarrow N=9,\\ e = -3.55\\%' },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-uart' },
      { type: 'SIM', id: 'sim-uart-drift' },
      { type: 'DND', id: 'dnd-rs485' },
    ],
    quiz: [
      { q: '16 MHz clock, 115200 baud, ×16 oversampling. The error is about:', options: ['+0.16 %', '−3.55 %', '+2.12 %', '−0.8 %'], answer: 1, explain: 'N = 9, actual 111111 baud → −3.55 %, beyond the comfortable ±2 % budget.' },
      { q: 'Why must RS-232 never be connected directly to a 3.3 V UART pin?', options: ['Different baud rates', 'RS-232 levels are inverted and swing to ±5…±15 V', 'RS-232 is differential', 'RS-232 is open-drain'], answer: 1, explain: 'The negative and high positive voltages damage CMOS inputs and the logic sense is inverted.' },
      { q: 'An RS-485 bus has terminators at both ends but idles in a random state, causing framing errors. The fix:', options: ['Add a third terminator', 'Add failsafe bias resistors (or failsafe receivers)', 'Lower the baud rate', 'Remove one terminator'], answer: 1, explain: 'With all drivers off, the terminated differential voltage is ~0 V, inside the ±200 mV undefined region.' },
    ],
    library: ['adi-tut2141', 'ti-slla070', 'ti-slla272', 'mchp-atmega328p'],
  },
  {
    id: 'B2',
    part: 'B',
    title: 'I2C, SMBus and I3C',
    summary: 'Open-drain signalling, pull-up design, arbitration and stretching, bus recovery, and what SMBus and I3C add.',
    objectives: [
      'List I2C modes: Sm 100 kHz, Fm 400 kHz, Fm+ 1 MHz, Hs 3.4 MHz, UFm 5 MHz (unidirectional).',
      'Apply the C_b (400/550 pF) and t_r (1000/300/120 ns) limits to size pull-ups.',
      'Explain wired-AND arbitration, clock stretching and the 9-clock bus recovery.',
      'Summarize SMBus additions (timeouts, PEC, Alert) and I3C (12.5 MHz push-pull SDR, dynamic addressing, IBI, hot-join).',
    ],
    sections: [
      {
        h: 'An RC edge with a protocol on top',
        p: [
          'SDA and SCL are open-drain with pull-ups, so the bus is wired-AND: anyone can pull low, nobody drives high. That single property enables multi-controller arbitration (a controller that sends 1 but sees 0 has lost and backs off without corrupting the winner), clock stretching (a target holds SCL low until ready) and ACK (the receiver pulls SDA low during the 9th clock).',
          'The price is the rising edge. Rp must be small enough to charge $C_b$ within the mode rise-time limit, $R_{p,max} = t_r/(0.8473\\,C_b)$, and large enough that the weakest driver can pull below $V_{OL}$: $R_{p,min} = (V_{DD} - V_{OL})/I_{OL}$. At 3.3 V, 3 mA, Fm and 200 pF this gives 967 Ω to 1.77 kΩ. If $R_{p,min} > R_{p,max}$, reduce capacitance, switch to Fm+ drivers, or add a bus buffer/accelerator.',
          'Note the 2021 terminology change in NXP UM10204 Rev 7: master/slave became controller/target.',
        ],
      },
      {
        h: 'Failure modes, SMBus and I3C',
        p: [
          'If a controller resets mid-read, a target may be holding SDA low waiting for clocks. Recovery: toggle SCL up to 9 times until SDA is released, then issue STOP. SMBus formalizes timeouts (a device must release after 25–35 ms), adds Packet Error Checking (CRC-8) and an Alert line.',
          'I3C (MIPI I3C Basic v1.2, royalty-free since Aug 2025) keeps the two wires but runs push-pull SDR at 12.5 MHz (typically ~11 Mb/s effective, HDR modes up to ~100 Mb/s), assigns dynamic addresses with ENTDAA, supports in-band interrupts and hot-join. Legacy I2C targets can share the bus only if they have a 50 ns spike filter or otherwise tolerate the faster clock; they also cannot stretch the clock.',
        ],
      },
    ],
    equations: [
      { label: 'Pull-up bounds', tex: 'R_{p,min} = \\frac{V_{DD} - V_{OL}}{I_{OL}},\\qquad R_{p,max} = \\frac{t_r}{0.8473\\,C_b}' },
      { label: 'Worked example', tex: '3.3\\,\\text{V},\\ 3\\,\\text{mA},\\ 300\\,\\text{ns},\\ 200\\,\\text{pF} \\Rightarrow 967\\,\\Omega \\le R_p \\le 1.77\\,\\text{k}\\Omega' },
    ],
    interactives: [
      { type: 'WALK', id: 'walk-i2c' },
      { type: 'CALC', id: 'sim-i2c-pullup' },
      { type: 'SIM', id: 'sim-open-drain' },
      { type: 'DND', id: 'dnd-i2c-address' },
    ],
    quiz: [
      { q: 'Fm at 3.3 V with C_b = 300 pF and I_OL = 3 mA. Is a valid Rp possible?', options: ['Yes, comfortably: anything from 1 to 2 kΩ', 'Yes, but only in a narrow window of about 0.97–1.18 kΩ', 'No: Rp,max < Rp,min', 'Rp does not matter at 400 kHz'], answer: 1, explain: 'Rp,max = 300 ns/(0.8473·300 pF) ≈ 1.18 kΩ; Rp,min ≈ 967 Ω. A ~1.0–1.1 kΩ resistor works but margin is thin.' },
      { q: 'Why do Raspberry Pi HAT+ ID EEPROMs forbid clock stretching and run at ≤100 kHz?', options: ['To save power', 'The firmware reader is a simple bit-banged/limited implementation that must work across all boards', 'EEPROMs cannot run faster', 'I3C compatibility'], answer: 1, explain: 'The spec constrains the EEPROM so every Pi firmware can read it reliably; stretching support varies.' },
      { q: 'A legacy I2C target on an I3C bus must:', options: ['Support clock stretching', 'Tolerate 12.5 MHz SCL activity (50 ns spike filter) and not stretch the clock', 'Use 10-bit addressing', 'Be at 0x50'], answer: 1, explain: 'I3C controllers do not support stretching and drive SCL fast; targets must ignore it via spike filters.' },
      { q: 'After a controller reset, SDA is stuck low. First step?', options: ['Power-cycle everything', 'Clock SCL up to 9 times until SDA releases, then send STOP', 'Increase pull-up strength', 'Switch to SPI'], answer: 1, explain: 'The target is mid-byte waiting for clocks; finishing the byte lets it release SDA.' },
    ],
    library: ['nxp-um10204', 'ti-slva689', 'smbus-specs', 'mipi-i3c-basic', 'mipi-i3c-faq'],
  },
  {
    id: 'B3',
    part: 'B',
    title: 'SPI, Quad/Octal SPI and xSPI',
    summary: 'Clock polarity and phase, topologies, the MISO round-trip limit, and multi-line flash interfaces.',
    objectives: [
      'Identify the four CPOL/CPHA modes and their sample/shift edges.',
      'Compare chip-select-per-target with daisy-chain topologies.',
      'Explain Dual/Quad/Octal SPI and JEDEC JESD251 xSPI (8-line DDR with DQS).',
      'Compute the SCLK limit set by the MISO round trip.',
    ],
    sections: [
      {
        h: 'Four modes, one question: which edge samples?',
        p: [
          'CPOL sets the idle clock level; CPHA selects whether data is sampled on the leading (CPHA = 0) or trailing (CPHA = 1) edge of each clock pulse. Mode 0 (0,0) and mode 3 (1,1) both sample on rising edges and dominate in practice. Mismatched modes typically show up as data shifted by one bit or every byte doubled.',
          'SPI has no addressing or ACK. Each target gets a chip select, or targets are daisy-chained (MISO of one into MOSI of the next) as in shift-register chains. A target that does not tri-state MISO when deselected corrupts the shared line, a common breakout-board bug.',
        ],
      },
      {
        h: 'Speed limits and wide SPI',
        p: [
          'The host launches SCLK; the target responds on MISO after its clock-to-output delay, and the signal must travel back before the host samples half a period later. Hence $f_{SCLK,max} \\approx 1/(2(t_{prop,rt} + t_{co} + t_{su}))$. Long cables and digital isolators (10–30 ns each way) cut the usable rate dramatically; some controllers can delay the sample point to compensate.',
          'Quad SPI uses four bidirectional data lines for flash reads (×4 throughput); Octal and JEDEC xSPI (JESD251) go to 8 lines with DDR and a data strobe (DQS) for source-synchronous capture, delivering hundreds of MB/s for execute-in-place on MCUs such as STM32N6 and RP2350 (QSPI).',
        ],
      },
    ],
    equations: [
      { label: 'MISO round-trip limit', tex: 'f_{SCLK,max} \\approx \\frac{1}{2\\,(t_{prop,rt} + t_{co} + t_{su})}', std: true },
      { label: 'Wide-SPI flash throughput', tex: 'B = \\frac{f \\cdot n_{lines} \\cdot (2 \\text{ if DDR})}{8}', std: true },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-spi-modes' },
      { type: 'CALC', id: 'calc-spi-sclk' },
    ],
    quiz: [
      { q: 'CPOL = 1, CPHA = 1 samples data on which edge?', options: ['Rising', 'Falling', 'Both', 'Neither: on CS'], answer: 0, explain: 'Idle high; the trailing edge of each pulse is the rising edge. Mode 3 samples on rising like mode 0.' },
      { q: 'Two SPI targets share MISO; reads from target A are garbage only when target B is plugged in. Likely cause?', options: ['Wrong CPOL', 'Target B does not tri-state MISO when deselected', 'Too many chip selects', 'Pull-ups missing'], answer: 1, explain: 'B drives MISO even with CS high, contending with A.' },
      { q: 'Round trip 6 ns, t_co 8 ns, t_su 3 ns. Approximate maximum SCLK?', options: ['~29 MHz', '~59 MHz', '~17 MHz', '~100 MHz'], answer: 0, explain: '1/(2 × 17 ns) ≈ 29 MHz.' },
    ],
    library: ['adi-spi-intro', 'jedec-jesd251'],
  },
  {
    id: 'B4',
    part: 'B',
    title: 'CAN, CAN FD and CAN XL',
    summary: 'Dominant/recessive signalling, bitwise arbitration, bit timing, and the 2024 CAN XL standard.',
    objectives: [
      'Explain recessive/dominant levels and 60 Ω total termination.',
      'Trace non-destructive bitwise arbitration.',
      'Compute bit timing (t_q, segments, sample point).',
      'Summarize CAN FD (64-byte payload, bit-rate switch) and CAN XL (ISO 11898-1:2024: up to 2048 bytes, ≥ 20 Mbit/s with SIC XL transceivers).',
    ],
    sections: [
      {
        h: 'A wired-AND bus that arbitrates by priority',
        p: [
          'Dominant (logic 0) drives CANH ≈ 3.5 V and CANL ≈ 1.5 V; recessive (logic 1) lets both float to ≈ 2.5 V through the terminators. Like I2C, dominant wins, so nodes transmitting simultaneously arbitrate bit by bit through the identifier; the lowest ID wins with no lost bus time. This requires every node to see each bit within one bit time including the round trip, which ties maximum bit rate to bus length.',
          'Bit timing divides each bit into time quanta: a sync segment, a propagation segment (covering the round-trip delay), and two phase segments around the sample point. Resynchronization adjusts by up to SJW quanta on recessive-to-dominant edges. Typical sample points are 75–87.5 %; all nodes on a bus should match, which is critical at CAN FD data rates where transmitter-delay compensation (TDC) is also needed.',
        ],
      },
      {
        h: 'CAN FD and CAN XL',
        p: [
          'CAN FD keeps arbitration at the nominal rate, then switches to a faster data phase (commonly 2–5 Mbit/s) with up to 64 data bytes and stronger CRCs.',
          'CAN XL, standardized in ISO 11898-1:2024, carries 1–2048 data bytes, separates an 11-bit priority ID from a 32-bit acceptance field, adds an 8-bit SDU type (e.g. to tunnel Ethernet frames), a virtual CAN network ID, and 13-bit + 32-bit CRCs. With PWM-coded signalling on CAN SIC XL transceivers (CiA 610-3) the data phase reaches 20 Mbit/s or more. CANsec security (CiA 613-2) was still under development in 2026.',
        ],
      },
    ],
    equations: [
      { label: 'Bit timing', tex: 't_q = \\frac{BRP}{f_{clk}},\\quad N_{tq} = 1 + PROP + PS_1 + PS_2,\\quad SP = \\frac{1 + PROP + PS_1}{N_{tq}}' },
      { label: 'Worked example', tex: '40\\,\\text{MHz},\\ BRP=1,\\ 80\\,t_q \\Rightarrow 500\\,\\text{kbit/s},\\ SP = 87.5\\%' },
    ],
    interactives: [
      { type: 'WALK', id: 'walk-can-arb' },
      { type: 'CALC', id: 'calc-can-timing' },
      { type: 'DND', id: 'dnd-can-bus' },
    ],
    quiz: [
      { q: 'Nodes with IDs 0x120, 0x11F and 0x200 start together. Who wins?', options: ['0x120', '0x11F', '0x200', 'Collision, all retry'], answer: 1, explain: 'Lowest numeric ID has more leading dominant bits and wins.' },
      { q: 'You measure 120 Ω between CANH and CANL with power off. What is wrong?', options: ['Nothing', 'Only one terminator is fitted (should read 60 Ω)', 'Too many terminators', 'Transceiver failed'], answer: 1, explain: 'Two 120 Ω in parallel = 60 Ω.' },
      { q: 'Why can nodes with different sample points work at 125 kbit/s but fail at 2 Mbit/s CAN FD data phase?', options: ['CRC length', 'Timing margins shrink; mismatched sample points plus propagation/asymmetry exceed the bit', 'Arbitration changes', 'Termination changes'], answer: 1, explain: 'At high rates the bit is short; small timing differences become bit errors.' },
    ],
    library: ['cia-canxl', 'bosch-canxl', 'cia-can-knowledge', 'bosch-can20', 'ti-sloa101', 'iso-11898-1'],
  },
  {
    id: 'B5',
    part: 'B',
    title: '1-Wire, I2S and TDM audio',
    summary: 'Time-slot signalling with ROM search, and synchronous audio links where clock jitter sets the noise floor.',
    objectives: [
      'Describe 1-Wire reset/presence, read/write slots, the 64-bit ROM ID, Search ROM and parasitic power.',
      'Describe I2S (BCLK, WS/LRCLK, SD, MCLK), the one-BCLK delay, left/right-justified variants and TDM.',
      'Compute audio clock trees and jitter requirements.',
    ],
    sections: [
      {
        h: '1-Wire: everything in timing',
        p: [
          'A single open-drain line carries data and (optionally) power. The host starts every exchange with a ≥ 480 µs reset pulse; devices answer with a presence pulse. Bits are ~60 µs slots initiated by host low pulses. Each device has a unique 64-bit ROM (8-bit family code, 48-bit serial, CRC8), and the Search ROM algorithm walks a binary tree using wired-AND bit/complement reads to enumerate all devices.',
        ],
      },
      {
        h: 'I2S: the clock is the spec',
        p: [
          'Philips I2S sends MSB-first data delayed one BCLK after each WS transition; left-justified drops that delay; TDM packs N slots per frame. BCLK = fs × slot bits × channels; MCLK is commonly 256·fs and feeds the converter modulators.',
          'For a converter, sampling-clock jitter is noise: $SNR_j = -20\\log_{10}(2\\pi f_{in} t_j)$. A 24-bit SNR (≈146 dB) at 20 kHz needs about 6 ps rms, which is why serious audio designs use a clean crystal MCLK rather than an MCU fractional PLL.',
        ],
      },
    ],
    equations: [
      { label: 'Audio clocks', tex: 'BCLK = f_s \\cdot b \\cdot ch,\\qquad MCLK = k\\,f_s\\ (k = 256 \\text{ typ.})', std: true },
      { label: 'Jitter-limited SNR', tex: 'SNR_j = -20\\log_{10}(2\\pi f_{in} t_j)', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-i2s' },
      { type: 'WALK', id: 'walk-onewire' },
    ],
    quiz: [
      { q: 'fs = 48 kHz, 32-bit slots, stereo. BCLK = ?', options: ['1.536 MHz', '3.072 MHz', '12.288 MHz', '6.144 MHz'], answer: 1, explain: '48k × 32 × 2 = 3.072 MHz.' },
      { q: 'On a capture, data MSB starts on the first BCLK after WS changes. Format?', options: ['Left-justified', 'I2S (Philips)', 'Right-justified', 'PDM'], answer: 0, explain: 'Philips I2S has a one-BCLK delay; MSB aligned with the WS edge is left-justified.' },
      { q: 'During Search ROM, a bit/complement read returns 0,0. Meaning?', options: ['No devices', 'All devices have 0 here', 'Devices disagree at this bit', 'CRC error'], answer: 2, explain: 'Wired-AND: some devices sent 0 for bit and others 0 for complement → discrepancy.' },
    ],
    library: ['adi-tut126', 'adi-tut187', 'philips-i2s'],
  },
  {
    id: 'B6',
    part: 'B',
    title: 'USB 2.0, USB-C/PD and USB 3.x/USB4',
    summary: 'Signalling rates and encodings, Type-C attach, and Power Delivery contracts (why the Pi 5 wants 5 V/5 A).',
    objectives: [
      'Know LS/FS/HS rates (1.5/12/480 Mbit/s), NRZI with bit stuffing, HS current-mode signalling.',
      'Know USB 3.x encodings (8b/10b, 128b/132b) and USB4 v2 (PAM3, 80 Gbit/s).',
      'Explain Type-C CC detection (Rd = 5.1 kΩ) and PD power ranges (SPR to 100 W, EPR to 240 W).',
    ],
    sections: [
      {
        h: 'From NRZI to PAM3',
        p: [
          'USB 2.0 FS/LS are voltage-mode single-ended states on D+/D−; HS (480 Mbit/s) switches to a 17.78 mA current source into 45 Ω terminations on each line (≈ 400 mV differential), with a chirp handshake to negotiate HS. NRZI encoding with a stuffed 0 after six 1s keeps transitions for clock recovery.',
          'USB 3.x adds separate SuperSpeed pairs: Gen 1 at 5 Gbit/s with 8b/10b, Gen 2 at 10 Gbit/s with 128b/132b. USB4 v2 reaches 80 Gbit/s symmetric (120 Gbit/s asymmetric) using PAM3 signalling, tunnelling PCIe and DisplayPort.',
        ],
      },
      {
        h: 'Type-C and Power Delivery',
        p: [
          'Type-C is a connector plus a CC-line protocol. A sink must present Rd = 5.1 kΩ on CC; a source only enables VBUS after detecting it, and its Rp value advertises Default/1.5 A/3 A at 5 V. Missing Rd resistors on DIY boards are why some C-to-C cables give no power.',
          'Power Delivery negotiates over CC: the source lists PDOs, the sink requests one, Accept, then PS_RDY. Standard Power Range reaches 20 V × 5 A = 100 W (5 A needs an e-marked cable); Extended Power Range goes to 48 V for 240 W. The Raspberry Pi 5 requests 5.1 V at 5 A, a PDO most generic chargers do not offer; on a 3 A supply it limits downstream USB current.',
        ],
      },
    ],
    equations: [
      { label: 'Effective rate', tex: 'R_{eff} = R_{line}\\cdot\\eta_{enc},\\quad \\eta_{8b/10b}=0.8,\\ \\eta_{128b/132b}\\approx 0.97', std: true },
      { label: 'Pi 5 power budget', tex: 'P = 5.1\\,\\text{V}\\times 5\\,\\text{A} \\approx 25.5\\,\\text{W}' },
    ],
    interactives: [
      { type: 'WALK', id: 'walk-usbpd' },
      { type: 'CALC', id: 'calc-pd-budget' },
      { type: 'MATRIX', id: 'matrix-usb' },
    ],
    quiz: [
      { q: 'A Type-C receptacle board gets power from a USB-A-to-C cable but not from a C-to-C charger. Most likely?', options: ['Wrong VBUS capacitor', 'Missing 5.1 kΩ Rd resistors on CC1/CC2', 'Charger broken', 'Needs PD firmware'], answer: 1, explain: 'A-to-C cables have Rp in the cable and VBUS is always on; a C source waits for Rd.' },
      { q: 'USB 2.0 HS signalling is:', options: ['Voltage-mode 3.3 V', 'Current-mode into 45 Ω terminations', 'PAM4', 'Open-drain'], answer: 1, explain: '17.78 mA current source into 45 Ω per line.' },
      { q: 'Why does a Pi 5 warn about power on many 27 W phone chargers?', options: ['They lack 5 V', 'They do not offer a 5 V/5 A PDO (only 9 V/3 A etc.)', 'Wrong connector', 'Too much current'], answer: 1, explain: 'The Pi runs only at 5 V; 27 W phone chargers reach 27 W at 9 V, not 5 V.' },
    ],
    library: ['usb-docs', 'usb-pd', 'usb-80g', 'iec-62680'],
  },
  {
    id: 'B7',
    part: 'B',
    title: 'Ethernet: MAC–PHY interfaces and PHYs',
    summary: 'MII/RMII/RGMII/SGMII, line coding, and the RGMII delay that breaks most SBC bring-ups.',
    objectives: [
      'Compare MII, RMII, RGMII, SGMII and MDIO (Clause 22/45).',
      'Know 100BASE-TX (4B5B + MLT-3, 125 Mbaud) and 1000BASE-T (PAM-5, echo cancellation).',
      'Position single-pair 10BASE-T1S/T1L (IEEE 802.3cg).',
      'Place the RGMII 1.5–2 ns clock skew exactly once.',
    ],
    sections: [
      {
        h: 'MAC, PHY and the interface between them',
        p: [
          'The MAC (in the SoC/MCU) handles frames; the PHY handles line coding, equalization and the analog front end. RMII (2 bits at 50 MHz) dominates on MCUs; RGMII (4 bits DDR at 125 MHz) on SBCs; SGMII (1.25 Gbaud serial) with switches and FPGAs. MDIO is the management bus to PHY registers.',
          '100BASE-TX maps 4 bits to 5-bit codes (125 Mbaud) and uses three-level MLT-3 to lower the fundamental frequency. 1000BASE-T runs PAM-5 at 125 Mbaud on all four pairs in both directions simultaneously, requiring echo and NEXT cancellation, which is a DSP-heavy analog front end any SerDes designer will recognize.',
        ],
      },
      {
        h: 'The RGMII delay',
        p: [
          'RGMII clock and data leave the transmitter edge-aligned; the receiver needs the clock shifted ~1.5–2 ns. That delay can come from PCB routing, the MAC, or the PHY, and must be added exactly once per direction. In Linux device tree, `phy-mode = "rgmii-id"` asks the PHY to insert both delays; `"rgmii"` means none. A double delay (~4 ns, half the 8 ns period) lands sampling on edges: link up, autonegotiation fine, gigabit traffic broken.',
        ],
      },
    ],
    equations: [
      { label: 'Parallel interface rate', tex: 'R = w \\cdot f \\cdot (2 \\text{ if DDR})', std: true },
      { label: '100BASE-TX symbol rate', tex: '100\\,\\text{Mb/s}\\times\\tfrac{5}{4} = 125\\,\\text{Mbaud}' },
    ],
    interactives: [
      { type: 'WALK', id: 'walk-rgmii' },
      { type: 'MATRIX', id: 'matrix-eth-mii' },
    ],
    quiz: [
      { q: 'Gigabit link comes up but no traffic passes; 100 Mb/s works. First suspect?', options: ['Cable', 'RGMII delay configured on both MAC and PHY (or neither)', 'MAC address', 'MTU'], answer: 1, explain: 'At 125 MHz DDR the timing window is tight; at 25 MHz it is forgiving.' },
      { q: 'RMII uses:', options: ['4 bits at 25 MHz', '2 bits at 50 MHz with a shared reference clock', '4 bits DDR at 125 MHz', 'SerDes'], answer: 1, explain: 'Reduced MII: 2 bits at 50 MHz.' },
    ],
    library: ['rgmii-v2', 'ieee-8023cg', 'ti-snla076'],
  },
  {
    id: 'B8',
    part: 'B',
    title: 'PCI Express',
    summary: 'Generations and encodings, link training and equalization, and real embedded links (Pi 5 x1, K3 Gen1 fallback).',
    objectives: [
      'Know the generation ladder: Gen1/2 8b/10b; Gen3–5 128b/130b; Gen6 PAM4 + FEC + FLIT; Gen7 128 GT/s (June 2025); Gen8 256 GT/s draft.',
      'Understand LTSSM, equalization presets and TLP/DLLP overhead.',
      'Diagnose why a link trains down.',
    ],
    sections: [
      {
        h: 'From 8b/10b to PAM4 with FEC',
        p: [
          'Each generation doubles the transfer rate. Gen3 moved from 8b/10b (20 % overhead) to 128b/130b (1.5 %) to double bandwidth with only 60 % more baud. Gen6 kept 32 GBaud but switched to PAM4 at 64 GT/s; each PAM4 eye is one third the height (≈ 9.5 dB SNR penalty), so a lightweight FEC and fixed-size FLIT framing were added, accepting a small latency cost. Gen7 (128 GT/s) was released in June 2025; Gen8 targets 256 GT/s with Draft 0.5 published in May 2026 and a final spec targeted for 2028.',
          'Usable bandwidth per lane per direction is roughly GT/s × encoding efficiency / 8 (250 MB/s, 500 MB/s, ≈ 985 MB/s, ≈ 1.97 GB/s, ≈ 3.94 GB/s for Gen1–5), minus 10–20 % for TLP headers, DLLPs and flow control.',
        ],
      },
      {
        h: 'Link training in practice',
        p: [
          'Every link starts at Gen1 through Detect → Polling → Configuration → L0, then retrains to higher speeds through Recovery with equalization phases (TX FFE presets, RX CTLE/DFE adaptation). Marginal channels, firmware caps or immature drivers leave links at lower speed or width. The Raspberry Pi 5 exposes one Gen2 x1 lane (Gen3 can be forced, unsupported). Early SpacemiT K3 tests saw an NVMe link train at Gen1 instead of Gen3, a typical new-SoC software maturity issue.',
        ],
      },
    ],
    equations: [
      { label: 'Per-lane bandwidth', tex: 'B_{lane} = \\frac{GT/s \\cdot \\eta_{enc}}{8}', std: true },
      { label: 'Encoding efficiency', tex: '\\eta_{8b/10b} = 0.8,\\quad \\eta_{128b/130b} = 0.985' },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-pcie' },
      { type: 'SIM', id: 'sim-eye-pam4' },
      { type: 'WALK', id: 'walk-ltssm' },
    ],
    quiz: [
      { q: 'Raw bandwidth of PCIe Gen2 x1 per direction?', options: ['250 MB/s', '500 MB/s', '985 MB/s', '1 GB/s'], answer: 1, explain: '5 GT/s × 0.8 / 8 = 500 MB/s.' },
      { q: 'Why did PCIe 6.0 add FEC?', options: ['To reduce latency', 'PAM4 reduces eye height ~3× (≈ 9.5 dB), raising raw BER', 'For encryption', 'Because of 128b/130b'], answer: 1, explain: 'The SNR penalty of PAM4 pushes raw BER to ~1e-6; FEC restores reliability.' },
      { q: '`lspci -vv` shows LnkCap 8GT/s x4 but LnkSta 2.5GT/s x4. This means:', options: ['Link failed', 'Link trained at Gen1 width x4: speed change failed or is capped', 'Device is Gen1 only', 'Lane failure'], answer: 1, explain: 'Width is fine; the speed change (Recovery/EQ) did not happen.' },
    ],
    library: ['pcisig-specs', 'toms-pcie8', 'sij-pcie8', 'hpcwire-pcie7', 'cnx-k3-bench'],
  },
  {
    id: 'B9',
    part: 'B',
    title: 'MIPI D-PHY, C-PHY, CSI-2 and DSI',
    summary: 'Camera and display links: LP/HS state machines, trio coding, and lane budgets.',
    objectives: [
      'Describe D-PHY: clock lane + 1–4 data lanes, LP signalling vs ~200 mV HS; v3.6 reaches 9 Gb/s/lane (standard channel).',
      'Describe C-PHY trios with embedded clock (≈ 2.28 bits/symbol; v3.0 18-wirestate coding).',
      'Size a camera link from resolution, frame rate and pixel format.',
    ],
    sections: [
      {
        h: 'D-PHY: two modes on one pair',
        p: [
          'Each D-PHY lane toggles between low-power single-ended signalling (for control, escape mode and lane turnaround) and high-speed SLVS-like differential signalling with ~200 mV swing and 100 Ω termination, enabled only during bursts. A source-synchronous clock lane accompanies 1–4 data lanes. D-PHY v3.6 (3Q2025) specifies up to 9 Gb/s per lane on a standard channel and 11 Gb/s on a short channel.',
        ],
      },
      {
        h: 'C-PHY and the protocol layers',
        p: [
          'C-PHY uses three-wire trios driving one of six wire states per symbol, with a guaranteed transition every symbol, so the clock is embedded and no clock lane is needed. Through v2.1 it packs 16 bits into 7 symbols (≈ 2.28 bits/symbol); v3.0 adds 18-wirestate coding for a higher factor (3.556 per the MIPI table).',
          'CSI-2 (cameras) and DSI (displays) define packets (short packets for frame/line sync, long packets for pixel data) above either PHY. A lane budget must include blanking and packet overhead; 4Kp60 RAW10 needs ≈ 6 Gb/s, i.e. 4 lanes at ≥ 1.5 Gb/s.',
        ],
      },
    ],
    equations: [
      { label: 'Camera link budget', tex: 'W\\cdot H\\cdot fps\\cdot bpp\\cdot(1 + \\text{overhead}) \\le N_{lanes}\\cdot R_{lane}', std: true },
      { label: 'C-PHY (v1–v2.1)', tex: '16\\ \\text{bits}/7\\ \\text{symbols} \\approx 2.28\\ \\text{bits/symbol}' },
    ],
    interactives: [
      { type: 'WALK', id: 'walk-dphy' },
      { type: 'CALC', id: 'calc-camera' },
    ],
    quiz: [
      { q: 'Lanes needed for 4Kp60 RAW10 with 20 % overhead at 1.5 Gb/s per lane?', options: ['2', '3', '4', '8'], answer: 2, explain: '3840×2160×60×10×1.2 ≈ 5.97 Gb/s → 4 lanes.' },
      { q: 'Why does C-PHY need no clock lane?', options: ['It uses PAM4', 'Every symbol has a guaranteed state transition, so the receiver recovers the clock', 'It runs slower', 'Clock is sent on CC'], answer: 1, explain: 'The trio coding guarantees transitions per symbol.' },
      { q: 'D-PHY receivers enable termination during:', options: ['LP-11', 'HS bursts only', 'Always', 'Escape mode'], answer: 1, explain: 'Termination is switched on after LP-00 for HS and off in LP.' },
    ],
    library: ['mipi-dphy-table', 'mipi-cphy-table', 'mipi-csi2-table', 'mipi-dphy3-pr'],
  },
  {
    id: 'B10',
    part: 'B',
    title: 'SD/SDIO/eMMC and JTAG/SWD',
    summary: 'Storage buses with voltage switching, and the debug ports that every board needs.',
    objectives: [
      'Know SD modes (Default 25 MHz, HS 50 MHz, UHS-I SDR104 at 208 MHz/1.8 V, UHS-II, SD Express) and eMMC HS400.',
      'Step the IEEE 1149.1 TAP controller; know cJTAG 1149.7.',
      'Describe Arm SWD packets into ADIv5/v6 debug access ports.',
    ],
    sections: [
      {
        h: 'SD and eMMC',
        p: [
          'SD starts at 3.3 V signalling and slow clocks for identification, then switches to 1.8 V I/O (CMD11) to reach UHS-I rates up to SDR104 (208 MHz × 4 bits = 104 MB/s). eMMC 5.1 HS400 runs 8 bits DDR at 200 MHz with a data strobe for 400 MB/s. Commands and data carry CRC7/CRC16. SD Express tunnels NVMe over PCIe for much higher rates.',
        ],
      },
      {
        h: 'JTAG and SWD',
        p: [
          'JTAG uses TCK, TMS, TDI, TDO (+ optional TRST). A 16-state TAP controller, driven only by TMS on TCK rising edges, selects instruction (IR) and data (DR) scans; five TMS = 1 clocks reach Test-Logic-Reset from any state. Arm SWD reduces this to two pins (SWCLK, bidirectional SWDIO) carrying request/ACK/data packets into the Debug Access Port, from which Access Ports reach memory and core debug registers.',
        ],
      },
    ],
    equations: [{ label: 'Bus throughput', tex: 'B = \\frac{f \\cdot w \\cdot (2 \\text{ if DDR})}{8}', std: true }],
    interactives: [
      { type: 'WALK', id: 'walk-jtag' },
      { type: 'CALC', id: 'calc-storage' },
      { type: 'WALK', id: 'walk-swd' },
    ],
    quiz: [
      { q: 'From Test-Logic-Reset, which TMS sequence reaches Shift-DR?', options: ['0,1,0,0', '1,1,0,0', '0,0,1,0', '1,0,1,0'], answer: 0, explain: 'TLR -0-> Run-Test/Idle -1-> Select-DR -0-> Capture-DR -0-> Shift-DR.' },
      { q: 'Why does UHS-I require a 3.3 V → 1.8 V switch?', options: ['Power saving only', 'Lower swing enables faster, cleaner edges at 208 MHz', 'Card detect', 'Compatibility with eMMC'], answer: 1, explain: 'Lower voltage swing reduces edge time and switching noise at high clock rates.' },
      { q: 'eMMC HS400 throughput?', options: ['100 MB/s', '200 MB/s', '400 MB/s', '800 MB/s'], answer: 2, explain: '200 MHz × 8 bits × 2 (DDR) / 8 = 400 MB/s.' },
    ],
    library: ['sd-simplified', 'jedec-jesd84', 'ieee-1149-1', 'arm-adiv6'],
  },
];
