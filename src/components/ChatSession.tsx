import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, CheckCheck, Mic } from 'lucide-react';
import { Message } from '../types';
import { initialMessages } from '../mockData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { SolarIcon } from './SolarIcon';

interface ChatSessionProps {
  onStepComplete?: () => void;
}

export const ChatSession: React.FC<ChatSessionProps> = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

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

    // Dynamic Socratic tutor response simulation
    setTimeout(() => {
      let replyText = '';
      const lower = text.toLowerCase();

      if (lower.includes('правой') || lower.includes('больше') || lower.includes('17 > 12')) {
        replyText = 'В точку! Так как массив отсортирован и 17 > 12, число гарантированно находится справа от середины. Мы смело отсекаем левую половину [2, 5, 8, 12] и устанавливаем left = mid + 1. Посмотри на визуализацию выше: нажми кнопку «>»!';
      } else if (lower.includes('код') || lower.includes('готовый')) {
        replyText = 'Понимаю желание быстрее получить код! Но когда ты сам дойдешь до логики сдвига границ left и right, реализация на Python займет ровно 5 строк. Сравни 17 с 12 на интерактивной схеме выше — куда смещаемся?';
      } else if (lower.includes('сложност') || lower.includes('o(log n)')) {
        replyText = 'Отличный вопрос про асимптотику! На каждом шаге размер массива делится ровно на 2: N → N/2 → N/4 → ... → 1. Количество таких делений равно log₂(N). Поэтому для миллиона элементов бинарный поиск найдет ответ всего за ~20 сравнений!';
      } else if (lower.includes('переполнен') || lower.includes('overflow')) {
        replyText = 'Очень глубокий инженерный вопрос! Формула (left + right) // 2 при больших числах (например в Java или C++) может превысить 2³¹ - 1. Безопасная запись: left + (right - left) // 2.';
      } else {
        replyText = `Интересная мысль: "${text}". В бинарном поиске ключ успеха — на каждом шаге отсекать ровно половину неподходящих вариантов. Как нам обновить границы поиска (L и R)?`;
      }

      const tutorMsg: Message = {
        id: 'tutor-' + Date.now(),
        sender: 'tutor',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setIsTyping(false);
      setMessages((prev) => [...prev, tutorMsg]);
    }, 700);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  // Contextual quick prompts with distinct, meaningful Solar Icons
  const promptChips = [
    {
      text: 'В правой половине, так как 17 > 12',
      icon: <SolarIcon name="alt-arrow-right-line-duotone" className="w-3.5 h-3.5 text-[#21A038]" />,
    },
    {
      text: 'Дай просто готовый код',
      icon: <SolarIcon name="code-circle-bold" className="w-3.5 h-3.5 text-[#0284C7]" />,
    },
    {
      text: 'Какая сложность O(log N)?',
      icon: <SolarIcon name="chart-2-bold" className="w-3.5 h-3.5 text-purple-500" />,
    },
    {
      text: 'Как избежать переполнения mid?',
      icon: <SolarIcon name="shield-warning-bold" className="w-3.5 h-3.5 text-amber-500" />,
    },
  ];

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-[#F8FAF9] dark:bg-[#0C1014] overflow-hidden">
      {/* Messages Scroll Area — strictly centered and aligned with max-w-4xl */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((msg, index) => {
            const isTutor = msg.sender === 'tutor';

            return (
              <div
                key={msg.id || index}
                className={`flex flex-col ${isTutor ? 'items-start' : 'items-end'} transition-opacity duration-300`}
              >
                <div
                  className={`flex items-end gap-3 max-w-2xl ${
                    isTutor ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  {/* Official Ifi Mascot Avatar Head — Enlarged to 44px (w-11 h-11) */}
                  {isTutor && (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden flex-shrink-0 shadow-sm ring-2 ring-[#21A038]/30 bg-white dark:bg-[#161B22] transition-transform hover:scale-105">
                      <img
                        src="/assets/ifi-avatar.png"
                        alt="Маскот ИФИ"
                        className="w-full h-full object-cover scale-110"
                      />
                    </div>
                  )}

                  {/* Message Bubble matching reference screenshot */}
                  <div
                    className={`relative p-4 rounded-2xl text-sm leading-relaxed ${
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
                  </div>
                </div>

                {/* Timestamp and status — aligned cleanly under bubble */}
                <div
                  className={`mt-1 flex items-center gap-1 text-[11px] text-gray-400 ${
                    isTutor ? 'pl-13 sm:pl-14 justify-start' : 'pr-1 justify-end'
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

          {/* Typing indicator with enlarged Ifi mascot avatar */}
          {isTyping && (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden flex-shrink-0 ring-2 ring-[#21A038]/30 bg-white dark:bg-[#161B22] shadow-xs">
                <img
                  src="/assets/ifi-avatar.png"
                  alt="Маскот ИФИ"
                  className="w-full h-full object-cover scale-110 animate-pulse"
                />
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
      </div>

      {/* Bottom Area: Both Chips AND Input strictly aligned within max-w-4xl */}
      <div className="p-4 sm:p-6 pt-1">
        <div className="max-w-4xl mx-auto space-y-2.5">
          {/* Quick Prompts Chips — Aligned pixel-perfect with input card! */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {promptChips.map((chip, i) => (
              <button
                key={i}
                onClick={() => handleSend(chip.text)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300 hover:border-[#21A038] hover:text-[#21A038] dark:hover:border-[#21A038] whitespace-nowrap transition-all shadow-2xs cursor-pointer active:scale-95"
              >
                {chip.icon}
                <span>{chip.text}</span>
              </button>
            ))}
          </div>

          {/* Floating Bottom Input Area matching screenshot */}
          <div className="flex items-center gap-2 bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] rounded-2xl p-2 px-3 shadow-sm focus-within:ring-2 focus-within:ring-[#21A038]/30 focus-within:border-[#21A038] transition-all">
            {/* Attachment button */}
            <button
              type="button"
              className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800"
              title="Прикрепить файл"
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
      </div>
    </div>
  );
};
