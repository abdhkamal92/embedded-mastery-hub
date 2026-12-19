import type { Chapter } from './types';

export const partC: Chapter[] = [
  {
    id: 'C1',
    part: 'C',
    title: 'Expansion ecosystems: HAT+, shields, Feather, Qwiic, Grove, Pmod, mikroBUS',
    summary: 'The connector standards that make accessories plug-and-play, with HAT+ Release 2 in detail.',
    objectives: [
      'Apply the HAT+ Release 2 (Dec 2026) rules: STANDBY tolerance, 3.3 V 24Cxx ID EEPROM at 0x50 with 16-bit addressing at ≤ 100 kHz, no clock stretching, the Standard/Stackable/Power classes.',
      'Contrast Qwiic/STEMMA QT, Grove, Pmod, mikroBUS, Feather and Uno R3/R4 conventions.',
      'Assemble a rig that respects power, I2C-address and voltage-domain constraints.',
    ],
    sections: [
      {
        h: 'Raspberry Pi HAT+ Release 2',
        p: [
          'HAT+ supersedes the original HAT specification (now deprecated). A HAT+ carries an ID EEPROM that the firmware reads at boot to identify the board and load a device-tree overlay automatically. Release 2 pins down the EEPROM electrically: a 3.3 V 24Cxx-class part with 16-bit addressing at base address 0x50, accessed at ≤ 100 kHz without clock stretching.',
          'Boards must tolerate the Pi\'s STANDBY state (5 V present, 3.3 V off) without back-powering. Three classes can be combined: Standard, Stackable, and Power HAT+ (which feeds the Pi and must supply ≥ 3 A at 5.1 V, 5 A recommended). 15–16 mm spacers clear the Pi 5 Active Cooler. The specification is CC BY-ND 4.0, so the hub can host it unmodified with attribution.',
        ],
      },
      {
        h: 'The other ecosystems',
        p: [
          'Qwiic (SparkFun) and STEMMA QT (Adafruit) are the same 4-pin JST-SH 1.0 mm I2C connector at 3.3 V, so boards interoperate; daisy-chaining is easy but every board adds capacitance and possibly pull-ups (watch parallel pull-up resistance). Grove uses 2.0 mm 4-pin connectors for digital, analog, I2C or UART. Digilent Pmod defines typed 6/12-pin headers (GPIO, SPI, I2C, UART) common on FPGA boards. mikroBUS (MikroElektronika Click boards) provides SPI, I2C, UART, PWM, analog and interrupt on a 2×8 pinout. Uno R3/R4 shields use IOREF to signal logic voltage.',
        ],
      },
    ],
    equations: [{ label: 'Power headroom', tex: 'P_{headroom} = P_{supply} - \\sum P_{loads}', std: true }],
    interactives: [
      { type: 'MATRIX', id: 'matrix-connectors' },
      { type: '3D', id: '3d-pi-hat' },
      { type: 'WALK', id: 'walk-hat-eeprom' },
      { type: 'DND', id: 'dnd-rig' },
    ],
    quiz: [
      { q: 'A Qwiic sensor plugs into a STEMMA QT port. Will it work electrically?', options: ['No, different pinout', 'Yes, same JST-SH 4-pin 3.3 V I2C convention', 'Only with an adapter', 'Only at 5 V'], answer: 1, explain: 'The two ecosystems use the same connector and pinout.' },
      { q: 'HAT+ ID EEPROMs use which address and addressing mode?', options: ['0x50, 8-bit addressing', '0x50, 16-bit addressing', '0x68, 16-bit', '0x3C, 8-bit'], answer: 1, explain: 'Release 2: 24Cxx at 0x50 with 16-bit (two-byte) memory addressing.' },
      { q: 'What must a Power HAT+ supply?', options: ['≥ 1 A at 3.3 V', '≥ 3 A at 5.1 V (5 A recommended)', '27 W at 9 V', 'PoE only'], answer: 1, explain: 'Per HAT+ Rel. 2.' },
    ],
    library: ['rpi-hatplus', 'rpi-hats-dt', 'sparkfun-qwiic', 'adafruit-stemmaqt', 'adafruit-feather', 'digilent-pmod', 'mikroe-mikrobus', 'seeed-grove', 'arduino-uno-r4'],
  },
  {
    id: 'C2',
    part: 'C',
    title: 'Sensors, displays and actuators',
    summary: 'The everyday peripherals and their electrical and timing gotchas.',
    objectives: [
      'Select current sensors (BME280/680, ICM-42688-P, LSM6DSO, VL53L1X) and flag end-of-life parts (MPU-6050).',
      'Drive SSD1306/ST7789/e-paper displays and WS2812/SK6812 LEDs (single-wire NRZ, ~800 kHz).',
      'Compare bipolar (L298N) and MOSFET (DRV8833, TB6612FNG) motor drivers; configure TMC2209 steppers and hobby servos.',
    ],
    sections: [
      {
        h: 'Sensors and displays',
        p: [
          'Environmental sensors such as the Bosch BME280 (T/RH/P) and BME680 (adds gas) sit on I2C or SPI. Modern IMUs (TDK ICM-42688-P, ST LSM6DSO) offer FIFOs and low-noise modes; the classic MPU-6050 is end-of-life. Time-of-flight rangers (ST VL53L1X) measure up to a few metres. For displays, SSD1306 OLEDs run over I2C (0x3C) or SPI, ST7789 TFTs need SPI bandwidth (240×240×16 bit ≈ 0.9 Mbit per frame), and e-paper trades refresh time for zero static power.',
          'WS2812-class addressable LEDs encode bits as pulse widths on one wire at 800 kHz: tight timing that suits PIO, SPI or I2S peripherals rather than bit-banging under an RTOS. Each LED needs 24 × 1.25 µs plus a latch, so a 300-LED strip refreshes at most ~100 times per second.',
        ],
      },
      {
        h: 'Actuators',
        p: [
          'The L298N is a bipolar Darlington bridge that drops roughly 2–4 V total at 1 A, wasting most of a 5 V supply as heat. MOSFET bridges (DRV8833, TB6612FNG) lose $2I^2R_{DS(on)}$, a fraction of a watt. Stepper drivers such as the TMC2209 add microstepping, StealthChop and UART configuration. Hobby servos expect a 50 Hz frame with a 1–2 ms pulse.',
        ],
      },
    ],
    equations: [
      { label: 'Bridge losses', tex: 'P_{bip} \\approx V_{drop}I,\\qquad P_{MOS} \\approx 2I^2R_{DS(on)}', std: true },
      { label: 'WS2812 frame', tex: 't_{frame} \\approx N\\cdot 24\\cdot 1.25\\,\\mu s + t_{reset}', std: true },
      { label: 'LED resistor', tex: 'R = \\frac{V_{DD} - V_F}{I_F}', std: true },
    ],
    interactives: [
      { type: 'CALC', id: 'calc-hbridge' },
      { type: 'CALC', id: 'calc-ws2812' },
      { type: 'CODE', id: 'code-mcu' },
    ],
    quiz: [
      { q: 'Why does an L298N waste power at 5 V?', options: ['High R_DS(on)', 'Bipolar saturation drops of ~2–4 V total', 'It needs a heatsink fan', 'PWM frequency'], answer: 1, explain: 'Darlington outputs drop volts, not millivolts.' },
      { q: 'Max refresh of a 300-LED WS2812 strip (280 µs reset)?', options: ['~30 Hz', '~108 Hz', '~1 kHz', '~800 Hz'], answer: 1, explain: '300 × 30 µs = 9 ms + 0.28 ms ≈ 9.28 ms → ≈ 108 Hz.' },
      { q: 'Which IMU should not be used in a new design?', options: ['ICM-42688-P', 'LSM6DSO', 'MPU-6050', 'BMI270'], answer: 2, explain: 'MPU-6050 is end-of-life.' },
    ],
    library: ['bosch-bme280', 'ti-drv8833', 'adi-tmc2209'],
  },
];
