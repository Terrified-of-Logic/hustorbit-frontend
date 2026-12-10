import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Check, Dices, PenLine, X } from 'lucide-react';
import { MOTTO_MAX } from './planet-look';

export const MOTTO_SUGGESTIONS = [
  '把每一次尝试都当作一次发射',
  '慢慢来，也是在靠近光',
  '保持好奇，保持轨道',
  '今天比昨天亮一点就好',
  '向着目标，持续加速',
  '做自己的引力中心',
  '星光不问赶路人',
  '去更远的地方看看',
];

/** 逐字显现的星语，像信号一点点被接收。 */
export function MottoText({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  const characters = [...text];
  if (reduce) return <span className={className}>{text}</span>;
  return (
    <span className={className} aria-label={text}>
      {characters.map((character, index) => (
        <motion.span
          key={`${text}-${index}`}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: 6, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.4, delay: index * 0.035, ease: [0.22, 1, 0.36, 1] }}
        >
          {character}
        </motion.span>
      ))}
    </span>
  );
}

/** 注册时编辑星语：输入框 + 字数 + 灵感卡片。 */
export function MottoField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const length = [...value].length;
  const pick = () => {
    const pool = MOTTO_SUGGESTIONS.filter((item) => item !== value);
    onChange(pool[Math.floor(Math.random() * pool.length)]);
  };
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="motto" className="text-sm font-medium">星语</label>
          <span className={cn('text-xs tabular-nums', length > MOTTO_MAX ? 'text-destructive' : 'text-ink-2')}>
            {length}/{MOTTO_MAX}
          </span>
        </div>
        <textarea
          id="motto"
          name="motto"
          rows={2}
          value={value}
          maxLength={MOTTO_MAX}
          placeholder="写一句座右铭或对自己的期许，它会显示在你的星球旁"
          onChange={(event) => onChange(event.target.value)}
          className="motto-input"
        />
        <p className="text-xs text-muted-foreground">可以留空，之后在星系首页随时修改</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {MOTTO_SUGGESTIONS.slice(0, 4).map((item) => (
          <button key={item} type="button" onClick={() => onChange(item)} className={cn('motto-chip', value === item && 'is-on')}>
            {item}
          </button>
        ))}
        <button type="button" onClick={pick} className="motto-chip" aria-label="随机一句星语">
          <Dices className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

/** 星系首页上的星语：点击即可原地编辑，回车保存，Esc 取消。 */
export function MottoEditor({ value, onSave, className }: { value: string; onSave: (next: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(value);
      window.requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editing, value]);

  const commit = () => {
    onSave(draft);
    setEditing(false);
  };

  return (
    <div className={cn('motto-editor', className)}>
      <AnimatePresence mode="wait" initial={false}>
        {editing ? (
          <motion.form
            key="edit"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="flex items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              commit();
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              maxLength={MOTTO_MAX}
              aria-label="编辑星语"
              placeholder="写一句座右铭或期许"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setEditing(false);
              }}
              className="motto-inline-input"
            />
            <button type="submit" className="motto-icon" aria-label="保存星语"><Check className="size-3.5" /></button>
            <button type="button" className="motto-icon" aria-label="取消" onClick={() => setEditing(false)}><X className="size-3.5" /></button>
          </motion.form>
        ) : (
          <motion.button
            key="view"
            type="button"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18 }}
            onClick={() => setEditing(true)}
            className="motto-view group"
            aria-label={value ? `星语：${value}，点击编辑` : '添加星语'}
          >
            <span className="motto-quote">“</span>
            {value ? <MottoText text={value} /> : <span className="text-ink-2">写下你的星语…</span>}
            <span className="motto-quote">”</span>
            <PenLine className="size-3.5 opacity-0 transition-opacity group-hover:opacity-70 group-focus-visible:opacity-70" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
