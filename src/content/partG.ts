import type { Chapter } from './types';

export const partG: Chapter[] = [
  {
    id: 'G1',
    part: 'G',
    title: 'System partitioning',
    summary: 'Decide what runs on an MCU, an SBC, an FPGA, or a hybrid.',
    objectives: ['Score architectures on latency, throughput, power, BOM, ecosystem and effort.', 'Justify a hybrid split (UNO Q, AM67A R5F, Agilex 5 SoC).'],
    sections: [
      {
        h: 'Put each function where it is cheapest to make it correct',
        p: [
          'Hard real-time control loops belong on MCUs or FPGA fabric; networking, UI and ML frameworks on Linux; wide parallel datapaths (camera preprocessing, high-speed protocols) on FPGA. Hybrids (Linux + MCU on one board, SoC FPGAs, SoCs with R5F cores) win when requirements span these domains, at the cost of two toolchains and an IPC design. Start from the tightest latency and highest bandwidth requirement and work outward.',
        ],
      },
    ],
    equations: [],
    interactives: [{ type: 'MATRIX', id: 'matrix-partition' }],
    quiz: [{ q: 'A robot needs 20 kHz motor current loops, ROS 2 navigation and a camera DNN. Sensible split?', options: ['All on one MCU', 'MCU/R5F for current loops, Linux SBC for ROS 2 + DNN', 'All on FPGA', 'All on Linux with PREEMPT_RT'], answer: 1, explain: 'Match determinism and ecosystem needs to each domain.' }],
    library: [],
  },
  {
    id: 'G2',
    part: 'G',
    title: 'Camera pipeline',
    summary: 'Sensor → MIPI CSI-2 → ISP (SBC or FPGA) → AI, budgeted end to end.',
    objectives: ['Chain lane, DRAM and compute budgets.', 'Locate the bottleneck.'],
    sections: [
      {
        h: 'Budget every hop',
        p: [
          'Check the MIPI link (B9), then DRAM traffic for capture, ISP and inference buffers (E3), then compute for the model (E9). Typical fixes: binning or cropping at the sensor, running ISP in FPGA fabric before DRAM, smaller input resolution for the detector, or INT8/INT4 quantization.',
        ],
      },
    ],
    equations: [],
    interactives: [{ type: 'DND', id: 'dnd-pipeline' }],
    quiz: [{ q: 'Pi 5 + 1080p60 RAW10 + 8.7 GOP detector at 60 fps. The bottleneck is:', options: ['MIPI link', 'Inference compute on the CPU', 'SD card', 'USB'], answer: 1, explain: 'CPU-only inference is far below 60 fps for such a model; add an accelerator.' }],
    library: [],
  },
  {
    id: 'G3',
    part: 'G',
    title: 'Mixed-signal DAQ',
    summary: 'From sensor to Linux IIO with a noise budget at every stage.',
    objectives: ['Build a noise budget from AFE to bits.', 'Identify where ENOB is lost.'],
    sections: [
      {
        h: 'Noise adds in power',
        p: [
          'Sum AFE noise, reference noise, quantization and jitter-induced noise as powers. The dominant term sets ENOB; improving the others is wasted money. Then make sure the digital chain (DMA, SPI/USB link, IIO buffers, logging) can sustain the sample rate without drops.',
        ],
      },
    ],
    equations: [{ label: 'Total noise', tex: 'v_n = \\sqrt{\\sum_i v_{n,i}^2},\\quad ENOB = \\frac{20\\log_{10}(V_{FS,rms}/v_n) - 1.76}{6.02}', std: true }],
    interactives: [
      { type: 'SIM', id: 'sim-daq-chain' },
      { type: 'SIM', id: 'sim-adc' },
    ],
    quiz: [{ q: 'A 16-bit ADC with 20 µV rms AFE noise at 3.3 V full scale. Which dominates?', options: ['Quantization (~14.5 µV)', 'AFE noise', 'Jitter at 1 kHz', 'Equal'], answer: 1, explain: '20 µV > 14.5 µV quantization noise (3.3/65536/√12).' }],
    library: [],
  },
  {
    id: 'G4',
    part: 'G',
    title: 'High-speed link bring-up',
    summary: 'PCIe or GT link from refclk to eye to L0, with a fault tree.',
    objectives: ['Bring up a link methodically.', 'Diagnose a Gen1 fallback.'],
    sections: [
      {
        h: 'Bottom-up, always',
        p: [
          'Refclk → PLL lock → detect/idle → CDR lock → alignment → training → BER margin. Each step has an observable (lock bits, LTSSM state, PRBS error counters, eye scan). Skipping steps turns a one-hour problem into a week.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'WALK', id: 'walk-link-bringup' },
      { type: 'SIM', id: 'sim-eye-pam4' },
    ],
    quiz: [{ q: 'PLL lock is low on a GT quad. First check?', options: ['DFE settings', 'Reference clock presence, frequency, standard and termination', 'TLP size', 'Driver version'], answer: 1, explain: 'Nothing downstream works without a locked PLL.' }],
    library: [],
  },
];
