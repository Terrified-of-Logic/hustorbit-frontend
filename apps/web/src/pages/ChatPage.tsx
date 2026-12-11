import { Link } from 'react-router';
import { ArrowLeft, MessageSquarePlus } from 'lucide-react';
import { useAgentChat } from '@/app/agent-chat';
import { useApp } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { Button } from '@/components/ui/button';

/** 星伴：独立对话页，左侧会话栏 + 右侧对话区。 */
export function ChatPage() {
  const { startNew, messages } = useAgentChat();
  const { account } = useApp();
  const firstQuestion = messages.find((message) => message.role === 'user');
  const title = firstQuestion ? String(firstQuestion.content).slice(0, 28) : '星伴';

  return (
    <div className="chat-workspace">
      <aside className="chat-sidebar" aria-label="星伴会话">
        <Button variant="outline" className="chat-new-chat" onClick={startNew}>
          <MessageSquarePlus aria-hidden className="size-4" />开启新对话
        </Button>
        <div className="chat-sidebar-section">
          <p className="chat-sidebar-label">当前会话</p>
          <p className="chat-sidebar-item chat-sidebar-item-active" title={title}>{title}</p>
        </div>
        <div className="chat-sidebar-footer">
          <Link to="/app/home" className="inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline">
            <ArrowLeft aria-hidden className="size-4" />返回工作台
          </Link>
          <div className="chat-sidebar-user">
            <span className="chat-sidebar-avatar" aria-hidden>{account?.nickname?.slice(0, 1) ?? '你'}</span>
            <span className="truncate text-sm">{account?.nickname ?? '同学'}</span>
          </div>
        </div>
      </aside>

      <section className="chat-main" aria-label="星伴对话">
        <div className="chat-page-topbar">
          <h1 className="min-w-0 truncate text-base font-medium">{title}</h1>
          <span className="meta-zh shrink-0">星伴</span>
        </div>
        <ChatPanel className="chat-panel-page" page />
      </section>
    </div>
  );
}
