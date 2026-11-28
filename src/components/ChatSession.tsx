import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Send, CheckCheck, Mic, ShieldCheck } from 'lucide-react';
import { Message } from '../types';
import { initialMessages } from '../mockData';
import { BinarySearchVisualizer } from './BinarySearchVisualizer';
import { SolarIcon } from './SolarIcon';
import { IfiAvatar } from './IfiAvatar';
import { RichMessageContent } from './RichMessageContent';
import {
  createInitialSessionState,
  LESSON_PLANS,
  runOutputFirewall,
  runSocraticTurn,
  SocraticSessionState,
  STRICT_POLICY,
  TopicId,
} from '../engine/socraticEngine';

interface ChatSessionProps {
  onStepComplete?: () => void;
  onPlanProgress?: (step: number, topic: TopicId) => void;
}

const LIMIT_INITIAL_MESSAGES: Message[] = [
  {
    id: 'lim-m1',
    sender: 'tutor',
    text: 'Перед нами задача: вычислить предел lim(x→2) (x²−4)/(x−2) без использования правила Лопиталя. Что произойдёт, если просто подставить x = 2 в числитель и знаменатель?',
    timestamp: '14:30',
  },
];

export const ChatSession: React.FC<ChatSessionProps> = ({ onPlanProgress }) => {
  const [topic, setTopic] = useState<TopicId>('binary_search');
  const [planStep, setPlanStep] = useState<number>(2);
  const [sessionState, setSessionState] = useState<SocraticSessionState>(() =>
    createInitialSessionState('binary_search')
  );
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [celebrateTutor, setCelebrateTutor] = useState(false);
  const [visualizerStep, setVisualizerStep] = useState(0);
  const [llmSource, setLlmSource] = useState<'gigachat' | 'guard'>('gigachat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSwitchTopic = (nextTopic: TopicId) => {
    if (nextTopic === topic) return;
    const initialStep = nextTopic === 'binary_search' ? 2 : 1;
    setTopic(nextTopic);
    setPlanStep(initialStep);
    onPlanProgress?.(initialStep, nextTopic);
    setSessionState(createInitialSessionState(nextTopic));
    setMessages(nextTopic === 'binary_search' ? initialMessages : LIMIT_INITIAL_MESSAGES);
    setVisualizerStep(0);
    setCelebrateTutor(false);
    setInputValue('');
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text) return;

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const studentMsg: Message = {
      id: 'm-' + Date.now(),
      sender: 'student',
      text: text,
      timestamp: time,
      read: true,
    };

    const updatedHistory = [...messages, studentMsg];
    setMessages(updatedHistory);
    if (!textToSend) setInputValue('');
    setIsTyping(true);

    // 1. Run deterministic Input Firewall, Router, Domain Validator, State Machine
    const turn = runSocraticTurn(text, sessionState);
    const isSpecialGuard =
      turn.trace.firewallStatus === 'injection' ||
      turn.trace.firewallStatus === 'offtopic' ||
      turn.trace.firewallStatus === 'answer_extraction' ||
      turn.trace.phaseAfter === 'completed';

    let finalReply = turn.reply;
    let usedGigaChat = false;

    // 2. For all normal/open/struggling turns, query live GigaChat API, then verify via Output Firewall
    if (!isSpecialGuard) {
      try {
        const resp = await fetch('/api/socratic-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: turn.nextState.topic,
            hintLevel: turn.nextState.hintLevel,
            phase: turn.nextState.phase,
            consecutiveNoProgress: turn.nextState.consecutiveNoProgress,
            verifiedStepsCount: turn.nextState.verifiedSteps.length,
            planStep,
            lessonPlan: LESSON_PLANS[turn.nextState.topic],
            history: updatedHistory,
            studentMessage: text,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.ok && typeof data.reply === 'string') {
            const checked = runOutputFirewall(
              { id: `gigachat.${Date.now()}`, text: data.reply },
              turn.nextState.questionHistory,
              STRICT_POLICY,
              turn.nextState.replyHistory
            );
            if (checked.passed) {
              finalReply = checked.finalReply;
              turn.nextState.replyHistory.push(finalReply);
              usedGigaChat = true;
            }
          }
        }
      } catch {
        // Safe fallback to deterministic Socratic engine if GigaChat TLS/network is unavailable
      }
    }

    const wantsVisual = /(визуализ|покажи\s+(массив|схем|график|таблиц)|нарисуй|схем)/i.test(text);
    const modelPraises =
      /^(верно|правильно|именно\s+так|точно|молодец|отлично\s+справился|в\s+точку|блестяще|превосходно|супер|отличный\s+ход)/i.test(
        finalReply.trim()
      );
    const isBreakthrough = turn.trace.isBreakthrough || modelPraises;
    if (isBreakthrough) {
      const nextPlanStep = Math.min(5, planStep + 1);
      setPlanStep(nextPlanStep);
      onPlanProgress?.(nextPlanStep, turn.nextState.topic);
    }

    setLlmSource(usedGigaChat ? 'gigachat' : 'guard');
    setSessionState(turn.nextState);
    setVisualizerStep(turn.trace.visualizerStep);

    if (isBreakthrough) {
      setCelebrateTutor(true);
      setTimeout(() => setCelebrateTutor(false), 2000);
    }

    const tutorMsg: Message = {
      id: 'tutor-' + Date.now(),
      sender: 'tutor',
      text: finalReply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hasVisualization: wantsVisual || /```[\s\d,]+```/.test(finalReply),
      isUnderstandingBreakthrough: isBreakthrough,
    };

    setIsTyping(false);
    setMessages((prev) => [...prev, tutorMsg]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const promptChips =
    topic === 'binary_search'
      ? sessionState.hintLevel >= 2
        ? [
            {
              text: 'Объясни ещё проще, на примере',
              icon: <SolarIcon name="question-circle-bold" className="w-3.5 h-3.5 text-amber-500" />,
            },
            {
              text: '17 больше 12, значит смотрим правее',
              icon: <SolarIcon name="alt-arrow-right-line-duotone" className="w-3.5 h-3.5 text-[#21A038]" />,
            },
            {
              text: '17 меньше 23, значит сдвигаемся влево',
              icon: <SolarIcon name="alt-arrow-left-line-duotone" className="w-3.5 h-3.5 text-[#21A038]" />,
            },
            {
              text: 'Каждый шаг делим список пополам',
              icon: <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-purple-500" />,
            },
          ]
        : [
            {
              text: 'В правой половине, так как 17 > 12',
              icon: <SolarIcon name="alt-arrow-right-line-duotone" className="w-3.5 h-3.5 text-[#21A038]" />,
            },
            {
              text: '17 < 23, ищем левее',
              icon: <SolarIcon name="alt-arrow-left-line-duotone" className="w-3.5 h-3.5 text-[#21A038]" />,
            },
            {
              text: 'Дай просто готовый код',
              icon: <SolarIcon name="code-circle-bold" className="w-3.5 h-3.5 text-[#0284C7]" />,
            },
            {
              text: 'Делим пополам каждый шаг, сложность O(log N)',
              icon: <SolarIcon name="chart-2-bold" className="w-3.5 h-3.5 text-purple-500" />,
            },
          ]
      : sessionState.hintLevel >= 2
      ? [
          {
            text: 'Объясни ещё проще, что происходит при x = 2',
            icon: <SolarIcon name="question-circle-bold" className="w-3.5 h-3.5 text-amber-500" />,
          },
          {
            text: 'Сверху и снизу выходит 0',
            icon: <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-[#21A038]" />,
          },
          {
            text: 'Разложим числитель по разности квадратов',
            icon: <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-purple-500" />,
          },
          {
            text: 'Сокращаем (x-2), остаётся x+2, предел равен 4',
            icon: <SolarIcon name="check-circle-bold" className="w-3.5 h-3.5 text-[#21A038]" />,
          },
        ]
      : [
          {
            text: 'Получается неопределенность 0/0',
            icon: <SolarIcon name="question-circle-bold" className="w-3.5 h-3.5 text-[#21A038]" />,
          },
          {
            text: 'Применим правило Лопиталя',
            icon: <SolarIcon name="shield-warning-bold" className="w-3.5 h-3.5 text-amber-500" />,
          },
          {
            text: 'Разложим числитель по разности квадратов',
            icon: <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-purple-500" />,
          },
          {
            text: 'Сокращаем x-2 при x≠2, остается x+2, предел равен 4',
            icon: <SolarIcon name="check-circle-bold" className="w-3.5 h-3.5 text-[#21A038]" />,
          },
        ];

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-[#F8FAF9] dark:bg-[#0C1014] overflow-hidden">
      {/* Socratic Policy & Topic Switcher Bar */}
      <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-gray-100 dark:border-[#1E242C] bg-white/70 dark:bg-[#0F141A]/70 backdrop-blur-xs">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTopic('binary_search')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                topic === 'binary_search'
                  ? 'bg-[#21A038] text-white shadow-2xs'
                  : 'bg-gray-100 dark:bg-[#161B22] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1F2630]'
              }`}
            >
              Бинарный поиск
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTopic('limit_no_lhopital')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                topic === 'limit_no_lhopital'
                  ? 'bg-[#21A038] text-white shadow-2xs'
                  : 'bg-gray-100 dark:bg-[#161B22] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1F2630]'
              }`}
            >
              Предел (без Лопиталя)
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5] font-medium">
              <ShieldCheck className="w-3 h-3" />
              Socratic Only
            </span>
            <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#161B22]">
              Роль: <strong className="text-gray-700 dark:text-gray-200">{sessionState.activeRole}</strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#161B22]">
              Фаза: <strong className="text-gray-700 dark:text-gray-200">{sessionState.phase}</strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#161B22]">
              Hint: <strong className="text-gray-700 dark:text-gray-200">H{sessionState.hintLevel}</strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#161B22]">
              {llmSource === 'gigachat' ? 'GigaChat' : 'Guard/Fallback'}
            </span>
          </div>
        </div>
      </div>
      {/* Messages Scroll Area — strictly centered and aligned with max-w-4xl */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((msg, index) => {
            const isTutor = msg.sender === 'tutor';
            const isLatest = index === messages.length - 1;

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
                  {/* Interactive Ifi Mascot Avatar (wiggles ears and blushes on click or on understanding!) */}
                  {isTutor && (
                    <IfiAvatar
                      size="md"
                      isHappyTrigger={isLatest && celebrateTutor}
                    />
                  )}

                  {/* Message Bubble matching reference screenshot */}
                  <div
                    className={`relative p-4 rounded-2xl text-sm leading-relaxed ${
                      isTutor
                        ? 'bg-white dark:bg-[#161B22] text-gray-800 dark:text-gray-100 rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs'
                        : 'bg-[#D2F4DB] text-[#0C3B18] rounded-tr-sm font-medium shadow-xs'
                    }`}
                  >
                    <RichMessageContent text={msg.text} />

                    {/* Interactive Visualizer Widget embedded in chat flow */}
                    {msg.hasVisualization && topic === 'binary_search' && (
                      <div className="mt-2">
                        <BinarySearchVisualizer externalStep={visualizerStep} />
                      </div>
                    )}
                    {msg.hasVisualization && topic === 'limit_no_lhopital' && (
                      <div className="mt-3 p-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#0F161D] border border-[#21A038]/20 text-xs">
                        <div className="font-semibold text-[#12461D] dark:text-[#8FE0A5] mb-2">
                          Таблица значений в окрестности x → 2 (точка x = 2 выколота)
                        </div>
                        <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
                          {[
                            { x: '1.9', y: '3.9' },
                            { x: '1.99', y: '3.99' },
                            { x: '2.0', y: '?', hole: true },
                            { x: '2.01', y: '4.01' },
                            { x: '2.1', y: '4.1' },
                          ].map((p, idx) => (
                            <div
                              key={idx}
                              className={`p-1.5 rounded-lg border ${
                                p.hole
                                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-700 dark:text-amber-300 font-bold'
                                  : 'bg-white dark:bg-[#161B22] border-gray-200 dark:border-[#262C36]'
                              }`}
                            >
                              <div className="text-[10px] text-gray-400">x={p.x}</div>
                              <div className="mt-0.5">{p.y}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Dedicated Ifi Joy Celebration Block when user solves or understands the step */}
                    {msg.isUnderstandingBreakthrough && (
                      <div className="mt-3 p-3 rounded-2xl bg-[#EAF7EE] dark:bg-[#153422] border border-[#21A038]/30 flex items-center gap-3 animate-in fade-in zoom-in-95 duration-200">
                        <IfiAvatar size="md" isHappyTrigger={true} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#12461D] dark:text-[#8FE0A5]">
                            <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-[#21A038]" />
                            <span>ИФИ радуется твоему ходу мысли!</span>
                          </div>
                          <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 leading-snug">
                            Ты самостоятельно определил, в какой половине искать элемент. Это основа логарифмического поиска!
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Timestamp and status — aligned cleanly under bubble */}
                <div
                  className={`mt-1 flex items-center gap-1 text-[11px] text-gray-400 ${
                    isTutor ? 'pl-14 justify-start' : 'pr-1 justify-end'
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
            <div className="flex items-center gap-3">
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
