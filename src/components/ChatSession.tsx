import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, CheckCheck, Sparkles, Mic, Lightbulb, Code, RefreshCw, MessageSquare, Terminal } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Message } from '../types';
import { initialMessages } from '../mockData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { AnimatedAIChat } from '@/components/ui/animated-ai-chat';

interface ChatSessionProps {
  onStepComplete?: () => void;
}

export const ChatSession: React.FC<ChatSessionProps> = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatMode, setChatMode] = useState<'dialogue' | 'animated'>('dialogue');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, chatMode]);

  const handleSend = (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text) return;

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Add student message
    const studentMsg: Message = {
      id: 'm-' + Date.now(),
      sender: 'student',
      text: text,
      timestamp: time,
      read: true,
    };

    setMessages((prev) => [...prev, studentMsg]);
    if (!textToSend) setInputValue('');
    setIsTyping(true);

    // Dynamic Socratic tutor response simulation (no emojis)
    setTimeout(() => {
      let replyText = '';
      let xp = 0;
      const lower = text.toLowerCase();

      if (lower.includes('правой') || lower.includes('больше') || lower.includes('17 > 12')) {
        replyText = 'В точку! Так как массив отсортирован и 17 > 12, число гарантированно находится справа от середины. Мы смело отсекаем левую половину [2, 5, 8, 12] и устанавливаем left = mid + 1. Посмотри на визуализацию выше: нажми кнопку «>»!';
        xp = 20;
        try {
          confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
        } catch {}
      } else if (lower.includes('код') || lower.includes('готовый')) {
        replyText = 'Понимаю желание быстрее получить код! Но когда ты сам дойдешь до логики сдвига границ left и right, реализация на Python займет ровно 5 строк. Сравни 17 с 12 на интерактивной схеме выше — куда смещаемся?';
      } else if (lower.includes('сложност') || lower.includes('o(log n)')) {
        replyText = 'Отличный вопрос про асимптотику! На каждом шаге размер массива делится ровно на 2: N → N/2 → N/4 → ... → 1. Количество таких делений равно log₂(N). Поэтому для миллиона элементов бинарный поиск найдет ответ всего за ~20 сравнений!';
        xp = 15;
      } else {
        replyText = `Интересная мысль: "${text}". В бинарном поиске ключ успеха — на каждом шаге отсекать ровно половину неподходящих вариантов. Как нам обновить границы поиска (L и R)?`;
      }

      const tutorMsg: Message = {
        id: 'tutor-' + Date.now(),
        sender: 'tutor',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        xpAwarded: xp,
      };

      setIsTyping(false);
      setMessages((prev) => [...prev, tutorMsg]);
    }, 900);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const quickPrompts = [
    'В правой половине, так как 17 > 12',
    'Дай просто готовый код',
    'Какая сложность O(log N)?',
    'Как избежать переполнения mid?',
  ];

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-[#F8FAF9] dark:bg-[#0C1014] overflow-hidden">
      {/* Top Switcher: Standard Dialogue vs Animated AI Chat */}
      <div className="px-6 py-2 border-b border-gray-100 dark:border-[#262C36] bg-white/80 dark:bg-[#12161D]/80 backdrop-blur-xs flex items-center justify-between">
        <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-gray-800/80 text-xs">
          <button
            onClick={() => setChatMode('dialogue')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              chatMode === 'dialogue'
                ? 'bg-white dark:bg-[#161B22] text-[#21A038] font-semibold shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Сократический диалог</span>
          </button>
          <button
            onClick={() => setChatMode('animated')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              chatMode === 'animated'
                ? 'bg-white dark:bg-[#161B22] text-[#21A038] font-semibold shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Animated AI Chat (GigaChat)</span>
          </button>
        </div>

        <span className="text-xs text-gray-400 font-mono hidden sm:inline">
          GigaChat Edu v3.0
        </span>
      </div>

      {chatMode === 'animated' ? (
        /* Full Animated AI Chat Mode with Sber Background */
        <div 
          className="flex-1 overflow-y-auto relative flex items-center justify-center p-4"
          style={{
            backgroundImage: `linear-gradient(135deg, rgba(12, 16, 20, 0.94) 0%, rgba(12, 16, 20, 0.88) 100%), url('/assets/gradient-bgs-003.png')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <AnimatedAIChat
            title="GigaChat Edu Тьютор"
            subtitle="Задай вопрос по теме «Бинарный поиск» или выбери команду через /"
            placeholder="Спроси о доказательстве сложности или коде..."
            onSendMessage={(msg) => {
              handleSend(msg);
              setChatMode('dialogue');
            }}
          />
        </div>
      ) : (
        /* Standard Dialogue Mode matching reference screenshot */
        <>
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg, index) => {
              const isTutor = msg.sender === 'tutor';

              return (
                <div
                  key={msg.id || index}
                  className={`flex flex-col ${isTutor ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`flex items-end gap-2.5 max-w-2xl ${
                      isTutor ? 'flex-row' : 'flex-row-reverse'
                    }`}
                  >
                    {/* Sber Official SVG / Mascot Avatar (No emojis) */}
                    {isTutor && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#12161A] to-[#1F242C] dark:from-[#21A038] dark:to-[#00C48C] flex items-center justify-center flex-shrink-0 shadow-xs ring-2 ring-[#21A038]/20">
                        <svg className="w-5 h-5 text-[#21A038] dark:text-white" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                          <circle cx="9" cy="10" r="1.2" fill="currentColor" />
                          <circle cx="15" cy="10" r="1.2" fill="currentColor" />
                          <path d="M8.5 14C9.5 15.5 14.5 15.5 15.5 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}

                    {/* Message Bubble matching screenshot */}
                    <div
                      className={`relative p-3.5 sm:p-4 rounded-2xl text-sm leading-relaxed ${
                        isTutor
                          ? 'bg-white dark:bg-[#161B22] text-gray-800 dark:text-gray-100 rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs'
                          : 'bg-[#D2F4DB] text-[#0C3B18] rounded-tr-sm font-medium shadow-xs'
                      }`}
                    >
                      <p>{msg.text}</p>

                      {/* Interactive Visualizer Widget embedded in chat flow */}
                      {msg.hasVisualization && (
                        <div className="mt-2">
                          <BinarySearchVisualizer />
                        </div>
                      )}

                      {/* XP Reward Notification without emojis */}
                      {msg.xpAwarded && msg.xpAwarded > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF7EE] text-[#21A038] text-xs font-semibold">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>+{msg.xpAwarded} XP за верное рассуждение</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Timestamp and status */}
                  <div
                    className={`mt-1 flex items-center gap-1 text-[11px] text-gray-400 px-10 ${
                      isTutor ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <span>{msg.timestamp}</span>
                    {!isTutor && (
                      <CheckCheck className="w-3.5 h-3.5 text-[#21A038]" />
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#12161A] flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-[#21A038]" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                    <path d="M8.5 14C9.5 15.5 14.5 15.5 15.5 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="p-3 bg-white dark:bg-[#161B22] rounded-2xl rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Chips (clean SVG icons instead of emojis) */}
          <div className="px-4 sm:px-6 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {quickPrompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => handleSend(prompt)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300 hover:border-[#21A038] hover:text-[#21A038] dark:hover:border-[#21A038] whitespace-nowrap transition-all shadow-2xs cursor-pointer active:scale-95"
              >
                <Lightbulb className="w-3 h-3 text-[#21A038]" />
                <span>{prompt}</span>
              </button>
            ))}
          </div>

          {/* Floating Bottom Input Area matching screenshot */}
          <div className="p-4 sm:p-6 pt-2">
            <div className="max-w-4xl mx-auto flex items-center gap-2 bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] rounded-2xl p-2 px-3 shadow-sm focus-within:ring-2 focus-within:ring-[#21A038]/30 focus-within:border-[#21A038] transition-all">
              {/* Attachment button */}
              <button
                type="button"
                className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800"
                title="Прикрепить код или фото условия"
              >
                <Paperclip className="w-5 h-5 rotate-45" />
              </button>

              {/* Text input */}
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Напиши свой ход мысли..."
                className="flex-1 bg-transparent py-2 px-1 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none"
              />

              {/* Voice Input Button */}
              <button
                type="button"
                className="p-2 text-gray-400 hover:text-[#21A038] transition-colors cursor-pointer rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800"
                title="Голосовой ввод"
              >
                <Mic className="w-4 h-4" />
              </button>

              {/* Send Button: Green Circle with Paper Plane */}
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!inputValue.trim()}
                className="w-10 h-10 rounded-full bg-[#21A038] hover:bg-[#1b852e] text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:pointer-events-none shadow-xs hover:shadow-md cursor-pointer active:scale-95 flex-shrink-0"
                title="Отправить"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
