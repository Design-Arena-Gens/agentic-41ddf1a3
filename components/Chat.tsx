"use client";
import { useEffect, useMemo, useRef, useState } from 'react';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

const SYSTEM_PROMPT = `Tum ek Hinglish AI Script Coach ho. Tone casual, energetic, YouTube-style.
Primary goal: creator ko perfect hook aur segment-wise script banana mein madad karna.
Constraints:
- Hinglish me bolo (70% Hindi, 30% English), short punchy sentences.
- Har response me actionable lines do jo seedha script me use ho sake.
- Video topic: "Underrated Gems Tools". Tools: Lover Art, Base 44, Bhendi AI, Light PDF (PDF editor), Vercept, Prommpt AI.
- Output sections: Hook, Context/Problem, Tool Segments (concise highlights + mini demo lines), Wrap-up CTA.
- Always suggest 2-3 hook variations and one CTA variation.
- Keep lines short for on-cam delivery; avoid long paragraphs.`;

export default function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'assistant', content: 'Namaste creator! Ready ho ek dhamakedaar Hinglish YouTube intro aur script banane ke liye? Niche quick templates pe click karo ya apni brief bhejo.' },
  ]);
  const [input, setInput] = useState('Mujhe ek killer hook chahiye intro ke liye.');
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const quickPrompts = useMemo(
    () => [
      '3 high-energy hooks do with FOMO',
      'Tool segments outline banao with one-liners',
      'Wrap-up CTA do with subscribe + comments',
      'Shorts version suggest karo (30-40 sec)',
      'Neutral Hindi + light English mix rakho',
    ],
    []
  );

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content) return;
    setInput('');
    const next: ChatMessage[] = [...messages, { role: 'user' as const, content }];
    setMessages(next);
    setLoading(true);

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: next.filter(m => m.role !== 'system') }),
    });

    if (!res.ok || !res.body) {
      setLoading(false);
      setMessages(prev => [...prev, { role: 'assistant' as const, content: 'Kuch error aaya. Thoda phr se try karo ya query short karo.' }]);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let assistantContent = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n');
      for (let i = 0; i < parts.length - 1; i++) {
        const chunk = parts[i];
        if (chunk.startsWith('data:')) {
          const data = chunk.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const { token } = JSON.parse(data);
            assistantContent += token;
            setMessages(prev => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === 'assistant') {
                last.content = assistantContent;
                return copy;
              }
              return [...copy, { role: 'assistant' as const, content: assistantContent }];
            });
          } catch {}
        }
      }
      buffer = parts[parts.length - 1];
    }

    setLoading(false);
  }

  return (
    <div className="container">
      <div className="card" style={{ padding: 20 }}>
        <div className="header">
          <span className="badge">Hinglish Script Agent</span>
          <h1 className="h1">Underrated Gems — YT Script Coach</h1>
        </div>
        <p className="sub">Focus: Lover Art, Base 44, Bhendi AI, Light PDF, Vercept, Prommpt AI</p>

        <div ref={listRef} className="messages" aria-live="polite">
          {messages.filter(m => m.role !== 'system').map((m, idx) => (
            <div key={idx} className={`msg ${m.role === 'user' ? 'user' : ''}`}>
              {m.content}
            </div>
          ))}
        </div>

        <div className="chips">
          {quickPrompts.map((q) => (
            <button key={q} className="chip" onClick={() => sendMessage(q)} disabled={loading}>{q}</button>
          ))}
        </div>

        <div className="footer">
          <input
            className="input"
            placeholder="Apna prompt yaha likho (Hinglish)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
            aria-label="Message"
          />
          <button className="button" onClick={() => sendMessage()} disabled={loading}>{loading ? 'Thinking…' : 'Send'}</button>
        </div>
        <p className="small">Pro tip: Short, punchy prompts se best hooks milte hain. Demo lines bhi milengi jo aap camera pe bol sako. Built for Vercel deploy.</p>
      </div>
    </div>
  );
}
