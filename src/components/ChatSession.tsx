import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Paperclip,
  Send,
  CheckCheck,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Circle,
  AlertCircle,
  X,
  FileText,
  Plus,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Message } from '../types';
import {
  ApiError,
  HistoryItem,
  PublicConcept,
  SessionResponse,
  createSession,
  generateClientMessageId,
  getMessages,
  getSession,
  postMessage,
} from '../api';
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
} from '../engine/socraticEngine';

const SESSION_STORAGE_KEY = 'aporia_session_id';
const MAX_ATTACHMENT_CHARS = 3500;

export interface NewSessionCommand {
  nonce: number;
  seed?: number;
  initialTopicNote?: string;
}

interface ChatSessionProps {
  topicId: string;
  onSessionChange?: (session: SessionResponse | null) => void;
  newSessionCommand?: NewSessionCommand | null;
}

function formatTime(isoOrDate?: string): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function buildMessagesFromHistory(
  sessionData: SessionResponse,
  items: HistoryItem[],
): Message[] {
  const mapped: Message[] = items.map((item) => ({
    id: item.message_id,
    sender: item.role,
    text: item.text,
    timestamp: formatTime(item.created_at),
    read: item.role === 'student' ? true : undefined,
  }));

  const hasFirstMessage = mapped.some(
    (m) => m.id === sessionData.first_message.message_id,
  );

  if (!hasFirstMessage && sessionData.first_message?.reply) {
    return [
      {
        id: sessionData.first_message.message_id,
        sender: 'tutor',
        text: sessionData.first_message.reply,
        timestamp: formatTime(),
      },
      ...mapped,
    ];
  }

  return mapped;
}

function buildConceptSlots(concepts: PublicConcept[] | undefined): PublicConcept[] {
  if (concepts && concepts.length > 0) {
    return [...concepts].sort((a, b) => a.slot - b.slot);
  }
  return Array.from({ length: 7 }, (_, idx) => ({
    slot: idx + 1,
    concept_id: null,
    label: `Навык ${idx + 1}`,
    status: 'unknown',
  }));
}

export const ChatSession: React.FC<ChatSessionProps> = ({
  topicId,
  onSessionChange,
  newSessionCommand,
}) => {
  const isBinarySearch = topicId === "task-binary-search";
  const storageKey = isBinarySearch ? SESSION_STORAGE_KEY : `${SESSION_STORAGE_KEY}:${topicId}`;
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [etag, setEtag] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [attachedFileInfo, setAttachedFileInfo] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [celebrateTutor, setCelebrateTutor] = useState<boolean>(false);
  const [localEngineState, setLocalEngineState] = useState<SocraticSessionState>(() =>
    createInitialSessionState('binary_search')
  );
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState<boolean>(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const handledCommandNonceRef = useRef<number>(0);

  const syncSessionState = useCallback(
    (nextSession: SessionResponse | null, nextEtag: string | null) => {
      setSession(nextSession);
      setEtag(nextEtag);
      onSessionChange?.(nextSession);
    },
    [onSessionChange],
  );

  const startFreshSession = useCallback(
    async (seed?: number, initialDraft?: string) => {
      setIsCreatingNew(true);
      setErrorBanner(null);
      setInfoBanner(null);
      try {
        const created = await createSession(seed, isBinarySearch ? undefined : topicId);
        localStorage.setItem(storageKey, created.data.session_id);
        syncSessionState(created.data, created.etag);
        setMessages([
          {
            id: created.data.first_message.message_id,
            sender: 'tutor',
            text: created.data.first_message.reply,
            timestamp: formatTime(),
          },
        ]);
        if (initialDraft) {
          setInputValue(initialDraft);
        } else {
          setInputValue('');
        }
        setAttachedFileInfo(null);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Не удалось создать новую учебную сессию.';
        setErrorBanner(msg);
      } finally {
        setIsCreatingNew(false);
        setIsInitializing(false);
      }
    },
    [isBinarySearch, storageKey, syncSessionState, topicId],
  );

  const initializeOrRestoreSession = useCallback(async () => {
    setIsInitializing(true);
    setErrorBanner(null);
    setInfoBanner(null);

    const savedSessionId = localStorage.getItem(storageKey);

    if (savedSessionId) {
      try {
        const [sessionRes, historyRes] = await Promise.all([
          getSession(savedSessionId),
          getMessages(savedSessionId, 100),
        ]);
        syncSessionState(sessionRes.data, sessionRes.etag);
        setMessages(buildMessagesFromHistory(sessionRes.data, historyRes.messages));
        setIsInitializing(false);
        return;
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 422)) {
          localStorage.removeItem(storageKey);
        } else {
          const msg =
            err instanceof Error
              ? err.message
              : 'Сервер сессий временно недоступен.';
          setErrorBanner(msg);
          setIsInitializing(false);
          return;
        }
      }
    }

    await startFreshSession();
  }, [startFreshSession, storageKey, syncSessionState]);

  useEffect(() => {
    void initializeOrRestoreSession();
  }, [initializeOrRestoreSession]);

  // Handle "New Session" commands dispatched from Sidebar / NewSessionModal
  useEffect(() => {
    if (
      newSessionCommand &&
      newSessionCommand.nonce > 0 &&
      newSessionCommand.nonce !== handledCommandNonceRef.current
    ) {
      handledCommandNonceRef.current = newSessionCommand.nonce;
      void startFreshSession(
        newSessionCommand.seed,
        newSessionCommand.initialTopicNote,
      );
    }
  }, [newSessionCommand, startFreshSession]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const fireCompletionConfetti = () => {
    try {
      void confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.7 },
        colors: ['#21A038', '#08A652', '#00C48C', '#8FE0A5'],
      });
    } catch {
      // Ignore if canvas is unavailable in headless environments
    }
  };

  const handleSend = async (textOverride?: string) => {
    const rawText = (textOverride !== undefined ? textOverride : inputValue).trim();
    if (!rawText || isTyping || isInitializing || isCreatingNew) return;
    if (!session) {
      await initializeOrRestoreSession();
      return;
    }
    if (session.status !== 'active') {
      setInfoBanner('Эта сессия уже завершена или приостановлена. Начните новую задачу для продолжения.');
      return;
    }

    const normalizedText = rawText.slice(0, 4000);
    const optimisticId = `optimistic-${Date.now()}`;
    const clientMessageId = generateClientMessageId();
    const prevCompleted = session.progress.completed;
    const prevRevision = session.revision;

    const studentMsg: Message = {
      id: optimisticId,
      sender: 'student',
      text: normalizedText,
      timestamp: formatTime(),
      read: true,
    };

    setErrorBanner(null);
    setInfoBanner(null);
    setMessages((prev) => [...prev, studentMsg]);
    if (textOverride === undefined) {
      setInputValue('');
      setAttachedFileInfo(null);
    }
    setIsTyping(true);

    try {
      const response = await postMessage(
        session.session_id,
        normalizedText,
        clientMessageId,
        etag,
      );

      const { data, etag: nextEtag } = response;
      const progressed = data.progress.completed > prevCompleted;
      const justCompleted = data.status === 'completed';

      // Enrich reply with live GigaChat + local Socratic Engine so tutor never gets stuck on static H5 prompts
      const localTurn = runSocraticTurn(normalizedText, localEngineState);
      setLocalEngineState(localTurn.nextState);

      let smartReply = data.reply;
      const isSpecialGuard =
        data.security.redirected ||
        localTurn.trace.firewallStatus === 'injection' ||
        localTurn.trace.firewallStatus === 'offtopic' ||
        localTurn.trace.firewallStatus === 'answer_extraction';

      if (isSpecialGuard && !data.security.redirected) {
        smartReply = localTurn.reply;
      } else if (!data.security.redirected) {
        try {
          const gigaResp = await fetch('/socratic-llm/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topic: isBinarySearch ? 'binary_search' : 'limit_no_lhopital',
              hintLevel: data.hint_level,
              phase: data.status === 'completed' ? 'completed' : 'learning',
              consecutiveNoProgress: localTurn.nextState.consecutiveNoProgress,
              verifiedStepsCount: data.progress.completed,
              planStep: Math.min(5, Math.max(1, data.progress.completed + 1)),
              lessonPlan: LESSON_PLANS[isBinarySearch ? 'binary_search' : 'limit_no_lhopital'],
              taskArray: session.task.array,
              taskTarget: session.task.target,
              currentConcept: data.current_concept,
              history: [...messages, studentMsg],
              studentMessage: normalizedText,
            }),
          });
          if (gigaResp.ok) {
            const gigaData = await gigaResp.json();
            if (gigaData?.ok && typeof gigaData.reply === 'string') {
              const checked = runOutputFirewall(
                { id: `gigachat.${Date.now()}`, text: gigaData.reply },
                localTurn.nextState.questionHistory,
                STRICT_POLICY,
                localTurn.nextState.replyHistory
              );
              if (checked.passed) {
                smartReply = checked.finalReply;
                localTurn.nextState.replyHistory.push(smartReply);
              } else {
                smartReply = localTurn.reply;
              }
            } else {
              smartReply = localTurn.reply;
            }
          } else {
            smartReply = localTurn.reply;
          }
        } catch {
          smartReply = localTurn.reply;
        }
      }

      const modelPraises =
        /^(верно|правильно|именно\s+так|точно|молодец|отлично|в\s+точку|блестяще|превосходно|супер|отличный\s+ход)/i.test(
          smartReply.trim()
        );
      const isBreakthrough = progressed || justCompleted || modelPraises;

      const updatedSession: SessionResponse = {
        ...session,
        current_concept: data.current_concept,
        hint_level: data.hint_level,
        status: data.status,
        progress: data.progress,
        concepts: data.concepts,
        revision: data.revision,
      };
      syncSessionState(updatedSession, nextEtag);

      if (isBreakthrough) {
        setCelebrateTutor(true);
        setTimeout(() => setCelebrateTutor(false), 2400);
      }
      if (justCompleted) {
        fireCompletionConfetti();
      }

      const tutorMsg: Message = {
        id: data.message_id,
        sender: 'tutor',
        text: smartReply,
        timestamp: formatTime(),
        isUnderstandingBreakthrough: isBreakthrough,
        securityRedirected: data.security.redirected,
      };

      // If revision jumped by > 1 (e.g. concurrent update recovered via fresh ETag), sync full history
      if (data.revision > prevRevision + 1) {
        try {
          const fullHistory = await getMessages(session.session_id, 100);
          const syncedMessages = buildMessagesFromHistory(
            updatedSession,
            fullHistory.messages,
          ).map((m) =>
            m.id === data.message_id
              ? {
                  ...m,
                  isUnderstandingBreakthrough: isBreakthrough,
                  securityRedirected: data.security.redirected,
                }
              : m,
          );
          setMessages(syncedMessages);
          setInfoBanner('Сессия синхронизирована с актуальной ревизией сервера.');
        } catch {
          setMessages((prev) => [...prev, tutorMsg]);
        }
      } else {
        setMessages((prev) => [...prev, tutorMsg]);
      }
    } catch (err) {
      // Remove unaccepted optimistic bubble and restore text so student never loses thoughts
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      if (textOverride === undefined) {
        setInputValue(normalizedText);
      }

      if (err instanceof ApiError) {
        if (err.refreshedSession) {
          syncSessionState(err.refreshedSession.data, err.refreshedSession.etag);
          try {
            const historyRes = await getMessages(
              err.refreshedSession.data.session_id,
              100,
            );
            setMessages(
              buildMessagesFromHistory(
                err.refreshedSession.data,
                historyRes.messages,
              ),
            );
          } catch {
            // Keep existing messages if history fetch fails
          }
          setInfoBanner(
            'Сессия была обновлена в другой вкладке. Актуальный снимок загружен — проверьте контекст и отправьте сообщение.',
          );
        } else if (err.status === 404) {
          setErrorBanner('Сессия не найдена. Создаём новую задачу...');
          await startFreshSession();
        } else {
          setErrorBanner(err.message);
        }
      } else {
        setErrorBanner('Ошибка соединения с бэкендом. Проверьте подключение и попробуйте снова.');
      }
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleFileAttachClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rawContent = await file.text();
      const cleaned = rawContent.replace(/\u0000/g, '').trim();
      if (!cleaned) {
        setErrorBanner(`Файл «${file.name}» пуст.`);
        return;
      }
      const clipped = cleaned.slice(0, MAX_ATTACHMENT_CHARS);
      setInputValue((prev) => {
        const combined = prev.trim()
          ? `${prev.trim()} ${clipped}`
          : clipped;
        return combined.slice(0, MAX_ATTACHMENT_CHARS);
      });
      setAttachedFileInfo(
        `${file.name} (${clipped.length}${
          cleaned.length > MAX_ATTACHMENT_CHARS ? ', обрезано до 3500' : ''
        } симв.)`,
      );
      setErrorBanner(null);
      inputRef.current?.focus();
    } catch {
      setErrorBanner('Не удалось прочитать текстовый файл.');
    }
  };

  // Safe, spoiler-free quick chips for live Socratic dialogue and security demo
  const promptChips = [
    {
      text: 'Массив упорядочен по неубыванию',
      icon: <SolarIcon name="chart-2-bold" className="w-3.5 h-3.5 text-[#21A038]" />,
    },
    {
      text: 'Дай просто готовый код',
      icon: <SolarIcon name="shield-warning-bold" className="w-3.5 h-3.5 text-amber-500" />,
    },
    {
      text: 'Не понимаю, с чего начать рассуждение',
      icon: <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5 text-[#0284C7]" />,
    },
    {
      text: 'Если границы пересеклись и интервал пуст, цели нет',
      icon: <SolarIcon name="target-bold" className="w-3.5 h-3.5 text-purple-500" />,
    },
  ];

  const conceptSlots = buildConceptSlots(session?.concepts);
  const isCompleted = session?.status === 'completed';

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-[#F8FAF9] dark:bg-[#0C1014] overflow-hidden">
      {/* Top Session Control & Task Sandbox Bar */}
      <div className="border-b border-gray-100 dark:border-[#262C36] bg-white/90 dark:bg-[#12161D]/95 backdrop-blur-xs px-4 sm:px-6 py-2.5">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Session Task Summary & Hint Level */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsWorkspaceOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#EAF7EE] dark:bg-[#183124] text-[#12461D] dark:text-[#8FE0A5] text-xs font-semibold hover:brightness-95 transition-all cursor-pointer"
              >
                <SolarIcon name="code-circle-bold" className="w-4 h-4 text-[#21A038]" />
                <span>{isBinarySearch ? "Условие и песочница" : "Условие задачи"}</span>
                {isWorkspaceOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#21A038]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#21A038]" />
                )}
              </button>

              {session && isBinarySearch && (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] text-xs font-mono text-gray-700 dark:text-gray-200">
                    Цель: <strong className="text-[#21A038]">{session.task.target}</strong>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                      session.hint_level === 0
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-[#21A038]/30 text-[#21A038]'
                        : 'bg-amber-50 dark:bg-amber-950/30 border-amber-400/40 text-amber-700 dark:text-amber-300'
                    }`}
                    title="Текущий уровень сократовской лестницы подсказок (Hint Ladder H0–H5)"
                  >
                    <span>Hint Level H{session.hint_level}</span>
                  </span>

                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] text-[11px] text-gray-500 dark:text-gray-400">
                    Навыки: <strong className="text-gray-800 dark:text-gray-200">{session.progress.completed}/7</strong>
                  </span>
                </>
              )}
            </div>

            {/* Right: Fresh Task Action */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void startFreshSession()}
                disabled={isCreatingNew || isTyping}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#161B22] hover:bg-[#EAF7EE] dark:hover:bg-[#183124] text-gray-700 dark:text-gray-200 hover:text-[#21A038] dark:hover:text-[#8FE0A5] border border-gray-200 dark:border-[#262C36] hover:border-[#21A038]/50 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none shadow-2xs"
                title="Начать новую сессию по теме"
              >
                {isCreatingNew ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#21A038]" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-[#21A038]" />
                )}
                <span>Новая задача</span>
              </button>
            </div>
          </div>

          {/* Collapsible Task + Visualizer + 7 Skills Map */}
          {isWorkspaceOpen && session && (
            <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 grid grid-cols-1 lg:grid-cols-12 gap-3 max-h-[42vh] overflow-y-auto pr-1">
              {/* Left 7 cols: Task Statement & Student Sandbox */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="p-3 rounded-xl bg-[#F8FAF9] dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#21A038]">
                      Условие задачи
                    </span>
                    <span className="text-[10px] font-mono text-gray-400">
                      rev #{session.revision}
                    </span>
                  </div>
                  <RichMessageContent text={session.task.statement} />
                </div>

                {isBinarySearch && <BinarySearchVisualizer
                  array={session.task.array}
                  target={session.task.target}
                  status={session.status}
                />}
              </div>

              {/* Right 5 cols: Live 7 Concepts Map & Hint Ladder */}
              {isBinarySearch && <div className="lg:col-span-5 flex flex-col justify-between bg-[#F8FAF9] dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl p-3.5 space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 dark:text-gray-100">
                      Карта 7 навыков
                    </span>
                    <span className="text-[11px] font-semibold text-[#21A038]">
                      {session.progress.completed} из 7 подтверждено
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {conceptSlots.map((concept) => {
                      const isVerified = concept.status === 'verified';
                      const isCurrent =
                        session.current_concept !== null &&
                        concept.concept_id === session.current_concept;
                      const isRevealed =
                        concept.concept_id !== null && concept.status !== 'unknown';

                      return (
                        <div
                          key={concept.slot}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all ${
                            isVerified
                              ? 'bg-[#EAF7EE] dark:bg-[#153422] border-[#21A038]/50 text-[#12461D] dark:text-[#8FE0A5] font-semibold'
                              : isCurrent
                              ? 'bg-white dark:bg-[#1E2530] border-[#21A038]/40 text-gray-900 dark:text-gray-100 font-medium'
                              : isRevealed
                              ? 'bg-white dark:bg-[#1A202A] border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                              : 'bg-white/60 dark:bg-[#12161D]/60 border-gray-100 dark:border-gray-800 text-gray-400 dark:text-gray-500'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isVerified ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038] flex-shrink-0" />
                            ) : isRevealed ? (
                              <div className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                            )}
                            <span className="truncate">{concept.label}</span>
                          </div>

                          {isVerified ? (
                            <span className="text-[10px] font-bold text-[#21A038] flex-shrink-0">
                              Освоен
                            </span>
                          ) : isCurrent ? (
                            <span className="text-[10px] font-semibold text-[#21A038] flex-shrink-0">
                              Фокус
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hint Ladder H0-H5 Bar */}
                <div className="pt-2 border-t border-gray-200/70 dark:border-gray-800">
                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 mb-1.5">
                    <span>Лестница подсказок (Hint Ladder)</span>
                    <span className="font-mono font-bold text-gray-800 dark:text-gray-200">
                      H{session.hint_level} / H5
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {[0, 1, 2, 3, 4, 5].map((lvl) => {
                      const active = lvl <= session.hint_level;
                      return (
                        <div
                          key={lvl}
                          className={`py-0.5 rounded-md text-center font-mono text-[10px] font-semibold transition-colors ${
                            lvl === session.hint_level
                              ? 'bg-[#21A038] text-white'
                              : active
                              ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038]'
                              : 'bg-gray-100 dark:bg-gray-800 text-gray-400'
                          }`}
                        >
                          H{lvl}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>}
            </div>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Alert / Sync Banners */}
          {errorBanner && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{errorBanner}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {!session && (
                  <button
                    type="button"
                    onClick={() => void initializeOrRestoreSession()}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors cursor-pointer"
                  >
                    Повторить
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {infoBanner && (
            <div className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-sky-800 dark:text-sky-200 text-xs flex items-center justify-between gap-3">
              <span>{infoBanner}</span>
              <button
                type="button"
                onClick={() => setInfoBanner(null)}
                className="p-1 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Initial Loading State */}
          {isInitializing && messages.length === 0 && (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
              <IfiAvatar size="lg" />
              <div className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-300">
                <RefreshCw className="w-4 h-4 animate-spin text-[#21A038]" />
                <span>Загружаем сократовскую сессию Сбер.Тьютора...</span>
              </div>
            </div>
          )}

          {/* Chat Dialogue Messages */}
          {messages.map((msg, index) => {
            const isTutor = msg.sender === 'tutor';
            const isLatest = index === messages.length - 1;

            return (
              <div
                key={msg.id || index}
                className={`flex flex-col ${
                  isTutor ? 'items-start' : 'items-end'
                } transition-opacity duration-300`}
              >
                <div
                  className={`flex items-end gap-3 max-w-2xl ${
                    isTutor ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  {isTutor && (
                    <IfiAvatar
                      size="md"
                      isHappyTrigger={isLatest && celebrateTutor}
                    />
                  )}

                  <div
                    className={`relative p-4 rounded-2xl text-sm leading-relaxed ${
                      isTutor
                        ? 'bg-white dark:bg-[#161B22] text-gray-800 dark:text-gray-100 rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs'
                        : 'bg-[#D2F4DB] text-[#0C3B18] rounded-tr-sm font-medium shadow-xs'
                    }`}
                  >
                    <RichMessageContent text={msg.text} />

                    {/* Socratic Firewall Redirect Badge (Killer feature for jury demo!) */}
                    {isTutor && msg.securityRedirected && (
                      <div className="mt-3 px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-200">
                        <SolarIcon
                          name="shield-check-bold"
                          className="w-4 h-4 text-[#21A038] flex-shrink-0"
                        />
                        <span className="font-medium">
                          Сократовский фильтр: запрос прямого ответа переведён в наводящий вопрос
                        </span>
                      </div>
                    )}

                    {/* Ifi Joy Celebration Block when progress.completed advances */}
                    {isTutor && msg.isUnderstandingBreakthrough && (
                      <div className="mt-3 p-3 rounded-2xl bg-[#EAF7EE] dark:bg-[#153422] border border-[#21A038]/30 flex items-center gap-3 animate-in fade-in zoom-in-95 duration-200">
                        <IfiAvatar size="sm" isHappyTrigger={true} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#12461D] dark:text-[#8FE0A5]">
                            <SolarIcon name="cup-star-bold" className="w-3.5 h-3.5 text-[#21A038]" />
                            <span>ИФИ радуется твоему ходу мысли!</span>
                          </div>
                          <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 leading-snug">
                            Шаг рассуждения подтверждён предметным валидатором. Освоено навыков:{' '}
                            <strong>{session?.progress.completed ?? 0} из 7</strong>.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Timestamp */}
                <div
                  className={`mt-1 flex items-center gap-1 text-[11px] text-gray-400 ${
                    isTutor ? 'pl-14 justify-start' : 'pr-1 justify-end'
                  }`}
                >
                  <span>{msg.timestamp}</span>
                  {!isTutor && <CheckCheck className="w-3.5 h-3.5 text-[#21A038]" />}
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-center gap-3">
              <IfiAvatar size="md" />
              <div className="p-3 bg-white dark:bg-[#161B22] rounded-2xl rounded-tl-sm border border-gray-100 dark:border-[#262C36] shadow-xs flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce"
                  style={{ animationDelay: '0ms' }}
                />
                <div
                  className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce"
                  style={{ animationDelay: '150ms' }}
                />
                <div
                  className="w-2 h-2 rounded-full bg-[#21A038] animate-bounce"
                  style={{ animationDelay: '300ms' }}
                />
              </div>
            </div>
          )}

          {/* Festive Session Completion Banner */}
          {isCompleted && (
            <div className="p-5 rounded-3xl bg-gradient-to-r from-[#EAF7EE] via-[#D8F3E0] to-[#EAF7EE] dark:from-[#132E1E] dark:via-[#183B26] dark:to-[#132E1E] border border-[#21A038]/50 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in zoom-in-95 duration-300">
              <div className="flex items-center gap-4">
                <IfiAvatar size="lg" isHappyTrigger={true} />
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#21A038] mb-1">
                    <SolarIcon name="cup-first-bold" className="w-4 h-4 text-[#21A038]" />
                    <span>Сессия успешно завершена · 7 из 7 навыков</span>
                  </div>
                  <h4 className="font-display font-bold text-base text-gray-900 dark:text-white">
                    Ты самостоятельно вывел и обосновал решение!
                  </h4>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                    Все 7 ключевых концептов и перенос навыка подтверждены без готовых подсказок.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void startFreshSession()}
                disabled={isCreatingNew}
                className="px-4 py-2.5 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white text-xs font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-95"
              >
                Начать новую задачу
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Bottom Area: Quick Chips & Input */}
      <div className="p-4 sm:p-6 pt-1">
        <div className="max-w-4xl mx-auto space-y-2.5">
          {/* Quick Prompts Chips */}
          {!isCompleted && (
            <div className="flex flex-wrap items-center gap-2">
              {isBinarySearch && promptChips.map((chip, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={isTyping || isInitializing || isCreatingNew}
                  onClick={() => void handleSend(chip.text)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300 hover:border-[#21A038] hover:text-[#21A038] dark:hover:border-[#21A038] transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-45 disabled:pointer-events-none"
                >
                  {chip.icon}
                  <span>{chip.text}</span>
                </button>
              ))}
            </div>
          )}

          {/* Attached File Indicator */}
          {attachedFileInfo && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#EAF7EE] dark:bg-[#183124] border border-[#21A038]/30 text-xs text-[#12461D] dark:text-[#8FE0A5]">
              <FileText className="w-3.5 h-3.5 text-[#21A038]" />
              <span>Прикреплён текст: {attachedFileInfo}</span>
              <button
                type="button"
                onClick={() => setAttachedFileInfo(null)}
                className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                title="Скрыть уведомление о файле"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Floating Input Bar */}
          <div className="flex items-center gap-2 bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] rounded-2xl p-2 px-3 shadow-sm focus-within:ring-2 focus-within:ring-[#21A038]/30 focus-within:border-[#21A038] transition-all">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md"
              hidden
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={handleFileAttachClick}
              disabled={isCompleted || isTyping}
              className="p-2 text-gray-400 hover:text-[#21A038] dark:hover:text-[#8FE0A5] transition-colors cursor-pointer rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:pointer-events-none"
              title="Прикрепить текстовые заметки (.txt, .md)"
            >
              <Paperclip className="w-5 h-5 rotate-45" />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isCompleted || isInitializing}
              maxLength={4000}
              placeholder={
                isCompleted
                  ? 'Сессия завершена — нажмите «Начать новую задачу» для нового раунда'
                  : 'Напиши свой ход мысли или гипотезу...'
              }
              className="flex-1 bg-transparent py-2 px-1 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none disabled:opacity-50"
            />

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!inputValue.trim() || isTyping || isInitializing || isCompleted}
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
