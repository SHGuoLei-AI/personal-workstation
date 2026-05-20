import { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, Loader2, Wrench, ShieldAlert, Check, XCircle } from 'lucide-react';
import { useAppStore } from '../../stores/app-store';
import type { AgentMailTool } from '../../../shared/types';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'tool' | 'confirm';
  text: string;
  timestamp: number;
  toolResult?: ToolCallResult;
}

interface ToolCallResult {
  success: boolean;
  data?: unknown;
  error?: string;
  needsConfirm?: boolean;
  confirmTool?: string;
  confirmArgs?: Record<string, unknown>;
  confirmSummary?: string;
}

interface PendingConfirm {
  tool: string;
  args: Record<string, unknown>;
  summary: string;
}

export function AgentPanel() {
  const isOpen = useAppStore((s) => s.isAgentOpen);
  const toggleAgent = useAppStore((s) => s.toggleAgent);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0', role: 'assistant', text: '你好！我是 Wendy。我可以帮你管理邮件、日程和卡片。\n\n试试输入以下指令：\n• "查邮件" - 列出邮件\n• "邮件统计" - 查看统计\n• "未读邮件" - 只看未读\n• "搜索邮件 关键词" - 搜索邮件',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [tools, setTools] = useState<AgentMailTool[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      window.electronAPI.listAgentTools?.().then(setTools).catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addMessage = (msg: Omit<Message, 'id' | 'timestamp'>) => {
    setMessages((prev) => [...prev, { ...msg, id: String(Date.now()), timestamp: Date.now() }]);
  };

  // ── Intent parser ──

  const parseIntent = (text: string): { tool: string; args: Record<string, unknown> } | null => {
    const t = text.trim();

    // 查邮件 / 邮件列表 / list mail
    if (/^(查邮件|邮件列表|list\s*mail|查看邮件|邮件)$/i.test(t)) {
      return { tool: 'list_mail', args: { limit: 20 } };
    }

    // 未读邮件
    if (/^(未读邮件|unread|未读)$/i.test(t)) {
      return { tool: 'list_mail', args: { unreadOnly: true, limit: 20 } };
    }

    // 搜索邮件 <keyword>
    const searchMatch = t.match(/^(?:搜索邮件|search\s*mail|查找邮件)\s+(.+)$/i);
    if (searchMatch) {
      return { tool: 'list_mail', args: { search: searchMatch[1].trim(), limit: 20 } };
    }

    // 邮件统计 / mail stats
    if (/^(邮件统计|mail\s*stats|统计)$/i.test(t)) {
      return { tool: 'mail_stats', args: {} };
    }

    // 邮件账户 / 账户列表
    if (/^(邮件账户|账户列表|list\s*accounts|账户)$/i.test(t)) {
      return { tool: 'list_accounts', args: {} };
    }

    // 冷数据搜索 <keyword>
    const coldMatch = t.match(/^(?:冷数据|历史邮件|cold\s*search)\s+(.+)$/i);
    if (coldMatch) {
      return { tool: 'cold_search', args: { accountId: '', search: coldMatch[1].trim(), limit: 20 } };
    }

    // 发送邮件 to=<email> subject=<text>
    const sendMatch = t.match(/^发送邮件\s+to[=:]\s*(\S+)\s+subject[=:]\s*(.+)$/i);
    if (sendMatch) {
      return { tool: 'send_mail', args: { accountId: '', to: sendMatch[1], subject: sendMatch[2], body: '' } };
    }

    // 归档邮件 id1,id2,...
    const archiveMatch = t.match(/^(?:归档邮件|archive)\s+(.+)$/i);
    if (archiveMatch) {
      const ids = archiveMatch[1].split(/[,，\s]+/).filter(Boolean);
      return { tool: 'archive_mail', args: { accountId: '', messageIds: ids } };
    }

    // 删除邮件 id1,id2,...
    const deleteMatch = t.match(/^(?:删除邮件|delete\s*mail)\s+(.+)$/i);
    if (deleteMatch) {
      const ids = deleteMatch[1].split(/[,，\s]+/).filter(Boolean);
      return { tool: 'delete_mail', args: { accountId: '', messageIds: ids } };
    }

    return null;
  };

  // ── Tool execution ──

  const handleCallTool = async (tool: string, args: Record<string, unknown>) => {
    try {
      const result: ToolCallResult = await window.electronAPI.callAgentTool(tool, args);

      if (result.needsConfirm) {
        addMessage({
          role: 'confirm',
          text: result.confirmSummary || `确认执行 ${tool}？`,
          toolResult: result,
        });
      } else if (result.success) {
        addMessage({
          role: 'tool',
          text: formatToolResult(tool, result),
          toolResult: result,
        });
      } else {
        addMessage({
          role: 'tool',
          text: `❌ ${result.error || '执行失败'}`,
          toolResult: result,
        });
      }
    } catch (e) {
      addMessage({ role: 'tool', text: `❌ 调用失败: ${String(e)}` });
    }
  };

  const handleConfirm = async (msg: Message) => {
    const result = msg.toolResult;
    if (!result?.confirmTool) return;

    // Replace confirm card with "executing..." message
    setMessages((prev) => prev.map((m) =>
      m.id === msg.id ? { ...m, role: 'tool' as const, text: '执行中...' } : m,
    ));

    try {
      const execResult: ToolCallResult = await window.electronAPI.confirmAgentTool(
        result.confirmTool,
        result.confirmArgs || {},
      );

      setMessages((prev) => prev.map((m) =>
        m.id === msg.id
          ? { ...m, role: 'tool' as const, text: execResult.success ? `✅ ${formatToolResult(result.confirmTool!, execResult)}` : `❌ ${execResult.error || '执行失败'}`, toolResult: execResult }
          : m,
      ));
    } catch (e) {
      setMessages((prev) => prev.map((m) =>
        m.id === msg.id ? { ...m, role: 'tool' as const, text: `❌ ${String(e)}` } : m,
      ));
    }
  };

  const handleCancelConfirm = (msgId: string) => {
    setMessages((prev) => prev.map((m) =>
      m.id === msgId ? { ...m, role: 'tool' as const, text: '已取消' } : m,
    ));
  };

  // ── Send handler ──

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    addMessage({ role: 'user', text });
    setInput('');
    setSending(true);

    try {
      const intent = parseIntent(text);
      if (intent) {
        await handleCallTool(intent.tool, intent.args);
      } else {
        // Fallback: list available tools info
        const toolNames = tools.map((t) => `• ${t.name} — ${t.description}`).join('\n');
        addMessage({
          role: 'assistant',
          text: `我理解你的需求，但目前我的 NLP 能力还在开发中（Phase 3）。\n\n你可以使用以下指令：\n• "查邮件" — 列出最近邮件\n• "未读邮件" — 只看未读\n• "搜索邮件 <关键词>" — 搜索\n• "邮件统计" — 查看统计\n• "删除邮件 <id列表>" — 删除\n• "归档邮件 <id列表>" — 归档\n\n可用工具：\n${toolNames || '(加载中...)'}`,
        });
      }
    } catch {
      addMessage({ role: 'assistant', text: '抱歉，出了点问题。请稍后重试。' });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating toggle button */}
      <button
        onClick={toggleAgent}
        className={`fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all
          ${isOpen ? 'bg-[var(--color-surface)] text-[var(--color-text-muted)]' : 'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]'}`}
        title="Wendy"
      >
        {isOpen ? <X size={20} /> : <Bot size={22} />}
      </button>

      {/* Slide-out panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-5 z-50 w-[420px] h-[520px] rounded-lg shadow-2xl border border-[var(--color-border)] bg-[var(--color-panel)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-sm font-medium">Wendy</span>
              <span className="text-[10px] text-[var(--color-text-muted)]">Hermes Agent</span>
            </div>
            <button onClick={toggleAgent} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
              <X size={16} />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-auto p-3 space-y-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {/* Tool result card */}
                {m.role === 'tool' && (
                  <div className="max-w-[90%] rounded-lg px-3 py-2 text-xs bg-[var(--color-surface)] border border-[var(--color-border)]">
                    <div className="flex items-center gap-1.5 text-[var(--color-text-muted)] mb-1">
                      <Wrench size={11} />
                      <span className="text-[10px]">工具调用结果</span>
                    </div>
                    <pre className="text-[var(--color-text-primary)] whitespace-pre-wrap font-sans">{m.text}</pre>
                  </div>
                )}

                {/* Confirmation card */}
                {m.role === 'confirm' && (
                  <div className="max-w-[90%] rounded-lg px-3 py-2.5 text-xs bg-amber-50 border border-amber-200">
                    <div className="flex items-center gap-1.5 text-amber-700 mb-2">
                      <ShieldAlert size={12} />
                      <span className="font-medium">需要确认</span>
                    </div>
                    <p className="text-amber-800 mb-2.5">{m.text}</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleConfirm(m)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] bg-amber-600 text-white hover:bg-amber-700"
                      >
                        <Check size={11} /> 确认
                      </button>
                      <button
                        onClick={() => handleCancelConfirm(m.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-amber-300 text-amber-700 hover:bg-amber-100"
                      >
                        <XCircle size={11} /> 取消
                      </button>
                    </div>
                  </div>
                )}

                {/* Assistant text */}
                {m.role === 'assistant' && (
                  <div className="max-w-[85%] rounded-lg px-3 py-2 text-sm bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] whitespace-pre-wrap">
                    {m.text}
                  </div>
                )}

                {/* User message */}
                {m.role === 'user' && (
                  <div className="max-w-[85%] rounded-lg px-3 py-2 text-sm bg-[var(--color-accent)] text-white">
                    {m.text}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2">
                  <Loader2 size={16} className="animate-spin text-[var(--color-text-muted)]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="flex items-center gap-2">
              <input
                className="flex-1 px-3 py-1.5 text-sm rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                placeholder="输入指令，如：查邮件、邮件统计..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || sending}
                className="p-2 rounded text-[var(--color-accent)] hover:bg-[var(--color-panel)] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Result formatters ──

function formatToolResult(tool: string, result: ToolCallResult): string {
  const data = result.data as Record<string, unknown> | undefined;

  switch (tool) {
    case 'list_mail': {
      const items = data?.items as Array<Record<string, unknown>> | undefined;
      const total = data?.total as number || 0;
      if (!items || items.length === 0) return '暂无邮件。';
      const lines = items.map((m) =>
        `[${m.from_name || m.from_addr}] ${m.subject || '(无主题)'} — ${(m.date as string)?.slice(0, 10) || ''}`
      );
      return `共 ${total} 封邮件：\n${lines.join('\n')}`;
    }

    case 'list_accounts': {
      const accounts = (result.data as Array<Record<string, unknown>>) || [];
      if (accounts.length === 0) return '暂无配置的邮件账户。';
      return accounts.map((a) => `${a.name} — ${a.email}`).join('\n');
    }

    case 'mail_stats': {
      const stats = data;
      return `邮件统计：\n热数据: ${stats?.total || 0} 封 (未读: ${stats?.unread || 0})\n冷数据: ${stats?.coldTotal || 0} 封 (${formatSize(stats?.coldSize as number || 0)})`;
    }

    case 'get_mail': {
      const msg = data;
      if (!msg) return '邮件未找到。';
      return `发件人: ${msg.from_name || ''} <${msg.from_addr || ''}>\n主题: ${msg.subject || '(无)'}\n日期: ${msg.date || ''}\n\n${(msg.text_body as string)?.substring(0, 500) || '(无正文)'}`;
    }

    case 'cold_search': {
      const results = (result.data as Array<Record<string, unknown>>) || [];
      if (results.length === 0) return '冷数据中未找到匹配邮件。';
      return results.map((r) => `[${r.source}] ${r.fromName || r.fromAddr} — ${r.subject}`).join('\n');
    }

    case 'archive_mail':
      return `已归档 ${data?.archived || 0} 封邮件。`;

    case 'delete_mail':
      return `已删除 ${data?.deleted || 0} 封邮件。`;

    case 'send_mail':
      if (result.success) return '邮件已发送。';
      return `发送失败: ${result.error || '未知错误'}`;

    default:
      return JSON.stringify(result.data, null, 2);
  }
}

function formatSize(bytes: number): string {
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes > 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
