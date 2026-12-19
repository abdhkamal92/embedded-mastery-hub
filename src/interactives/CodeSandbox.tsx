import { useEffect, useRef, useState } from 'react';
import { Plot } from '../components/Plot';
import { Button } from '../components/ui';

/**
 * Virtual-board JavaScript sandbox. User code runs in a Web Worker with a simulated MCU API
 * and virtual time (delay() advances a clock; nothing actually sleeps). This teaches the
 * firmware patterns (GPIO, ADC, PWM, timing, scheduling); it is NOT a C/MicroPython compiler.
 */
const WORKER_SRC = `
let t = 0; const pins = {}; const events = []; const logs = []; const samples = [];
let seed = 12345; function rnd(){ seed = (seed*1103515245+12345) & 0x7fffffff; return seed/0x7fffffff; }
function gauss(){ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
const api = {
  millis: () => t,
  delay: (ms) => { t += ms; if (t > 600000) throw new Error('virtual time limit (10 min) exceeded'); },
  pinMode: (p, m) => { pins[p] = pins[p] || 0; },
  digitalWrite: (p, v) => { pins[p] = v ? 1 : 0; events.push({ t, p, v: pins[p] }); },
  digitalRead: (p) => pins[p] || 0,
  pwm: (p, duty) => { pins[p] = Math.max(0, Math.min(1, duty)); events.push({ t, p, v: pins[p] }); },
  // Simulated 12-bit ADC: channel 0 = 1 kHz sine 0.2..3.1 V + 2 mV rms noise; channel 1 = slow ramp; Vref 3.3 V
  analogRead: (ch, bits = 12) => {
    const v = ch === 0 ? 1.65 + 1.45 * Math.sin(2 * Math.PI * 1 * t) + 0.002 * gauss() : (t % 5000) / 5000 * 3.3;
    const code = Math.max(0, Math.min((1 << bits) - 1, Math.round(v / 3.3 * ((1 << bits) - 1))));
    return code;
  },
  /** Capture n samples of a full-scale-ish sine with given bits, noise (LSB rms), input/sample frequency. */
  adcCapture: (n, bits = 12, noiseLsb = 0.5, fin = 997, fs = 48000) => {
    const out = []; const fsCode = (1 << bits) - 1;
    for (let i = 0; i < n; i++) {
      const x = fsCode / 2 + 0.49 * fsCode * Math.sin(2 * Math.PI * fin * i / fs) + noiseLsb * gauss();
      out.push(Math.max(0, Math.min(fsCode, Math.round(x))));
    }
    return out;
  },
  log: (...a) => { logs.push('[' + t.toFixed(1) + ' ms] ' + a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); if (logs.length > 400) throw new Error('log limit'); },
  plot: (y) => { samples.push([t, y]); if (samples.length > 5000) samples.shift(); },
};
onmessage = (e) => {
  try {
    const fn = new Function(...Object.keys(api), '"use strict";\\n' + e.data);
    fn(...Object.values(api));
    postMessage({ ok: true, logs, events, samples, t });
  } catch (err) {
    postMessage({ ok: false, error: String(err && err.message || err), logs, events, samples, t });
  }
};`;

export const SANDBOX_EXAMPLES: Record<string, string> = {
  Blink: `// Toggle pin 2 every 250 ms (virtual time) and log edges
pinMode(2, 'out');
for (let i = 0; i < 8; i++) {
  digitalWrite(2, i % 2);
  delay(250);
}
log('done at', millis(), 'ms');`,
  'ADC + moving average': `// Sample ADC ch0 at 10 kHz, apply an 8-tap moving average, plot the filtered code
const N = 8, buf = new Array(N).fill(0); let acc = 0, k = 0;
for (let i = 0; i < 400; i++) {
  const x = analogRead(0);
  acc += x - buf[k]; buf[k] = x; k = (k + 1) % N;
  plot(acc / N);
  delay(0.1);
}
log('last filtered code', (acc / N).toFixed(1));`,
  'ENOB from capture': `// Estimate SINAD/ENOB of a capture by least-squares sine fit at the known frequency.
const bits = 12, n = 4096, fin = 997, fs = 48000;
const x = adcCapture(n, bits, 0.5, fin, fs);   // try noiseLsb = 0, 0.29, 2, 8
let a = 0, b = 0, c = 0;
for (let i = 0; i < n; i++) c += x[i]; c /= n;
for (let i = 0; i < n; i++) { const w = 2*Math.PI*fin*i/fs; a += (x[i]-c)*Math.sin(w); b += (x[i]-c)*Math.cos(w); }
a *= 2/n; b *= 2/n;
let sig = 0, err = 0;
for (let i = 0; i < n; i++) {
  const w = 2*Math.PI*fin*i/fs; const fit = c + a*Math.sin(w) + b*Math.cos(w);
  sig += (fit-c)**2; err += (x[i]-fit)**2;
}
const sinad = 10*Math.log10(sig/err), enob = (sinad-1.76)/6.02;
log('SINAD', sinad.toFixed(2), 'dB  ENOB', enob.toFixed(2), 'bits (ideal', (6.02*bits+1.76).toFixed(1), 'dB)');
for (let i = 0; i < 200; i++) plot(x[i]);`,
  'PWM fade': `// Ramp PWM duty on pin 5 from 0 to 100 % in 20 steps and log the duty
for (let d = 0; d <= 1.0001; d += 0.05) { pwm(5, d); plot(d); delay(10); }
log('final duty', digitalRead(5));`,
  'RMA schedulability': `// Rate-monotonic check: tasks {C, T} in ms
const tasks = [{C:1,T:4},{C:2,T:10},{C:3,T:20}];
const U = tasks.reduce((s,x)=>s+x.C/x.T,0), n = tasks.length, bound = n*(2**(1/n)-1);
log('U =', U.toFixed(3), ' Liu-Layland bound =', bound.toFixed(3), U <= bound ? '=> schedulable' : '=> run response-time analysis');
// Exact response-time analysis (sorted by period)
tasks.sort((a,b)=>a.T-b.T).forEach((ti,i)=>{
  let R = ti.C, prev = -1;
  while (R !== prev && R <= ti.T) { prev = R; R = ti.C + tasks.slice(0,i).reduce((s,tj)=>s+Math.ceil(prev/tj.T)*tj.C,0); }
  log('task', i, 'T =', ti.T, 'R =', R, R <= ti.T ? 'OK' : 'MISS');
});`,
};

export default function CodeSandbox({ initial = 'Blink' }: { initial?: string }) {
  const [code, setCode] = useState(SANDBOX_EXAMPLES[initial] ?? SANDBOX_EXAMPLES.Blink);
  const [example, setExample] = useState(initial);
  const [res, setRes] = useState<{ ok: boolean; error?: string; logs: string[]; events: { t: number; p: number; v: number }[]; samples: [number, number][]; t: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);

  const run = () => {
    worker.current?.terminate();
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    const w = new Worker(url);
    worker.current = w;
    setBusy(true);
    const kill = setTimeout(() => {
      w.terminate();
      setBusy(false);
      setRes({ ok: false, error: 'Stopped: wall-clock limit of 3 s (infinite loop?)', logs: [], events: [], samples: [], t: 0 });
    }, 3000);
    w.onmessage = (e) => {
      clearTimeout(kill);
      setRes(e.data);
      setBusy(false);
      w.terminate();
      URL.revokeObjectURL(url);
    };
    w.postMessage(code);
  };

  const pinsUsed = res ? [...new Set(res.events.map((e) => e.p))] : [];
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Virtual board in JavaScript: <code>pinMode, digitalWrite, digitalRead, pwm, analogRead, adcCapture, delay, millis, log, plot</code>. Time is simulated, so <code>delay()</code> is instant. Use it to reason about firmware structure and signal processing; real targets use C/C++, MicroPython or Rust.
      </p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <label className="text-sm">
          Example{' '}
          <select
            className="rounded border border-neutral-300 bg-white p-1 dark:border-neutral-600 dark:bg-neutral-800"
            value={example}
            onChange={(e) => {
              setExample(e.target.value);
              setCode(SANDBOX_EXAMPLES[e.target.value]);
              setRes(null);
            }}
          >
            {Object.keys(SANDBOX_EXAMPLES).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <Button onClick={run} disabled={busy}>
          {busy ? 'Running…' : '▶ Run'}
        </Button>
      </div>
      <textarea
        aria-label="code editor"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="h-56 w-full rounded-lg border border-neutral-300 bg-neutral-950 p-2 font-mono text-xs text-green-200 dark:border-neutral-600"
      />
      {res && (
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          <div>
            {!res.ok && <div className="mb-1 rounded bg-red-100 p-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">Error: {res.error}</div>}
            <div className="mb-1 flex flex-wrap gap-2" aria-label="pin states">
              {pinsUsed.map((p) => {
                const last = [...res.events].reverse().find((e) => e.p === p)!;
                return (
                  <span key={p} className="inline-flex items-center gap-1 text-xs">
                    <span className="inline-block h-4 w-4 rounded-full border border-neutral-400" style={{ background: `rgba(239,68,68,${last.v})` }} />
                    pin {p} = {last.v.toFixed(2)}
                  </span>
                );
              })}
            </div>
            <pre className="h-40 overflow-auto rounded bg-neutral-100 p-2 text-xs dark:bg-neutral-800" aria-live="polite">
              {res.logs.join('\n') || '(no log output)'}
            </pre>
          </div>
          <div>
            {res.samples.length > 1 ? (
              <Plot series={[{ name: 'plot()', points: res.samples.map((s, i) => [res.samples.every((x) => x[0] === res.samples[0][0]) ? i : s[0], s[1]]) }]} xLabel="virtual time (ms) or index" yLabel="value" />
            ) : res.events.length > 1 ? (
              <Plot
                series={pinsUsed.map((p) => ({
                  name: `pin ${p}`,
                  points: res.events.filter((e) => e.p === p).flatMap((e, i, arr) => (i ? [[e.t, arr[i - 1].v], [e.t, e.v]] : [[e.t, e.v]])) as [number, number][],
                }))}
                xLabel="virtual time (ms)"
                yLabel="level"
              />
            ) : (
              <p className="text-xs text-neutral-500">Call plot(y) or toggle pins to see a chart.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
