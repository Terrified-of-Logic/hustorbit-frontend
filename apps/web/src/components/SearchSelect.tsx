import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from 'cn';
import { Button } from './ui/button';
import { Input } from './ui/input';

const normalized = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, '');

export function SearchSelect({ id, value, onChange, options, placeholder }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const reduce = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = query?.trim() ?? '';
  const key = normalized(typed);
  const matches = options.filter((option) => normalized(option).includes(key)).map((option) => ({ value: option, label: option }));
  if (typed && !matches.some((option) => normalized(option.value) === key)) {
    matches.push({ value: typed, label: `使用「${typed}」` });
  }
  const selected = matches[active];
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, open]);

  function close() {
    setQuery(null);
    setOpen(false);
    setActive(-1);
  }

  function choose(next: string) {
    if (next !== value) onChange(next);
    close();
  }

  return (
    <div className="relative">
      <Input ref={input} id={id} role="combobox" autoComplete="off" required
        aria-autocomplete="list" aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
        aria-activedescendant={open && selected ? optionId(active) : undefined}
        placeholder={placeholder} value={query ?? value} className="pr-10"
        onFocus={(event) => { setOpen(true); event.target.select(); }}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onBlur={() => {
          if (query === null) close();
          else choose(options.find((option) => normalized(option) === key) ?? typed);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            close();
          } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
            event.preventDefault();
            const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? matches.length - 1 : active - 1;
            setActive((next + matches.length) % matches.length);
            setOpen(true);
          } else if (event.key === 'Enter' && open && (selected || typed)) {
            event.preventDefault();
            choose(selected?.value ?? options.find((option) => normalized(option) === key) ?? matches[0]?.value ?? typed);
          }
        }} />
      <Button type="button" variant="ghost" size="icon" tabIndex={-1} aria-label={open ? '收起选择栏' : '展开选择栏'}
        className="absolute inset-y-px right-px h-auto w-9 min-h-0! min-w-0!"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (open) close();
          else {
            input.current?.focus();
            setOpen(true);
          }
        }}>
        <ChevronDown aria-hidden className={cn('size-4', open && 'rotate-180')} />
      </Button>
      <AnimatePresence>
        {open ? <motion.ul ref={list} id={`${id}-options`} role="listbox" aria-label={placeholder}
          initial={reduce ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="control-menu search-select-menu absolute z-20 mt-1 max-h-56 w-full overflow-y-auto overscroll-contain text-sm">
          {matches.map((option, index) => <li key={option.value} id={optionId(index)} role="option" aria-selected={option.value === value}
            data-active={index === active}
            className="control-option flex cursor-pointer items-center justify-between gap-2 px-2"
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option.value)}>
            <span className="min-w-0 wrap-break-word">{option.label}</span>
            {option.value === value ? <Check aria-hidden className="size-4 shrink-0 text-brand" /> : null}
          </li>)}
          {!matches.length ? <li role="presentation" className="px-2 py-2 text-ink-2">输入名称以添加</li> : null}
        </motion.ul> : null}
      </AnimatePresence>
    </div>
  );
}
