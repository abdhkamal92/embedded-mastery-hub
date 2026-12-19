/**
 * Pure engineering formulas used by calculators and simulations.
 * Every function is unit-explicit (SI unless the name says otherwise) and covered by tests.
 * "std" relations are textbook; device-specific constants must come from datasheets.
 */

export const LN2 = Math.LN2;

// ---------- Foundations ----------
export function noiseMargins(voh: number, vol: number, vih: number, vil: number) {
  return { nmh: voh - vih, nml: vil - vol };
}

/** 30%→70% rise time of an RC edge (open-drain I2C definition). */
export function rcRise3070(r: number, c: number) {
  return 0.8473 * r * c;
}

/** Fraction of final value reached by an RC charge after time t. */
export function rcCharge(t: number, r: number, c: number) {
  return 1 - Math.exp(-t / (r * c));
}

export function kneeFrequency(tr: number) {
  return 0.5 / tr;
}
export function bandwidthFromRise(tr: number) {
  return 0.35 / tr;
}
export function reflectionCoeff(zl: number, z0: number) {
  return (zl - z0) / (zl + z0);
}
/** Length (m) beyond which a trace should be treated as a line, using delay > tr/k. */
export function criticalLength(tr: number, delayPerMeter: number, k = 6) {
  return tr / k / delayPerMeter;
}
export function targetImpedance(vdd: number, ripple: number, deltaI: number) {
  return (vdd * ripple) / deltaI;
}
export function selfResonance(esl: number, c: number) {
  return 1 / (2 * Math.PI * Math.sqrt(esl * c));
}
/** |Z| of a capacitor with ESR and ESL at frequency f. */
export function capImpedance(f: number, c: number, esr: number, esl: number) {
  const w = 2 * Math.PI * f;
  const x = w * esl - 1 / (w * c);
  return Math.sqrt(esr * esr + x * x);
}
/** Rise time measured through a cascade (root-sum-square). */
export function measuredRise(...tr: number[]) {
  return Math.sqrt(tr.reduce((s, t) => s + t * t, 0));
}

// ---------- Buses ----------
export function i2cPullup(vdd: number, vol: number, iol: number, tr: number, cb: number) {
  return { rpMin: (vdd - vol) / iol, rpMax: tr / (0.8473 * cb) };
}

export const I2C_MODES = {
  Sm: { rate: 100e3, trMax: 1000e-9, cbMax: 400e-12 },
  Fm: { rate: 400e3, trMax: 300e-9, cbMax: 400e-12 },
  'Fm+': { rate: 1e6, trMax: 120e-9, cbMax: 550e-12 },
} as const;

/** UART divisor and error for an oversampling ratio (16 for classic AVR/16550). */
export function uartBaud(fclk: number, baud: number, oversample = 16) {
  const n = Math.max(1, Math.round(fclk / (oversample * baud)));
  const actual = fclk / (oversample * n);
  return { divisor: n, actual, errorPct: ((actual - baud) / baud) * 100 };
}
/** AVR-style UBRR = round(f/(16·baud)) − 1 gives the same actual rate as divisor n = UBRR+1. */

export function canBitTiming(fclk: number, brp: number, prop: number, ps1: number, ps2: number) {
  const tq = brp / fclk;
  const ntq = 1 + prop + ps1 + ps2;
  return { tq, ntq, bitrate: 1 / (tq * ntq), samplePoint: (1 + prop + ps1) / ntq };
}

export function i2sClocks(fs: number, bits: number, channels: number, mclkRatio = 256) {
  return { bclk: fs * bits * channels, mclk: fs * mclkRatio, lrclk: fs };
}

export const PCIE_GENS: Record<number, { gts: number; eff: number; enc: string }> = {
  1: { gts: 2.5, eff: 8 / 10, enc: '8b/10b NRZ' },
  2: { gts: 5, eff: 8 / 10, enc: '8b/10b NRZ' },
  3: { gts: 8, eff: 128 / 130, enc: '128b/130b NRZ' },
  4: { gts: 16, eff: 128 / 130, enc: '128b/130b NRZ' },
  5: { gts: 32, eff: 128 / 130, enc: '128b/130b NRZ' },
  // Gen6+ use PAM4 + FEC + FLIT; ~1.0 raw "efficiency" before FLIT/FEC overhead (approximation).
  6: { gts: 64, eff: 242 / 256, enc: 'PAM4 + FEC, 256B FLIT (approx.)' },
  7: { gts: 128, eff: 242 / 256, enc: 'PAM4 + FEC, 256B FLIT (approx.)' },
};
/** Raw per-direction bandwidth in bytes/s, before TLP/DLLP overhead. */
export function pcieBandwidth(gen: number, lanes: number) {
  const g = PCIE_GENS[gen];
  return (g.gts * 1e9 * g.eff * lanes) / 8;
}

export function cameraLinkBudget(
  w: number,
  h: number,
  fps: number,
  bpp: number,
  blanking: number,
  lanes: number,
  laneRate: number,
) {
  const required = w * h * fps * bpp * (1 + blanking);
  const available = lanes * laneRate;
  return { required, available, utilization: required / available, lanesNeeded: Math.ceil(required / laneRate) };
}

export function interfaceThroughput(freq: number, width: number, ddr: boolean) {
  return (freq * width * (ddr ? 2 : 1)) / 8;
}

/** Maximum SPI SCLK limited by the MISO round trip (half period must cover the path). */
export function spiMaxSclk(tpropRoundTrip: number, tco: number, tsu: number) {
  return 1 / (2 * (tpropRoundTrip + tco + tsu));
}

export function usbPdPower(v: number, i: number) {
  return v * i;
}

// ---------- MCU ----------
/** Best PSC/ARR for a target PWM frequency on a 16-bit timer, maximizing resolution. */
export function pwmSolve(ftim: number, target: number, maxArr = 65535, maxPsc = 65535) {
  for (let psc = 0; psc <= maxPsc; psc++) {
    const arr = Math.round(ftim / (target * (psc + 1))) - 1;
    if (arr <= maxArr && arr >= 1) {
      const actual = ftim / ((psc + 1) * (arr + 1));
      return { psc, arr, actual, errorPct: ((actual - target) / target) * 100, bits: Math.log2(arr + 1) };
    }
  }
  return null;
}

export function crystalLoadCaps(cl: number, cstray: number) {
  return 2 * (cl - cstray);
}
export function pllOut(fin: number, m: number, n: number, p: number) {
  const fvco = (fin * n) / m;
  return { fvco, fout: fvco / p };
}
/** SNR limit (dB) from aperture/clock jitter for a full-scale sine at fin. */
export function jitterSnr(fin: number, tj: number) {
  return -20 * Math.log10(2 * Math.PI * fin * tj);
}
export function idealSnr(bits: number) {
  return 6.02 * bits + 1.76;
}
export function enobFromSinad(sinad: number) {
  return (sinad - 1.76) / 6.02;
}
/** Combine independent noise-limited SNRs (dB) into a total SNR (dB). */
export function combineSnr(...snrDb: number[]) {
  const inv = snrDb.reduce((s, x) => s + Math.pow(10, -x / 10), 0);
  return -10 * Math.log10(inv);
}
/** Minimum SAR sample time for settling to ½ LSB: (N+1)·ln2·R·C. */
export function adcSettleTime(bits: number, r: number, c: number) {
  return (bits + 1) * LN2 * r * c;
}
/** Maximum source resistance for a given sample time. */
export function adcMaxRsrc(bits: number, ts: number, c: number, rsw: number) {
  return ts / ((bits + 1) * LN2 * c) - rsw;
}
/** Residual settling error in LSB after sampling for ts. */
export function adcSettleErrorLsb(bits: number, ts: number, r: number, c: number) {
  return Math.pow(2, bits) * Math.exp(-ts / (r * c));
}
export function oversamplingGainBits(osr: number) {
  return Math.log2(osr) / 2;
}
export function batteryLifeHours(capacityMah: number, avgCurrentMa: number, derate = 0.85) {
  return (capacityMah * derate) / avgCurrentMa;
}
export function averageCurrent(segments: { current: number; time: number }[]) {
  const t = segments.reduce((s, x) => s + x.time, 0);
  return segments.reduce((s, x) => s + x.current * x.time, 0) / t;
}
export function fspl(dMeters: number, fHz: number) {
  return 20 * Math.log10(dMeters) + 20 * Math.log10(fHz) - 147.55;
}
/** Range (m) for a given allowed path loss at frequency f. */
export function rangeForLoss(lossDb: number, fHz: number) {
  return Math.pow(10, (lossDb + 147.55 - 20 * Math.log10(fHz)) / 20);
}
export function rmaBound(n: number) {
  return n * (Math.pow(2, 1 / n) - 1);
}
export function utilization(tasks: { c: number; t: number }[]) {
  return tasks.reduce((s, x) => s + x.c / x.t, 0);
}
export function watchdogTimeout(prescaler: number, reload: number, flsi: number) {
  return (prescaler * reload) / flsi;
}
export function rtcDriftSecondsPerDay(ppm: number) {
  return ppm * 0.0864;
}
export function ledResistor(vdd: number, vf: number, i: number) {
  return (vdd - vf) / i;
}
export function amat(hit: number, tHit: number, tMiss: number) {
  return hit * tHit + (1 - hit) * tMiss;
}
export function modelFootprint(params: number, bytesPerParam: number, peakActivationBytes: number) {
  return params * bytesPerParam + peakActivationBytes;
}

// ---------- SBC ----------
export function memBandwidth(mts: number, widthBits: number) {
  return (mts * 1e6 * widthBits) / 8;
}
/** Normalize an AI throughput figure to dense INT8-equivalent TOPS (rule-of-thumb factors). */
export function normalizeTops(value: number, precision: 'FP4' | 'INT4' | 'FP8' | 'INT8' | 'FP16', sparse: boolean) {
  const precisionFactor = { FP4: 0.5, INT4: 0.5, FP8: 1, INT8: 1, FP16: 2 }[precision];
  return value * precisionFactor * (sparse ? 0.5 : 1);
}
export function junctionTemp(ta: number, p: number, thetas: number[]) {
  return ta + p * thetas.reduce((s, x) => s + x, 0);
}
/** Time (s) for a first-order thermal RC to reach tLimit, or Infinity if steady-state is below it. */
export function timeToThrottle(ta: number, p: number, rth: number, cth: number, tLimit: number) {
  const tss = ta + p * rth;
  if (tss <= tLimit) return Infinity;
  return -rth * cth * Math.log(1 - (tLimit - ta) / (tss - ta));
}
export function roofline(peakOps: number, bw: number, intensity: number) {
  return Math.min(peakOps, bw * intensity);
}

// ---------- FPGA ----------
export function setupSlack(tclk: number, skew: number, unc: number, tcq: number, tdata: number, tsu: number) {
  return tclk + skew - unc - (tcq + tdata + tsu);
}
export function holdSlack(tcq: number, tdataMin: number, th: number, skew: number) {
  return tcq + tdataMin - (th + skew);
}
/** Synchronizer MTBF (s). tr = resolution time available, tau and t0 are device constants. */
export function mtbf(tr: number, tau: number, t0: number, fclk: number, fdata: number) {
  return Math.exp(tr / tau) / (t0 * fclk * fdata);
}
export function mmcmSolve(
  fin: number,
  target: number,
  vcoMin: number,
  vcoMax: number,
  ranges = { m: [2, 64], d: [1, 106], o: [1, 128] },
) {
  let best: { m: number; d: number; o: number; fvco: number; fout: number; errPpm: number } | null = null;
  for (let d = ranges.d[0]; d <= ranges.d[1]; d++) {
    for (let m = ranges.m[0]; m <= ranges.m[1]; m++) {
      const fvco = (fin * m) / d;
      if (fvco < vcoMin || fvco > vcoMax) continue;
      const o = Math.max(ranges.o[0], Math.min(ranges.o[1], Math.round(fvco / target)));
      const fout = fvco / o;
      const errPpm = Math.abs((fout - target) / target) * 1e6;
      if (!best || errPpm < best.errPpm - 1e-9) best = { m, d, o, fvco, fout, errPpm };
    }
  }
  return best;
}
/** Inverse of the standard normal tail: Q(BER) via bisection on erfc. */
export function qFromBer(ber: number) {
  let lo = 0,
    hi = 20;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (0.5 * erfc(mid / Math.SQRT2) > ber) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export function erfc(x: number) {
  // Numerical Recipes erfc approximation (|error| < 1.2e-7)
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}
/** Dual-Dirac total jitter at a BER: TJ = DJ + 2·Q·RJrms. */
export function totalJitter(dj: number, rjRms: number, ber: number) {
  return dj + 2 * qFromBer(ber) * rjRms;
}
export function encodingOverhead(payload: number, line: number) {
  return (line - payload) / payload;
}
export function dspThroughput(nDsp: number, fclk: number, macsPerDsp = 1) {
  return nDsp * fclk * macsPerDsp;
}
/** 36Kb BRAM count for a memory, choosing the best 7-series aspect ratio. */
export function bram36Count(depth: number, width: number) {
  const aspects = [
    { d: 32768, w: 1 },
    { d: 16384, w: 2 },
    { d: 8192, w: 4 },
    { d: 4096, w: 9 },
    { d: 2048, w: 18 },
    { d: 1024, w: 36 },
    { d: 512, w: 72 },
  ];
  let best = Infinity;
  for (const a of aspects) {
    const n = Math.ceil(depth / a.d) * Math.ceil(width / a.w);
    best = Math.min(best, n);
  }
  return best;
}
export function dynamicPower(alpha: number, c: number, v: number, f: number) {
  return alpha * c * v * v * f;
}
export function axiThroughput(widthBits: number, f: number, eff: number) {
  return (widthBits / 8) * f * eff;
}
export function hlsLatency(ii: number, n: number, depth: number) {
  return ii * (n - 1) + depth;
}
export function lutInitHex(truth: boolean[]) {
  // truth[i] is the output for input index i (I0 = LSB). Returns INIT as hex, MSB first.
  let v = 0n;
  truth.forEach((b, i) => {
    if (b) v |= 1n << BigInt(i);
  });
  const digits = Math.max(1, Math.ceil(truth.length / 4));
  return `${truth.length}'h${v.toString(16).toUpperCase().padStart(digits, '0')}`;
}
export function weightedScore(weights: number[], scores: number[]) {
  const wsum = weights.reduce((s, x) => s + x, 0) || 1;
  return weights.reduce((s, w, i) => s + w * scores[i], 0) / wsum;
}
export function hbridgeLoss(i: number, vdropBipolar: number, rdsOn: number) {
  return { bipolar: vdropBipolar * i, mosfet: 2 * i * i * rdsOn };
}
/** WS2812 frame time: 24 bits × 1.25 µs per LED plus latch. Reset is ≥50 µs on early
 *  datasheets and ≥280 µs on newer WS2812B revisions; default to the conservative 280 µs. */
export function ws2812FrameTime(nLeds: number, reset = 280e-6) {
  return nLeds * 24 * 1.25e-6 + reset;
}
