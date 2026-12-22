import { useEffect, useState } from 'react';
import { Send, ShieldCheck, Video } from 'lucide-react';
import {
  askOfflineAssistant,
  QUICK_ASSISTANT_PROMPTS,
  type AssistantContext,
} from '../services/assistantEngine';
import type { Exercise } from '../types/rehab';

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  tag?: string;
  suggestedExerciseId?: string;
}

interface Props {
  context: AssistantContext;
  initialPrompt: string | null;
  onConsumeInitialPrompt: () => void;
  onOpenExerciseGuide: (exercise: Exercise) => void;
}

export function AssistantView({
  context,
  initialPrompt,
  onConsumeInitialPrompt,
  onOpenExerciseGuide,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      tag: 'general',
      text:
        'Hola. Soy tu asistente offline de KineFuerza (sin APIs externas).\n' +
        'Conozco tu perfil: rodilla derecha sensible, cadena derecha, cuidado lumbar (sin flexiones agresivas), fatiga compensatoria izquierda y tu transición Casa → Gym.\n\n' +
        'Pregúntame lo que necesites o toca una sugerencia abajo.',
    },
  ]);
  const [input, setInput] = useState('');

  const sendQuery = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const reply = askOfflineAssistant(text, context);
    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `u_${now}`, role: 'user', text },
      {
        id: `b_${now + 1}`,
        role: 'bot',
        text: reply.text,
        tag: reply.tag,
        suggestedExerciseId: reply.suggestedExerciseId,
      },
    ]);
    setInput('');
  };

  useEffect(() => {
    if (initialPrompt) {
      sendQuery(initialPrompt);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt]);

  return (
    <div className="stack-md">
      <div className="stack-sm">
        <div className="row-between">
          <span className="section-label">Reglas deterministas · 0 API keys</span>
          <span className="badge badge-sage">
            <ShieldCheck size={12} /> Offline
          </span>
        </div>
        <h1 className="serif-h1">Asistente de apoyo</h1>
      </div>

      {/* Quick prompt chips */}
      <div className="chip-scroll">
        {QUICK_ASSISTANT_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            className="quick-chip"
            onClick={() => sendQuery(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat transcript */}
      <div className="chat-list" aria-live="polite">
        {messages.map((msg) => {
          const suggested = msg.suggestedExerciseId
            ? context.exercises.find((e) => e.id === msg.suggestedExerciseId)
            : undefined;
          return (
            <div
              key={msg.id}
              className={`bubble ${msg.role === 'user' ? 'bubble-user' : 'bubble-bot'}`}
            >
              {msg.text}
              {suggested && (
                <div style={{ marginTop: 10 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenExerciseGuide(suggested)}
                  >
                    <Video size={14} color="#c4552d" /> Ver {suggested.shortName}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Composer */}
      <form
        className="row"
        style={{ marginTop: 4 }}
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
      >
        <input
          className="input"
          placeholder="Escribe tu duda (ej. me duele la rodilla)..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: 50, padding: 0, flexShrink: 0 }}
          aria-label="Enviar pregunta"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
