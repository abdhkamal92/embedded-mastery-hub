import type { Chapter } from './types';

export const partE: Chapter[] = [
  {
    id: 'E1',
    part: 'E',
    title: 'The 2026 SBC landscape and spec-sheet literacy',
    summary: 'Reading SBC claims critically: TOPS precision and sparsity, memory width, DRAM-driven pricing, announced vs shipping.',
    objectives: [
      'Normalize AI throughput claims (precision, sparsity) before comparing boards.',
      'Read memory bus width and data rate, not just capacity.',
      'Separate announced parts (RK3688) from shipping boards (RK3588).',
    ],
    sections: [
      {
        h: '2026 in two facts',
        p: [
          'Raspberry Pi shipped no new SoC in 2026. Releases were variants (Pi 5 1GB, Pi 4 3GB, Pi 500+, AI HAT+ 2), and DRAM costs drove three price rises: the Pi 5 16GB went from $120 at launch to $145 in February and $220 in October 2026 (a Phoronix headline citing $385 was not verified). Memory, not CPU, now dominates SBC cost.',
          'AI numbers are not comparable as quoted. Jetson AGX Thor: 2070 TFLOPS FP4 sparse at 40–130 W. Orin Nano Super: 67 TOPS INT8 sparse. SpacemiT K3: 60 TOPS INT4. Converting to a dense INT8-equivalent (sparse ÷ 2, INT4/FP4 ÷ 2) gives roughly 518, 33.5 and 30: a rule of thumb, not a benchmark.',
        ],
      },
    ],
    equations: [{ label: 'Normalization (rule of thumb)', tex: '\\text{dense} = \\tfrac{1}{2}\\,\\text{sparse},\\qquad \\text{INT8-eq} \\approx \\tfrac{1}{2}\\,\\text{INT4/FP4}' }],
    interactives: [
      { type: 'CALC', id: 'calc-tops' },
      { type: 'MATRIX', id: 'matrix-sbc' },
    ],
    quiz: [
      { q: 'Thor 2070 FP4 sparse vs Orin Nano Super 67 INT8 sparse. Approximate dense INT8-equivalent ratio?', options: ['~31×', '~15×', '~62×', '~8×'], answer: 1, explain: '≈ 518 / 33.5 ≈ 15×.' },
      { q: 'Why did Raspberry Pi raise prices in 2026?', options: ['New SoC cost', 'LPDDR4/LPDDR5 cost increases (DRAM shortage)', 'Tariffs only', 'Higher demand for Pi 4'], answer: 1, explain: 'Per Raspberry Pi and Tom\'s Hardware: memory-driven price rises.' },
    ],
    library: ['rpi-processors', 'rpi-price-notice', 'toms-pi-price', 'nvidia-jp62', 'nvidia-thor', 'nvidia-devkits', 'cnx-thor', 'cnx-jupiter2'],
    verify: ['Pi 5 16GB price ($220 Tom\'s Hardware vs $385 Phoronix headline).'],
  },
  {
    id: 'E2',
    part: 'E',
    title: 'SoC anatomy: the BCM2712 + RP1 teardown, with Thor as the scale-up',
    summary: 'Cores, caches, interconnect, memory and the southbridge decision.',
    objectives: [
      'Describe BCM2712: 16 nm, 4× A76 at 2.4 GHz, 64+64 KB L1, 512 KB L2/core, 2 MB L3, VideoCore VII, 32-bit LPDDR4X, PCIe x4 to RP1 + external x1.',
      'Explain exception levels EL0–EL3, MMU, DSU, AXI/ACE/CHI and SMMU.',
      'Apply the roofline model.',
    ],
    sections: [
      {
        h: 'Why the Pi 5 has a southbridge',
        p: [
          'Raspberry Pi moved USB, Ethernet MAC, MIPI and GPIO into RP1, its own I/O chip on a PCIe 2.0 x4 link. RP1 can be reused across products, is documented by Raspberry Pi, and frees BCM2712 from analog-heavy I/O on an advanced node. The cost is extra latency for GPIO access and incompatibility with libraries that poked SoC GPIO registers directly (claim to verify for specific libraries).',
          'Armv8-A exception levels separate privilege: EL0 applications, EL1 kernel, EL2 hypervisor, EL3 secure monitor (TF-A). The MMU translates virtual addresses with 4/16/64 KB granules; the SMMU does the same for DMA masters. Thor scales the same ideas: 14 Neoverse-V3AE cores, a 256-bit LPDDR5X bus (273 GB/s) and MIG GPU partitioning.',
        ],
      },
    ],
    equations: [{ label: 'Roofline', tex: 'P_{att} = \\min(P_{peak},\\ B\\cdot I)', std: true }],
    interactives: [
      { type: '3D', id: '3d-pi5' },
      { type: 'WALK', id: 'walk-soc' },
      { type: 'SIM', id: 'sim-roofline' },
    ],
    quiz: [
      { q: 'Which exception level does TF-A BL31 run at?', options: ['EL0', 'EL1', 'EL2', 'EL3'], answer: 3, explain: 'The secure monitor runs at EL3.' },
      { q: 'A kernel with intensity 2 op/B on a 17 GB/s system with 100 GOPS peak is:', options: ['Compute-bound', 'Memory-bound (34 GOPS attainable)', 'Balanced', 'I/O bound'], answer: 1, explain: 'min(100, 17 × 2) = 34 GOPS.' },
    ],
    library: ['rpi-processors', 'rpi-rp1', 'rpi-rp1-pdf', 'nvidia-thor-blog'],
  },
  {
    id: 'E3',
    part: 'E',
    title: 'Memory and storage',
    summary: 'LPDDR generations, peak vs measured bandwidth, and storage interfaces.',
    objectives: ['Compute peak bandwidth from data rate and bus width.', 'Explain measured vs peak gaps.', 'Compare SD UHS-I, eMMC HS400 and NVMe.'],
    sections: [
      {
        h: 'Width × rate, then reality',
        p: [
          'Peak bandwidth = MT/s × width / 8. Published figures check out: BCM2712 ≈ 4267 MT/s × 4 B ≈ 17 GB/s; Orin Nano Super 6400 × 16 B ≈ 102 GB/s; Thor 8533 × 32 B ≈ 273 GB/s. Achievable bandwidth is typically 60–80 % because of refresh, bank conflicts and read/write turnarounds, and memcpy moves each byte twice. Early SpacemiT K3 tests measured ~5.9 GB/s memcpy against a 51 GB/s peak, pointing to immature memory-controller firmware or configuration (the K3 64-bit width is inferred).',
          'Storage: SD UHS-I SDR104 tops out at 104 MB/s on the bus (cards are often slower and worse at random I/O); eMMC HS400 400 MB/s; NVMe over PCIe Gen2 x1 ≈ 400–450 MB/s usable, Gen3 x1 ≈ 800–900 MB/s.',
        ],
      },
    ],
    equations: [{ label: 'Peak DRAM bandwidth', tex: 'B = \\frac{\\text{MT/s}\\cdot w}{8}' }],
    interactives: [
      { type: 'SIM', id: 'sim-membw' },
      { type: 'CALC', id: 'calc-storage' },
    ],
    quiz: [{ q: 'LPDDR5-6400 on a 64-bit bus: peak bandwidth?', options: ['25.6 GB/s', '51.2 GB/s', '102.4 GB/s', '6.4 GB/s'], answer: 1, explain: '6400e6 × 8 B = 51.2 GB/s.' }],
    library: ['rpi-processors', 'nvidia-jp62', 'cnx-k3-bench'],
  },
  {
    id: 'E4',
    part: 'E',
    title: 'High-speed I/O on SBCs',
    summary: 'PCIe, MIPI and Ethernet on real boards, and debugging links that underperform.',
    objectives: ['Apply B6–B9 to Pi 5, Thor, K3 and RK3588.', 'Resolve lane contention.', 'Debug a link that trains at Gen1.'],
    sections: [
      {
        h: 'What the boards actually expose',
        p: [
          'Pi 5: one external PCIe 2.0 x1 FFC (Gen3 user-enabled, unofficial) and two 4-lane MIPI connectors. Thor: M.2 Gen5 x4 and 4× 25 GbE. K3 (Jupiter 2): a Gen3 x4 slot that early tests saw train at Gen1. RK3588: combo PHYs shared between PCIe, SATA and USB 3, so enabling one may disable another; read the board schematic.',
          'Two PCIe HATs on a single x1 lane need a packet switch and share bandwidth. Always confirm the trained speed and width with `lspci -vv`.',
        ],
      },
    ],
    equations: [{ label: 'Reuse', tex: '\\text{See B8 (PCIe) and B9 (MIPI) calculators}' }],
    interactives: [
      { type: 'WALK', id: 'walk-gen1-debug' },
      { type: 'CALC', id: 'calc-pcie' },
    ],
    quiz: [{ q: 'Usable NVMe throughput on Pi 5 x1 at Gen2?', options: ['~100 MB/s', '~400–450 MB/s', '~900 MB/s', '~2 GB/s'], answer: 1, explain: '500 MB/s raw minus protocol overhead.' }],
    library: ['ed-pi-2026', 'cnx-k3-bench'],
    verify: ['Pi 5 Gen3 support status.'],
  },
  {
    id: 'E5',
    part: 'E',
    title: 'Power and thermal',
    summary: 'PMICs, PD profiles, DVFS modes, thermal networks and time-to-throttle.',
    objectives: ['Budget board + accessories power.', 'Model junction temperature and throttling.', 'Compare DVFS power modes by TOPS/W.'],
    sections: [
      {
        h: 'Watts become degrees',
        p: [
          'A PMIC generates the core, memory and I/O rails and implements DVFS. Junction temperature follows $T_j = T_a + P(\\theta_{JC} + \\theta_{CS} + \\theta_{SA})$, and the thermal capacitance of package, heatsink and board sets how long a burst runs before throttling. Pi 5 throttle points (often quoted as ~80/85 °C) and θ values are not published as a datasheet guarantee: treat the simulation values as illustrative.',
          'Jetson Orin power modes trade performance for watts: JetPack 6.2 "Super" raised Orin Nano 8GB from 40 to 67 TOPS (INT8 sparse) and memory from 68 to 102 GB/s at 25 W.',
        ],
      },
    ],
    equations: [
      { label: 'Junction temperature', tex: 'T_j = T_a + P(\\theta_{JC} + \\theta_{CS} + \\theta_{SA})', std: true },
      { label: 'Thermal RC', tex: 'T(t) = T_a + PR_{th}(1 - e^{-t/\\tau}),\\quad \\tau = R_{th}C_{th}', std: true },
      { label: 'Dynamic power', tex: 'P_{dyn} \\propto C V^2 f', std: true },
    ],
    interactives: [
      { type: 'SIM', id: 'sim-thermal' },
      { type: 'SIM', id: 'sim-orin-modes' },
      { type: 'CALC', id: 'calc-power-budget' },
    ],
    quiz: [{ q: 'P = 7 W, R_th = 9 °C/W, T_a = 25 °C. Steady-state T_j?', options: ['63 °C', '88 °C', '72 °C', '95 °C'], answer: 1, explain: '25 + 7 × 9 = 88 °C: above an 80 °C throttle point.' }],
    library: ['nvidia-jp62', 'rpi-hw-docs'],
    verify: ['Pi 5 throttle temperatures; PMIC part.'],
  },
  {
    id: 'E6',
    part: 'E',
    title: 'Boot flow and device tree',
    summary: 'Raspberry Pi firmware boot vs the Arm-standard TF-A + U-Boot chain, and how hardware is described.',
    objectives: ['Contrast the Pi boot path with BootROM → SPL → TF-A → (OP-TEE) → U-Boot → kernel.', 'Explain TI AM62x tiboot3/tispl and Rockchip idbloader chains.', 'Write and apply device-tree overlays.'],
    sections: [
      {
        h: 'Two worlds',
        p: [
          'Raspberry Pi boots through ROM, an SPI-EEPROM bootloader that initializes SDRAM, then GPU firmware that reads config.txt, applies overlays and starts the kernel. Most other Arm SBCs follow the Arm-standard path: ROM → SPL/TPL (DDR training, often with a vendor blob on Rockchip) → TF-A BL31 (EL3 secure monitor, PSCI) → optional OP-TEE → U-Boot (EL2) → kernel. TI AM62x adds a device-manager R5F core that boots first (tiboot3.bin). On RISC-V, OpenSBI replaces TF-A in M-mode.',
          'Device tree describes non-discoverable hardware: nodes with `compatible`, `reg`, interrupts and clocks. Overlays patch the base tree at boot (dtoverlay on Pi, U-Boot fdt apply elsewhere) so HATs and add-ons do not require a new kernel.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'WALK', id: 'walk-boot' },
      { type: 'DND', id: 'dnd-boot-order' },
    ],
    quiz: [
      { q: 'Which stage initializes DDR on a Rockchip board?', options: ['U-Boot proper', 'TPL/SPL (idbloader, with the DDR blob)', 'Kernel', 'TF-A'], answer: 1, explain: 'Early SRAM-resident stages train DRAM.' },
      { q: 'Where does OpenSBI sit on RISC-V?', options: ['User mode', 'M-mode firmware, analogous to TF-A BL31', 'In the kernel', 'In U-Boot SPL only'], answer: 1, explain: 'It provides the SBI to S-mode software.' },
    ],
    library: ['rpi-config', 'uboot-docs', 'tfa-docs', 'dt-spec', 'kernel-dt'],
  },
  {
    id: 'E7',
    part: 'E',
    title: 'Embedded Linux: BSPs, build systems, driver model, IIO, libgpiod',
    summary: 'Mainline support as a selection criterion, and the kernel interfaces you actually use.',
    objectives: ['Weigh mainline vs vendor BSP lifecycle risk.', 'Choose Yocto, Buildroot or Debian/Armbian.', 'Use DT-bound drivers, regmap, IIO and libgpiod v2.'],
    sections: [
      {
        h: 'Mainline or bust',
        p: [
          'A vendor BSP kernel frozen at an old version is a lifecycle and security risk. The Pi 5 gained initial mainline support in Linux 6.12; SpacemiT K3 support was still landing in Linux 7.1. Yocto offers reproducible, licence-audited images with layers; Buildroot is simpler for single-purpose devices; Debian/Armbian are fastest for prototyping.',
          'Drivers bind to device-tree `compatible` strings. ADCs and sensors use the IIO subsystem (sysfs channels, buffered capture with triggers). GPIO from userspace goes through the character device and libgpiod v2; the old sysfs GPIO interface is deprecated.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'MATRIX', id: 'matrix-buildsys' },
      { type: 'WALK', id: 'walk-iio' },
      { type: 'CODE', id: 'code-mcu' },
    ],
    quiz: [{ q: 'Why is a vendor-only BSP a lifecycle risk?', options: ['It is slower', 'Security fixes and new kernels depend on one vendor\'s continued effort', 'It lacks device tree', 'It is GPL'], answer: 1, explain: 'Without upstream drivers you are stuck on old kernels.' }],
    library: ['kernel-gpio', 'kernel-iio', 'yocto-docs', 'buildroot-manual', 'fosdem-riscv'],
    verify: ['RP1 and /dev/mem GPIO library breakage claim.'],
  },
  {
    id: 'E8',
    part: 'E',
    title: 'Real-time Linux and heterogeneous cores',
    summary: 'PREEMPT_RT in mainline, measuring latency, and when to offload to a microcontroller core.',
    objectives: ['Know PREEMPT_RT status (mainline in 6.12 for ARM64, RISC-V, x86).', 'Measure latency with cyclictest.', 'Choose between RT Linux, remote cores and an external MCU.'],
    sections: [
      {
        h: 'Soft, firm, hard',
        p: [
          'PREEMPT_RT was merged on 20 Sept 2024 for Linux 6.12, making most kernel code preemptible and turning interrupt handlers into threads. With CPU isolation and IRQ affinity, worst-case latencies of tens of microseconds are achievable on many boards, but firmware stalls and non-RT drivers can ruin the tail. For microsecond determinism, use a remote core (TI AM6x R5F/M4F via remoteproc/RPMsg) or an external MCU.',
        ],
      },
    ],
    equations: [{ label: 'Latency budget', tex: 't_{wc} = t_{IRQ} + t_{sched} + C_{task}', std: true }],
    interactives: [
      { type: 'SIM', id: 'sim-rt-latency' },
      { type: 'MATRIX', id: 'matrix-rt' },
    ],
    quiz: [{ q: 'When is PREEMPT_RT not enough?', options: ['10 ms deadlines', 'Sub-microsecond jitter requirements (e.g. motor PWM commutation)', 'Logging', 'Video playback'], answer: 1, explain: 'Use hardware timers on an MCU/remote core.' }],
    library: ['phoronix-rt', 'kernel-rt'],
  },
  {
    id: 'E9',
    part: 'E',
    title: 'Edge AI on SBCs',
    summary: 'GPUs, NPUs and vector cores, compared through the roofline.',
    objectives: ['Compare Jetson (CUDA/TensorRT), NPUs (RKNN, TI TIDL, Hailo-class) and RISC-V AI cores.', 'Estimate frames per second and identify the bound.'],
    sections: [
      {
        h: 'Throughput is min(compute, memory)',
        p: [
          'Jetson offers the most mature toolchain (CUDA, TensorRT) and highest peak; NPUs on Rockchip (RKNN), TI AM67A (4 TOPS C7x/MMA via TIDL) and PCIe HATs (Hailo-class AI HAT+ 2, specs to source) give better TOPS/W for supported operators. For each model, compute ops/frame and DRAM bytes/frame: if bandwidth × intensity is below peak × utilization, a bigger accelerator will not help.',
        ],
      },
    ],
    equations: [{ label: 'Frame rate', tex: 'fps = \\min\\left(\\frac{P_{peak}u}{\\text{ops/frame}},\\ \\frac{B}{\\text{bytes/frame}}\\right)', std: true }],
    interactives: [
      { type: 'CALC', id: 'calc-ai-throughput' },
      { type: 'CALC', id: 'calc-tops' },
    ],
    quiz: [{ q: 'A model is memory-bound on an NPU. Doubling NPU TOPS gives:', options: ['2× fps', 'Little or no speed-up', '4× fps', 'Lower power only'], answer: 1, explain: 'Bandwidth is the limit.' }],
    library: ['nvidia-orin-guide', 'ti-beagley-ai'],
    verify: ['AI HAT+ 2 accelerator and TOPS.'],
  },
  {
    id: 'E10',
    part: 'E',
    title: 'RISC-V SBCs and RVA23',
    summary: 'Profiles, distribution support and driver maturity.',
    objectives: ['Explain RVA23 as the distribution baseline (Ubuntu 25.10+).', 'Contrast K1/JH7110 with K3.', 'Describe OpenSBI boot.'],
    sections: [
      {
        h: 'Profiles decide what runs',
        p: [
          'RISC-V profiles bundle mandatory extensions so distributions can target one baseline. Canonical requires RVA23 for Ubuntu 25.10 and later; SpacemiT K3 is RVA23-compliant, while K1 (RVA22 + vector 1.0) and StarFive JH7110 (RV64GC) cannot run those generic images. Hardware is moving faster than drivers: early K3 Linux used 8 of 16 cores, NVMe trained at Gen1, and GPU acceleration was absent.',
        ],
      },
    ],
    equations: [],
    interactives: [
      { type: 'MATRIX', id: 'matrix-riscv' },
      { type: 'WALK', id: 'walk-boot' },
    ],
    quiz: [{ q: 'Why can a K1 board not run generic Ubuntu 25.10 RISC-V images?', options: ['Not enough RAM', 'K1 is not RVA23-compliant', 'No UEFI', 'No PCIe'], answer: 1, explain: 'Ubuntu 25.10+ targets RVA23.' }],
    library: ['canonical-k3', 'riscv-profiles', 'sipeed-k3'],
  },
  {
    id: 'E11',
    part: 'E',
    title: 'Accessories, cameras and clusters',
    summary: 'HAT+ on the Pi 5, camera stacks, PoE, and small clusters.',
    objectives: ['Combine HAT+ boards on the Pi 5 within power and PCIe limits.', 'Know libcamera/rpicam.', 'Outline Turing Pi-class carriers and k3s.'],
    sections: [
      {
        h: 'Building rigs',
        p: [
          'M.2 HAT+ and AI HAT+ boards attach to the Pi 5 PCIe FFC; only one can use the x1 lane without a switch. Cameras use libcamera with the rpicam-apps. PoE+ HATs act as Power HAT+ sources. For clusters, carrier boards such as Turing Pi host several compute modules on a shared backplane, and lightweight Kubernetes (k3s) orchestrates them; useful for learning distributed systems, rarely cost-effective compute.',
        ],
      },
    ],
    equations: [{ label: 'Reuse', tex: 'P_{headroom} = P_{supply} - \\sum P_{loads}' }],
    interactives: [
      { type: 'DND', id: 'dnd-rig' },
      { type: '3D', id: '3d-pi-hat' },
    ],
    quiz: [{ q: 'Pi 5 + NVMe HAT (4 W) + camera (1 W) + USB SSD (4.5 W) + board (8 W) on a 27 W PD supply. Headroom?', options: ['Negative', '~8 W (≈30 %)', '~1 W', '~20 W'], answer: 1, explain: '25.5 − 17.5 = 8 W.' }],
    library: ['rpi-hatplus', 'k3s-docs'],
  },
  {
    id: 'E12',
    part: 'E',
    title: 'SBC selection capstone',
    summary: 'A defensible trade study across CPU, AI, I/O, mainline status, openness, power, price and lifecycle.',
    objectives: ['Run a weighted SBC trade study with sensitivity.', 'Defend a choice under constraints (≤ 10 W, mainline only).'],
    sections: [
      {
        h: 'Heuristics',
        p: [
          'Raspberry Pi: documentation, mainline support, ecosystem; price volatile in 2026. RK3588: I/O and NPU but vendor BSP. TI AM6x: open TRMs and real-time cores. Jetson: CUDA and peak TOPS, closed BSP. K3: RVA23 future-proofing, immature drivers. Put "mainline only" or "≤ 10 W" in as hard filters before weighting.',
        ],
      },
    ],
    equations: [{ label: 'Weighted score', tex: 'S = \\frac{\\sum w_i s_i}{\\sum w_i}' }],
    interactives: [{ type: 'MATRIX', id: 'matrix-sbc-select' }],
    quiz: [{ q: 'Constraint: mainline kernel only, ≤ 10 W, open TRM. Best fit among Pi 5, RK3588, AM67A, Orin?', options: ['Orin Nano', 'RK3588', 'AM67A (BeagleY-AI) or Pi 5', 'None'], answer: 2, explain: 'Both have good mainline status and low power; AM67A has open TRMs.' }],
    library: ['rpi-processors', 'ti-beagley-ai'],
  },
];
