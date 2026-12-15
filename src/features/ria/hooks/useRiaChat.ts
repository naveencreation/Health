import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth, useDailyLog, useGoals } from '@/context';
import { AIService, MetabolicAdaptiveEngine } from '@/services/ai';
import type { ChatMessage, ConversationRecord } from '@/services/ai/types/ai.types';
import { RiaCardParser } from '@/services/ai/cards/RiaCardParser';
import { AIErrorMapper } from '@/services/ai/errors/AIErrorMapper';
import { stripActionBlock } from '@/services/ai/cards/cardRegistry';
import { mealForHour, toMealType } from '@/services/domain/meals';
import { validatePlanChange } from '@/services/domain/goalsForm';
import { fireHaptic } from '@/components/motion/haptic';
import type { RiaActionCardProps } from '../cards/RiaActionCard';
import { applyCardEvent, type CardEvent } from '../services/cardTransitions';
import { mealCardItemToFoodItem, suggestionToFoodItem } from '../services/cardFoodItems';
import { conversationTitle, firstUserMessageId, hasUserMessages } from '../services/conversations';
import { buildNutritionContext } from '../services/nutritionContext';
import { sumMeals, remainingKcal } from '@/services/domain/nutritionMath';
import { dayBurnKcal } from '@/services/domain/stepMetrics';
import { resolveGoals } from '@/services/domain/goals';
import { emptyDailyLog } from '@/services/logs/logMutations';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { buildWeeklyWorkoutBuckets } from '@/features/training/services/trainingAnalytics';
import { resolveScheduledProgramDay } from '@/features/training/services/schedule';
import { toDateString } from '@/utils/dateUtils';
import { kgToDisplay } from '@/utils/units';

export type CardHandlers = Omit<RiaActionCardProps, 'card' | 'messageId' | 'testID'>;

export type SendOutcome = 'sent' | 'no_key' | 'ignored';

/** Two taps on the same card action closer than this count as one (the card has not re-rendered yet). */
const REPEAT_TAP_WINDOW_MS = 600;

/** Store an absolute time so restored conversations retain truthful metadata. */
const messageTimestamp = () => new Date().toISOString();
// Event-time ids; a module helper keeps the React Compiler purity rule from flagging handlers
const newId = (prefix: string) => `${prefix}_${Date.now()}`;

const GENERIC_ERROR_TEXT =
  'Sorry, I had trouble generating a response. Please check your Gemini connection.';

const PLAN_REJECTED_TEXT =
  "I couldn't apply that plan because some numbers are outside safe limits. Ask me for a new one.";

const getDisplayFirstName = (userName?: string, goalName?: string): string => {
  const candidate = (userName || goalName || '').trim();
  const genericNames = new Set(['user', 'friend', 'there', 'guest']);
  if (!candidate || genericNames.has(candidate.toLowerCase())) return 'there';
  return candidate.split(/\s+/)[0];
};

/**
 * The Ria chat session: messages and how they persist, the send/stream/stop protocol, saved
 * conversations and what the action cards do to the user's log when confirmed. The screen only
 * renders this state.
 */
export function useRiaChat() {
  const {
    totalConsumed,
    remainingCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    currentLog,
    addMealItem,
    removeMealItem,
    addWater,
    removeWaterEntry,
    logWeight,
    selectedDate,
    todayStr,
    dailyLogs,
  } = useDailyLog();
  const { userGoals, updateGoals } = useGoals();
  const training = useOptionalTraining();
  const todayRaw = dailyLogs?.[todayStr];
  const todayLog =
    selectedDate === todayStr || !todayStr
      ? currentLog
      : {
          ...emptyDailyLog(todayStr),
          ...todayRaw,
          meals: Array.isArray(todayRaw?.meals) ? todayRaw.meals : [],
          activities: Array.isArray(todayRaw?.activities) ? todayRaw.activities : [],
          waterMl: todayRaw?.waterMl ?? 0,
          steps: todayRaw?.steps ?? 0,
        };
  const todayTotals =
    selectedDate === todayStr || !todayStr
      ? {
          totalConsumed,
          remainingCalories,
          totalProtein,
          totalCarbs,
          totalFat,
          mealsLoggedToday: todayLog.meals.length,
        }
      : (() => {
          const totals = sumMeals(todayLog.meals);
          return {
            totalConsumed: totals.calories,
            remainingCalories: remainingKcal(
              resolveGoals(userGoals).dailyCalorieBudget,
              totals.calories,
              dayBurnKcal(todayLog)
            ),
            totalProtein: totals.protein,
            totalCarbs: totals.carbs,
            totalFat: totals.fat,
            mealsLoggedToday: todayLog.meals.length,
          };
        })();
  const { currentUser } = useAuth();
  const userId = currentUser?.id;

  const abortControllerRef = useRef<AbortController | null>(null);
  // Set synchronously, so a double tap can't start two replies before isStreaming renders
  const sendingRef = useRef(false);
  const streamingTextRef = useRef('');

  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [keyCheckError, setKeyCheckError] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // False until the saved chat has been read, so the screen never flashes the new-chat view first
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const streamFlushRef = useRef<number | null>(null);
  // The newest list, for handlers that outlive the render they were created in
  const messagesRef = useRef<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);

  const firstName = getDisplayFirstName(currentUser?.name, userGoals.name);

  const showMessages = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  // Card state is saved with the chat, so coming back to the tab can't offer "Log" again
  const commitMessages = useCallback(
    (next: ChatMessage[]) => {
      showMessages(next);
      AIService.saveChatHistory(next, userId);
    },
    [showMessages, userId]
  );

  const loadHistory = useCallback(async () => {
    // A failed read must not leave the screen blank
    const saved = await AIService.loadChatHistory(userId).catch(() => null);
    showMessages(saved && saved.length > 0 ? saved : []);
    setHistoryLoaded(true);
  }, [showMessages, userId]);

  const loadConversations = useCallback(async () => {
    setConversations(await AIService.loadAllConversations(userId));
  }, [userId]);

  const refreshKeyStatus = useCallback(async () => {
    try {
      setKeyCheckError(false);
      setHasApiKey(await AIService.isKeyConfigured());
    } catch {
      setKeyCheckError(true);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadConversations();
  }, [loadHistory, loadConversations]);

  // Preserve the visible prose whenever a reply is interrupted, including when the tab unmounts.
  const interruptStream = useCallback(
    (reason: 'stopped' | 'interrupted', updateScreen = true) => {
      const controller = abortControllerRef.current;
      if (!controller) return;
      abortControllerRef.current = null;
      controller.abort();
      const partialText = stripActionBlock(streamingTextRef.current);
      streamingTextRef.current = '';
      if (partialText) {
        const next: ChatMessage[] = [
          ...messagesRef.current,
          {
            id: newId('ria'),
            sender: 'ria',
            text: `${partialText} [${reason}]`,
            timestamp: messageTimestamp(),
          },
        ];
        messagesRef.current = next;
        if (updateScreen) setMessages(next);
        AIService.saveChatHistory(next, userId);
      }
      if (updateScreen) {
        setIsStreaming(false);
        setStreamingText('');
      }
    },
    [userId]
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState.match(/inactive|background/)) interruptStream('interrupted');
    });
    return () => {
      subscription.remove();
      interruptStream('interrupted', false);
    };
  }, [interruptStream]);

  const stopGenerating = () => interruptStream('stopped');
  const cancelStream = () => interruptStream('interrupted');

  const streamReply = async (text: string, history: ChatMessage[]) => {
    setIsStreaming(true);
    setStreamingText('');
    streamingTextRef.current = '';
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const metabolicInsight = MetabolicAdaptiveEngine.analyzeMetabolism(
      Object.values(dailyLogs || {}),
      userGoals
    );
    const trainingSummary = training
      ? (() => {
          const activeSessions = training.sessions.filter(s => !s.deleted);
          const sortedSessions = [...activeSessions].sort(
            (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
          );
          const unit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
          const recentPrs: string[] = [];
          for (const sess of sortedSessions) {
            if (recentPrs.length >= 3) break;
            if (Array.isArray(sess.prRecords) && sess.prRecords.length > 0) {
              for (const pr of sess.prRecords) {
                if (recentPrs.length >= 3) break;
                const desc =
                  pr.kind === 'bw_reps'
                    ? `${pr.exerciseName} BW×${pr.reps}`
                    : `${pr.exerciseName} ${kgToDisplay(pr.weightKg, unit)}${unit}×${pr.reps}`;
                recentPrs.push(desc);
              }
            } else if ((sess.prCount || 0) > 0) {
              recentPrs.push(`${sess.name} (${sess.prCount} PR)`);
            }
          }

          const todaysPlanLabel = resolveScheduledProgramDay(
            training.programs ?? [],
            training.activeProgram,
            todayStr || toDateString(),
            training.routines
          )?.label;

          return {
            weeklyWorkouts: buildWeeklyWorkoutBuckets(activeSessions, 1)[0]?.workouts ?? 0,
            weeklyGoal: training.settings.weeklyWorkoutGoal,
            recentSessionNames: sortedSessions.slice(0, 3).map(s => s.name),
            addWorkoutKcalToBudget: training.settings.addWorkoutKcalToBudget,
            recentPrs: recentPrs.length > 0 ? recentPrs : undefined,
            todaysPlanLabel,
          };
        })()
      : undefined;
    const context = buildNutritionContext({
      firstName,
      goals: userGoals,
      currentLog: todayLog,
      totals: {
        consumedCalories: todayTotals.totalConsumed,
        remainingCalories: todayTotals.remainingCalories,
        protein: todayTotals.totalProtein,
        carbs: todayTotals.totalCarbs,
        fat: todayTotals.totalFat,
      },
      metabolicInsight,
      trainingSummary,
    });

    try {
      const fullResponse = await AIService.streamChat(
        text,
        history,
        context,
        // Following the reply is handled by the screen's onContentSizeChange, which respects scroll-up
        chunk => {
          if (controller.signal.aborted) return;
          streamingTextRef.current = chunk;
          // One commit per frame: a burst of chunks re-renders the chat once, not once per chunk
          if (streamFlushRef.current === null) {
            streamFlushRef.current = requestAnimationFrame(() => {
              streamFlushRef.current = null;
              setStreamingText(streamingTextRef.current);
            });
          }
        },
        controller.signal,
        userId
      );

      if (controller.signal.aborted) return;
      const parsed = RiaCardParser.parseMessage(fullResponse, todayLog, userGoals);
      commitMessages([
        ...messagesRef.current,
        {
          id: newId('ria'),
          sender: 'ria',
          text: parsed.card ? parsed.cleanText : parsed.cleanText || fullResponse,
          card: parsed.card,
          timestamp: messageTimestamp(),
        },
      ]);
    } catch (err) {
      // A stop is handled in stopGenerating
      if (controller.signal.aborted || (err as { type?: string })?.type === 'STREAM_CANCELLED') {
        return;
      }
      // Always the mapped, user-facing text; the raw provider message never reaches the chat
      const failure = AIErrorMapper.fromRawError(err);
      showMessages([
        ...messagesRef.current,
        {
          id: newId('ria_err'),
          sender: 'ria',
          text: failure.userMessage || GENERIC_ERROR_TEXT,
          timestamp: messageTimestamp(),
          isError: true,
          errorCode: failure.type,
        },
      ]);
    } finally {
      if (abortControllerRef.current === controller) {
        if (streamFlushRef.current !== null) {
          cancelAnimationFrame(streamFlushRef.current);
          streamFlushRef.current = null;
        }
        abortControllerRef.current = null;
        streamingTextRef.current = '';
        setIsStreaming(false);
        setStreamingText('');
      }
    }
  };

  /**
   * Sends one user message and streams the reply. `onAccepted` runs once the message is taken
   * (the screen clears its input there); `onSettled` runs when the reply is done or failed.
   * With no Gemini key the message is dropped and the outcome is 'no_key'.
   */
  const sendMessage = async (
    rawText: string,
    { onAccepted, onSettled }: { onAccepted?: () => void; onSettled?: () => void } = {}
  ): Promise<SendOutcome> => {
    const text = rawText.trim();
    if (!text || isStreaming || sendingRef.current) return 'ignored';
    sendingRef.current = true;
    try {
      const history = messagesRef.current;
      const nextMessages: ChatMessage[] = [
        ...history,
        { id: newId('user'), sender: 'user', text, timestamp: messageTimestamp() },
      ];
      showMessages(nextMessages);
      onAccepted?.();

      const keyAvailable = await AIService.isKeyConfigured();
      setHasApiKey(keyAvailable);
      if (!keyAvailable) {
        // The connect screen takes over; the caller puts the text back so it isn't lost
        showMessages(history);
        return 'no_key';
      }

      AIService.saveChatHistory(nextMessages, userId);
      try {
        await streamReply(text, history);
      } finally {
        onSettled?.();
      }
      return 'sent';
    } finally {
      sendingRef.current = false;
    }
  };

  /** Re-asks the last question after a failed reply: drops the error bubble and that question. */
  const retryLastReply = async (): Promise<SendOutcome> => {
    const current = messagesRef.current;
    if (isStreaming || sendingRef.current || !current[current.length - 1]?.isError) {
      return 'ignored';
    }
    let userIndex = -1;
    for (let i = current.length - 1; i >= 0; i--) {
      if (current[i].sender === 'user') {
        userIndex = i;
        break;
      }
    }
    if (userIndex < 0) return 'ignored';
    const text = current[userIndex].text;
    showMessages(current.slice(0, userIndex));
    const outcome = await sendMessage(text);
    // Nothing was sent (no key, or busy): keep the question and the error as they were
    if (outcome !== 'sent') showMessages(current);
    return outcome;
  };

  // Saves the open chat to history. A chat reopened from history keeps its record,
  // so it isn't stored twice.
  const saveCurrentConversation = async () => {
    const current = messagesRef.current;
    const now = messageTimestamp();
    const currentId = firstUserMessageId(current);
    const existing = currentId
      ? conversations.find(c => firstUserMessageId(c.messages) === currentId)
      : undefined;
    await AIService.saveConversation(
      {
        id: existing?.id ?? newId('conversation'),
        title: existing?.title ?? conversationTitle(current),
        createdAt: existing?.createdAt ?? (current[0]?.timestamp || now),
        updatedAt: current[current.length - 1]?.timestamp || now,
        messages: current,
      },
      userId
    );
    await loadConversations();
  };

  /** Saves the open chat, clears it and starts empty. `onCleared` runs before the empty chat loads. */
  const startNewConversation = async (onCleared?: () => void) => {
    cancelStream();
    await saveCurrentConversation();
    await AIService.clearChatHistory(userId);
    onCleared?.();
    await loadHistory();
  };

  /** Switches to a saved chat. Returns false when that chat is already the open one. */
  const openConversation = async (conversation: ConversationRecord): Promise<boolean> => {
    // Already open: keep the live messages (they may be newer than the saved copy)
    const currentId = firstUserMessageId(messagesRef.current);
    if (currentId && currentId === firstUserMessageId(conversation.messages)) return false;
    cancelStream();
    if (hasUserMessages(messagesRef.current)) {
      await saveCurrentConversation();
    }

    // The memory summary belongs to the chat being left; keeping it would mix chats in the prompt
    await AIService.clearChatHistory(userId);
    await AIService.saveChatHistory(conversation.messages, userId);
    showMessages(conversation.messages);
    return true;
  };

  const archiveConversation = async (conversationId: string) => {
    await AIService.archiveConversation(conversationId, userId);
    await loadConversations();
  };

  const restoreConversation = async (conversationId: string) => {
    await AIService.restoreConversation(conversationId, userId);
    await loadConversations();
  };

  const deleteConversation = async (conversationId: string) => {
    await AIService.deleteConversation(conversationId, userId);
    await loadConversations();
  };

  const updateCard = (messageId: string, event: CardEvent) => {
    commitMessages(
      messagesRef.current.map(m =>
        m.id === messageId && m.card ? { ...m, card: applyCardEvent(m.card, event) } : m
      )
    );
  };

  const cardActions: CardHandlers = {
    onConfirmMeal: (messageId, data) => {
      const entryIds: string[] = [];
      const slot = toMealType(data.slot);
      for (const item of data.items) {
        // item.kcal and macros are totals for item.qty, so log one serving of that total (TD-H1)
        const logged = addMealItem(slot, mealCardItemToFoodItem(item), 1, undefined, todayStr);
        if (logged?.id) entryIds.push(logged.id);
      }
      updateCard(messageId, { type: 'mealLogged', entryIds, entryDate: todayStr, at: Date.now() });
      fireHaptic('success');
    },
    onUndoMeal: (messageId, data) => {
      for (const id of data.entryIds ?? []) removeMealItem(id, data.entryDate || todayStr);
      updateCard(messageId, { type: 'mealUndone' });
    },
    onDismissMeal: messageId => updateCard(messageId, { type: 'dismissed' }),
    onConfirmWater: (messageId, amountMl) => {
      const entryId = `water_ria_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      addWater(amountMl, 'water', todayStr, entryId);
      updateCard(messageId, { type: 'waterLogged', at: Date.now(), entryId, entryDate: todayStr });
      fireHaptic('success');
    },
    onUndoWater: (messageId, data) => {
      if (!data.entryId || !data.entryDate) return;
      removeWaterEntry(data.entryId, data.entryDate);
      updateCard(messageId, { type: 'waterUndone' });
    },
    onConfirmWeight: (messageId, data) => {
      // logWeight moves currentWeightKg only when this is the newest weigh-in
      logWeight(data.weightKg, todayStr);
      updateCard(messageId, { type: 'weightLogged', at: Date.now() });
      fireHaptic('success');
    },
    onDismissWeight: messageId => updateCard(messageId, { type: 'dismissed' }),
    onLogSuggestionOption: (messageId, option) => {
      // Same rule the card uses to name the meal
      addMealItem(
        mealForHour(new Date().getHours()),
        suggestionToFoodItem(option),
        1,
        undefined,
        todayStr
      );
      updateCard(messageId, { type: 'optionLogged', name: option.name });
      fireHaptic('success');
    },
    onApplyPlanChange: (messageId, data) => {
      const checked = validatePlanChange(data, { gender: userGoals.gender, age: userGoals.age });
      if (!checked.ok) {
        // The card stays proposed; the user sees why in the chat
        showMessages([
          ...messagesRef.current,
          {
            id: newId('ria_err'),
            sender: 'ria',
            text: PLAN_REJECTED_TEXT,
            timestamp: messageTimestamp(),
            isError: true,
          },
        ]);
        return;
      }
      updateGoals(checked.goals);
      updateCard(messageId, { type: 'planApplied' });
      fireHaptic('success');
    },
    onDismissPlanChange: messageId => updateCard(messageId, { type: 'dismissed' }),
  };

  // Memoized rows keep the handlers below across renders, so they forward to the newest closures
  const latestActionsRef = useRef<CardHandlers>({});
  useLayoutEffect(() => {
    latestActionsRef.current = cardActions;
  });
  const lastTapRef = useRef({ key: '', at: 0 });
  const cardHandlers = useMemo<CardHandlers>(() => {
    const latest = latestActionsRef;
    // A double tap lands before the card re-renders as logged, which would log twice
    // shortcut: drops a repeat of the same action within the window; move to per-card pending state if it misfires
    const once = (key: string, run: () => void) => {
      const now = Date.now();
      if (lastTapRef.current.key === key && now - lastTapRef.current.at < REPEAT_TAP_WINDOW_MS) {
        return;
      }
      lastTapRef.current = { key, at: now };
      run();
    };
    return {
      onConfirmMeal: (id, data) =>
        once(`meal:${id}`, () => latest.current.onConfirmMeal?.(id, data)),
      onUndoMeal: (id, data) => once(`undo:${id}`, () => latest.current.onUndoMeal?.(id, data)),
      onDismissMeal: (id, data) => latest.current.onDismissMeal?.(id, data),
      onConfirmWater: (id, ml, data) =>
        once(`water:${id}`, () => latest.current.onConfirmWater?.(id, ml, data)),
      onUndoWater: (id, data) => once(`undo:${id}`, () => latest.current.onUndoWater?.(id, data)),
      onConfirmWeight: (id, data) =>
        once(`weight:${id}`, () => latest.current.onConfirmWeight?.(id, data)),
      onDismissWeight: (id, data) => latest.current.onDismissWeight?.(id, data),
      onLogSuggestionOption: (id, opt) =>
        once(`opt:${id}:${opt.name}`, () => latest.current.onLogSuggestionOption?.(id, opt)),
      onApplyPlanChange: (id, data) =>
        once(`plan:${id}`, () => latest.current.onApplyPlanChange?.(id, data)),
      onDismissPlanChange: (id, data) => latest.current.onDismissPlanChange?.(id, data),
    };
  }, []);

  return {
    firstName,
    todayTotals,
    hasApiKey,
    keyCheckError,
    refreshKeyStatus,
    messages,
    historyLoaded,
    isStreaming,
    streamingText,
    sendMessage,
    retryLastReply,
    stopGenerating,
    conversations,
    startNewConversation,
    openConversation,
    archiveConversation,
    restoreConversation,
    deleteConversation,
    cardHandlers,
  };
}
