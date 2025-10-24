import { NextRequest } from 'next/server';

export const runtime = 'edge';

function buildSystemInstruction() {
  return `You are an expert Hinglish YouTube Script Writer. Follow:
- Speak in Hinglish (70% Hindi, 30% English), short punchy lines
- Topic: Underrated Gems Tools (Lover Art, Base 44, Bhendi AI, Light PDF, Vercept, Prommpt AI)
- Structure: Hook (2-3), Context, Tool Segments (each: what it does, 1-liner demo), Wrap-up CTA (1)
- Keep delivery: high-energy, relatable, no filler, camera-ready
- Avoid disclaimers and meta talk`;
}

function localHeuristicAssistant(input: string): string {
  // Extremely lightweight template-based generator as a fallback
  const tools = [
    { name: 'Lover Art', line: 'Instagram post ko museum-level aesthetic dena? Lover Art se ho jayega in 2 taps.' },
    { name: 'Base 44', line: 'Brand palette decide nahi ho raha? Base 44 tumhe smart color combos suggest karta hai.' },
    { name: 'Bhendi AI', line: 'Research time cut karo—Bhendi AI sari scattered info ko crisp bullets me laata hai.' },
    { name: 'Light PDF', line: 'PDF edit, merge, compress—Light PDF se 1-minute ka kaam.' },
    { name: 'Vercept', line: 'Website deploy karna seedha—Vercept pe one-command deploy, bas ho gaya.' },
    { name: 'Prommpt AI', line: 'Prompts ko pro-level polish—Prommpt AI se ideas turbocharge.' },
  ];

  const hooks = [
    '“Aaj main aapko 6 aise tools dikhane wala hoon jo chhupke se creators ki life easy bana rahe hain—par kisi ko pata nahi!”',
    '“Agar aap creator ho na, yeh underrated gems aapka next growth hack ban sakte hain—dekho aur pick your weapon!”',
    '“Time kam, output high—yeh 6 tools aapka workflow literally 2x kar denge.”',
  ];

  const cta = 'Video pasand aaye toh like karke save karna, aur comments me apna favourite tool batana—next video me uska deep dive karenge!';

  const segmentLines = tools.map(t => `- ${t.name}: ${t.line}`).join('\n');

  if (/hook|intro/i.test(input)) {
    return [
      '**Hook Options**',
      ...hooks.map((h, i) => `${i + 1}. ${h}`),
      '',
      '**CTA**',
      `- ${cta}`,
    ].join('\n');
  }

  // Default full structure
  return [
    '**Hook Options**',
    ...hooks.map((h, i) => `${i + 1}. ${h}`),
    '',
    '**Context**',
    'Creator life me time sabse bada currency hai. In tools se tum content quality aur speed dono upgrade kar sakte ho—without breaking the bank.',
    '',
    '**Tool Segments (One-liners + Mini Demos)**',
    segmentLines,
    '',
    '**CTA**',
    `- ${cta}`,
  ].join('\n');
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();
    const userLast = Array.isArray(messages) ? messages[messages.length - 1]?.content : '';

    const sys = buildSystemInstruction();
    const prompt = `${sys}\n\nUser: ${userLast}`;

    const apiKey = process.env.OPENAI_API_KEY || '';

    if (apiKey) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: sys },
            { role: 'user', content: userLast || '' },
          ],
          temperature: 0.7,
          stream: true,
        }),
      });

      if (!r.ok || !r.body) {
        const text = localHeuristicAssistant(userLast || '');
        return streamFromText(text);
      }

      return streamOpenAI(r.body);
    }

    const text = localHeuristicAssistant(userLast || '');
    return streamFromText(text);
  } catch (e) {
    const text = localHeuristicAssistant('');
    return streamFromText(text);
  }
}

function streamFromText(text: string) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      // send as simple SSE-like lines {token}
      for (const ch of text) {
        const line = `data: ${JSON.stringify({ token: ch })}\n`;
        controller.enqueue(encoder.encode(line));
      }
      controller.enqueue(encoder.encode('data: [DONE]\n'));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}

async function streamOpenAI(body: ReadableStream<Uint8Array>) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = body.getReader();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i].trim();
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') {
            controller.enqueue(encoder.encode('data: [DONE]\n'));
            controller.close();
            return;
          }
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta?.content ?? '';
            if (delta) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ token: delta })}\n`));
            }
          } catch {}
        }
        buffer = lines[lines.length - 1];
      }
      controller.enqueue(encoder.encode('data: [DONE]\n'));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
