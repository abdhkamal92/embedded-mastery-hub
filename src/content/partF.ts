import type { Chapter } from './types';

export const partF: Chapter[] = [
  {
    id: 'F1',
    part: 'F',
    title: 'The 2026 FPGA vendor landscape',
    summary: 'Altera independence, AMD Gen 2, Lattice Nexus 2, Efinix Titanium Edge, and what remains for teaching.',
    objectives: ['Map the 2026 refresh: hard LPDDR5/5X controllers, PCIe Gen4, PQC secure boot, 2045 lifecycles.', 'Know why "Intel FPGA" documentation is superseded.'],
    sections: [
      {
        h: 'Who is who in 2026',
        p: [
          '**Altera** is independent: Silver Lake completed a 51 % purchase on 15 Sept 2025, Intel keeps 49 %, and documentation moved to docs.altera.com. Agilex 3 and 5 are in production; Agilex 5 D-Series reaches 1.6M LEs with DDR5-5600 and post-quantum secure boot. **AMD** launched a "Gen 2" wave: Spartan UltraScale+ SU200P entered volume production in July 2026 (218K logic cells, 8 GTH at 16.3 Gb/s, PCIe Gen4 x8, LPDDR5X), Kintex UltraScale+ Gen 2 samples in Q4 2026, and Versal Prime Gen 2 pairs A78AE and R52 cores. **Lattice** Certus-N2 (Nexus 2, 16 nm) and **Efinix** Titanium Edge (June 2026) push low-end parts to 16 nm; **Microchip** PolarFire 2 was still "coming soon".',
          'For learning, Artix-7, iCE40 and ECP5 remain the platforms: cheap boards, huge communities, and (for iCE40/ECP5/Gowin) fully open toolchains.',
        ],
      },
    ],
    equations: [],
    interactives: [{ type: 'MATRIX', id: 'matrix-fpga-vendors' }],
    quiz: [
      { q: 'Who owns the majority of Altera since September 2025?', options: ['Intel', 'Silver Lake (51 %)', 'AMD', 'Lattice'], answer: 1, explain: 'Intel retains 49 %.' },
      { q: 'Spartan UltraScale+ SU200P transceivers run up to:', options: ['6.6 Gb/s', '12.5 Gb/s', '16.3 Gb/s', '28 Gb/s'], answer: 2, explain: '8× GTH at 16.3 Gb/s per AMD.' },
    ],
    library: ['cnx-ku-gen2', 'amd-versal-prime-g2', 'altera-agilex-pr', 'hackster-certus-n2', 'cnx-efinix-ti-edge', 'mouser-polarfire2', 'ed-electronica-2026', 'altera-docs', 'amd-spartan-blog', 'bw-altera-close'],
  },
  {
    id: 'F2',
    part: 'F',
    title: 'Fabric: LUTs, slices, carry, distributed RAM/SRL, BRAM/UltraRAM and DSP',
    summary: 'What the fabric is made of and how RTL maps onto it.',
    objectives: ['Describe the 7-series CLB (UG474): LUT6, flip-flops, carry, wide muxes; SLICEM RAM/SRL.', 'Contrast UltraScale CLBs and Altera ALMs.', 'Size BRAM and DSP usage.'],
    sections: [
      {
        h: 'LUTs are tiny ROMs',
        p: [
          'A k-input LUT stores a 2^k-bit truth table; any function of its inputs costs one LUT. 7-series slices hold four LUT6 (each fracturable into two LUT5 sharing inputs), eight storage elements, a CARRY4 chain, and wide-function muxes; SLICEM LUTs double as 64-bit distributed RAM or 32-bit shift registers. Flip-flops in a slice share clock enable and set/reset (the "control set"), so many unique control sets hurt packing.',
          'Block RAM (36 Kb, configurable 32K×1 … 512×72 on 7-series) and UltraRAM (288 Kb on UltraScale+) hold larger memories; DSP slices (DSP48E1/E2, DSP58) provide pre-adder + multiplier + 48-bit accumulator at hundreds of MHz. All structural counts in this chapter must be checked against the UGs before publishing.',
        ],
      },
    ],
    equations: [
      { label: 'DSP throughput', tex: '\\text{MAC/s} = N_{DSP}\\cdot f_{clk}\\cdot k', note: 'XC2KU050P: 1,872 DSP at an assumed 500 MHz ≈ 0.94 TMAC/s.' },
      { label: 'BRAM count', tex: 'N_{BRAM} = \\min_{aspect}\\left\\lceil\\tfrac{D}{d}\\right\\rceil\\left\\lceil\\tfrac{W}{w}\\right\\rceil' },
    ],
    interactives: [
      { type: '3D', id: '3d-clb' },
      { type: 'CODE', id: 'code-lut' },
      { type: 'CALC', id: 'calc-dsp-bram' },
    ],
    quiz: [
      { q: 'BRAM36 blocks for a 4K × 72 FIFO (7-series aspect ratios)?', options: ['4', '8', '9', '16'], answer: 1, explain: '512×72 needs 8 deep; 4096×9 needs 8 wide → 8.' },
      { q: 'Why does a 16:1 mux cost multiple LUT levels?', options: ['LUTs are 2-input', 'A LUT6 handles 4:1 (4 data + 2 select); 16:1 needs a tree or wide-mux resources', 'Muxes use DSPs', 'Routing only'], answer: 1, explain: '20 inputs exceed one LUT6.' },
    ],
    library: ['amd-ug474', 'amd-ug473', 'amd-ug479'],
    verify: ['CLB/BRAM/DSP structural counts per UG.'],
  },
  {
    id: 'F3',
    part: 'F',
    title: 'Clocking and I/O',
    summary: 'MMCM/PLL, clock networks, I/O banks, delays and serdes.',
    objectives: ['Solve MMCM M/D/O within VCO limits.', 'Trace a clock from pin to BUFG to region to flip-flop.', 'Close a source-synchronous capture window with IDELAY.'],
    sections: [
      {
        h: 'Clocks are a dedicated network',
        p: [
          'Clocks enter on clock-capable pins and are distributed through global buffers (BUFG/BUFGCE) and regional networks with low skew. MMCMs and PLLs synthesize frequencies and phases: $f_{VCO} = f_{in}M/D$, $f_{out} = f_{VCO}/O$, with VCO and phase-detector ranges per speed grade in the datasheet (never from memory).',
          'I/O banks support standards (LVCMOS, LVDS, SSTL/POD for DDR, MIPI D-PHY on newer parts; Spartan US+ supports 3.2 Gb/s MIPI). IDELAY/ODELAY add calibrated tap delays; ISERDES/OSERDES convert between pin rate and fabric rate for source-synchronous interfaces.',
        ],
      },
    ],
    equations: [
      { label: 'MMCM', tex: 'f_{VCO} = f_{in}\\frac{M}{D},\\qquad f_{out} = \\frac{f_{VCO}}{O}' },
      { label: 'Capture window', tex: 't_{win} = UI - (t_{skew} + t_{jit} + t_{su} + t_h)', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-mmcm' },
      { type: 'SIM', id: 'sim-io-window' },
      { type: 'WALK', id: 'walk-fpga-flow' },
    ],
    quiz: [{ q: 'An 800 Mb/s DDR interface has a UI of:', options: ['800 ps', '1.25 ns', '2.5 ns', '625 ps'], answer: 1, explain: '1/800 Mb/s = 1.25 ns.' }],
    library: ['amd-ug472', 'amd-ug471', 'amd-ds181'],
  },
  {
    id: 'F4',
    part: 'F',
    title: 'Multi-gigabit transceivers, mapped onto SerDes expertise',
    summary: 'The familiar CDR/EQ hardware behind unfamiliar vendor clocking and wizards.',
    objectives: ['Map QPLL/CPLL, CTLE/DFE/LPM and TX FFE onto known theory.', 'Handle refclk sharing, TXOUTCLK/RXOUTCLK user clocking, elastic buffers and gearboxes.', 'Budget jitter with the dual-Dirac model; run PRBS/IBERT eye scans.'],
    sections: [
      {
        h: 'What is new for a SerDes designer',
        p: [
          'The analog core is familiar: LC-tank QPLL vs ring CPLL, CTLE + DFE (or low-power LPM) receivers, TX FFE pre/post-cursor taps, PRBS checkers and statistical eye scan. What is FPGA-specific is the **plumbing**: transceivers come in quads sharing QPLLs and reference clocks (with limited north/south sharing), the fabric clocks from TXOUTCLK/RXOUTCLK through BUFG_GT, elastic buffers with clock correction absorb ppm offsets, and gearboxes handle 64b/66b.',
          'For sign-off, use the dual-Dirac approximation $TJ = DJ + 2Q(BER)RJ_{rms}$ with $Q(10^{-12}) \\approx 7.03$, but take TX output jitter and RX tolerance only from the device datasheet. The rate ladder in 2026: Artix US+ GTH 12.5 Gb/s, PolarFire 12.7, Efinix Ti375 16, Spartan US+ GTH 16.3.',
        ],
      },
    ],
    equations: [
      { label: 'Unit interval', tex: 'UI = 1/R_b' },
      { label: 'Dual-Dirac total jitter', tex: 'TJ@BER = DJ + 2\\,Q(BER)\\,RJ_{rms},\\quad Q(10^{-12}) \\approx 7.03' },
      { label: 'Encoding overhead', tex: '8b/10b: 25\\%\\ \\text{of payload};\\ 64b/66b: 3.125\\%;\\ 128b/130b: 1.5625\\%', note: 'Equivalently 20 %, ≈3.03 %, ≈1.54 % of line rate.' },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-bathtub' },
      { type: 'CALC', id: 'calc-gt' },
      { type: 'WALK', id: 'walk-link-bringup' },
    ],
    quiz: [
      { q: 'DJ = 0.15 UI, RJ = 0.01 UI rms, BER 1e-12. Horizontal eye opening?', options: ['~0.71 UI', '~0.86 UI', '~0.5 UI', '~0.93 UI'], answer: 0, explain: 'TJ = 0.15 + 2 × 7.03 × 0.01 ≈ 0.29 → opening ≈ 0.71 UI.' },
      { q: 'When is LPM preferred over DFE?', options: ['High-loss backplanes', 'Short, low-loss channels where DFE adds power without benefit (and for some reflective channels)', 'Always', 'Never'], answer: 1, explain: 'DFE excels at high-loss channels with post-cursor ISI.' },
    ],
    library: ['amd-ug476', 'amd-ug576', 'amd-ug578'],
    verify: ['GT jitter specs; Artix US+ 12.5 Gb/s.'],
  },
  {
    id: 'F5',
    part: 'F',
    title: 'HDL and synthesis inference',
    summary: 'Writing RTL that becomes the hardware you intended.',
    objectives: ['Use templates that infer RAM, DSP and SRL.', 'Choose FSM encodings and reset strategies.', 'Read synthesis statistics.'],
    sections: [
      {
        h: 'Describe hardware, then check what you got',
        p: [
          'Synthesis infers block RAM from arrays with synchronous reads, DSP slices from registered multiplies (pipeline registers let it absorb them), and SRLs from shift registers without resets. An asynchronous reset on a memory or a read that is combinational forces distributed RAM or flip-flops instead. Prefer synchronous, minimal resets (only where state must initialize); FPGA flops already power up to defined values from the bitstream.',
          'Use the in-browser Yosys sandbox to see the mapping: change a synchronous read to combinational and watch block RAM become LUT RAM.',
        ],
      },
    ],
    equations: [],
    interactives: [{ type: 'CODE', id: 'code-verilog' }],
    quiz: [{ q: 'Why can an asynchronous reset on a memory array block BRAM inference?', options: ['BRAMs have no clock', 'BRAM contents cannot be reset asynchronously; only output registers can', 'Resets are illegal', 'It increases fan-out'], answer: 1, explain: 'The tool must implement resettable storage in flops/LUT RAM instead.' }],
    library: ['yowasp', 'digitaljs', 'yosys-docs', 'ieee-1800'],
  },
  {
    id: 'F6',
    part: 'F',
    title: 'Verification and simulation',
    summary: 'Event-driven and cycle-based simulators, Python testbenches, and where bugs hide.',
    objectives: ['Compare Icarus, Verilator and GHDL.', 'Write cocotb testbenches.', 'Know when cycle-based simulation hides bugs.'],
    sections: [
      {
        h: 'Simulate more, debug on hardware less',
        p: [
          'Event-driven simulators (Icarus, GHDL, vendor XSim/Questa) model delta cycles and X propagation; Verilator compiles RTL to fast cycle-based C++ but treats X optimistically and ignores some timing constructs. cocotb drives either from Python coroutines. UVVM became compilable in Vivado 2026.2 XSim. Use cycle-based speed for regression, event-driven for reset, X and CDC-related checks.',
        ],
      },
    ],
    equations: [],
    interactives: [{ type: 'CODE', id: 'code-verilog' }],
    quiz: [{ q: 'A bug only appears with uninitialized registers. Which simulator may hide it?', options: ['Icarus with X propagation', 'Verilator (2-state, X treated as 0/1)', 'GHDL', 'Questa'], answer: 1, explain: 'Two-state simulation cannot represent X.' }],
    library: ['cocotb-docs', 'amd-vivado-2026-2'],
  },
  {
    id: 'F7',
    part: 'F',
    title: 'Timing closure, STA and CDC',
    summary: 'Setup and hold, constraints, methodology, and safe clock-domain crossings.',
    objectives: ['Compute setup and hold slack; know hold is frequency-independent.', 'Apply UG949/UG903 methodology and constraints.', 'Design synchronizers and estimate MTBF.'],
    sections: [
      {
        h: 'Slack',
        p: [
          'Setup slack = (T + skew − uncertainty) − (t_clk→q + t_data + t_su). Hold slack = t_clk→q + t_data,min − (t_h + skew), independent of the period, so lowering the clock never fixes hold. In FPGAs routing often exceeds half of the path delay; reduce logic levels, pipeline, use retiming, and floorplan only when necessary.',
          'Signals crossing between unrelated clocks need synchronizers (two or more flops, ASYNC_REG), handshakes, or async FIFOs with Gray-coded pointers. Metastability MTBF grows exponentially with resolution time: each extra stage multiplies it by roughly $e^{T/\\tau}$.',
        ],
      },
    ],
    equations: [
      { label: 'Setup slack', tex: 'S_{setup} = (T_{clk} + t_{skew} - t_{unc}) - (t_{cq} + t_{data} + t_{su})' },
      { label: 'Hold', tex: 't_{cq} + t_{data,min} \\ge t_h + t_{skew}' },
      { label: 'MTBF', tex: 'MTBF = \\frac{e^{t_r/\\tau}}{T_0 f_{clk} f_{data}}', note: 'τ and T_0 in the calculator are illustrative.' },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-timing' },
      { type: 'CALC', id: 'calc-mtbf' },
      { type: 'WALK', id: 'walk-blinky-timing' },
    ],
    quiz: [
      { q: 'Negative hold slack. Lowering the clock frequency:', options: ['Fixes it', 'Does nothing: hold is period-independent', 'Makes it worse', 'Halves it'], answer: 1, explain: 'Add delay on the short path instead (tools do this).' },
      { q: 'A third synchronizer flop at 300 MHz with τ = 20 ps and ~0.6 ns overhead multiplies MTBF by about:', options: ['×3', 'e^(2.73 ns/20 ps) ≈ e^136: astronomically', '×10', '×1000'], answer: 1, explain: 'Exponential in the added resolution time.' },
    ],
    library: ['amd-ug474-timing', 'amd-ug949', 'amd-ug903', 'amd-ug906'],
  },
  {
    id: 'F8',
    part: 'F',
    title: 'Tools, free tiers and open toolchains',
    summary: 'What you can do without paying in 2026.',
    objectives: ['Know Vivado 2026.1+ tiers (BASIC free).', 'Compare Quartus, Radiant, Gowin EDA, Efinity.', 'Use Yosys + nextpnr flows.'],
    sections: [
      {
        h: 'Free is now generous',
        p: [
          'From Vivado 2026.1 the free BASIC tier (renewed annually) covers all 7-series, Spartan/Artix UltraScale+, KU3P/KU5P, Zynq US+ ZU1–ZU7 and Kria, so a KV260 is usable without a paid licence. A May 2026 report claimed Linux would be dropped from the free tier; AMD\'s licensing page lists Windows and Linux. Re-check before relying on it. Open flows (Yosys + nextpnr) fully support iCE40, ECP5, Nexus and Gowin, and run even in the browser via YoWASP.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'MATRIX', id: 'matrix-fpga-tools' },
      { type: 'WALK', id: 'walk-fpga-flow' },
    ],
    quiz: [{ q: 'Which free tool targets a Kria KV260 in 2026?', options: ['Quartus Lite', 'Vivado BASIC', 'Radiant', 'Yosys only'], answer: 1, explain: 'BASIC includes ZU1–ZU7 and Kria.' }],
    library: ['amd-vivado-licensing', 'amd-ug973', 'slashdot-vivado-linux', 'yowasp-gowin'],
    verify: ['Vivado free tier Linux support.'],
  },
  {
    id: 'F9',
    part: 'F',
    title: 'SoC FPGAs, AXI and NoCs',
    summary: 'Partitioning between processors and fabric, and the bus that connects them.',
    objectives: ['Partition PS vs PL on Zynq US+.', 'Apply AXI4, AXI4-Lite and AXI4-Stream handshakes.', 'Know Versal NoC, Versal Prime Gen 2, Agilex 5 HPS, MicroBlaze V.'],
    sections: [
      {
        h: 'AXI everywhere',
        p: [
          'SoC FPGAs put hard Arm (or RISC-V on PolarFire SoC) processors next to fabric. The PS runs Linux and control; the PL implements streaming datapaths and custom accelerators connected through AXI. AXI4 has five independent channels with VALID/READY handshakes and bursts; AXI4-Lite is single-beat for registers; AXI4-Stream carries data without addresses, where backpressure propagates upstream. Versal adds a hardened Network-on-Chip; Vivado 2026.2 adds a Logical NoC Viewer. PetaLinux status vs AMD\'s Yocto-based flow should be verified.',
        ],
      },
    ],
    equations: [{ label: 'AXI throughput', tex: 'B = \\frac{w}{8}\\cdot f\\cdot\\eta', std: true }],
    interactives: [
      { type: 'DND', id: 'dnd-axi-map' },
      { type: 'WALK', id: 'walk-axi' },
      { type: 'CALC', id: 'calc-axi' },
    ],
    quiz: [{ q: 'A downstream block deasserts TREADY. What happens upstream?', options: ['Data is dropped', 'Every stage stalls (backpressure) until FIFOs absorb it', 'Only the last stage stalls', 'TLAST is set'], answer: 1, explain: 'No transfer occurs without READY.' }],
    library: ['arm-amba', 'amd-ug1085', 'amd-versal-prime-g2'],
  },
  {
    id: 'F10',
    part: 'F',
    title: 'HLS and AI on FPGAs',
    summary: 'C++ to hardware with pragmas, and the DSP-bound AI ceiling.',
    objectives: ['Use PIPELINE II, UNROLL, ARRAY_PARTITION, DATAFLOW.', 'Explain why memory ports force II > 1.', 'Position edge AI on Titanium Edge and Agilex 3.'],
    sections: [
      {
        h: 'Pragmas are architecture decisions',
        p: [
          'HLS turns loops into pipelines. The initiation interval (II) is limited by loop-carried dependencies and memory ports: a dual-port BRAM supports two accesses per cycle, so unrolling by 4 without partitioning yields II = 2. ARRAY_PARTITION spreads data across more BRAMs/registers; DATAFLOW overlaps functions with FIFOs. AI on FPGAs is ultimately bounded by DSP count × clock (and memory bandwidth). Altera HLS/oneAPI status after the Intel separation is unverified.',
        ],
      },
    ],
    equations: [{ label: 'Pipelined loop', tex: 'L \\approx II\\,(N-1) + D,\\qquad \\text{throughput} = f/II', std: true }],
    interactives: [{ type: 'SIM', id: 'sim-hls' }],
    quiz: [{ q: 'Unroll 4 reads from one unpartitioned dual-port BRAM per iteration. Achievable II?', options: ['1', '2', '4', '8'], answer: 1, explain: '4 reads / 2 ports = 2 cycles.' }],
    library: ['amd-vitis-hls'],
  },
  {
    id: 'F11',
    part: 'F',
    title: 'Power, configuration and security',
    summary: 'Static vs dynamic power, configuration memories and bitstream security.',
    objectives: ['Estimate static and dynamic power.', 'Compare SRAM, flash, hybrid and antifuse configuration.', 'Know encryption, PUF and PQC secure boot features.'],
    sections: [
      {
        h: 'Where the watts and the risks are',
        p: [
          'Dynamic power α·C·V²·f dominates busy designs; static leakage grows quickly with junction temperature, which couples power and thermal design. SRAM-based FPGAs load configuration at power-up and can suffer single-event upsets in configuration memory (mitigated by SEU detect/correct and scrubbing, as on Titanium Edge); flash-based PolarFire configuration is SEU-immune, valued in radiation environments. Bitstream encryption and authentication, PUF-derived keys and CNSA 2.0 post-quantum secure boot (Spartan US+, Agilex 5 D-Series) protect IP and integrity.',
        ],
      },
    ],
    equations: [{ label: 'Power', tex: 'P_{dyn} = \\alpha C V^2 f,\\qquad P = P_{static}(T_j) + P_{dyn}', std: true }],
    interactives: [
      { type: 'SIM', id: 'sim-fpga-power' },
      { type: 'MATRIX', id: 'matrix-fpga-config' },
    ],
    quiz: [{ q: 'Why are flash-based FPGAs chosen for radiation environments?', options: ['Faster', 'Configuration cells are immune to SEU upsets', 'Cheaper', 'More DSPs'], answer: 1, explain: 'SRAM config bits can flip; flash cells do not in the same way.' }],
    library: ['amd-spartan-blog', 'ed-electronica-2026'],
  },
  {
    id: 'F12',
    part: 'F',
    title: 'Boards and FPGA selection capstone',
    summary: 'Choosing a learner or project board, with an in-browser synthesis check.',
    objectives: ['Compare learner boards by toolchain, size, transceivers, SoC and cost.', 'Run synthesis in the browser for an iCE40 target.'],
    sections: [
      {
        h: 'Pick by what you want to learn',
        p: [
          'Fully open flow: iCEBreaker (iCE40UP5K), ULX3S (ECP5), Tang Nano (Gowin). Vendor-tool mainstream: Arty A7/Basys 3 (Artix-7). SoC + Linux: Zybo Z7, DE10-Nano, Kria KV260 (now on free Vivado). Transceivers on a budget: the Samtec/Adiuvo Artix US+ AU7P Explorer with 4× 12.5 Gb/s GTH. Prices and availability for Dec 2026 were not verified.',
        ],
      },
    ],
    equations: [{ label: 'Weighted score', tex: 'S = \\frac{\\sum w_i s_i}{\\sum w_i}' }],
    interactives: [
      { type: 'MATRIX', id: 'matrix-fpga-boards' },
      { type: 'CODE', id: 'code-verilog' },
      { type: '3D', id: '3d-fpga-board' },
    ],
    quiz: [{ q: 'Cheapest path to a fully open FPGA flow?', options: ['KV260', 'iCE40 or Gowin boards with Yosys + nextpnr', 'Agilex 5 dev kit', 'Versal'], answer: 1, explain: 'Open bitstream documentation exists for iCE40/ECP5/Gowin.' }],
    library: ['ed-electronica-2026'],
  },
];
