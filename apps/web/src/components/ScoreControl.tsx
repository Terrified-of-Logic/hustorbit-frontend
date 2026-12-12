import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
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

/**
 * 分数控件：滑块是自己画的（不是原生 range），
 * Chrome / Firefox / Safari 的点击和拖动行为一致。
 */
export function ScoreControl({ label, value, onChange, min = 0, max = 100, step = 1, integer = false }: ScoreControlProps) {
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const cleanup = useRef<(() => void) | null>(null);

  function adjust(delta: number) {
    setDraft(undefined);
    setInvalid(false);
    onChange(Math.min(max, Math.max(min, value + delta)));
  }

  function valueAt(clientX: number) {
    const rect = track.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return value;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const snapped = Math.round((min + ratio * (max - min)) / step) * step;
    return Math.min(max, Math.max(min, Number(snapped.toFixed(4))));
  }

  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    setDraft(undefined);
    setInvalid(false);
    // 用 document 上的监听，不依赖 setPointerCapture / 原生 range，
    // Firefox 和 Safari 上也能持续拖动。
    const move = (next: PointerEvent) => {
      onChange(valueAt(next.clientX));
    };
    const end = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      cleanup.current = null;
    };
    cleanup.current?.();
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    cleanup.current = end;
    onChange(valueAt(event.clientX));
  }

  function keyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -step
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? step : 0;
    if (delta) {
      event.preventDefault();
      setInvalid(false);
      onChange(Math.min(max, Math.max(min, value + delta)));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    }
  }

  const percent = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;

  return <div className="score-control w-full min-w-0">
    <div className="score-control-fields">
      <div ref={track} className="score-slider" role="slider" tabIndex={0} aria-label={label}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value} 分`}
        style={{ '--score-pct': `${percent}%` } as CSSProperties}
        onPointerDown={startDrag} onKeyDown={keyDown} />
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
