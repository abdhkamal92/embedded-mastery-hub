/**
 * Minimal WaveDrom-style digital waveform renderer.
 * Signal syntax per character: '0' low, '1' high, 'z' hi-Z, 'x' unknown, '=' data (uses next label), '.' extend previous.
 */
export interface WaveSignal {
  name: string;
  wave: string;
  data?: string[];
}

export function Wave({ signals, highlight, cellWidth = 26, marks = [] }: { signals: WaveSignal[]; highlight?: [number, number]; cellWidth?: number; marks?: { at: number; label: string }[] }) {
  const nameW = 70,
    rowH = 30,
    hi = 6,
    lo = 22;
  const cells = Math.max(...signals.map((s) => s.wave.length));
  const W = nameW + cells * cellWidth + 8;
  const H = signals.length * rowH + (marks.length ? 16 : 6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`timing diagram: ${signals.map((s) => s.name).join(', ')}`}>
      {highlight && (
        <rect x={nameW + highlight[0] * cellWidth} y={0} width={(highlight[1] - highlight[0]) * cellWidth} height={H} fill="#fde68a" opacity={0.45} />
      )}
      {Array.from({ length: cells + 1 }, (_, i) => (
        <line key={i} x1={nameW + i * cellWidth} x2={nameW + i * cellWidth} y1={0} y2={H} stroke="currentColor" opacity={0.07} />
      ))}
      {signals.map((s, r) => {
        const y = r * rowH;
        let state = 'x';
        let di = 0;
        const segs: JSX.Element[] = [];
        for (let i = 0; i < s.wave.length; i++) {
          let c = s.wave[i];
          const x = nameW + i * cellWidth;
          const newData = c === '=';
          if (c === '.') c = state;
          const prev = state;
          state = c;
          const yy = (v: string) => y + (v === '1' ? hi : v === '0' ? lo : (hi + lo) / 2);
          if (c === '0' || c === '1') {
            if ((prev === '0' || prev === '1') && prev !== c) segs.push(<line key={`e${i}`} x1={x} x2={x} y1={y + hi} y2={y + lo} stroke="currentColor" strokeWidth={1.5} />);
            segs.push(<line key={`l${i}`} x1={x} x2={x + cellWidth} y1={yy(c)} y2={yy(c)} stroke="currentColor" strokeWidth={1.5} />);
          } else if (c === 'z') {
            segs.push(<line key={`z${i}`} x1={x} x2={x + cellWidth} y1={yy('z')} y2={yy('z')} stroke="#2563eb" strokeWidth={1.5} />);
          } else if (c === 'x' || c === '=') {
            const fill = c === 'x' ? 'url(#hatch)' : '#dbeafe';
            segs.push(<rect key={`d${i}`} x={x} y={y + hi} width={cellWidth} height={lo - hi} fill={fill} stroke="none" opacity={0.9} />);
            segs.push(<line key={`t${i}`} x1={x} x2={x + cellWidth} y1={y + hi} y2={y + hi} stroke="currentColor" />);
            segs.push(<line key={`b${i}`} x1={x} x2={x + cellWidth} y1={y + lo} y2={y + lo} stroke="currentColor" />);
            if (newData) {
              segs.push(<line key={`s${i}`} x1={x} x2={x} y1={y + hi} y2={y + lo} stroke="currentColor" />);
              const label = s.data?.[di++];
              if (label) {
                let span = 1;
                while (s.wave[i + span] === '.') span++;
                segs.push(
                  <text key={`tx${i}`} x={x + (span * cellWidth) / 2} y={y + 18} textAnchor="middle" fontSize="10" fill="#1e3a8a">
                    {label}
                  </text>,
                );
              }
            }
          }
        }
        return (
          <g key={s.name}>
            <text x={4} y={y + 18} fontSize="11" fill="currentColor" className="font-mono">
              {s.name}
            </text>
            {segs}
          </g>
        );
      })}
      {marks.map((m, i) => (
        <text key={i} x={nameW + m.at * cellWidth} y={H - 3} fontSize="9" fill="#b45309" textAnchor="middle">
          {m.label}
        </text>
      ))}
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#94a3b8" strokeWidth="2" />
        </pattern>
      </defs>
    </svg>
  );
}
