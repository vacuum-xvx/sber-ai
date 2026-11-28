import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, CheckCheck, Mic, BookOpen, X } from 'lucide-react';
import { Message } from '../types';
import { initialMessages } from '../mockData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { SolarIcon } from './SolarIcon';
import { IfiAvatar } from './IfiAvatar';
import { FileDropZone } from './FileDropZone';

interface ChatSessionProps {
  onStepComplete?: () => void;
}

export const ChatSession: React.FC<ChatSessionProps> = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [celebrateTutor, setCelebrateTutor] = useState(false);
  const [visualizerStep, setVisualizerStep] = useState(0);
  const [uploadedNote, setUploadedNote] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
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

    // Dynamic Socratic tutor response simulation (incorporates custom notes if uploaded!)
    setTimeout(() => {
      let replyText = '';
      let isBreakthrough = false;
      const lower = text.toLowerCase();

      if (lower.includes('правой') || lower.includes('больше') || lower.includes('17 > 12') || lower.includes('понял') || lower.includes('разобрался')) {
        const notePrefix = uploadedNote 
          ? `Опираясь на твой загруженный конспект (${uploadedNote}): условие отсортированности выполняется. ` 
          : '';
        replyText = `${notePrefix}В точку! Так как массив отсортирован и 17 > 12, число гарантированно находится справа от середины. Мы отсекаем левую половину [2, 5, 8, 12] и устанавливаем L = mid + 1 = 4. Посмотри, как на схеме выше диапазон сузился до [17, 23, 31]!`;
        isBreakthrough = true;
        setCelebrateTutor(true);
        setVisualizerStep(1); // Advance visualizer to Step 2
        setTimeout(() => setCelebrateTutor(false), 2000);
      } else if (lower.includes('23') || lower.includes('меньше') || lower.includes('левее') || lower.includes('r = mid - 1')) {
        replyText = 'Блестяще! 17 меньше 23, поэтому сдвигаем правую границу: R = mid - 1 = 4. Теперь L = R = 4, и мы нашли число 17 ровно за 3 шага!';
        isBreakthrough = true;
        setCelebrateTutor(true);
        setVisualizerStep(2); // Advance visualizer to Step 3 (found!)
        setTimeout(() => setCelebrateTutor(false), 2000);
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
        isUnderstandingBreakthrough: isBreakthrough,
      };

      setIsTyping(false);
      setMessages((prev) => [...prev, tutorMsg]);
    }, 700);
  };

  const handleFileUpload = (file: { name: string; size: string; type: 'plan' | 'notes' }) => {
    setUploadedNote(file.name);
    setIsUploadOpen(false);

    // Tutor acknowledges custom notes immediately
    const confirmMsg: Message = {
      id: 'confirm-' + Date.now(),
      sender: 'tutor',
      text: `Я успешно подключил твой конспект: «${file.name}» (${file.size})! Теперь все термины, обозначения и формулы в нашем диалоге будут браться непосредственно из твоих материалов.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isUnderstandingBreakthrough: true,
    };
    setMessages((prev) => [...prev, confirmMsg]);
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
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-[#F8FAF9] dark:bg-[#0C1014] overflow-hidden select-none">
      {/* Top Session Bar: Custom Notes Integration */}
      <div className="px-6 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-white/70 dark:bg-[#12161D]/70 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-2">
          {uploadedNote ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#12461D] dark:text-[#8FE0A5] text-xs font-semibold border border-[#21A038]/30 shadow-xs">
              <BookOpen className="w-3.5 h-3.5 text-[#21A038]" />
              <span>Конспект подключен: {uploadedNote}</span>
            </div>
          ) : (
            <span className="text-xs text-gray-500 font-medium">
              Базовый курс · Бинарный поиск
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsUploadOpen(!isUploadOpen)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#21A038] text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
        >
          <SolarIcon name="cloud-upload-bold" className="w-3.5 h-3.5 text-[#21A038]" />
          <span>{uploadedNote ? 'Сменить конспект' : 'Загрузить свой конспект'}</span>
        </button>
      </div>

      {/* Slide-down File Drop Drawer if user opened upload */}
      {isUploadOpen && (
        <div className="p-4 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 animate-in slide-in-from-top-2 duration-200">
          <div className="max-w-2xl mx-auto relative">
            <button
              onClick={() => setIsUploadOpen(false)}
              className="absolute -top-1 -right-1 p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <FileDropZone
              onFileUploaded={handleFileUpload}
              title="Загрузи конспект лекций или методичку по теме"
              subtitle="Тьютор подстроится под обозначения и формулы из твоих материалов"
            />
          </div>
        </div>
      )}

      {/* Messages Scroll Area — strictly centered and aligned with max-w-4xl */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          {messages.map((msg, index) => {
            const isTutor = msg.sender === 'tutor';
            const isLatest = index === messages.length - 1;

            // Group consecutive tutor messages: show avatar ONLY on the bottom-most message!
            const isNextSameSender = index < messages.length - 1 && messages[index + 1].sender === msg.sender;
            const showAvatar = isTutor && !isNextSameSender;

            return (
              <div
                key={msg.id || index}
                className={`flex flex-col ${isTutor ? 'items-start' : 'items-end'} transition-opacity duration-300`}
              >
                <div
                  className={`flex items-end gap-3.5 max-w-2xl ${
                    isTutor ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  {/* Avatar shown only on the bottom-most message of a consecutive block! */}
                  {isTutor && (
                    showAvatar ? (
                      <IfiAvatar
                        size="md"
                        isHappyTrigger={isLatest && celebrateTutor}
                      />
                    ) : (
                      <div className="w-11 flex-shrink-0" />
                    )
                  )}

                  {/* Message Bubble — Larger, comfortable readable font! */}
                  <div
                    className={`relative p-4 sm:p-4.5 rounded-2xl text-[15px] sm:text-base leading-relaxed ${
                      isTutor
                        ? 'bg-white dark:bg-[#161B22] text-gray-900 dark:text-gray-100 rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs'
                        : 'bg-[#D2F4DB] text-[#0C3B18] rounded-tr-sm font-medium shadow-xs'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {/* Interactive Visualizer Widget embedded in chat flow */}
                    {msg.hasVisualization && (
                      <div className="mt-2.5">
                        <BinarySearchVisualizer externalStep={visualizerStep} />
                      </div>
                    )}

                    {/* Dedicated Ifi Joy Celebration Block when user solves or understands the step */}
                    {msg.isUnderstandingBreakthrough && (
                      <div className="mt-3.5 p-3.5 rounded-2xl bg-[#EAF7EE] dark:bg-[#153422] border border-[#21A038]/30 flex items-center gap-3.5 animate-in fade-in zoom-in-95 duration-200">
                        <IfiAvatar size="md" isHappyTrigger={true} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-[#12461D] dark:text-[#8FE0A5]">
                            <SolarIcon name="cup-star-bold" className="w-4 h-4 text-[#21A038]" />
                            <span>ИФИ радуется твоему ходу мысли!</span>
                          </div>
                          <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-relaxed">
                            Ты самостоятельно определил, в какой половине искать элемент. Это основа логарифмического поиска!
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Timestamp and status — aligned cleanly under bubble */}
                <div
                  className={`mt-1.5 flex items-center gap-1 text-[11px] text-gray-400 ${
                    isTutor ? 'pl-15 justify-start' : 'pr-1 justify-end'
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

          {/* Typing indicator with interactive Ifi mascot avatar */}
          {isTyping && (
            <div className="flex items-center gap-3.5">
              <IfiAvatar size="md" />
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

      {/* Bottom Area: Both Chips AND Input strictly aligned within max-w-4xl without scrollbar */}
      <div className="p-4 sm:p-6 pt-1">
        <div className="max-w-4xl mx-auto space-y-2.5">
          {/* Quick Prompts Chips — Flex-wrap without horizontal scrollbars, always fits */}
          <div className="flex flex-wrap items-center gap-2">
            {promptChips.map((chip, i) => (
              <button
                key={i}
                onClick={() => handleSend(chip.text)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300 hover:border-[#21A038] hover:text-[#21A038] dark:hover:border-[#21A038] transition-all shadow-2xs cursor-pointer active:scale-95"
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
              onClick={() => setIsUploadOpen(true)}
              className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800"
              title="Прикрепить конспект или план"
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
