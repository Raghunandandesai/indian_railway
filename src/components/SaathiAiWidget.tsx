import { useState } from 'react';
import { Bot, Send, X, ArrowUpRight } from 'lucide-react';
import type { AssistantChatMessage } from '../shared/types';
import { useApp } from '../context/AppContext';

const QUICK_PROMPTS = [
  'How can I swap my berth?',
  'Where is my coach?',
  'How do I verify my Passenger ID?',
  'How can I cancel a seat-swap request?',
];

export function SaathiAiWidget() {
  const { navigate } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Namaste! I am Saathi AI. Ask me about Smart Seat Swap, Passenger ID verification, 3D Coach Navigator, Journey Circle, or Food on Track.',
      source: 'RULE_ENGINE',
      timestamp: new Date().toISOString(),
    },
  ]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: AssistantChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      source: 'RULE_ENGINE',
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; source?: 'GEMINI' | 'RULE_ENGINE' };
      const replyMsg: AssistantChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: data.reply ?? 'Unable to answer right now. Please try again.',
        source: data.source ?? 'RULE_ENGINE',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: 'Network error contacting Saathi AI. Please retry.',
          source: 'RULE_ENGINE',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <div
          role="dialog"
          aria-label="Saathi AI Assistant"
          className="mb-3 w-[min(360px,92vw)] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="bg-gradient-to-r from-blue-700 to-sky-600 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5" />
              <div>
                <h2 className="font-display text-sm font-bold leading-tight">SAATHI AI</h2>
                <p className="text-[11px] text-sky-100">Passenger Companion Assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('saathi-ai');
                }}
                aria-label="Open full Saathi AI workspace"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Saathi AI"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3 h-72 overflow-y-auto space-y-2.5 bg-slate-50">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && <p className="text-xs text-slate-500 px-1">Saathi AI is thinking...</p>}
          </div>

          <div className="px-3 py-2 bg-white border-t border-slate-100 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.slice(0, 2).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-sky-50 text-blue-800 hover:bg-sky-100 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Saathi AI..."
              aria-label="Message Saathi AI"
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to Saathi AI"
              className="p-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle Saathi AI Assistant"
        className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-700 via-sky-600 to-emerald-500 text-white shadow-xl hover:scale-105 transition-transform flex items-center justify-center border-2 border-white"
      >
        <Bot className="w-6 h-6" />
      </button>
    </div>
  );
}
