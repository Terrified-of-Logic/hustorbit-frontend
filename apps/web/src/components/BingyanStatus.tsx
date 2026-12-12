import type { Binding } from '@/app/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const STATUS_TEXT = {
  disconnected: '未连接',
  connected: '已连接',
  expired: 'Key 已失效',
} as const;

export function BingyanStatus({ status, keyMasked, pending, onDisconnect }: Binding & {
  pending: boolean;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge className="h-7 px-3 text-base" variant={status === 'connected' ? 'default' : status === 'disconnected' ? 'outline' : 'destructive'}>
        {STATUS_TEXT[status]}
      </Badge>
      {keyMasked ? <span className="text-sm text-muted-foreground">{keyMasked}</span> : null}
      {status === 'connected' ? (
        <Button className="ml-auto" variant="outline" size="sm" disabled={pending} onClick={onDisconnect}>
          断开连接
        </Button>
      ) : null}
    </div>
  );
}
