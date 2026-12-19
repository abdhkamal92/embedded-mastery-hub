import * as F from '../lib/formulas';

const close = (a: number, b: number, rel = 1e-3) => expect(Math.abs(a - b) / Math.max(Math.abs(b), 1e-30)).toBeLessThan(rel);

describe('foundations', () => {
  it('noise margins', () => {
    const m = F.noiseMargins(2.4, 0.4, 2.0, 0.8);
    expect(m.nmh).toBeCloseTo(0.4);
    expect(m.nml).toBeCloseTo(0.4);
  });
  it('RC 10-90 style rise uses 0.8473·RC for 30-70 %', () => close(F.rcRise3070(1e3, 100e-12), 0.8473 * 1e-7));
  it('knee frequency and bandwidth', () => {
    close(F.kneeFrequency(1e-9), 0.5e9);
    close(F.bandwidthFromRise(1e-9), 0.35e9, 0.03);
  });
  it('reflection coefficient', () => {
    expect(F.reflectionCoeff(50, 50)).toBeCloseTo(0);
    expect(F.reflectionCoeff(1e12, 50)).toBeCloseTo(1, 6);
    expect(F.reflectionCoeff(0, 50)).toBeCloseTo(-1);
  });
  it('target impedance', () => close(F.targetImpedance(1.0, 0.03, 3), 0.01));
  it('self-resonance of 100 nF with 1 nH ≈ 15.9 MHz', () => close(F.selfResonance(1e-9, 100e-9), 15.915e6));
});

describe('buses', () => {
  it('I2C pull-up window (Fm, 3.3 V, 200 pF)', () => {
    const r = F.i2cPullup(3.3, 0.4, 3e-3, 300e-9, 200e-12);
    close(r.rpMin, 966.7);
    close(r.rpMax, 300e-9 / (0.8473 * 200e-12));
  });
  it('UART 16 MHz / 115200 is off by -3.5 % (divisor 9), too much for many receivers', () => {
    const u = F.uartBaud(16e6, 115200);
    expect(u.divisor).toBe(9);
    expect(u.errorPct).toBeCloseTo(-3.5, 1);
  });
  it('UART 16 MHz / 9600 is within 0.2 %', () => expect(Math.abs(F.uartBaud(16e6, 9600).errorPct)).toBeLessThan(0.2));
  it('CAN 500 kbit/s at 80 MHz, 16 tq, 87.5 % sample point', () => {
    const c = F.canBitTiming(80e6, 10, 7, 6, 2);
    close(c.bitrate, 500e3);
    expect(c.samplePoint).toBeCloseTo(0.875);
  });
  it('I2S clocks for 48 kHz stereo 32-bit', () => {
    const c = F.i2sClocks(48e3, 32, 2);
    expect(c.bclk).toBe(3.072e6);
    expect(c.mclk).toBe(12.288e6);
  });
  it('PCIe Gen3 x4 ≈ 3.94 GB/s', () => close(F.pcieBandwidth(3, 4), 3.938e9, 0.02));
});

describe('MCU', () => {
  it('PWM 20 kHz on a 170 MHz timer keeps full ARR resolution', () => {
    const p = F.pwmSolve(170e6, 20e3)!;
    expect(p.psc).toBe(0);
    expect(p.arr).toBe(8499);
    expect(p.bits).toBeGreaterThan(13);
  });
  it('crystal load caps', () => expect(F.crystalLoadCaps(12e-12, 4e-12)).toBeCloseTo(16e-12));
  it('PLL: 8 MHz /2 ×85 /2 = 170 MHz', () => close(F.pllOut(8e6, 2, 85, 2).fout, 170e6));
  it('jitter-limited SNR: 10 MHz with 1 ps ≈ 84 dB', () => close(F.jitterSnr(10e6, 1e-12), 84.04, 1e-3));
  it('ideal SNR and ENOB round-trip', () => {
    close(F.idealSnr(12), 74.0, 1e-3);
    expect(F.enobFromSinad(F.idealSnr(12))).toBeCloseTo(12, 6);
  });
  it('combining equal SNRs costs 3 dB', () => close(F.combineSnr(70, 70), 66.99, 1e-3));
  it('oversampling: 16× gives 2 bits', () => expect(F.oversamplingGainBits(16)).toBeCloseTo(2));
  it('free-space path loss at 2.4 GHz, 10 m ≈ 60 dB', () => close(F.fspl(10, 2.4e9), 60.05, 2e-3));
  it('rangeForLoss inverts FSPL', () => close(F.rangeForLoss(F.fspl(37, 868e6), 868e6), 37));
  it('rate-monotonic bound', () => {
    expect(F.rmaBound(1)).toBeCloseTo(1);
    close(F.rmaBound(3), 0.7798);
  });
  it('average current and battery life', () => {
    const i = F.averageCurrent([{ current: 10, time: 1 }, { current: 0.01, time: 99 }]);
    close(i, 0.1099);
    close(F.batteryLifeHours(1000, 0.1, 1), 10000);
  });
  it('RTC drift: 20 ppm ≈ 1.73 s/day', () => close(F.rtcDriftSecondsPerDay(20), 1.728));
});

describe('SBC and FPGA', () => {
  it('LPDDR4X 4266 MT/s × 32 bit ≈ 17 GB/s', () => close(F.memBandwidth(4266, 32), 17.064e9));
  it('roofline is min(compute, bw·I)', () => {
    expect(F.roofline(100, 10, 2)).toBe(20);
    expect(F.roofline(100, 10, 50)).toBe(100);
  });
  it('junction temperature', () => expect(F.junctionTemp(25, 5, [2, 3, 5])).toBe(75));
  it('setup and hold slack', () => {
    expect(F.setupSlack(10, 0, 0.1, 0.5, 8, 0.2)).toBeCloseTo(1.2);
    expect(F.holdSlack(0.5, 0.3, 0.1, 0.2)).toBeCloseTo(0.5);
  });
  it('MTBF grows exponentially with resolution time', () => {
    const a = F.mtbf(1e-9, 50e-12, 1e-9, 100e6, 10e6);
    const b = F.mtbf(2e-9, 50e-12, 1e-9, 100e6, 10e6);
    close(b / a, Math.exp(20), 1e-6);
  });
  it('MMCM: 125 MHz from 100 MHz is exact with integer dividers', () => {
    const r = F.mmcmSolve(100e6, 125e6, 600e6, 1200e6)!;
    expect(r.fvco).toBeGreaterThanOrEqual(600e6);
    expect(r.fvco).toBeLessThanOrEqual(1200e6);
    expect(r.errPpm).toBeLessThan(1e-6);
  });
  it('MMCM: 148.5 MHz from 100 MHz needs fractional M (integer best is ~481 ppm)', () => {
    const r = F.mmcmSolve(100e6, 148.5e6, 600e6, 1200e6)!;
    expect(r.errPpm).toBeGreaterThan(100);
    expect(r.errPpm).toBeLessThan(1000);
  });
  it('erfc and Q(BER=1e-12) ≈ 7.03', () => {
    close(F.erfc(0), 1, 1e-6);
    close(F.erfc(1), 0.157299, 1e-5);
    close(F.qFromBer(1e-12), 7.034, 1e-3);
  });
  it('total jitter dual-Dirac', () => close(F.totalJitter(10e-12, 1e-12, 1e-12), 10e-12 + 2 * 7.034e-12, 1e-3));
  it('BRAM count picks the best aspect ratio', () => {
    expect(F.bram36Count(1024, 36)).toBe(1);
    expect(F.bram36Count(4096, 32)).toBe(4);
    expect(F.bram36Count(512, 72)).toBe(1);
  });
  it('HLS latency', () => expect(F.hlsLatency(1, 1024, 10)).toBe(1033));
  it('LUT INIT: 2-input AND = 4\'h8, LUT6 XOR6 parity', () => {
    expect(F.lutInitHex([false, false, false, true])).toBe("4'h8");
    const par = Array.from({ length: 64 }, (_, i) => (i.toString(2).split('1').length - 1) % 2 === 1);
    expect(F.lutInitHex(par)).toBe("64'h6996966996696996");
  });
  it('weighted score normalises weights', () => expect(F.weightedScore([1, 1], [10, 0])).toBeCloseTo(5));
  it('WS2812 frame: 60 LEDs ≈ 1.8 ms + reset', () => close(F.ws2812FrameTime(60), 60 * 24 * 1.25e-6 + 280e-6));
});
