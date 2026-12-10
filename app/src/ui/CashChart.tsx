import { useEffect, useRef, useState } from 'react';
import { t, MN, fmt, short, signed, type Cur } from '@keyring/shared';

type Month = { m: string; i: number; o: number; n: number };
const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)), n = v / p; return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * p; };

/** The prototype's yearly chart: income up, expenses down and net as a line ('cash'), or net bars only ('net'). */
export function CashChart({ data, kind, cur, current }: { data: Month[]; kind: 'cash' | 'net'; cur: Cur; current?: string }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ W: 0, H: 0 }), [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ W: e.contentRect.width, H: e.contentRect.height }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const label = (x: Month, i: number) => t('{month}: in {in}, out {out}, net {net}', { month: `${MN[i]} ${x.m.slice(0, 4)}${x.m === current ? t(' to date') : ''}`, in: fmt(x.i, cur), out: fmt(x.o, cur), net: signed(x.n, cur) });
  const { W, H } = size, sm = W < 520, l = sm ? 8 : 60, r = 8, top = 12, b = 28, ih = H - top - b, mid = top + ih / 2, bw = (W - l - r) / 12;
  const mx = Math.max(1, ...data.map(x => (kind === 'cash' ? Math.max(x.i, x.o) : Math.abs(x.n)))) * (kind === 'cash' ? 1.1 : 1.15);
  const k = ih / 2 / mx, tk = nice(mx * 0.9), w = Math.max(4, bw * 0.46), cx = (i: number) => l + bw * i + bw / 2;
  return (
    <>
      <div className="readout" aria-live="polite">{hover === null ? t('Hover a month for its figures') : label(data[hover], hover)}</div>
      <div className="fig" ref={box}>
        {W > 0 && (
          <svg role="img" aria-label={kind === 'cash' ? t('Monthly income, expenses and net') : t('Monthly net cash')} width={W} height={H}>
            {data.map((x, i) => <rect key={'h' + i} className="c-hit" x={l + bw * i} y={top} width={bw} height={ih} rx={6} onPointerOver={() => setHover(i)}><title>{label(x, i)}</title></rect>)}
            {[tk, 0, -tk].map(v => (
              <g key={v}>
                <line className={v ? 'c-grid' : 'c-zero'} x1={l} x2={W - r} y1={mid - v * k} y2={mid - v * k} />
                {!sm && <text className="c-t" x={l - 8} y={mid - v * k + 4} textAnchor="end">{short(v, cur)}</text>}
              </g>
            ))}
            {data.map((x, i) => (
              <g key={i}>
                {kind === 'cash' ? (
                  <>
                    <rect className="c-in" x={cx(i) - w / 2} y={mid - x.i * k} width={w} height={x.i * k} rx={3} />
                    <rect className="c-out" x={cx(i) - w / 2} y={mid} width={w} height={x.o * k} rx={3} />
                  </>
                ) : (
                  <rect className={x.n < 0 ? 'c-neg' : 'c-in'} x={cx(i) - w / 2} y={x.n < 0 ? mid : mid - Math.abs(x.n) * k} width={w} height={Math.abs(x.n) * k} rx={3} />
                )}
                {(!sm || i % 2 === 0) && <text className="c-t" x={cx(i)} y={H - 8} textAnchor="middle">{MN[i]}</text>}
              </g>
            ))}
            {kind === 'cash' && (
              <>
                <polyline className="c-net" points={data.map((x, i) => `${cx(i).toFixed(1)},${(mid - x.n * k).toFixed(1)}`).join(' ')} />
                {data.map((x, i) => <circle key={'d' + i} className="c-dot" cx={cx(i)} cy={mid - x.n * k} r={3.5} />)}
              </>
            )}
          </svg>
        )}
      </div>
    </>
  );
}
