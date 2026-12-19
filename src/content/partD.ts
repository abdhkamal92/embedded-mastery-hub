import type { Chapter } from './types';

export const partD: Chapter[] = [
  {
    id: 'D1',
    part: 'D',
    title: 'The 2026 MCU landscape and what is superseded',
    summary: 'Who makes what, which parts replaced which, and the new 2025–2026 releases.',
    objectives: [
      'Place each family on an ISA, performance and radio map.',
      'Know the legacy flags: RP2040 → RP2350, Xtensa ESP32/S3 → RISC-V parts, nRF52 → nRF54L, ATmega328P as a teaching baseline, Nordic Partition Manager deprecated.',
      'Know the new parts: ESP32-C5, P4, S31/E22/H21, STM32N6, nRF54LM20B, Arduino UNO Q.',
    ],
    sections: [
      {
        h: 'The map',
        p: [
          'Raspberry Pi\'s **RP2350** boots either two Cortex-M33 or two Hazard3 RISC-V cores from the same die, has 520 KB SRAM, three PIO blocks (12 state machines), signed boot with OTP keys and glitch detectors, and a production promise to at least 2045. **Espressif** has moved to RISC-V: ESP32-C5 (dual-band Wi-Fi 6, BLE 5, 802.15.4) entered mass production in May 2025; ESP32-P4 is a radio-less 400 MHz dual-core with MIPI CSI/DSI, ISP and H.264 that pairs with a C-series companion via ESP-Hosted; S31, E22 and H21 were announced in 2026.',
          '**ST** spans the C0 (cheapest) to H7 and the STM32N6: an 800 MHz Cortex-M55 with a Neural-ART NPU and 4.2 MB RAM but no internal flash, so it behaves like an MPU booting from external Octo/Hexa-SPI flash. **Nordic** nRF54L15 has been in volume since Dec 2024 and replaces nRF52; NCS v3.3 (Apr 2026) adds nRF54LM20B with an "Axon" NPU and deprecates Partition Manager in favour of devicetree partitions. **Arduino** was announced to be acquired by Qualcomm (Oct 2025) alongside the UNO Q, a Linux SoC plus an STM32U585 running Arduino Core on Zephyr.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'MATRIX', id: 'matrix-mcu-family' },
      { type: '3D', id: '3d-pico2' },
    ],
    quiz: [
      { q: 'Which new Espressif SoC has no radio?', options: ['ESP32-C5', 'ESP32-P4', 'ESP32-C6', 'ESP32-H2'], answer: 1, explain: 'P4 is an application processor-class MCU; wireless comes from a companion via ESP-Hosted.' },
      { q: 'The current successor for new nRF52 designs is:', options: ['nRF53', 'nRF54L', 'nRF91', 'ESP32-H2'], answer: 1, explain: 'nRF54L series, widely available since late 2024.' },
      { q: 'Why does STM32N6 behave more like an MPU?', options: ['It runs Linux', 'It has no internal flash and boots from external memory', 'It has an MMU', 'It has 8 cores'], answer: 1, explain: 'Code lives in external xSPI flash and runs from RAM/XIP.' },
    ],
    library: ['esp-c5-mp', 'esp-p4', 'esp-s31', 'esp-e22', 'st-n6-series', 'st-n645-ds', 'rpi-rp2350-brief', 'nordic-nrf54l-avail', 'arduino-uno-q'],
  },
  {
    id: 'D2',
    part: 'D',
    title: 'Core architecture and the exception model',
    summary: 'Armv6-M to Armv8-M and RISC-V, the NVIC, and how interrupts really nest.',
    objectives: [
      'Contrast Armv6-M (M0+), Armv7-M (M4F/M7), Armv8-M (M33/M55 with TrustZone) and RISC-V (Hazard3, Espressif cores).',
      'Explain NVIC priority grouping, preemption, tail-chaining and late arrival.',
      'Estimate worst-case interrupt response.',
    ],
    sections: [
      {
        h: 'Profiles and what they buy you',
        p: [
          'Armv6-M (Cortex-M0+) is minimal: no divide, no bit-field instructions, 4 priority levels typical. Armv7-M adds the full Thumb-2 ISA, hardware divide, optional FPU (M4F) and caches/TCM (M7). Armv8-M Mainline (M33, M55) adds TrustZone-M security states, stack-limit registers and removes bit-banding. RISC-V cores replace the NVIC with CLINT/PLIC/CLIC-style controllers; Hazard3 on RP2350 uses a custom interrupt controller with similar nesting semantics.',
          'On Cortex-M, exception entry automatically stacks R0–R3, R12, LR, PC and xPSR, so ISRs are plain C functions. Lower priority **numbers** mean higher urgency. Tail-chaining skips the unstack/restack when one ISR follows another; late arrival lets a higher-priority interrupt that arrives during stacking take over the already-stacked context.',
        ],
      },
    ],
    equations: [
      { label: 'Interrupt response', tex: 't_{resp} \\approx \\frac{N_{latency} + N_{wait}}{f_{CPU}}', note: 'Quoted 12 cycles (M3/M4) and ~15 (M0+) must be checked in the Arm TRMs; flash wait states add to it.' },
      { label: 'Worst case', tex: 't_{wc} = t_{resp} + \\sum_{\\text{higher prio}} C_i', std: true },
    ],
    interactives: [
      { type: 'DND', id: 'dnd-nvic' },
      { type: 'CODE', id: 'code-mcu' },
    ],
    quiz: [
      { q: 'Two IRQs with equal priority: the second arrives while the first ISR runs. What happens?', options: ['Second preempts first', 'Second pends and is tail-chained after the first', 'Second is lost', 'Both run in parallel'], answer: 1, explain: 'Equal priority never preempts.' },
      { q: 'Why did Armv8-M drop bit-banding?', options: ['Patent issues', 'Conflicts with TrustZone memory partitioning and was rarely needed with atomic/exclusive instructions', 'Too slow', 'RISC-V compatibility'], answer: 1, explain: 'Alias regions complicate security attribution; LDREX/STREX and set/clear registers cover the use cases.' },
      { q: 'In Cortex-M priority, which is more urgent?', options: ['Priority 7', 'Priority 0', 'They are equal', 'Depends on IRQ number'], answer: 1, explain: 'Lower numeric value = higher priority.' },
    ],
    library: ['arm-cortexm-docs', 'rpi-rp2350-ds'],
    verify: ['Cortex-M interrupt latency cycle counts (TRM).'],
  },
  {
    id: 'D3',
    part: 'D',
    title: 'Memory system: flash vs XIP, TCM, SRAM banking and DMA',
    summary: 'Where code and data live determines determinism and bandwidth.',
    objectives: [
      'Compare on-chip flash with XIP from QSPI/OSPI through a cache (RP2350 flashless except RP2354; STM32N6 external flash).',
      'Use TCM, banked SRAM (10 banks on RP2350) and DMA double-buffering.',
      'Explain why an ISR in XIP flash can miss its deadline.',
    ],
    sections: [
      {
        h: 'XIP is fast until it misses',
        p: [
          'Flashless MCUs execute in place from serial flash through a small cache (16 KB on RP2350). Hits run at core speed; a miss costs a QSPI line fill of tens of cycles, during which the core stalls. Hot loops and ISRs should be copied to SRAM. ESP32-P4 uses 768 KB of HP SRAM partly as cache plus an 8 KB zero-wait TCM; on-chip flash MCUs instead insert wait states as SYSCLK rises.',
          'Multiple SRAM banks let DMA and cores access memory simultaneously without contention: place DMA buffers and stacks in different banks. Circular and ping-pong DMA (ADC → buffer A while CPU processes buffer B) are the standard real-time patterns.',
        ],
      },
    ],
    equations: [
      { label: 'Average memory access time', tex: 'AMAT = h\\,t_{hit} + (1-h)\\,t_{miss}', std: true },
      { label: 'Flash wait states', tex: 'WS \\approx \\lceil f_{sys}\\,t_{acc} \\rceil - 1', std: true, note: 'Check the RM table for your voltage range.' },
    ],
    interactives: [{ type: 'SIM', id: 'sim-cache' }],
    quiz: [
      { q: 'Hit rate 90 %, hit 1 cycle, miss 60 cycles. AMAT?', options: ['1.6', '6.9', '7.0', '60'], answer: 1, explain: '0.9 × 1 + 0.1 × 60 = 6.9 cycles.' },
      { q: 'An ISR running from XIP flash occasionally misses a deadline. Best fix?', options: ['Raise its priority', 'Place the ISR and its data in SRAM', 'Increase flash clock', 'Disable the cache'], answer: 1, explain: 'Removes cache-miss stalls from the critical path.' },
    ],
    library: ['rpi-rp2350-brief', 'esp-p4', 'st-n6-blog'],
  },
  {
    id: 'D4',
    part: 'D',
    title: 'Clocks, oscillators and PLLs (analog deep dive)',
    summary: 'Crystal loading, PLL dividers, wait states, and why jitter caps ADC SNR.',
    objectives: [
      'Trace the clock tree from HSE/HSI/LSE through PLL dividers to bus prescalers.',
      'Size crystal load capacitors and check oscillator gain margin.',
      'Relate PLL jitter to ADC SNR.',
    ],
    sections: [
      {
        h: 'Crystal oscillators are Pierce circuits',
        p: [
          'The MCU provides an inverting amplifier; the crystal plus two load capacitors form the π-network. The crystal is cut for a specified load $C_L$; the effective load is the series combination of C1 and C2 plus stray capacitance. With $C_1 = C_2$: $C_{1,2} = 2(C_L - C_{stray})$. Too much load pulls frequency low and raises the required transconductance; ST AN2867 recommends a gain margin (negative resistance vs ESR) of at least ~5.',
          'Internal RC oscillators (HSI/MSI) are trimmed to ±1 % or so but drift with temperature, fine for UART only with care and useless for USB unless trimmed by SOF (clock recovery).',
        ],
      },
      {
        h: 'PLLs, wait states and jitter',
        p: [
          'A PLL divides the input (M) to the phase-detector range, multiplies in the VCO (N), and divides outputs (P/Q/R). Each stage has legal ranges in the reference manual. Raising SYSCLK may require more flash wait states and a higher core voltage range.',
          'For data converters, sampling-clock jitter appears as noise proportional to signal slope: $SNR_j = -20\\log_{10}(2\\pi f_{in} t_j)$. A 12-bit ADC (74 dB) at 100 kHz input tolerates only ≈ 320 ps rms, and a 16-bit ADC at 1 MHz needs < 20 ps, which is why ADC clocks should come from a clean source, not a heavily dithered PLL output.',
        ],
      },
    ],
    equations: [
      { label: 'Crystal load', tex: 'C_L = \\frac{C_1C_2}{C_1 + C_2} + C_{stray} \\Rightarrow C_1 = C_2 = 2(C_L - C_{stray})' },
      { label: 'PLL', tex: 'f_{VCO} = f_{in}\\frac{N}{M},\\qquad f_{out} = \\frac{f_{VCO}}{P}' },
      { label: 'Jitter-limited SNR', tex: 'SNR_j = -20\\log_{10}(2\\pi f_{in} t_j)', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-crystal' },
      { type: 'SIM', id: 'sim-jitter-snr' },
    ],
    quiz: [
      { q: '12 pF crystal, 4 pF stray. C1 = C2 = ?', options: ['8 pF', '12 pF', '16 pF', '24 pF'], answer: 2, explain: '2 × (12 − 4) = 16 pF.' },
      { q: 'Max rms jitter for 74 dB SNR (≈ 12-bit) at 100 kHz input?', options: ['~3 ns', '~320 ps', '~32 ps', '~3 ps'], answer: 1, explain: 't_j = 10^(−74/20)/(2π·1e5) ≈ 316 ps.' },
    ],
    library: ['st-an2867', 'stm32-rms'],
    verify: ['AN2867 URL and gain-margin recommendation; STM32 RM numbers.'],
  },
  {
    id: 'D5',
    part: 'D',
    title: 'GPIO electrical, timers, PWM and capture',
    summary: 'Pins as analog circuits, and timers as the MCU\'s precision instruments.',
    objectives: [
      'Configure drive strength, slew, Schmitt inputs, pulls and 5 V-tolerant (FT) pins; respect injection limits.',
      'Use PSC/ARR/CCR mechanics, input capture, and the PWM frequency-vs-resolution trade-off.',
    ],
    sections: [
      {
        h: 'Pins',
        p: [
          'Output drivers are sized CMOS inverters with selectable strength/slew. Faster edges ring and radiate on long traces; choose the slowest slew that meets timing. Inputs can enable Schmitt triggers for slow edges. Internal pulls are weak (tens of kΩ) and unsuitable for fast I2C. "FT" pins tolerate 5 V only when VDD is present; injection current into any pin (through clamps) must stay within datasheet limits.',
        ],
      },
      {
        h: 'Timers',
        p: [
          'A general-purpose timer counts timer-clock ticks divided by PSC+1 up to ARR, then reloads. Compare registers (CCR) set PWM duty; input capture latches the counter on an edge for frequency or pulse measurement. Because $f_{PWM}\\cdot 2^N \\le f_{TIM}$, frequency and resolution trade off: 170 MHz gives ~13 bits at 20 kHz but only 8 bits at 664 kHz. Center-aligned (phase-correct) mode halves the frequency but places pulses symmetrically, useful for motor control and current sampling.',
        ],
      },
    ],
    equations: [
      { label: 'PWM', tex: 'f_{PWM} = \\frac{f_{TIM}}{(PSC+1)(ARR+1)},\\quad D = \\frac{CCR}{ARR+1},\\quad N = \\log_2(ARR+1)' },
      { label: 'RP2350 PWM (verify)', tex: 'f = \\frac{f_{sys}}{(TOP+1)(DIV_{INT} + DIV_{FRAC}/16)}' },
    ],
    interactives: [{ type: 'CALC', id: 'calc-pwm' }],
    quiz: [
      { q: 'Best duty resolution at 20 kHz from a 170 MHz timer clock?', options: ['8 bit', '10 bit', '~13 bit', '16 bit'], answer: 2, explain: '170e6/20e3 = 8500 counts → log2(8500) ≈ 13.05 bits.' },
      { q: 'Why choose the slowest adequate GPIO slew rate?', options: ['Saves flash', 'Reduces ringing, EMI and ground bounce', 'Increases drive current', 'Required for PWM'], answer: 1, explain: 'Edge rate sets the spectral content.' },
    ],
    library: ['rpi-rp2350-ds', 'stm32-rms'],
  },
  {
    id: 'D6',
    part: 'D',
    title: 'ADC deep dive: SAR, settling, ENOB, oversampling',
    summary: 'The centerpiece for analog engineers: what limits the bits you actually get.',
    objectives: [
      'Explain SAR architecture (cap-DAC, comparator, S/H) and charge kickback.',
      'Compute required sample time vs source impedance.',
      'Distinguish headline resolution from ENOB; budget quantization, thermal, reference and jitter noise.',
      'Know when oversampling works (noise ≥ ~1 LSB or dither) and when it cannot.',
    ],
    sections: [
      {
        h: 'Sampling is an RC problem',
        p: [
          'During acquisition the sampling capacitor (a few pF) connects through the switch resistance to the pin. Whatever charge state it held from the previous conversion must settle to within ½ LSB of the new input: $t_s \\ge (N+1)\\ln 2\\,(R_{src} + R_{sw})(C_S + C_{pin})$. For 12 bits that is ≈ 9 time constants. High-impedance dividers (100 kΩ) therefore need long sample times, a buffer op-amp, or an external reservoir capacitor (≫ C_S) that supplies the kickback charge, at the cost of bandwidth.',
          'ST expresses the same physics as a maximum allowed source resistance for a given sampling time (AN2834 and family datasheets).',
        ],
      },
      {
        h: 'Headline bits vs effective bits',
        p: [
          'Ideal quantization gives $SNR = 6.02N + 1.76$ dB. Real converters add thermal noise, reference noise, DNL/INL, supply coupling and clock jitter; ENOB = (SINAD − 1.76)/6.02. A "14-bit" MCU ADC such as the RA4M1 on the UNO R4 ("up to 14-bit") typically delivers several bits fewer in practice; measure it.',
          'Oversampling by OSR and averaging reduces white noise by $10\\log_{10}(OSR)$ dB, i.e. one bit per 4×, but only if the noise is large enough to dither the quantizer (≥ ~0.5–1 LSB rms) and uncorrelated. It does nothing for INL or correlated interference.',
        ],
      },
    ],
    equations: [
      { label: 'Quantization', tex: 'LSB = \\frac{V_{REF}}{2^N},\\quad \\sigma_q = \\frac{LSB}{\\sqrt{12}},\\quad SNR_{ideal} = 6.02N + 1.76\\,\\text{dB}' },
      { label: 'ENOB', tex: 'ENOB = \\frac{SINAD - 1.76}{6.02}' },
      { label: 'Settling', tex: 't_s \\ge (N+1)\\ln 2\\,(R_{src}+R_{sw})(C_S+C_{pin})', std: true },
      { label: 'Oversampling', tex: '\\Delta SNR = 10\\log_{10}(OSR)\\ \\text{dB} \\Rightarrow \\tfrac{1}{2}\\log_2(OSR)\\ \\text{bits}', std: true },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-adc' },
      { type: 'CALC', id: 'calc-oversample' },
      { type: 'CODE', id: 'code-enob' },
    ],
    quiz: [
      { q: 'Why does a "14-bit" MCU ADC rarely deliver 14 ENOB?', options: ['Firmware bug', 'Thermal, reference, supply and jitter noise plus INL/DNL reduce SINAD', 'Bits are rounded', 'It is actually 12-bit'], answer: 1, explain: 'ENOB reflects total noise and distortion, not code width.' },
      { q: '12-bit, C_S + C_pin = 5 pF, R_sw = 1 kΩ, t_s = 0.5 µs. Approximate max R_src?', options: ['~10 kΩ', '~11 kΩ', '~100 kΩ', '~1 kΩ'], answer: 1, explain: 'R_total ≤ 0.5 µs/(13·0.693·5 pF) ≈ 11.1 kΩ → R_src ≈ 10.1 kΩ. Closest: ~11 kΩ total / ~10 kΩ source.' },
      { q: 'Oversampling by 16× and averaging gains how many bits (if properly dithered)?', options: ['1', '2', '4', '16'], answer: 1, explain: '½·log2(16) = 2 bits.' },
      { q: 'An ADC with 0.1 LSB rms noise is oversampled 64×. Result?', options: ['+3 bits', 'Little or no gain: the quantizer is not dithered', '+6 bits', '+1 bit'], answer: 1, explain: 'Without noise spanning multiple codes, averaging repeats the same code.' },
    ],
    library: ['arduino-abx00080', 'st-an2834', 'espressif-docs', 'rpi-rp2350-ds'],
    verify: ['ST R_AIN,max formula form vs AN2834; RP2350 ADC ENOB.'],
  },
  {
    id: 'D7',
    part: 'D',
    title: 'DAC, comparators, op-amps, RTC and watchdog',
    summary: 'The supporting analog and safety blocks (per-family specs still to be sourced).',
    objectives: [
      'Understand on-chip DAC architectures and reconstruction filtering.',
      'Use comparators with hysteresis and internal op-amp/PGA blocks (STM32G4-class).',
      'Configure RTC calibration and independent vs window watchdogs.',
    ],
    sections: [
      {
        h: 'Analog helpers',
        p: [
          'MCU DACs are usually resistor-string or R-2R with an output buffer; a zero-order hold produces images at $k f_s \\pm f_{out}$ with a sinc envelope, so a reconstruction filter is needed for clean waveforms. Comparators with programmable hysteresis and blanking enable cycle-by-cycle current limiting in motor and power control. STM32G4-class parts integrate op-amps and PGAs that can be chained directly into fast ADCs.',
          '**This chapter needs per-family sourcing**: the research did not capture verified DAC/comparator/op-amp specs.',
        ],
      },
      {
        h: 'Time and safety',
        p: [
          'An RTC driven by a 32.768 kHz crystal drifts by (ppm × 0.0864) s/day; digital calibration trims it. Independent watchdogs run from the low-speed RC (LSI), whose tolerance can be tens of percent: compute the shortest possible timeout. Window watchdogs also reset if kicked too early, catching runaway loops that kick continuously.',
        ],
      },
    ],
    equations: [
      { label: 'Watchdog timeout', tex: 't_{WDT} = \\frac{\\text{prescaler}\\cdot\\text{reload}}{f_{LSI}}', std: true },
      { label: 'RTC drift', tex: '\\text{drift [s/day]} = \\text{ppm}\\times 0.0864', std: true },
    ],
    interactives: [{ type: 'CALC', id: 'calc-watchdog' }],
    quiz: [
      { q: 'A 20 ppm RTC crystal drifts about how much per day?', options: ['0.17 s', '1.7 s', '17 s', '0.017 s'], answer: 1, explain: '20 × 0.0864 = 1.73 s/day.' },
      { q: 'Images of a ZOH DAC appear at:', options: ['Only at f_out', 'k·f_s ± f_out, sinc-weighted', 'DC', 'f_s/2 only'], answer: 1, explain: 'Sampling replicates the spectrum around multiples of f_s.' },
    ],
    library: ['stm32-rms'],
    verify: ['Per-family DAC, comparator, op-amp, LSI tolerance specs.'],
  },
  {
    id: 'D8',
    part: 'D',
    title: 'Programmable I/O: RP2350 PIO and HSTX',
    summary: 'Tiny deterministic state machines that implement protocols in hardware.',
    objectives: [
      'Treat PIO as a programmable digital front end: 3 blocks × 4 state machines on RP2350.',
      'Use side-set, FIFOs, autopull and the fractional clock divider.',
      'Write WS2812 and UART-TX programs; position HSTX for DVI-class output.',
    ],
    sections: [
      {
        h: 'Nine instructions, cycle-exact',
        p: [
          'Each PIO state machine executes one 16-bit instruction per cycle from a shared 32-instruction memory: JMP, WAIT, IN, OUT, PUSH, PULL, MOV, IRQ, SET. Every instruction can add delay cycles and drive side-set pins simultaneously, so waveforms are exact multiples of the SM clock. TX/RX FIFOs (4 words, or 8 joined) connect to DMA; autopull refills the output shift register automatically after a threshold.',
          'The fractional divider sets the SM clock: at 150 MHz, 18.75 gives 8 MHz; with a 10-cycle bit loop that is 800 kHz for WS2812. Fractional division adds jitter (the period alternates between integer values), acceptable for LEDs, problematic for audio or video.',
          'HSTX on RP2350 is a separate high-speed serializer for DVI/TMDS-class output from GPIO.',
        ],
      },
    ],
    equations: [
      { label: 'State-machine clock', tex: 'f_{SM} = \\frac{f_{sys}}{DIV_{INT} + DIV_{FRAC}/256}', note: 'Fraction width: verify in the RP2350 datasheet.' },
      { label: 'Bit rate', tex: 'R = \\frac{f_{SM}}{\\text{cycles per bit}}' },
    ],
    interactives: [
      { type: 'CODE', id: 'code-pio' },
      { type: 'WALK', id: 'walk-pio' },
    ],
    quiz: [
      { q: 'Cycles per bit for 800 kHz at 150 MHz with divider 1?', options: ['150', '187.5', '18.75', '10'], answer: 1, explain: '150e6/800e3 = 187.5: not an integer, hence the divider-based approach with 10 cycles/bit.' },
      { q: 'What does the WS2812 program do when the TX FIFO runs empty?', options: ['Glitches high', 'Stalls on OUT with side-set low, producing the reset/latch', 'Restarts', 'Raises an IRQ only'], answer: 1, explain: 'Autopull stalls; side-set 0 holds the line low.' },
    ],
    library: ['rpi-rp2350-ds', 'rpi-pico-csdk', 'rpi-rp2350-docs'],
  },
  {
    id: 'D9',
    part: 'D',
    title: 'Wireless SoCs: BLE, Wi-Fi 6/6E, 802.15.4 and Matter/Thread',
    summary: 'Radio partitioning, protocols and link budgets.',
    objectives: [
      'Compare radio SoCs (ESP32-C5/C6/E22, nRF54L) and companion-radio designs (P4 + ESP-Hosted).',
      'Explain Matter over Thread and BLE Channel Sounding.',
      'Compute free-space link budgets and ranges.',
    ],
    sections: [
      {
        h: 'Radios and protocols',
        p: [
          'Integrated radio SoCs put the RF transceiver, baseband and protocol stack next to the application core. ESP32-C5 adds 5 GHz Wi-Fi 6 to BLE and 802.15.4; ESP32-E22 (CES 2026) targets tri-band Wi-Fi 6E 2×2 and BLE 6.0; nRF54L adds BLE Channel Sounding for phase-based ranging. Matter is an application layer that runs over Wi-Fi, Ethernet or Thread (802.15.4 mesh), with BLE for commissioning.',
          'Link budgets start with free-space path loss: at 2.44 GHz and 30 m, FSPL ≈ 69.7 dB. Moving to 5 GHz at the same margin loses ≈ 6.2 dB, about half the free-space range, before walls make it worse.',
        ],
      },
    ],
    equations: [
      { label: 'Free-space path loss', tex: 'FSPL\\,[\\text{dB}] = 20\\log_{10}d + 20\\log_{10}f - 147.55\\ \\ (d\\ \\text{in m}, f\\ \\text{in Hz})', std: true },
      { label: 'Received power', tex: 'P_{rx} = P_{tx} + G_{tx} + G_{rx} - FSPL', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-link-budget' },
      { type: 'MATRIX', id: 'matrix-radio' },
    ],
    quiz: [
      { q: 'Equal link margin, 2.4 → 5 GHz. Free-space range changes by about:', options: ['×2', '×0.5', '×0.9', 'no change'], answer: 1, explain: 'FSPL ∝ 20log(f): +6.2 dB → distance ×10^(−6.2/20) ≈ 0.49.' },
      { q: 'What does Matter need for commissioning on most devices?', options: ['NFC', 'BLE', 'Zigbee', 'LoRa'], answer: 1, explain: 'BLE is used for onboarding; operation over Thread/Wi-Fi.' },
    ],
    library: ['elektor-ces2026', 'nordic-nrf54l15', 'esp-c5-mp'],
  },
  {
    id: 'D10',
    part: 'D',
    title: 'Software stacks: bare metal to RTOS (Arduino, MicroPython, Rust tracks)',
    summary: 'The abstraction ladder and when each rung is the right choice.',
    objectives: [
      'Move from register C with CMSIS to vendor HAL/SDK (STM32Cube, ESP-IDF v6.1, Pico SDK, NCS/Zephyr).',
      'Use an RTOS (FreeRTOS, Zephyr, Eclipse ThreadX) correctly: priorities, mutexes, schedulability.',
      'Know the Arduino, MicroPython/CircuitPython and Rust (embassy) alternatives.',
    ],
    sections: [
      {
        h: 'The ladder',
        p: [
          'Register-level C (with CMSIS device headers) gives full control and minimal code size. Vendor SDKs add drivers and middleware: ST Cube HAL/LL, Espressif ESP-IDF (on v6.1 in 2026, FreeRTOS-based), Raspberry Pi Pico SDK, and Nordic\'s nRF Connect SDK on Zephyr (v3.3 moved flash layout to devicetree partitions). Arduino and MicroPython trade control for speed of development; Rust with embassy offers async, memory safety and zero-cost HALs.',
          'An RTOS adds preemptive scheduling. Rate-monotonic priority assignment (shorter period → higher priority) is optimal for fixed priorities; the Liu–Layland bound $U \\le n(2^{1/n}-1)$ is a quick sufficient test, response-time analysis an exact one. Priority inversion (Mars Pathfinder) is solved with priority-inheritance mutexes.',
        ],
      },
    ],
    equations: [{ label: 'RMA bound', tex: 'U = \\sum \\frac{C_i}{T_i} \\le n\\left(2^{1/n} - 1\\right)', std: true }],
    interactives: [
      { type: 'CODE', id: 'code-mcu' },
      { type: 'WALK', id: 'walk-prio-inversion' },
      { type: 'CALC', id: 'calc-rma' },
    ],
    quiz: [
      { q: 'Tasks (C,T) = (1,4), (2,10), (3,20): U = 0.6. Liu–Layland bound for n = 3 ≈ 0.78. Verdict?', options: ['Schedulable', 'Not schedulable', 'Inconclusive', 'Need EDF'], answer: 0, explain: 'U ≤ bound is sufficient.' },
      { q: 'What fixes unbounded priority inversion on a shared mutex?', options: ['Bigger stacks', 'Priority inheritance (or ceiling) mutex', 'Disabling the watchdog', 'Round-robin'], answer: 1, explain: 'The holder inherits the waiter\'s priority so medium tasks cannot preempt it.' },
    ],
    library: ['esp-idf', 'nordic-ncs33', 'nordic-ncs30-mig', 'freertos', 'zephyr', 'micropython', 'embassy', 'threadx'],
  },
  {
    id: 'D11',
    part: 'D',
    title: 'Debug and toolchains',
    summary: 'Probes, protocols and the techniques that find real bugs.',
    objectives: [
      'Compare SWD and JTAG; CMSIS-DAP, J-Link and ST-LINK; OpenOCD and probe-rs.',
      'Use GDB with breakpoints, DWT watchpoints and stacked exception frames.',
      'Use ITM/SWO (absent on M0+) and RTT for printf-style tracing.',
    ],
    sections: [
      {
        h: 'From probe to insight',
        p: [
          'A probe translates USB to SWD/JTAG; OpenOCD or probe-rs translate GDB remote protocol to debug-port transactions. Hardware breakpoints (FPB) and data watchpoints (DWT comparators) are limited in number. ITM over SWO streams trace with negligible overhead on M3 and above; SEGGER RTT uses a RAM ring buffer read by the probe and works on any core.',
          'HardFaults are diagnosed from the stacked frame: find the active stack from EXC_RETURN in LR, read the stacked PC, and on Mainline cores decode CFSR/HFSR/BFAR/MMFAR.',
        ],
      },
    ],
    equations: [{ label: 'SWO bandwidth', tex: 'B_{SWO} = \\frac{f_{TRACECLK}}{\\text{prescaler}}', std: true }],
    interactives: [
      { type: 'WALK', id: 'walk-swd' },
      { type: 'WALK', id: 'walk-hardfault' },
    ],
    quiz: [
      { q: 'LR = 0xFFFFFFFD in a HardFault handler means the faulting context used:', options: ['MSP, handler mode', 'PSP, thread mode', 'MSP, thread mode', 'Secure state'], answer: 1, explain: 'EXC_RETURN 0xFFFFFFFD: return to thread mode using PSP (no FP frame).' },
      { q: 'Why is SWO unavailable for printf on a Cortex-M0+?', options: ['Too slow', 'M0+ has no ITM/SWO; use RTT or a UART', 'Licensing', 'It needs JTAG'], answer: 1, explain: 'ITM is a v7-M/v8-M Mainline feature.' },
    ],
    library: ['arm-adiv6', 'probe-rs'],
  },
  {
    id: 'D12',
    part: 'D',
    title: 'Low power and battery life',
    summary: 'Mode tables, always-on currents, and duty-cycle budgets.',
    objectives: [
      'Use run/sleep/stop/standby modes and LP cores (ESP32-C5/P4 LP-CPU).',
      'Account for regulator, reference and brown-out quiescent currents.',
      'Derate battery capacity for pulsed loads and temperature.',
    ],
    sections: [
      {
        h: 'Average current is everything',
        p: [
          'Battery life is set by $I_{avg} = \\sum I_k t_k / T$. At µA sleep levels, quiescent currents dominate: a 1 µA sleep MCU on an LDO with 50 µA Iq is a 51 µA system. On-chip DC-DC converters (RP2350, ESP32-H21) improve active efficiency; LP coprocessors keep sensing alive while main cores are off.',
          'Coin cells cannot deliver their rated capacity under 10–20 mA radio pulses; derate and add a reservoir capacitor. **Per-chip sleep currents in this chapter must be sourced from current datasheets before publishing.**',
        ],
      },
    ],
    equations: [
      { label: 'Average current and life', tex: 'I_{avg} = \\frac{\\sum I_k t_k}{T},\\qquad L = \\frac{C_{bat}\\,\\eta_{derate}}{I_{avg}}', std: true },
      { label: 'LDO efficiency', tex: '\\eta_{LDO} \\approx \\frac{V_{out}}{V_{in}}', std: true },
    ],
    interactives: [
      { type: 'DND', id: 'calc-battery' },
      { type: 'MATRIX', id: 'matrix-sleep' },
    ],
    quiz: [
      { q: 'MCU sleeps at 1 µA, LDO Iq = 50 µA. System sleep current?', options: ['1 µA', '~51 µA', '50 µA', '0.5 µA'], answer: 1, explain: 'The regulator\'s quiescent current adds directly.' },
      { q: 'A node draws 5 mA for 0.5 s and 4 µA for 59.5 s every minute. I_avg ≈ ?', options: ['~46 µA', '~5 mA', '~4 µA', '~460 µA'], answer: 0, explain: '(5 mA·0.5 + 0.004·59.5)/60 ≈ 0.0456 mA ≈ 46 µA.' },
    ],
    library: ['esp-c5-mp'],
    verify: ['Per-chip sleep currents (RP2350, ESP32-C5/C6, nRF54L15, STM32U5).'],
  },
  {
    id: 'D13',
    part: 'D',
    title: 'Security, secure boot and OTA',
    summary: 'Roots of trust, TrustZone-M, and update schemes that can roll back.',
    objectives: [
      'Explain TrustZone-M (SAU/IDAU, non-secure-callable veneers).',
      'Describe RP2350 security: signed boot, OTP key fingerprint, glitch detectors.',
      'Compare MCUboot A/B swap with single-slot RAM-load; build a valid flash partition map.',
    ],
    sections: [
      {
        h: 'Chain of trust',
        p: [
          'A secure boot chain starts in immutable ROM that verifies the next stage against a key anchored in OTP or fuses. RP2350 does this in mask ROM, adds glitch detectors against voltage/clock fault injection, and documents its security model in a white paper. ESP parts add flash encryption; ESP32-S31 adds a PUF.',
          'MCUboot verifies application images and implements upgrades: swap modes keep the previous image for rollback if the new one fails to confirm itself; single-slot and RAM-load modes save flash but lose automatic rollback. NCS 3.3 supports single-slot RAM-load.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'WALK', id: 'walk-secure-boot' },
      { type: 'DND', id: 'dnd-partitions' },
    ],
    quiz: [
      { q: 'A glitch detector protects against:', options: ['Firmware bugs', 'Voltage/clock fault injection that skips instructions like a signature check', 'Side channels in software', 'Flash wear'], answer: 1, explain: 'Fault injection attacks aim to corrupt execution of security checks.' },
      { q: 'MCUboot swap requires:', options: ['Two equal-size image slots (plus scratch for swap-scratch)', 'External flash', 'TrustZone', 'A PUF'], answer: 0, explain: 'Images are swapped between equally sized slots.' },
    ],
    library: ['rpi-rp2350-security', 'nordic-ncs33'],
  },
  {
    id: 'D14',
    part: 'D',
    title: 'Edge AI on MCUs',
    summary: 'NPU microcontrollers, quantization, and memory-bound vs compute-bound inference.',
    objectives: [
      'Compare NPU MCUs (STM32N6 Neural-ART, nRF54LM20B Axon, ESP32-P4 AI extensions).',
      'Estimate model footprint and latency.',
      'Recognize memory-bound inference.',
    ],
    sections: [
      {
        h: 'Fit first, then speed',
        p: [
          'INT8 quantization makes weights 1 byte per parameter; peak activation memory often dominates SRAM use. If weights do not fit in RAM they stream from external flash, and bandwidth, not MACs, sets latency. Vendor "TOPS/GOPS" figures are peak; real utilization is often 20–50 %. ST quotes STM32N6 Neural-ART at 600 GOPS in its blog text but "TOPS" in page metadata: an inconsistency to resolve before quoting.',
        ],
      },
    ],
    equations: [
      { label: 'Ops and latency', tex: '\\text{ops} = 2\\times\\text{MACs},\\qquad t \\approx \\frac{\\text{ops}}{\\text{peak}\\cdot u}', std: true },
      { label: 'Footprint', tex: 'M = \\text{params}\\cdot b + A_{peak}', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-model-fit' },
      { type: 'MATRIX', id: 'matrix-npu-mcu' },
    ],
    quiz: [
      { q: 'INT8 footprint of a 1M-parameter model\'s weights?', options: ['~1 MB', '~4 MB', '~0.5 MB', '~8 MB'], answer: 0, explain: '1 byte per parameter.' },
      { q: 'Why is NPU utilization usually far below peak?', options: ['Thermal throttling only', 'Memory bandwidth, unsupported ops falling back to CPU, and layer shapes that do not fill the array', 'Clock gating', 'Licensing'], answer: 1, explain: 'Data movement and operator coverage dominate.' },
    ],
    library: ['st-n6-blog', 'st-n645-ds', 'nordic-ncs33'],
    verify: ['STM32N6 NPU throughput (600 GOPS vs TOPS).'],
  },
  {
    id: 'D15',
    part: 'D',
    title: 'MCU selection capstone',
    summary: 'A weighted trade study you can defend when the requirements change.',
    objectives: ['Run a weighted trade study across compute, analog, radio, power, I/O, security, ecosystem, longevity and cost.', 'Check sensitivity to weights.'],
    sections: [
      {
        h: 'Method',
        p: [
          'Score each candidate 1–5 per criterion, weight criteria by project importance, and compute $\\sum w_i s_i / \\sum w_i$. Then perturb each weight by ±50 %: if the winner flips, your choice depends on a judgment call you should make explicit. Include lifecycle (RP2350 to 2045), toolchain/simulator support and the team\'s existing expertise.',
        ],
      },
    ],
    equations: [{ label: 'Weighted score', tex: 'S = \\frac{\\sum_i w_i s_i}{\\sum_i w_i}' }],
    interactives: [
      { type: 'MATRIX', id: 'matrix-mcu-select' },
      { type: 'CODE', id: 'code-mcu' },
    ],
    quiz: [{ q: 'Your winner flips when one weight changes by 30 %. What should you do?', options: ['Ignore it', 'Make that criterion\'s importance an explicit decision with stakeholders, or gather data to refine scores', 'Pick the runner-up', 'Add more criteria until it stabilizes'], answer: 1, explain: 'Fragile results signal that the decision hinges on that judgment.' }],
    library: ['wokwi-docs'],
  },
];
