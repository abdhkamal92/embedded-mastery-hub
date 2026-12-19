import type { Milestone } from './types';

/** Learning path. A chapter counts as complete at a quiz score of 80 % or more and its core interactive has been opened (adjustable). */
export const MILESTONES: Milestone[] = [
  { id: 'M0', title: 'Bridge', chapters: ['A1', 'A2', 'A3'], exit: 'Pass the noise-margin and SI test-out.', weeks: 1 },
  { id: 'M1', title: 'Low-speed buses and accessories', chapters: ['B1', 'B2', 'B3', 'B4', 'B5', 'C1', 'C2'], exit: 'Design an I2C bus and CAN bit timing; build a valid rig in the drag-and-drop builder.', weeks: 3 },
  { id: 'M2', title: 'MCU core', chapters: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'], exit: 'Sandbox project: clock tree, timer and DMA-driven ADC with an ENOB estimate.', weeks: 4 },
  { id: 'M3', title: 'MCU systems', chapters: ['D9', 'D10', 'D11', 'D12', 'D13', 'D14', 'D15'], exit: 'RTOS app with a battery-life budget and a secure-boot walkthrough; MCU trade study.', weeks: 4 },
  { id: 'M4', title: 'SBC and Linux', chapters: ['B6', 'B7', 'B10', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10', 'E11', 'E12'], exit: 'Annotated boot timeline, DT overlay, power/thermal budget, SBC trade study.', weeks: 6 },
  { id: 'M5', title: 'FPGA fabric and timing', chapters: ['F1', 'F2', 'F3', 'F5', 'F6', 'F7', 'F8'], exit: 'In-browser Yosys design meeting timing; MTBF analysis.', weeks: 5 },
  { id: 'M6', title: 'High-speed and SoC FPGA', chapters: ['B8', 'B9', 'F4', 'F9', 'F10', 'F11', 'F12'], exit: 'GT/PCIe link calculation and AXI block design; FPGA trade study.', weeks: 5 },
  { id: 'M7', title: 'Capstones', chapters: ['G1', 'G2', 'G3', 'G4'], exit: 'Four capstone reports scored against rubrics.', weeks: 4 },
];

/** Chapters where an expert can test out (pass the quiz without reading). */
export const TEST_OUT = ['A2', 'B8', 'B9', 'F4'];
