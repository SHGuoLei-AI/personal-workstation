import { useState } from 'react';
import { Bot, X, Send, Loader2 } from 'lucide-react';
import { useAppStore } from '../../stores/app-store';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

export function AgentPanel() {
  const isOpen = useAppStore((s) => s.isAgentOpen);
  const toggleAgent = useAppStore((s) => s.toggleAgent);
  const [messages, setMessages] = useState<Message[]>([
    { id: '0', role: 'assistant', text: 'Hello! I\'m Wendy. I can help you manage schedules, search emails, and more. How can I assist you today?', timestamp: Date.now() },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const msg: Message = { id: String(Date.now()), role: 'user', text: input.trim(), timestamp: Date.now() };
    setMessages((prev) => [...prev, msg]);
    setInput('');
    setSending(true);

    try {
      // Stub: placeholder response until Phase 3 Wendy integration
      setTimeout(() => {
        setMessages((prev) => [...prev, {
          id: String(Date.now() + 1),
          role: 'assistant',
          text: 'Wendy integration is coming in Phase 3. Right now I\'m a placeholder — but soon I\'ll be able to search your emails, manage your schedules, and control this workstation!',
          timestamp: Date.now(),
        }]);
        setSending(false);
      }, 800);
    } catch {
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
        <div className="fixed bottom-20 right-5 z-50 w-[400px] h-[500px] rounded-lg shadow-2xl border border-[var(--color-border)] bg-[var(--color-panel)] flex flex-col overflow-hidden">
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
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm
                  ${m.role === 'user'
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2">
                  <Loader2 size={16} className="animate-spin text-[var(--color-text-muted)]" />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="flex items-center gap-2">
              <input
                className="flex-1 px-3 py-1.5 text-sm rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                placeholder="Type a message..."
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
