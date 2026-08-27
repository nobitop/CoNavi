import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types/navigation';
import { Send, Mic, MicOff, MessageSquare, ChevronDown, ChevronUp, Sparkles, Shield, Store, Fuel, Compass } from 'lucide-react';

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (message: string) => void;
  onSelectSuggestion?: (suggestion: string) => void;
}

const SUGGESTIONS = [
  '渋谷から新宿まで、右折を避けて山手通り経由で',
  '渋谷駅から新宿駅まで、途中でコンビニに寄って',
  'いつもの通勤ルートで案内して',
  'なんでこっちを通るの？'
];

const CONSTRAINT_CHIPS = [
  { label: '🛡️ 右折を避ける', query: '右折をできるだけ避けて案内して' },
  { label: '🏪 近くのコンビニ', query: '途中でコンビニに寄って' },
  { label: '⛽ ガソリンスタンド', query: '途中でガソリンスタンドに寄りたい' },
  { label: '🛣️ 山手通り経由', query: '山手通り経由で案内して' }
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onSelectSuggestion
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // 自動スクロール
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // 音声認識（Web Speech API）
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'ja-JP';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText(transcript);
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        console.warn('[CoNavi] Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const handleToggleVoice = () => {
    if (!recognitionRef.current) {
      alert('お使いのブラウザは音声入力に対応していません。ChromeまたはSafariをお試しください。');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error('[CoNavi] Speech start error:', err);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  return (
    <div className={`chat-panel hud-glass ${isCollapsed ? 'collapsed' : ''}`}>
      {/* Panel Header */}
      <div className="chat-header">
        <div className="chat-header-title">
          <MessageSquare size={16} style={{ color: 'var(--color-cyan)' }} />
          <span>AI 対話アシスタント (CoNavi AI)</span>
        </div>
        <button 
          className="chat-toggle-btn"
          onClick={() => setIsCollapsed(!isCollapsed)}
          title={isCollapsed ? '展開' : '最小化'}
        >
          {isCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {!isCollapsed && (
        <>
          {/* Quick Constraint Chips (Phase 3) */}
          <div className="quick-constraint-chips-row">
            {CONSTRAINT_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                className="constraint-action-chip"
                onClick={() => onSendMessage(chip.query)}
                disabled={isLoading}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Messages Body */}
          <div className="chat-body">
            {messages.map((msg) => (
              <div 
                key={msg.id} 
                className={`chat-bubble ${msg.sender === 'user' ? 'chat-user' : msg.sender === 'assistant' ? 'chat-assistant' : 'chat-system'}`}
              >
                <div className="chat-bubble-text">{msg.text}</div>
              </div>
            ))}

            {isLoading && (
              <div className="chat-bubble chat-assistant typing-bubble">
                <div className="typing-dots">
                  <span className="dot" />
                  <span className="dot" />
                  <span className="dot" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions */}
          <div className="chat-suggestions">
            {SUGGESTIONS.map((s, idx) => (
              <button 
                key={idx} 
                className="suggestion-chip"
                onClick={() => onSelectSuggestion ? onSelectSuggestion(s) : onSendMessage(s)}
                disabled={isLoading}
              >
                <span>{s}</span>
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form className="chat-input-bar" onSubmit={handleSubmit}>
            <button
              type="button"
              className={`mic-btn ${isListening ? 'listening' : ''}`}
              onClick={handleToggleVoice}
              title={isListening ? '音声聞き取り中...' : '音声入力'}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>

            <input
              type="text"
              className="chat-input-field"
              placeholder="例: 渋谷から新宿まで右折を避けて山手通り経由で"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isLoading}
            />

            <button
              type="submit"
              className="send-btn"
              disabled={!inputText.trim() || isLoading}
              title="送信"
            >
              <Send size={16} />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
