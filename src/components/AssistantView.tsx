import { useEffect, useState } from 'react';
import {
  ExternalLink,
  KeyRound,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  askCoach,
  createInitialCoachMemory,
  createWelcomeCoachMessage,
  QUICK_COACH_PROMPTS,
  type SmartCoachContext,
} from '../services/smartCoachEngine';
import type { AiCoachConfig, CoachAction } from '../types/rehab';

interface Props {
  context: SmartCoachContext;
  aiConfig: AiCoachConfig;
  initialPrompt: string | null;
  onConsumeInitialPrompt: () => void;
  onUpdateAiConfig: (patch: Partial<AiCoachConfig>) => void;
  onExecuteAction: (action: CoachAction) => void;
}

export function AssistantView({
  context,
  aiConfig,
  initialPrompt,
  onConsumeInitialPrompt,
  onUpdateAiConfig,
  onExecuteAction,
}: Props) {
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [keyDraft, setKeyDraft] = useState(aiConfig.geminiApiKey);
  const [preferDraft, setPreferDraft] = useState(aiConfig.preferGemini);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const sendQuery = async (raw: string) => {
    const text = raw.trim();
    if (!text || thinking) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user' as const,
      text,
      timestamp: new Date().toISOString(),
    };
    const nextHistoryWithUser = [...aiConfig.chatHistory, userMsg];
    onUpdateAiConfig({ chatHistory: nextHistoryWithUser });
    setInput('');
    setThinking(true);

    const res = await askCoach(text, context, {
      ...aiConfig,
      chatHistory: nextHistoryWithUser,
    });

    onUpdateAiConfig({
      memory: res.nextMemory,
      chatHistory: [...nextHistoryWithUser, res.message],
    });
    setThinking(false);
  };

  useEffect(() => {
    if (initialPrompt) {
      void sendQuery(initialPrompt);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt]);

  const handleSaveGemini = () => {
    onUpdateAiConfig({
      geminiApiKey: keyDraft.trim(),
      preferGemini: Boolean(preferDraft && keyDraft.trim()),
    });
    setShowGeminiModal(false);
    setStatusNotice(
      preferDraft && keyDraft.trim()
        ? 'IA Gemini 2.5 Flash activada (con respaldo local si no hay internet).'
        : 'Modo Coach Inteligente Local activo.'
    );
  };

  const handleClearChat = () => {
    onUpdateAiConfig({
      memory: createInitialCoachMemory(),
      chatHistory: [createWelcomeCoachMessage()],
    });
    setStatusNotice('Conversación reiniciada.');
  };

  const geminiLive = Boolean(aiConfig.preferGemini && aiConfig.geminiApiKey.trim());

  return (
    <div className="stack-md">
      <div className="stack-sm">
        <div className="row-between">
          <span className="badge badge-sage">
            {geminiLive ? <Sparkles size={12} /> : <ShieldCheck size={12} />}
            {geminiLive ? 'Gemini 2.5 IA' : 'Coach Local'}
          </span>
          <div className="row" style={{ gap: 6 }}>
            <button
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 34, fontSize: 12, padding: '4px 10px' }}
              onClick={() => {
                setKeyDraft(aiConfig.geminiApiKey);
                setPreferDraft(aiConfig.preferGemini);
                setShowGeminiModal(true);
              }}
            >
              <KeyRound size={13} /> {geminiLive ? 'IA' : 'Potenciar con Gemini'}
            </button>
            <button
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={handleClearChat}
              aria-label="Limpiar chat"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
        <h1 className="serif-h1">Coach Inteligente</h1>
      </div>

      {/* Live context banner */}
      <div className="card-sand" style={{ fontSize: 12, color: '#575d53' }}>
        <strong style={{ color: '#181a17' }}>Contexto activo:</strong> Semana{' '}
        {context.todayPlan.weekNumber} · Hoy: {context.todayPlan.label} ·{' '}
        {context.sessions.length} ses. registradas
      </div>

      {statusNotice && (
        <div className="card-sage" style={{ fontSize: 12 }}>
          {statusNotice}
        </div>
      )}

      {/* Quick prompt chips */}
      <div className="chip-scroll">
        {QUICK_COACH_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            className="quick-chip"
            onClick={() => void sendQuery(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat transcript */}
      <div className="chat-list" aria-live="polite">
        {aiConfig.chatHistory.map((msg) => (
          <div
            key={msg.id}
            className={`bubble ${msg.role === 'user' ? 'bubble-user' : 'bubble-bot'}`}
          >
            {msg.role === 'bot' && msg.engine && (
              <div style={{ fontSize: 10, fontWeight: 700, color: '#6f756a', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {msg.engine === 'gemini' ? 'Gemini 2.5 Flash · IA en vivo' : 'Coach Local · Memoria activa'}
              </div>
            )}
            {msg.text.replace(/\*\*/g, '')}
            {msg.actions && msg.actions.length > 0 && (
              <div className="coach-action-list">
                {msg.actions.map((action, idx) => (
                  <button
                    key={idx}
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 34, fontSize: 12 }}
                    onClick={() => {
                      onExecuteAction(action);
                      setStatusNotice(`Acción aplicada: ${action.label}`);
                    }}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {thinking && (
          <div className="bubble bubble-bot" style={{ fontStyle: 'italic', color: '#575d53' }}>
            Analizando tu plan y molestias...
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        className="row"
        style={{ marginTop: 4 }}
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuery(input);
        }}
      >
        <input
          className="input"
          placeholder="Cuéntame cómo sientes hoy tu rodilla o semana..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={thinking}
          style={{ width: 50, padding: 0, flexShrink: 0 }}
          aria-label="Enviar pregunta"
        >
          <Send size={18} />
        </button>
      </form>

      {/* Gemini 2.5 Flash Optional Modal */}
      {showGeminiModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Configurar Gemini IA">
          <div className="modal-sheet">
            <div className="modal-header">
              <div className="stack-sm">
                <span className="section-label">IA conversacional opcional</span>
                <h2 className="serif-h2">Potenciar con Gemini 2.5</h2>
              </div>
              <button className="icon-btn" onClick={() => setShowGeminiModal(false)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>
              El Coach Local ya responde offline sobre tu calendario y dolor. Si quieres conversación
              libre más natural, agrega una <strong>API key gratuita</strong> de Google AI Studio (se
              guarda solo en tu teléfono y nunca se incluye en respaldos).
            </p>

            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm btn-block"
            >
              <ExternalLink size={14} /> Obtener clave gratis en Google AI Studio
            </a>

            <input
              type="password"
              className="input mono"
              placeholder="AIzaSy..."
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
            />

            <label className="toggle-row" style={{ cursor: 'pointer' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Usar Gemini cuando haya internet</span>
              <input
                type="checkbox"
                checked={preferDraft}
                onChange={(e) => setPreferDraft(e.target.checked)}
                style={{ width: 20, height: 20, accentColor: '#c4552d' }}
              />
            </label>

            <div className="row">
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowGeminiModal(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSaveGemini}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
