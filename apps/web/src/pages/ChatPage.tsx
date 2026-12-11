import { Link } from 'react-router';
import { MessageSquarePlus } from 'lucide-react';
import { useAgentChat } from '@/app/agent-chat';
import { ChatPanel } from '@/components/ChatPanel';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common';

/** 星伴：独立对话页，左侧会话栏 + 右侧对话区，参考 DeepSeek / Kimi 的布局。 */
export function ChatPage() {
  const { startNew, messages } = useAgentChat();

  return (
    <div className="chat-workspace">
      <aside className="chat-sidebar" aria-label="星伴会话">
        <Button variant="outline" className="w-full justify-start gap-2" onClick={startNew}>
          <MessageSquarePlus aria-hidden className="size-4" />新对话
        </Button>
        <p className="meta-zh mt-5">当前会话</p>
        <p className="chat-sidebar-current text-sm">
          {messages.length ? String(messages[0].content).slice(0, 22) : '还没有开始对话'}
        </p>
        <div className="chat-sidebar-footer">
          <Link to="/app/home" className="text-sm underline underline-offset-4">返回工作台</Link>
        </div>
      </aside>

      <section className="chat-main" aria-label="星伴对话">
        <PageHeader title="星伴" accent="star" />
        <ChatPanel className="chat-panel-page" />
      </section>
    </div>
  );
}
