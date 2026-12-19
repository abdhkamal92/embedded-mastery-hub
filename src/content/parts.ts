import type { Part } from './types';

export const PARTS: Part[] = [
  { id: 'A', title: 'Foundations', blurb: 'Logic levels and I/O structures, signal and power integrity, ESD, and the instruments you debug with.' },
  { id: 'B', title: 'Buses and interfaces', blurb: 'From UART, I2C and SPI to CAN, USB PD, Ethernet, PCIe, MIPI D-PHY/C-PHY, storage and JTAG/SWD.' },
  { id: 'C', title: 'Accessories and ecosystems', blurb: 'HAT+, Qwiic/STEMMA QT, Feather, Pmod, mikroBUS, Grove, and building a sensor/actuator rig.' },
  { id: 'D', title: 'Microcontrollers', blurb: 'Cortex-M and RISC-V cores, clocks and PLL jitter, ADCs, PWM, PIO, radios, RTOS, debug, low power, security and TinyML.' },
  { id: 'E', title: 'Single-board computers', blurb: 'Pi 5 and RP1, Jetson, RISC-V SBCs, boot flow, device tree, Yocto/Buildroot, drivers, real-time Linux and clusters.' },
  { id: 'F', title: 'FPGAs', blurb: 'LUT/CLB fabric, clocking and I/O, transceivers, HDL, timing closure, toolchains, AXI SoC FPGAs, HLS and power.' },
  { id: 'G', title: 'Capstones', blurb: 'System projects that combine MCU, SBC and FPGA work into one design.' },
];
