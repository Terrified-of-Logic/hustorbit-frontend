import { cn } from 'cn';

/** 个人 Agent 的形象：一颗带太阳能板的小卫星。active 时向外发射信号波。 */
export function Satellite({
  size = 32,
  active = false,
  float = true,
  className,
}: {
  size?: number;
  active?: boolean;
  float?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn('satellite', className)}
      data-active={active ? 'true' : 'false'}
      data-float={float ? 'true' : 'false'}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="satellite-signal" />
      <span className="satellite-signal" />
      <span className="satellite-signal" />
      <span className="satellite-panel satellite-panel-left" />
      <span className="satellite-core" />
      <span className="satellite-panel satellite-panel-right" />
    </span>
  );
}
