import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';

interface ScoreControlProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
}

/** The range is for exploration. Keep decimal estimates intact when typing or stepping. */
export function ScoreControl({ label, value, onChange, min = 0, max = 100, step = 1, integer = false }: ScoreControlProps) {
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const track = useRef<HTMLSpanElement>(null);
  function adjust(delta: number) {
    setDraft(undefined);
    setInvalid(false);
    onChange(Math.min(max, Math.max(min, value + delta)));
  }

  // 自己算拖动位置：不依赖原生 range 的拖拽实现，鼠标、触屏、手写笔都能调。
  function valueAt(clientX: number) {
    const rect = track.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return value;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const snapped = Math.round((min + ratio * (max - min)) / step) * step;
    return Math.min(max, Math.max(min, Number(snapped.toFixed(4))));
  }

  function startDrag(event: PointerEvent<HTMLSpanElement>) {
    setDraft(undefined);
    setInvalid(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = valueAt(event.clientX);
    if (next !== value) onChange(next);
  }

  function drag(event: PointerEvent<HTMLSpanElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const next = valueAt(event.clientX);
    if (next !== value) onChange(next);
  }

  return <div className="score-control w-full min-w-0">
    <div className="score-control-fields">
      <span ref={track} className="score-track" onPointerDown={startDrag} onPointerMove={drag}
        onPointerUp={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
        onPointerCancel={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}>
        <input className="score-range" aria-label={label} type="range" min={min} max={max} step={step}
          value={value} style={{ '--score-pct': `${(value - min) / (max - min) * 100}%` } as CSSProperties}
          onChange={(event) => { setInvalid(false); onChange(event.currentTarget.valueAsNumber); }} />
      </span>
      <div className="flex items-center justify-center gap-2">
        <Button type="button" size="icon" variant="outline" aria-label={`${label}减${step}`} disabled={value <= min}
          onClick={() => adjust(-step)}><Minus /></Button>
        <Input type="number" inputMode={integer ? 'numeric' : 'decimal'} min={min} max={max} step={!integer && step === 1 ? 'any' : step}
          className="w-18 px-1 text-center text-base tabular-nums" aria-label={`${label}数值`}
          value={draft ?? value} onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const input = event.currentTarget;
            setDraft(input.value);
            setInvalid(false);
            if (input.value && input.validity.valid) onChange(input.valueAsNumber);
          }}
          onBlur={(event) => {
            setInvalid(!event.currentTarget.value || !event.currentTarget.validity.valid);
            setDraft(undefined);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }} />
        <Button type="button" size="icon" variant="outline" aria-label={`${label}加${step}`} disabled={value >= max}
          onClick={() => adjust(step)}><Plus /></Button>
      </div>
    </div>
    {invalid ? <p role="alert" className="text-sm text-destructive-ink">请输入 {min}–{max} 之间的{integer ? '整数' : '分数'}{step !== 1 ? `（按 ${step} 递增）` : ''}，已恢复为 {value}。</p> : null}
  </div>;
}
