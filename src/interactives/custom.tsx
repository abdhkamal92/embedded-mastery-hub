import { useEffect, useMemo, useRef, useState } from 'react';
import { Plot } from '../components/Plot';
import { Badge, Button, eng, Slider } from '../components/ui';
import { Wave, type WaveSignal } from '../components/Wave';
import { adcSettleErrorLsb, combineSnr, enobFromSinad, idealSnr, jitterSnr, lutInitHex, qFromBer } from '../lib/formulas';
import { assemble, run, runLengths, SQUARE_PIO, WS2812_PIO } from '../lib/pio';

// ---------------- PIO emulator ----------------
export function PioSandbox() {
  const [src, setSrc] = useState(WS2812_PIO);
  const [fifo, setFifo] = useState('0xFF0000, 0x00A0F0');
  const [div, setDiv] = useState(18.75);
  const [fsys, setFsys] = useState(150);
  const [cycles, setCycles] = useState(160);
  const result = useMemo(() => {
    try {
      const prog = assemble(src);
      const words = fifo
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => (parseInt(s, s.startsWith('0x') ? 16 : 10) << 8) >>> 0);
      const tr = run(prog, words, cycles, { autopull: true, pullThreshold: 24 });
      return { tr, prog, err: null as string | null };
    } catch (e) {
      return { tr: null, prog: null, err: String((e as Error).message) };
    }
  }, [src, fifo, cycles]);
  const fsm = (fsys * 1e6) / div;
  const tcyc = 1 / fsm;
  const runs = result.tr ? runLengths(result.tr.out) : [];
  const highs = runs.filter((r) => r.level === 1).map((r) => r.len);
  const wave: WaveSignal[] = result.tr
    ? [
        {
          name: 'out',
          wave: result.tr.out
            .slice(0, 120)
            .map((v, i, a) => (i && a[i - 1] === v ? '.' : String(v)))
            .join(''),
        },
      ]
    : [];
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Cycle-accurate emulator for a subset of PIO (one state machine; out/jmp/set/mov/pull/nop, side-set, delays, autopull, wrap). Edit the program, load the TX FIFO, and see the output pin per state-machine cycle.
      </p>
      <div className="mb-2 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setSrc(WS2812_PIO)}>
          WS2812 example
        </Button>
        <Button variant="outline" onClick={() => setSrc(SQUARE_PIO)}>
          Square wave example
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <textarea aria-label="PIO program" spellCheck={false} value={src} onChange={(e) => setSrc(e.target.value)} className="h-64 w-full rounded-lg bg-neutral-950 p-2 font-mono text-xs text-green-200" />
        <div className="space-y-2 text-sm">
          <label className="block">
            TX FIFO words (24-bit GRB, shifted left by 8)
            <input className="mt-1 w-full rounded border border-neutral-300 bg-white p-1 font-mono dark:border-neutral-600 dark:bg-neutral-800" value={fifo} onChange={(e) => setFifo(e.target.value)} />
          </label>
          <Slider label="System clock" min={12} max={300} step={1} value={fsys} display={`${fsys} MHz`} onChange={setFsys} />
          <Slider label="Clock divider (DIV_INT + DIV_FRAC/256)" min={1} max={64} step={1 / 256} value={div} display={div.toFixed(4)} onChange={setDiv} />
          <Slider label="Cycles to simulate" min={20} max={400} step={10} value={cycles} onChange={setCycles} />
          <div className="rounded bg-neutral-50 p-2 font-mono text-xs dark:bg-neutral-800">
            f_SM = {eng(fsm, 'Hz')} · 1 cycle = {eng(tcyc, 's')}
            <br />
            High pulse lengths (cycles): {highs.slice(0, 10).join(', ') || '—'}
            <br />
            {highs.length > 0 && `→ T0H/T1H ≈ ${eng(Math.min(...highs) * tcyc, 's')} / ${eng(Math.max(...highs) * tcyc, 's')}; bit period (10 cyc) = ${eng(10 * tcyc, 's')}`}
            <br />
            Stalled cycles (FIFO empty): {result.tr?.stalls ?? 0}
          </div>
        </div>
      </div>
      {result.err && <div className="mt-2 rounded bg-red-100 p-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{result.err}</div>}
      {result.tr && (
        <div className="mt-2 overflow-x-auto rounded bg-white p-2 dark:bg-neutral-900">
          <Wave signals={wave} cellWidth={6} />
          <p className="text-xs text-neutral-500">First 120 state-machine cycles. WS2812 target: 1.25 µs/bit (800 kHz) with T0H ≈ 0.4 µs and T1H ≈ 0.8 µs (check the LED datasheet revision).</p>
        </div>
      )}
    </div>
  );
}

// ---------------- LUT truth-table editor ----------------
export function LutEditor() {
  const [k, setK] = useState(4);
  const [expr, setExpr] = useState('(a & b) | (c ^ d)');
  const [truth, setTruth] = useState<boolean[]>(() => Array(16).fill(false));
  const [err, setErr] = useState<string | null>(null);
  const names = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, k);
  const fromExpr = () => {
    try {
      if (!/^[a-f\s()&|^~!01]*$/.test(expr)) throw new Error('Use a–f, & | ^ ~ ! ( ) 0 1');
      const fn = Function(...names, `return (${expr.replace(/!/g, '~')}) & 1;`) as (...a: number[]) => number;
      setTruth(Array.from({ length: 1 << k }, (_, i) => !!fn(...names.map((_, b) => (i >> b) & 1))));
      setErr(null);
    } catch (e) {
      setErr(String((e as Error).message));
    }
  };
  useEffect(fromExpr, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        An FPGA LUT is a 2<sup>k</sup>-bit ROM addressed by its inputs. Type a Boolean function or toggle rows; the INIT string is what synthesis writes into the bitstream (input <code>a</code> = I0 = LSB of the address).
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          Inputs k{' '}
          <select className="rounded border border-neutral-300 bg-white p-1 dark:border-neutral-600 dark:bg-neutral-800" value={k} onChange={(e) => setK(parseInt(e.target.value, 10))}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="flex-1 text-sm">
          Expression
          <input className="mt-1 w-full rounded border border-neutral-300 bg-white p-1 font-mono dark:border-neutral-600 dark:bg-neutral-800" value={expr} onChange={(e) => setExpr(e.target.value)} />
        </label>
        <Button onClick={fromExpr}>Apply</Button>
      </div>
      {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
      <div className="mt-2 rounded bg-neutral-50 p-2 font-mono text-sm dark:bg-neutral-800" aria-live="polite">
        INIT = {lutInitHex(truth.slice(0, 1 << k))} <span className="text-xs text-neutral-500">({truth.slice(0, 1 << k).filter(Boolean).length} ones)</span>
      </div>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="text-xs">
          <thead>
            <tr>
              <th className="px-1">addr</th>
              {[...names].reverse().map((n) => (
                <th key={n} className="px-1">
                  {n}
                </th>
              ))}
              <th className="px-1">O</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 1 << k }, (_, i) => (
              <tr key={i} className="font-mono">
                <td className="px-1 text-neutral-500">{i}</td>
                {[...names].reverse().map((n) => (
                  <td key={n} className="px-1 text-center">
                    {(i >> names.indexOf(n)) & 1}
                  </td>
                ))}
                <td className="px-1">
                  <button type="button" aria-label={`toggle output for address ${i}`} className={`h-6 w-8 rounded ${truth[i] ? 'bg-violet-600 text-white' : 'bg-neutral-200 dark:bg-neutral-700'}`} onClick={() => setTruth(truth.map((t, j) => (j === i ? !t : t)))}>
                    {truth[i] ? 1 : 0}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- In-browser Yosys (YoWASP, loaded on demand from jsDelivr) ----------------
const YOSYS_URL = 'https://cdn.jsdelivr.net/npm/@yowasp/yosys@0.71.188-dev.1267/gen/bundle.js';
const VERILOG_EXAMPLES: Record<string, string> = {
  'Registered adder': `module top(input clk, input [7:0] a, b, output reg [8:0] s);
  always @(posedge clk) s <= a + b;
endmodule`,
  'Inferred RAM (sync read)': `module top(input clk, we, input [9:0] addr, input [15:0] din, output reg [15:0] dout);
  reg [15:0] mem [0:1023];
  always @(posedge clk) begin
    if (we) mem[addr] <= din;
    dout <= mem[addr];        // synchronous read -> block RAM
  end
endmodule`,
  'Multiplier (DSP)': `module top(input clk, input signed [15:0] a, b, output reg signed [31:0] p);
  always @(posedge clk) p <= a * b;
endmodule`,
  'FSM': `module top(input clk, rst, go, output reg busy);
  localparam IDLE=2'd0, RUN=2'd1, DONE=2'd2;
  reg [1:0] s; reg [3:0] n;
  always @(posedge clk) if (rst) begin s<=IDLE; n<=0; end else case (s)
    IDLE: if (go) begin s<=RUN; n<=0; end
    RUN:  if (n==4'd9) s<=DONE; else n<=n+1;
    DONE: s<=IDLE;
  endcase
  always @* busy = (s==RUN);
endmodule`,
};
const TARGETS: Record<string, string> = {
  'Lattice iCE40 (synth_ice40)': 'synth_ice40 -top top',
  'Lattice ECP5 (synth_ecp5)': 'synth_ecp5 -top top',
  'AMD 7-series (synth_xilinx)': 'synth_xilinx -top top -family xc7',
  'Gowin (synth_gowin)': 'synth_gowin -top top',
  'Generic gates (synth)': 'synth -top top',
};

export function VerilogSandbox() {
  const [code, setCode] = useState(VERILOG_EXAMPLES['Registered adder']);
  const [target, setTarget] = useState(Object.keys(TARGETS)[0]);
  const [out, setOut] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'running' | 'error'>('idle');
  const mod = useRef<{ runYosys: (args: string[], files: Record<string, string>, opts?: unknown) => Promise<Record<string, string>> } | null>(null);
  const synth = async () => {
    try {
      if (!mod.current) {
        setState('loading');
        mod.current = await import(/* @vite-ignore */ YOSYS_URL);
      }
      setState('running');
      const files = await mod.current!.runYosys(['-q', '-p', `read_verilog top.v; ${TARGETS[target]}; tee -o stat.txt stat`], { 'top.v': code });
      const stat = String(files['stat.txt'] ?? '');
      setOut(stat.slice(stat.indexOf('=== top ===')));
      setState('idle');
    } catch (e) {
      setOut(String((e as Error).message ?? e));
      setState('error');
    }
  };
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Real Yosys synthesis compiled to WebAssembly (YoWASP, ISC licence), downloaded on first use from jsDelivr (~80 MB uncompressed, cached afterwards). Needs internet. It reports what your RTL became: LUTs, carry cells, flip-flops, block RAM, DSP.
      </p>
      <div className="mb-2 flex flex-wrap gap-2">
        <select aria-label="example" className="rounded border border-neutral-300 bg-white p-1 text-sm dark:border-neutral-600 dark:bg-neutral-800" onChange={(e) => setCode(VERILOG_EXAMPLES[e.target.value])}>
          {Object.keys(VERILOG_EXAMPLES).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select aria-label="target" className="rounded border border-neutral-300 bg-white p-1 text-sm dark:border-neutral-600 dark:bg-neutral-800" value={target} onChange={(e) => setTarget(e.target.value)}>
          {Object.keys(TARGETS).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <Button onClick={synth} disabled={state === 'loading' || state === 'running'}>
          {state === 'loading' ? 'Downloading Yosys…' : state === 'running' ? 'Synthesizing…' : '▶ Synthesize'}
        </Button>
      </div>
      <textarea aria-label="Verilog source" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} className="h-48 w-full rounded-lg bg-neutral-950 p-2 font-mono text-xs text-green-200" />
      {out && <pre className={`mt-2 max-h-72 overflow-auto rounded p-2 text-xs ${state === 'error' ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200' : 'bg-neutral-100 dark:bg-neutral-800'}`}>{out}</pre>}
    </div>
  );
}

// ---------------- NRZ vs PAM4 eye + bathtub ----------------
export function EyeSim() {
  const [pam4, setPam4] = useState(0);
  const [noise, setNoise] = useState(0.04);
  const [isi, setIsi] = useState(0.15);
  const [rj, setRj] = useState(0.02);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const W = c.width,
      H = c.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    const levels = pam4 ? [-1, -1 / 3, 1 / 3, 1] : [-1, 1];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
    const sym = Array.from({ length: 900 }, () => levels[Math.floor(rnd() * levels.length)]);
    ctx.strokeStyle = 'rgba(96,165,250,0.18)';
    ctx.lineWidth = 1;
    for (let n = 2; n < sym.length - 2; n++) {
      ctx.beginPath();
      const jit = rj * g();
      for (let s = 0; s <= 40; s++) {
        const t = s / 20 - 0.5 + jit; // two UI window
        const k = Math.floor(t + 0.5);
        const frac = t + 0.5 - k;
        const a = sym[n + k - 1] ?? 0,
          b = sym[n + k] ?? 0;
        const smooth = a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, frac / 0.5))));
        const v = (1 - isi) * smooth + isi * (sym[n + k - 2] ?? 0) * 0.5 + noise * g();
        const x = (s / 40) * W,
          y = H / 2 - v * H * 0.4;
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }, [pam4, noise, isi, rj]);
  // analytic estimates
  const eyeHeight = (pam4 ? 2 / 3 : 2) * (1 - 2 * isi) - 2 * 7.03 * noise;
  const bathtub = Array.from({ length: 61 }, (_, i) => {
    const x = i / 60; // UI position
    const dist = Math.min(x, 1 - x);
    const q = Math.max(0, dist - isi * 0.2) / Math.max(rj, 1e-4);
    return [x, Math.max(1e-16, 0.5 * Math.exp(-(q * q) / 2))] as [number, number];
  });
  const opening = Math.max(0, 1 - isi * 0.4 - 2 * qFromBer(1e-12) * rj);
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Synthetic eye: random symbols, raised-cosine transitions, one post-cursor ISI tap, Gaussian amplitude noise and random jitter. PAM4 carries 2 bits/symbol at the same baud but each eye is one third the height (≈ −9.5 dB SNR penalty), which is why PCIe 6.0+ added FEC.
      </p>
      <div className="grid gap-4 md:grid-cols-[minmax(0,240px)_1fr]">
        <div className="space-y-3">
          <label className="block text-sm">
            Modulation
            <select className="mt-1 w-full rounded border border-neutral-300 bg-white p-2 dark:border-neutral-600 dark:bg-neutral-800" value={pam4} onChange={(e) => setPam4(parseInt(e.target.value, 10))}>
              <option value={0}>NRZ (PAM2)</option>
              <option value={1}>PAM4</option>
            </select>
          </label>
          <Slider label="Amplitude noise σ (of full swing)" min={0} max={0.12} step={0.005} value={noise} onChange={setNoise} />
          <Slider label="ISI post-cursor" min={0} max={0.4} step={0.01} value={isi} onChange={setIsi} />
          <Slider label="Random jitter σ (UI)" min={0} max={0.06} step={0.002} value={rj} onChange={setRj} />
          <div className="rounded bg-neutral-50 p-2 font-mono text-xs dark:bg-neutral-800">
            Vertical opening @1e-12 ≈ {Math.max(0, eyeHeight).toFixed(2)} (norm.) {eyeHeight <= 0 && <Badge tone="red">closed</Badge>}
            <br />
            Horizontal opening @1e-12 ≈ {opening.toFixed(2)} UI
          </div>
        </div>
        <div>
          <canvas ref={canvas} width={560} height={260} className="w-full rounded" aria-label="eye diagram" role="img" />
          <Plot series={[{ name: 'BER', points: bathtub }]} hlines={[{ y: 1e-12, label: 'BER 1e-12' }]} xLabel="sampling position (UI)" yLabel="BER" logY yMin={1e-16} yMax={1} height={180} />
        </div>
      </div>
    </div>
  );
}

// ---------------- JTAG TAP controller ----------------
const TAP: Record<string, [string, string]> = {
  'Test-Logic-Reset': ['Run-Test/Idle', 'Test-Logic-Reset'],
  'Run-Test/Idle': ['Run-Test/Idle', 'Select-DR-Scan'],
  'Select-DR-Scan': ['Capture-DR', 'Select-IR-Scan'],
  'Capture-DR': ['Shift-DR', 'Exit1-DR'],
  'Shift-DR': ['Shift-DR', 'Exit1-DR'],
  'Exit1-DR': ['Pause-DR', 'Update-DR'],
  'Pause-DR': ['Pause-DR', 'Exit2-DR'],
  'Exit2-DR': ['Shift-DR', 'Update-DR'],
  'Update-DR': ['Run-Test/Idle', 'Select-DR-Scan'],
  'Select-IR-Scan': ['Capture-IR', 'Test-Logic-Reset'],
  'Capture-IR': ['Shift-IR', 'Exit1-IR'],
  'Shift-IR': ['Shift-IR', 'Exit1-IR'],
  'Exit1-IR': ['Pause-IR', 'Update-IR'],
  'Pause-IR': ['Pause-IR', 'Exit2-IR'],
  'Exit2-IR': ['Shift-IR', 'Update-IR'],
  'Update-IR': ['Run-Test/Idle', 'Select-DR-Scan'],
};
export function tapNext(state: string, tms: 0 | 1) {
  return TAP[state][tms];
}
export function JtagTap() {
  const [state, setState] = useState('Test-Logic-Reset');
  const [hist, setHist] = useState<number[]>([]);
  const [goal] = useState('Shift-DR');
  const step = (tms: 0 | 1) => {
    setState(tapNext(state, tms));
    setHist([...hist, tms]);
  };
  const dr = Object.keys(TAP).filter((s) => s.endsWith('-DR') || s === 'Select-DR-Scan');
  const ir = Object.keys(TAP).filter((s) => s.endsWith('-IR') || s === 'Select-IR-Scan');
  const cell = (s: string) => (
    <div key={s} className={`rounded border px-2 py-1 text-xs transition-colors ${s === state ? 'border-violet-500 bg-violet-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
      {s}
    </div>
  );
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        IEEE 1149.1 TAP controller: the state advances on each rising TCK edge according to TMS. Five TMS=1 clocks reach Test-Logic-Reset from any state. Challenge: reach <strong>{goal}</strong> from reset in the fewest clocks (answer: 0,1,0,0).
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="space-y-1">{['Test-Logic-Reset', 'Run-Test/Idle'].map(cell)}</div>
        <div className="space-y-1">{dr.map(cell)}</div>
        <div className="space-y-1">{ir.map(cell)}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => step(0)}>TCK with TMS=0</Button>
        <Button onClick={() => step(1)}>TCK with TMS=1</Button>
        <Button variant="outline" onClick={() => (setState('Test-Logic-Reset'), setHist([]))}>
          Reset
        </Button>
      </div>
      <p className="mt-2 font-mono text-sm" aria-live="polite">
        TMS history: {hist.join(',') || '—'} {state === goal && <Badge tone="green">in {goal} after {hist.length} clocks</Badge>}
      </p>
    </div>
  );
}

// ---------------- SPI mode explorer ----------------
export function SpiModes() {
  const [cpol, setCpol] = useState(0);
  const [cpha, setCpha] = useState(0);
  const byte = 0b10110010;
  const bits = Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1);
  const idle = String(cpol);
  const act = String(1 - cpol);
  // Each bit = 2 half-cells. CPHA=0: data valid before first edge (sample on leading edge). CPHA=1: data changes on leading edge.
  let sclk = idle + idle;
  let mosi = 'x' + (cpha ? 'x' : '');
  const data: string[] = [];
  bits.forEach(() => (sclk += act + idle));
  sclk += idle;
  bits.forEach((b) => {
    mosi += '=' + '.';
    data.push(String(b));
  });
  mosi += cpha ? 'x' : 'xx';
  const cs = '1' + '0'.repeat(sclk.length - 2) + '1';
  const leading = cpol === 0 ? 'rising' : 'falling';
  const trailing = cpol === 0 ? 'falling' : 'rising';
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Toggle CPOL (clock idle level) and CPHA (which edge samples). Sending 0xB2 MSB-first. Mode {cpol * 2 + cpha}: sample on the <strong>{cpha ? trailing : leading}</strong> edge, shift on the <strong>{cpha ? leading : trailing}</strong> edge.
      </p>
      <div className="mb-2 flex gap-2">
        <Button variant={cpol ? 'primary' : 'outline'} onClick={() => setCpol(1 - cpol)}>
          CPOL = {cpol}
        </Button>
        <Button variant={cpha ? 'primary' : 'outline'} onClick={() => setCpha(1 - cpha)}>
          CPHA = {cpha}
        </Button>
        <Badge tone="blue">SPI mode {cpol * 2 + cpha}</Badge>
      </div>
      <div className="overflow-x-auto rounded bg-white p-2 dark:bg-neutral-900">
        <Wave
          signals={[
            { name: 'CS#', wave: cs },
            { name: 'SCLK', wave: sclk.split('').map((c, i, a) => (i && a[i - 1] === c ? '.' : c)).join('') },
            { name: 'MOSI', wave: mosi, data },
          ]}
          marks={bits.map((_, i) => ({ at: 2 + i * 2 + (cpha ? 1 : 0) + 0.0, label: '▲' }))}
        />
        <p className="text-xs text-neutral-500">▲ marks the sampling edge for each bit.</p>
      </div>
    </div>
  );
}

// ---------------- ADC lab ----------------
export function AdcLab() {
  const [bits, setBits] = useState(12);
  const [rsrc, setRsrc] = useState(10); // kΩ
  const [ts, setTs] = useState(0.5); // µs
  const [cs, setCs] = useState(5); // pF
  const [fin, setFin] = useState(10); // kHz
  const [tj, setTj] = useState(100); // ps
  const [thermal, setThermal] = useState(0.3); // LSB rms
  const R = rsrc * 1e3 + 1e3; // + ~1 kΩ switch (illustrative)
  const settleErr = adcSettleErrorLsb(bits, ts * 1e-6, R, cs * 1e-12);
  const snrQ = idealSnr(bits);
  const snrJ = jitterSnr(fin * 1e3, tj * 1e-12);
  const snrT = 20 * Math.log10((Math.pow(2, bits) / (2 * Math.SQRT2)) / Math.max(thermal, 1e-9));
  // settling error acts like an input-dependent error; treat as an additional noise-like term (conservative)
  const snrS = settleErr > 0 ? 20 * Math.log10(Math.pow(2, bits) / (2 * Math.SQRT2) / Math.max(settleErr / Math.sqrt(3), 1e-9)) : 200;
  const total = combineSnr(snrQ, snrJ, snrT, snrS);
  const enob = enobFromSinad(total);
  const curve = Array.from({ length: 60 }, (_, i) => {
    const f = Math.pow(10, 2 + (i / 59) * 4); // 100 Hz..1 MHz
    return [Math.log10(f), enobFromSinad(combineSnr(snrQ, jitterSnr(f, tj * 1e-12), snrT, snrS))] as [number, number];
  });
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        SAR ADC error budget: quantization, thermal/reference noise (in LSB rms), aperture/clock jitter, and incomplete settling of the sampling capacitor through R_src + R_switch (R_switch fixed at an illustrative 1 kΩ; use the datasheet value). Errors combine as powers.
      </p>
      <div className="grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
        <div className="space-y-2">
          <Slider label="Resolution N" min={8} max={16} step={1} value={bits} display={`${bits} bit`} onChange={setBits} />
          <Slider label="Source resistance" min={0.1} max={100} step={0.1} value={rsrc} display={`${rsrc} kΩ`} onChange={setRsrc} />
          <Slider label="Sample time t_s" min={0.05} max={5} step={0.05} value={ts} display={`${ts} µs`} onChange={setTs} />
          <Slider label="Sampling cap C_S" min={1} max={20} step={0.5} value={cs} display={`${cs} pF`} onChange={setCs} />
          <Slider label="Input frequency" min={0.1} max={500} step={0.1} value={fin} display={`${fin} kHz`} onChange={setFin} />
          <Slider label="Clock jitter (rms)" min={1} max={2000} step={1} value={tj} display={`${tj} ps`} onChange={setTj} />
          <Slider label="Thermal + ref noise" min={0} max={4} step={0.05} value={thermal} display={`${thermal} LSB`} onChange={setThermal} />
        </div>
        <div>
          <div className="grid grid-cols-2 gap-1 rounded bg-neutral-50 p-2 font-mono text-xs dark:bg-neutral-800" aria-live="polite">
            <span>Quantization SNR</span>
            <span>{snrQ.toFixed(1)} dB</span>
            <span>Jitter-limited SNR</span>
            <span>{snrJ.toFixed(1)} dB</span>
            <span>Thermal-limited SNR</span>
            <span>{snrT.toFixed(1)} dB</span>
            <span>Settling error</span>
            <span className={settleErr > 0.5 ? 'text-red-600' : ''}>
              {settleErr < 1e-3 ? '<0.001' : settleErr.toFixed(3)} LSB {settleErr > 0.5 ? '(> ½ LSB!)' : ''}
            </span>
            <span className="font-semibold">Total SINAD / ENOB</span>
            <span className="font-semibold">
              {total.toFixed(1)} dB / {enob.toFixed(2)} bit
            </span>
          </div>
          <Plot series={[{ name: 'ENOB', points: curve }]} hlines={[{ y: bits, label: `N = ${bits}` }]} xLabel="log10(f_in / Hz)" yLabel="ENOB (bits)" height={200} />
        </div>
      </div>
    </div>
  );
}

// ---------------- NVIC preemption timeline ----------------
interface Irq {
  name: string;
  prio: number;
  arrive: number;
  dur: number;
}
export function simulateNvic(irqs: Irq[], latency = 12, tailChain = 6) {
  // Simplified Cortex-M model: lower number = higher priority; preemption if strictly higher.
  // Entry latency for fresh entry/preemption, tail-chaining for back-to-back pending ISRs.
  const segs: { name: string; start: number; end: number; kind: 'isr' | 'entry' }[] = [];
  const pending = irqs.map((x, i) => ({ ...x, id: i, left: x.dur, started: false }));
  const stack: (typeof pending)[number][] = [];
  let t = 0;
  const done: Record<string, number> = {};
  const until = 2000;
  let lastWasExit = false;
  while (t < until && (pending.some((p) => p.left > 0))) {
    const ready = pending.filter((p) => p.arrive <= t && p.left > 0 && !stack.includes(p));
    const cur = stack[stack.length - 1];
    const best = ready.sort((a, b) => a.prio - b.prio || a.arrive - b.arrive)[0];
    if (best && (!cur || best.prio < cur.prio)) {
      const lat = lastWasExit && !cur ? tailChain : latency;
      segs.push({ name: best.name, start: t, end: t + lat, kind: 'entry' });
      t += lat;
      stack.push(best);
      lastWasExit = false;
      continue;
    }
    if (!cur) {
      const nextArr = Math.min(...pending.filter((p) => p.left > 0).map((p) => p.arrive));
      t = Math.max(t + 1, nextArr);
      lastWasExit = false;
      continue;
    }
    // run current until done or a higher-priority arrival
    const nextPreempt = pending.filter((p) => p.left > 0 && p.arrive > t && p.prio < cur.prio).map((p) => p.arrive);
    const runTo = Math.min(t + cur.left, ...nextPreempt);
    segs.push({ name: cur.name, start: t, end: runTo, kind: 'isr' });
    cur.left -= runTo - t;
    t = runTo;
    if (cur.left <= 0) {
      stack.pop();
      done[cur.name] = t;
      lastWasExit = true;
    }
  }
  return { segs, done };
}
export function NvicTimeline() {
  const [irqs, setIrqs] = useState<Irq[]>([
    { name: 'TIM2', prio: 3, arrive: 0, dur: 60 },
    { name: 'UART', prio: 1, arrive: 30, dur: 25 },
    { name: 'ADC', prio: 3, arrive: 40, dur: 30 },
    { name: 'SysTick', prio: 2, arrive: 150, dur: 15 },
  ]);
  const { segs, done } = simulateNvic(irqs);
  const end = Math.max(...segs.map((s) => s.end), 1);
  const colors: Record<string, string> = { TIM2: '#2563eb', UART: '#dc2626', ADC: '#16a34a', SysTick: '#d97706' };
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-300">
        Simplified NVIC model (cycles): 12-cycle entry on exception entry or preemption, 6-cycle tail-chain when a pending ISR follows another without returning to thread mode. Lower number = higher priority; equal priority never preempts. Verify exact latencies in the core's TRM.
      </p>
      <div className="space-y-1">
        {irqs.map((q, i) => (
          <div key={q.name} className="grid grid-cols-[70px_1fr_1fr_1fr] items-center gap-2 text-xs">
            <span className="font-semibold" style={{ color: colors[q.name] }}>
              {q.name}
            </span>
            <Slider label="priority" min={0} max={7} step={1} value={q.prio} onChange={(v) => setIrqs(irqs.map((x, j) => (j === i ? { ...x, prio: v } : x)))} />
            <Slider label="arrival (cyc)" min={0} max={300} step={5} value={q.arrive} onChange={(v) => setIrqs(irqs.map((x, j) => (j === i ? { ...x, arrive: v } : x)))} />
            <Slider label="duration" min={5} max={120} step={5} value={q.dur} onChange={(v) => setIrqs(irqs.map((x, j) => (j === i ? { ...x, dur: v } : x)))} />
          </div>
        ))}
      </div>
      <div className="relative mt-3 h-12 w-full overflow-hidden rounded bg-neutral-100 dark:bg-neutral-800" role="img" aria-label="CPU timeline">
        {segs.map((s, i) => (
          <div
            key={i}
            title={`${s.kind === 'entry' ? 'entry/tail-chain → ' : ''}${s.name} ${s.start}–${s.end}`}
            className="absolute top-0 h-full text-[9px] text-white"
            style={{
              left: `${(s.start / end) * 100}%`,
              width: `${((s.end - s.start) / end) * 100}%`,
              background: s.kind === 'entry' ? 'repeating-linear-gradient(45deg,#64748b,#64748b 3px,#94a3b8 3px,#94a3b8 6px)' : colors[s.name],
            }}
          >
            {s.kind === 'isr' && s.end - s.start > end / 25 ? s.name : ''}
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-neutral-500">Grey hatch = stacking/entry or tail-chain overhead. Timeline 0–{end} cycles.</p>
      <p className="mt-1 font-mono text-xs">
        Completion: {Object.entries(done)
          .map(([k, v]) => `${k}@${v} (resp ${v - irqs.find((q) => q.name === k)!.arrive - irqs.find((q) => q.name === k)!.dur} cyc wait)`)
          .join(' · ')}
      </p>
    </div>
  );
}
