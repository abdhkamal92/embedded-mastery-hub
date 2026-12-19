/**
 * Educational subset of the RP2040/RP2350 PIO state machine.
 * Supported: .side_set n [opt], .wrap_target/.wrap, labels, delays [n],
 * jmp (always, !x, x--, !y, y--, x!=y, !osre), set pins|x|y, mov x|y|pins, out pins|x|y|null n,
 * pull [block|noblock], nop, side v. OSR shifts left (MSB first); autopull with a threshold.
 * Not modelled: IN/ISR/RX FIFO, wait, irq, multiple state machines, pin mapping details.
 */
export interface PioInstr {
  op: string;
  args: string[];
  delay: number;
  side: number | null;
  line: number;
}
export interface PioProgram {
  instrs: PioInstr[];
  labels: Record<string, number>;
  sideBits: number;
  wrapTarget: number;
  wrap: number;
}

export function assemble(src: string): PioProgram {
  const instrs: PioInstr[] = [];
  const labels: Record<string, number> = {};
  const defines: Record<string, number> = {};
  let sideBits = 0,
    wrapTarget = 0,
    wrap = -1;
  src.split('\n').forEach((raw, lineNo) => {
    let line = raw.replace(/;.*$/, '').replace(/\/\/.*$/, '').trim();
    if (!line) return;
    if (line.startsWith('.')) {
      const [d, a, b] = line.split(/\s+/);
      if (d === '.side_set') sideBits = parseInt(a, 10);
      else if (d === '.wrap_target') wrapTarget = instrs.length;
      else if (d === '.wrap') wrap = instrs.length - 1;
      else if (d === '.define') {
        const name = a === 'public' ? b : a;
        const val = line.split(/\s+/).pop()!;
        defines[name] = parseInt(val, 10);
      }
      return;
    }
    const lm = line.match(/^([A-Za-z_]\w*):\s*(.*)$/);
    if (lm) {
      labels[lm[1]] = instrs.length;
      line = lm[2].trim();
      if (!line) return;
    }
    let delay = 0;
    const dm = line.match(/\[([^\]]+)\]\s*$/);
    if (dm) {
      delay = evalExpr(dm[1], defines);
      line = line.slice(0, dm.index).trim();
    }
    let side: number | null = null;
    const sm = line.match(/\bside\s+(\S+)\s*$/);
    if (sm) {
      side = evalExpr(sm[1], defines);
      line = line.slice(0, sm.index).trim();
    }
    const [op, ...rest] = line.split(/\s+/);
    let args = rest
      .join(' ')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // pioasm writes `jmp !x label` / `jmp x-- label` with a space, not a comma.
    if (op.toLowerCase() === 'jmp' && args.length === 1 && /\s/.test(args[0])) args = args[0].split(/\s+/);
    instrs.push({ op: op.toLowerCase(), args, delay, side, line: lineNo + 1 });
  });
  if (wrap < 0) wrap = instrs.length - 1;
  const maxDelay = (1 << (5 - sideBits)) - 1;
  for (const i of instrs) if (i.delay > maxDelay) throw new Error(`line ${i.line}: delay ${i.delay} exceeds ${maxDelay} with ${sideBits} side-set bit(s)`);
  if (instrs.length > 32) throw new Error('PIO instruction memory holds 32 instructions');
  return { instrs, labels, sideBits, wrapTarget, wrap };
}

function evalExpr(e: string, defines: Record<string, number>): number {
  const s = e.replace(/[A-Za-z_]\w*/g, (n) => {
    if (!(n in defines)) throw new Error(`unknown symbol ${n}`);
    return String(defines[n]);
  });
  if (!/^[\d\s+\-*()]+$/.test(s)) throw new Error(`bad expression ${e}`);
  return Function(`return (${s})`)() as number;
}

export interface PioTrace {
  /** Pin/side-set output level per cycle (bit 0 of side-set or pins). */
  out: number[];
  pc: number[];
  stalls: number;
}

export function run(
  prog: PioProgram,
  txFifo: number[],
  cycles: number,
  opts: { autopull?: boolean; pullThreshold?: number } = {},
): PioTrace {
  const { autopull = true, pullThreshold = 32 } = opts;
  const fifo = [...txFifo];
  let pc = prog.wrapTarget,
    x = 0,
    y = 0,
    osr = 0,
    osrCount = 32, // 32 = empty
    pins = 0,
    delayLeft = 0,
    stalls = 0;
  const out: number[] = [];
  const pcs: number[] = [];
  const next = (p: number) => (p === prog.wrap ? prog.wrapTarget : p + 1);
  const label = (l: string) => {
    if (!(l in prog.labels)) throw new Error(`unknown label ${l}`);
    return prog.labels[l];
  };
  const pull = () => {
    if (!fifo.length) return false;
    osr = fifo.shift()! >>> 0;
    osrCount = 0;
    return true;
  };
  let sideLevel = 0;
  for (let c = 0; c < cycles; c++) {
    pcs.push(pc);
    if (delayLeft > 0) {
      delayLeft--;
      out.push(prog.sideBits ? sideLevel : pins & 1);
      continue;
    }
    const ins = prog.instrs[pc];
    if (!ins) throw new Error('program counter out of range');
    if (ins.side !== null) sideLevel = ins.side & ((1 << prog.sideBits) - 1);
    let stalled = false;
    let newPc = next(pc);
    const val = (s: string) => {
      if (s === 'x') return x;
      if (s === 'y') return y;
      if (s === 'pins') return pins;
      if (s === '!x' || s === '~x') return ~x >>> 0;
      return parseInt(s, 10);
    };
    switch (ins.op) {
      case 'nop':
        break;
      case 'set': {
        const v = parseInt(ins.args[1], 10) & 31;
        if (ins.args[0] === 'pins') pins = v;
        else if (ins.args[0] === 'x') x = v;
        else if (ins.args[0] === 'y') y = v;
        break;
      }
      case 'mov': {
        const v = val(ins.args[1]);
        if (ins.args[0] === 'x') x = v;
        else if (ins.args[0] === 'y') y = v;
        else if (ins.args[0] === 'pins') pins = v;
        break;
      }
      case 'pull':
        if (!pull() && ins.args[0] !== 'noblock') stalled = true;
        break;
      case 'out': {
        const n = parseInt(ins.args[1], 10) || 32;
        if (autopull && osrCount >= pullThreshold && !pull()) {
          stalled = true;
          break;
        }
        const bits = n === 32 ? osr : osr >>> (32 - n);
        osr = n === 32 ? 0 : (osr << n) >>> 0;
        osrCount = Math.min(32, osrCount + n);
        if (ins.args[0] === 'x') x = bits;
        else if (ins.args[0] === 'y') y = bits;
        else if (ins.args[0] === 'pins') pins = bits;
        break;
      }
      case 'jmp': {
        const [cond, target] = ins.args.length === 2 ? ins.args : ['', ins.args[0]];
        let take = true;
        if (cond === '!x') take = x === 0;
        else if (cond === 'x--') {
          take = x !== 0;
          x = (x - 1) >>> 0;
        } else if (cond === '!y') take = y === 0;
        else if (cond === 'y--') {
          take = y !== 0;
          y = (y - 1) >>> 0;
        } else if (cond === 'x!=y') take = x !== y;
        else if (cond === '!osre') take = osrCount < pullThreshold;
        if (take) newPc = label(target);
        break;
      }
      default:
        throw new Error(`line ${ins.line}: unsupported instruction '${ins.op}' in this emulator`);
    }
    out.push(prog.sideBits ? sideLevel : pins & 1);
    if (stalled) {
      stalls++;
      continue; // re-execute same instruction next cycle; delay not applied while stalled
    }
    delayLeft = ins.delay;
    pc = newPc;
  }
  return { out, pc: pcs, stalls };
}

/** Measure high/low run lengths of a 0/1 trace. */
export function runLengths(trace: number[]) {
  const runs: { level: number; len: number }[] = [];
  for (const v of trace) {
    const last = runs[runs.length - 1];
    if (last && last.level === v) last.len++;
    else runs.push({ level: v, len: 1 });
  }
  return runs;
}

export const WS2812_PIO = `; WS2812 program (after pico-examples ws2812.pio), 10 cycles per bit
.program ws2812
.side_set 1
.define public T1 2
.define public T2 5
.define public T3 3
.wrap_target
bitloop:
    out x, 1       side 0 [T3 - 1] ; stalls here (low) when FIFO is empty
    jmp !x do_zero side 1 [T1 - 1] ; rising edge: start of every bit
do_one:
    jmp  bitloop   side 1 [T2 - 1] ; '1' stays high for T1+T2 cycles
do_zero:
    nop            side 0 [T2 - 1] ; '0' drops low after T1 cycles
.wrap`;

export const SQUARE_PIO = `; Square wave on a pin: 32 cycles high, 32 low
.program square
.wrap_target
    set pins, 1 [31]
    set pins, 0 [31]
.wrap`;
