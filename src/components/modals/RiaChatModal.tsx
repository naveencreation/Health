import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Keyboard,
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import {
  KeyboardAvoidingView as ControlledKeyboardAvoidingView,
  useReanimatedKeyboardAnimation,
} from 'react-native-keyboard-controller';
import { Enter, Exit, MotionDurations } from '@/theme/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useGoals, useDailyLog } from '@/context';
import { useOptionalOverlay, useBackHandler } from '@/navigation/OverlayContext';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import type { ChatMessage, ConversationRecord } from '@/services/ai/types/ai.types';
import { stripActionBlock } from '@/services/ai/cards/cardRegistry';
import { MarkdownText } from '../common/MarkdownText';
import { RiaActionCard } from '@/features/ria/cards/RiaActionCard';
import { useRiaChat, CardHandlers } from '@/features/ria/hooks/useRiaChat';
import { FALLBACK_ACTIONS, getContextualActions } from '@/features/ria/services/contextualActions';
import { recoveryForError } from '@/features/ria/services/errorRecovery';
import { hasUserMessages as chatHasUserMessages } from '@/features/ria/services/conversations';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { NumberRoll, PressableScale, SegmentThumb, fireHaptic } from '@/components/motion';
import { BouncingDotsLoader } from '@/components/common/BouncingDotsLoader';

// Rendered as the Ria tab (App mounts it only while that tab is active)

// Icon badge colours for the "Try asking" cards, in FALLBACK_ACTIONS order
const STARTER_TINTS = [
  { bg: Colors.primaryLight, fg: Colors.primaryDeep },
  { bg: Colors.carbsLight, fg: Colors.carbsDark },
  { bg: Colors.waterTrack, fg: Colors.water },
  { bg: Colors.surfaceContainer, fg: Colors.textSlate600 },
];

const RIA_FEATURES: {
  title: string;
  body: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    title: 'Log by chatting',
    body: '“Two rotis and dal” becomes a meal entry you confirm.',
    icon: 'chatbubble-ellipses-outline',
  },
  {
    title: 'Ask before you eat',
    body: '“Can I fit biryani today?” gets an answer from your numbers.',
    icon: 'pie-chart-outline',
  },
  {
    title: 'Plans that fit',
    body: 'Meal ideas sized to the calories and protein you have left.',
    icon: 'restaurant-outline',
  },
];

const RIA_AVATAR = require('../../../assets/ria_avatar.webp');

const formatMessageTime = (timestamp: string): string => {
  const createdAt = new Date(timestamp);

  // Messages saved by earlier versions only contain the literal "Just now".
  // Do not pretend that a restored message was just sent.
  if (Number.isNaN(createdAt.getTime())) return 'Earlier today';

  const elapsedMinutes = Math.floor((Date.now() - createdAt.getTime()) / 60_000);
  if (elapsedMinutes < 1) return 'Now';
  if (elapsedMinutes < 60) return `${elapsedMinutes}m ago`;

  if (createdAt.toDateString() === new Date().toDateString()) {
    return createdAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  // The date divider above the messages carries the day; each bubble shows only the time
  return createdAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const formatConversationDate = (timestamp: string): string => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Earlier';

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
};

// Memoized so a streamed token re-renders only the live bubble, not every past message.
// `minute` refreshes the relative timestamps.
const MessageRow = React.memo(function MessageRow({
  msg,
  handlers,
  isLast,
  onRetry,
  onAddKey,
}: {
  msg: ChatMessage;
  handlers: CardHandlers;
  minute: number;
  /** Recovery (retry / add key) only applies to the newest message. */
  isLast: boolean;
  onRetry: () => void;
  onAddKey: () => void;
}) {
  const isRia = msg.sender === 'ria';
  const recovery = msg.isError && isLast ? recoveryForError(msg.errorCode) : null;
  if (isRia || msg.isError) {
    return (
      <View style={styles.riaRow}>
        <Image source={RIA_AVATAR} style={styles.riaAvatar} contentFit="contain" />
        <View style={styles.riaColumn}>
          {msg.isError ? (
            <View style={[styles.riaBubble, styles.errorBubble]}>
              <View style={styles.errorHeader}>
                <Ionicons name="alert-circle" size={16} color={Colors.errorDark} />
                <Text style={styles.errorLabel}>Nomzo couldn&apos;t answer</Text>
              </View>
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.messageText, styles.messageTextRia]}
              >
                {msg.text}
              </Text>
              {recovery ? (
                <>
                  {recovery.hint ? <Text style={styles.errorHint}>{recovery.hint}</Text> : null}
                  <Pressable
                    style={({ pressed }) => [
                      styles.errorActionBtn,
                      pressed ? styles.primaryBtnPressed : null,
                    ]}
                    onPress={recovery.kind === 'addKey' ? onAddKey : onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={recovery.label}
                  >
                    <Text style={styles.errorActionText}>{recovery.label}</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          ) : msg.text || msg.card ? (
            // Text and action card share one bubble; a hairline separates them
            <View style={[styles.riaBubble, msg.card ? styles.riaBubbleWithCard : null]}>
              {msg.text ? (
                <MarkdownText
                  content={msg.text}
                  isUser={false}
                  baseStyle={[styles.messageText, styles.messageTextRia]}
                />
              ) : null}
              {msg.card ? (
                <View style={[styles.cardWrapper, msg.text ? styles.cardWrapperDivided : null]}>
                  <RiaActionCard card={msg.card} messageId={msg.id} embedded {...handlers} />
                </View>
              ) : null}
            </View>
          ) : null}
          <Text style={[styles.timestamp, styles.timestampRia]}>
            {formatMessageTime(msg.timestamp)}
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.userBubble}>
      <Text style={[styles.messageText, styles.messageTextUser]}>{msg.text}</Text>
      <Text style={[styles.timestamp, styles.timestampUser]}>
        {formatMessageTime(msg.timestamp)}
      </Text>
    </View>
  );
});

const currentMinute = () => Math.floor(Date.now() / 60_000);

const ChatKeyboardAvoidingView =
  Platform.OS === 'android' ? ControlledKeyboardAvoidingView : NativeKeyboardAvoidingView;

const RiaChatModalComponent: React.FC<{
  onComposerFocusChange?: (focused: boolean) => void;
  /** True while a history or confirm sheet is open, so the app can dim the tab bar too */
  onSheetOpenChange?: (open: boolean) => void;
}> = ({ onComposerFocusChange, onSheetOpenChange }) => {
  const reducedMotion = useMotionPreference();
  const { height: windowHeight, fontScale = 1 } = useWindowDimensions();
  const compactWelcome = windowHeight < 800;
  const selectedTotals = useDailyLog();
  const { userGoals } = useGoals();
  const chat = useRiaChat();
  const { remainingCalories, totalProtein } = chat.todayTotals ?? selectedTotals;
  const {
    messages,
    isStreaming,
    streamingText,
    hasApiKey,
    keyCheckError,
    historyLoaded,
    conversations,
    cardHandlers,
    firstName,
    refreshKeyStatus,
  } = chat;

  const scrollViewRef = useRef<ScrollView>(null);
  // Follow new content only while the user is at the bottom, so reading back isn't yanked down
  const atBottomRef = useRef(true);
  const conversationGeneration = useRef(0);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const followFrame = useRef<number | null>(null);
  const clearScrollTimer = useCallback(() => {
    if (scrollTimer.current !== null) clearTimeout(scrollTimer.current);
    scrollTimer.current = null;
  }, []);
  const scheduleFollow = useCallback(
    (delay: number, animated = true) => {
      clearScrollTimer();
      scrollTimer.current = setTimeout(() => {
        scrollTimer.current = null;
        if (atBottomRef.current)
          scrollViewRef.current?.scrollToEnd({ animated: animated && !reducedMotion });
      }, delay);
    },
    [clearScrollTimer, reducedMotion]
  );

  const [inputQuery, setInputQuery] = useState('');
  const [showScrollToLatest, setShowScrollToLatest] = useState(false);
  // Mirrors the state so scroll events touch React only when the button must toggle
  const showScrollToLatestRef = useRef(false);
  const updateScrollToLatest = useCallback((next: boolean) => {
    if (showScrollToLatestRef.current === next) return;
    showScrollToLatestRef.current = next;
    setShowScrollToLatest(next);
  }, []);
  // The first follow after the chat appears is a jump; only later follows animate
  const didInitialScroll = useRef(false);
  // Keyboard motion arrives as UI-thread shared values: the composer and the history card move
  // with the keyboard instead of re-rendering this screen once it has settled
  const { height: keyboardOffset, progress: keyboardProgress } = useReanimatedKeyboardAnimation();
  const inputBarStyle = useAnimatedStyle(() => ({
    paddingBottom: 12 - 4 * keyboardProgress.value,
  }));
  const historyCardStyle = useAnimatedStyle(() => ({
    // The overlay centres the card; half the lift keeps it centred in the space above the keyboard
    transform: [{ translateY: keyboardOffset.value / 2 - 6 * keyboardProgress.value }],
  }));
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [showNewConversationConfirm, setShowNewConversationConfirm] = useState(false);
  const [showConversationHistory, setShowConversationHistory] = useState(false);
  const [conversationActionTarget, setConversationActionTarget] =
    useState<ConversationRecord | null>(null);
  const [showDeleteConversationConfirm, setShowDeleteConversationConfirm] = useState(false);
  const [historyTab, setHistoryTab] = useState<'recent' | 'archived'>('recent');
  const [historySearch, setHistorySearch] = useState('');

  const contextualActions = useMemo(
    () =>
      getContextualActions(messages, {
        remainingCalories,
        totalProtein,
        targetProtein: userGoals.targetProtein,
        currentHour: new Date().getHours(),
      }),
    [messages, remainingCalories, totalProtein, userGoals.targetProtein]
  );
  const visibleConversations = useMemo(() => {
    const search = historySearch.trim().toLowerCase();
    return conversations.filter(conversation => {
      if (historyTab === 'archived' ? !conversation.archived : conversation.archived) return false;
      if (!search) return true;
      return (
        conversation.title.toLowerCase().includes(search) ||
        conversation.messages.some(message => message.text.toLowerCase().includes(search))
      );
    });
  }, [conversations, historySearch, historyTab]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';

    const showSub = Keyboard.addListener(showEvent, () => {
      scheduleFollow(Platform.OS === 'ios' ? 50 : 100);
    });

    return () => {
      showSub.remove();
      clearScrollTimer();
      if (followFrame.current !== null) cancelAnimationFrame(followFrame.current);
    };
  }, [scheduleFollow, clearScrollTimer]);

  // Re-check the key whenever no overlay is open, e.g. after the Gemini setup sheet closes
  const overlay = useOptionalOverlay();
  const activeOverlay = overlay?.activeModal ?? null;
  const onOpenBYOKSetup = useCallback(() => overlay?.openModal({ type: 'byokSetup' }), [overlay]);
  const onOpenKeyInstructions = useCallback(
    () => overlay?.openModal({ type: 'byokSetup', initialView: 'instructions' }),
    [overlay]
  );
  useEffect(() => {
    if (activeOverlay === null) refreshKeyStatus();
  }, [activeOverlay, refreshKeyStatus]);

  // Android back closes Ria's own sheets first; otherwise App's handler switches to Today
  const hasOpenSheet =
    showConversationHistory || showNewConversationConfirm || conversationActionTarget !== null;
  useEffect(() => {
    onSheetOpenChange?.(hasOpenSheet);
    return () => onSheetOpenChange?.(false);
  }, [hasOpenSheet, onSheetOpenChange]);
  useBackHandler(hasOpenSheet, () => {
    if (conversationActionTarget) {
      setShowDeleteConversationConfirm(false);
      setConversationActionTarget(null);
    } else if (showConversationHistory) {
      setShowConversationHistory(false);
    } else {
      setShowNewConversationConfirm(false);
    }
    return true;
  });

  const scrollToBottom = () => {
    atBottomRef.current = true;
    updateScrollToLatest(false);
    scheduleFollow(50);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputQuery).trim();
    const generation = conversationGeneration.current;
    const outcome = await chat.sendMessage(text, {
      onAccepted: () => {
        if (generation !== conversationGeneration.current) return;
        setInputQuery('');
        scrollToBottom();
      },
      onSettled: () => {
        if (generation === conversationGeneration.current && atBottomRef.current)
          scheduleFollow(50);
      },
    });
    // The connect screen takes over; put the text back so it isn't lost
    if (outcome === 'no_key' && generation === conversationGeneration.current) setInputQuery(text);
  };

  const handleNewConversation = () => {
    if (!chatHasUserMessages(messages)) {
      setInputQuery('');
      clearScrollTimer();
      scrollViewRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
      return;
    }

    setShowNewConversationConfirm(true);
  };

  const confirmNewConversation = async () => {
    conversationGeneration.current += 1;
    clearScrollTimer();
    await chat.startNewConversation(() => setShowNewConversationConfirm(false));
    setInputQuery('');
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  };

  const openConversation = async (conversation: ConversationRecord) => {
    conversationGeneration.current += 1;
    clearScrollTimer();
    const switched = await chat.openConversation(conversation);
    setShowConversationHistory(false);
    if (!switched) return;
    setInputQuery('');
    atBottomRef.current = true;
    scheduleFollow(60, false);
  };

  const closeConversationActions = () => {
    setShowDeleteConversationConfirm(false);
    setConversationActionTarget(null);
  };

  const archiveConversation = async () => {
    if (!conversationActionTarget) return;
    await chat.archiveConversation(conversationActionTarget.id);
    closeConversationActions();
  };

  const restoreConversation = async () => {
    if (!conversationActionTarget) return;
    await chat.restoreConversation(conversationActionTarget.id);
    closeConversationActions();
  };

  const deleteConversation = async () => {
    if (!conversationActionTarget) return;
    fireHaptic('medium');
    await chat.deleteConversation(conversationActionTarget.id);
    closeConversationActions();
  };

  const requestDeleteConversation = () => {
    setShowDeleteConversationConfirm(true);
  };

  const minute = currentMinute();

  const visibleStreamingText = stripActionBlock(streamingText);
  // Stable identity so the memoised message rows are not re-rendered by every streamed chunk
  const retryRef = useRef(chat.retryLastReply);
  useLayoutEffect(() => {
    retryRef.current = chat.retryLastReply;
  });
  const handleRetry = useCallback(() => {
    retryRef.current();
  }, []);
  const canSend = inputQuery.trim().length > 0 && !isStreaming;
  const hasUserMessages = chatHasUserMessages(messages);
  const isNewChat = !hasUserMessages && !isStreaming;
  // Chats saved before the Ria tab start with a canned welcome bubble; the new-chat view replaces it
  const timeline = messages.filter(message => message.id !== 'welcome_msg');
  const recentConversations = conversations.filter(c => !c.archived).slice(0, 2);
  const proteinTarget = userGoals.targetProtein || BIOMETRIC_DEFAULTS.targetProtein;
  const isOver = remainingCalories < 0;
  const caloriesLeft = Math.round(Math.abs(remainingCalories)).toLocaleString();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Key check still running: render nothing rather than flash the chat before the connect screen
  if (hasApiKey === null)
    return (
      <View style={[styles.screen, styles.connectContent]}>
        {keyCheckError ? (
          <>
            <Image source={RIA_AVATAR} style={styles.connectAvatar} contentFit="contain" />
            <Text accessibilityLiveRegion="polite" style={styles.connectBody}>
              Nomzo couldn&apos;t check your Gemini connection. Check your internet, then try again.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={refreshKeyStatus}
              style={[styles.primaryBtn, styles.setupPrimaryBtn]}
              accessibilityLabel="Try again"
            >
              <Text style={styles.primaryBtnText}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <Text
            accessibilityRole="progressbar"
            accessibilityLabel="Checking Nomzo connection"
            style={styles.connectBody}
          >
            Checking connection…
          </Text>
        )}
      </View>
    );

  // No Gemini key yet: explain Ria and offer setup instead of a chat that can't answer
  if (hasApiKey === false) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.connectContent,
          compactWelcome && styles.connectContentCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.welcomeHero}>
          <View
            style={[styles.welcomeAvatarWrap, compactWelcome && styles.welcomeAvatarWrapCompact]}
          >
            <Image
              source={RIA_AVATAR}
              style={[styles.welcomeAvatar, compactWelcome && styles.welcomeAvatarCompact]}
              contentFit="contain"
            />
          </View>
          <Text style={styles.connectTitle} accessibilityRole="header">
            Meet Nomzo
          </Text>
          <Text style={[styles.connectBody, styles.welcomeBody]}>
            A little help with food, guided by your goals and your day.
          </Text>
        </View>

        <View style={[styles.featureList, compactWelcome && styles.featureListCompact]}>
          {RIA_FEATURES.map(feature => (
            <View key={feature.title} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name={feature.icon} size={18} color={Colors.textPrimary} />
              </View>
              <View style={styles.featureCopy}>
                <Text style={styles.featureTitle}>{feature.title}</Text>
                <Text style={styles.featureBody}>{feature.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={[styles.connectSpacer, compactWelcome && styles.connectSpacerCompact]} />
        <View style={[styles.connectCard, compactWelcome && styles.connectCardCompact]}>
          <View style={styles.connectCardHeading}>
            <View style={styles.connectSparkle}>
              <Ionicons name="sparkles-outline" size={19} color={Colors.primaryDark} />
            </View>
            <View style={styles.connectCardCopy}>
              <Text style={styles.connectCardTitle}>Set up your AI connection</Text>
              <Text style={styles.connectCardBody}>
                A key is a private code from Google that connects Nomzo to Gemini. Create or paste
                one in the next step.
              </Text>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              styles.setupPrimaryBtn,
              pressed ? styles.primaryBtnPressed : null,
            ]}
            onPress={onOpenBYOKSetup}
            accessibilityRole="button"
            accessibilityLabel="Set up Gemini"
            accessibilityHint="Opens a screen to create or paste your Gemini API key"
          >
            <Text style={styles.primaryBtnText}>Set up Gemini</Text>
          </Pressable>
          <View style={styles.keyNote}>
            <Ionicons name="lock-closed-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.keyNoteText}>
              {Platform.OS === 'web'
                ? 'Your key stays in this browser and connects to Google.'
                : 'Your key is stored securely on this device and connects to Google.'}
            </Text>
          </View>
          <Pressable
            onPress={onOpenKeyInstructions}
            accessibilityRole="button"
            accessibilityLabel="Learn how to get a Gemini API key"
            accessibilityHint="Opens step-by-step instructions"
            style={styles.keyHelp}
          >
            <Text style={styles.keyHelpText}>How to get a key</Text>
            <Ionicons name="arrow-forward" size={15} color={Colors.primaryDeep} />
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // Saved chat still loading: an empty shell, so the new-chat view never flashes before the timeline
  if (!historyLoaded) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <ChatKeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        {...(Platform.OS === 'android' ? { automaticOffset: true } : {})}
      >
        <View style={styles.header}>
          <Image source={RIA_AVATAR} style={styles.headerAvatar} contentFit="contain" />
          <View style={styles.headerTextGroup}>
            <Text style={styles.headerName} accessibilityRole="header">
              Nomzo
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              Your food and training coach
            </Text>
          </View>
          <Pressable
            onPress={() => setShowConversationHistory(true)}
            style={({ pressed }) => [
              styles.headerActionBtn,
              pressed ? styles.pressedCloseBtn : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Chat history"
          >
            <Ionicons name="chatbubbles-outline" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={handleNewConversation}
            style={({ pressed }) => [
              styles.headerActionBtn,
              pressed ? styles.pressedCloseBtn : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="New chat"
          >
            <Ionicons name="create-outline" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {hasUserMessages ? (
          <View
            style={styles.todayStrip}
            accessible
            accessibilityLabel={`Today: ${caloriesLeft} kcal ${isOver ? 'over' : 'left'}, protein ${Math.round(totalProtein)} of ${proteinTarget} grams`}
          >
            <Ionicons name="today-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.todayStripLabel}>Today</Text>
            <View style={styles.todayStripItem}>
              <NumberRoll
                value={Math.round(Math.abs(remainingCalories))}
                format={n => n.toLocaleString()}
                style={[styles.todayStripText, styles.todayStripValue]}
              />
              <Text style={styles.todayStripText}> kcal {isOver ? 'over' : 'left'}</Text>
            </View>
            <View style={styles.todayStripDivider} />
            <View style={styles.todayStripItem}>
              <Text style={styles.todayStripText}>Protein </Text>
              <NumberRoll
                value={Math.round(totalProtein)}
                style={[styles.todayStripText, styles.todayStripValue]}
              />
              <Text style={styles.todayStripText}>/{proteinTarget} g</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.timelineShell}>
          <ScrollView
            ref={scrollViewRef}
            testID="nomzo-timeline"
            style={styles.flex}
            contentContainerStyle={isNewChat ? styles.newChatContent : styles.chatContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            scrollEventThrottle={16}
            onScroll={event => {
              const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
              const distanceFromLatest =
                contentSize.height - (contentOffset.y + layoutMeasurement.height);
              atBottomRef.current = distanceFromLatest <= 120;
              updateScrollToLatest(!isNewChat && !atBottomRef.current);
            }}
            onContentSizeChange={() => {
              if (!isNewChat && atBottomRef.current) {
                if (followFrame.current === null) {
                  followFrame.current = requestAnimationFrame(() => {
                    followFrame.current = null;
                    if (atBottomRef.current)
                      scrollViewRef.current?.scrollToEnd({
                        animated: !isStreaming && !reducedMotion && didInitialScroll.current,
                      });
                    didInitialScroll.current = true;
                  });
                }
              }
            }}
          >
            {isNewChat ? (
              <>
                <View style={styles.greetingBlock}>
                  <Text style={styles.greetingTitle} maxFontSizeMultiplier={1.3}>
                    {greeting}, {firstName}
                  </Text>
                  <Text style={styles.greetingBody}>
                    {isOver ? 'You’re ' : 'You have '}
                    <Text style={styles.greetingStrong}>{caloriesLeft} kcal</Text>
                    {isOver ? ' over today.' : ' left today.'} Ask me anything, or tell me what you
                    ate.
                  </Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle} accessibilityRole="header">
                    Try asking
                  </Text>
                  <View style={styles.starterGrid}>
                    {FALLBACK_ACTIONS.map((action, index) => {
                      const tint = STARTER_TINTS[index % STARTER_TINTS.length];
                      return (
                        <PressableScale
                          key={action.id}
                          size="large"
                          style={styles.starterCard}
                          onPress={() => handleSendMessage(action.prompt)}
                          accessibilityRole="button"
                          accessibilityLabel={`Ask Nomzo: ${action.label}`}
                        >
                          <View style={[styles.starterIcon, { backgroundColor: tint.bg }]}>
                            <Ionicons name={action.icon} size={18} color={tint.fg} />
                          </View>
                          <Text style={styles.starterText}>{action.label}</Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>

                {recentConversations.length > 0 ? (
                  <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.sectionTitle} accessibilityRole="header">
                        Recent
                      </Text>
                      <Pressable
                        onPress={() => setShowConversationHistory(true)}
                        style={styles.seeAllBtn}
                        accessibilityRole="button"
                        accessibilityLabel="See all conversations"
                      >
                        <Text style={styles.seeAllText}>See all</Text>
                      </Pressable>
                    </View>
                    <View style={styles.recentList}>
                      {recentConversations.map((conversation, index) => (
                        <Pressable
                          key={conversation.id}
                          style={({ pressed }) => [
                            styles.recentRow,
                            index > 0 ? styles.recentRowDivider : null,
                            pressed ? styles.recentRowPressed : null,
                          ]}
                          onPress={() => openConversation(conversation)}
                          accessibilityRole="button"
                          accessibilityLabel={`Open conversation ${conversation.title}`}
                        >
                          <View style={styles.recentCopy}>
                            <Text style={styles.recentTitle} numberOfLines={1}>
                              {conversation.title}
                            </Text>
                            <Text style={styles.recentDate}>
                              {formatConversationDate(conversation.updatedAt)}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                {timeline.length > 0 && !Number.isNaN(new Date(timeline[0].timestamp).getTime()) ? (
                  <Text style={styles.dateLabel}>
                    {formatConversationDate(timeline[0].timestamp)}
                  </Text>
                ) : null}

                {timeline.map((msg, index) => (
                  <MessageRow
                    key={msg.id}
                    msg={msg}
                    isLast={index === timeline.length - 1}
                    handlers={cardHandlers}
                    minute={minute}
                    onRetry={handleRetry}
                    onAddKey={onOpenBYOKSetup}
                  />
                ))}

                {isStreaming ? (
                  <View style={styles.riaRow}>
                    <Image source={RIA_AVATAR} style={styles.riaAvatar} contentFit="contain" />
                    <View style={styles.riaColumn}>
                      {visibleStreamingText ? (
                        <View style={styles.riaBubble}>
                          <MarkdownText
                            content={visibleStreamingText}
                            isUser={false}
                            baseStyle={[styles.messageText, styles.messageTextRia]}
                          />
                        </View>
                      ) : null}
                      <View style={styles.streamingIndicatorRow} accessibilityLiveRegion="polite">
                        <BouncingDotsLoader color={Colors.primary} size={5} gap={3} />
                        <Text style={styles.streamingLabel}>
                          {visibleStreamingText ? 'Nomzo is writing…' : 'Nomzo is thinking…'}
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
          {showScrollToLatest ? (
            <Animated.View
              pointerEvents="box-none"
              style={StyleSheet.absoluteFill}
              entering={Enter.fade(MotionDurations.micro)}
              exiting={Exit.fade(MotionDurations.micro)}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.scrollLatestButton,
                  pressed ? styles.pressedScrollLatestButton : null,
                ]}
                onPress={scrollToBottom}
                accessibilityRole="button"
                accessibilityLabel="Scroll to latest message"
              >
                <Ionicons name="chevron-down" size={18} color={Colors.textPrimary} />
              </Pressable>
            </Animated.View>
          ) : null}
        </View>

        {isStreaming ? (
          <Animated.View
            style={styles.stopGeneratingRow}
            entering={Enter.fade(MotionDurations.micro)}
            exiting={Exit.fade(MotionDurations.micro)}
          >
            <Pressable
              style={({ pressed }) => [styles.stopBtn, pressed ? styles.pressedCloseBtn : null]}
              onPress={chat.stopGenerating}
              accessibilityRole="button"
              accessibilityLabel="Stop Nomzo's reply"
            >
              <Ionicons name="stop-circle-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.stopBtnText}>Stop</Text>
            </Pressable>
          </Animated.View>
        ) : null}

        {/* Follow-up suggestions (the new-chat view has its own starters) */}
        {!isNewChat &&
        !isStreaming &&
        inputQuery.length === 0 &&
        !isInputFocused &&
        !showScrollToLatest ? (
          <Animated.View
            entering={Enter.fade(MotionDurations.micro)}
            exiting={Exit.fade(MotionDurations.micro)}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickChipsWrapper}
              contentContainerStyle={styles.quickChipsScroll}
              keyboardShouldPersistTaps="handled"
            >
              {contextualActions.map(chip => (
                <PressableScale
                  key={chip.id}
                  size="small"
                  style={styles.quickChip}
                  onPress={() => handleSendMessage(chip.prompt)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ask Nomzo: ${chip.label}`}
                >
                  <Text style={styles.quickChipText}>{chip.label}</Text>
                </PressableScale>
              ))}
            </ScrollView>
          </Animated.View>
        ) : null}

        <Animated.View style={[styles.inputBar, inputBarStyle]}>
          <View
            style={[styles.composerSurface, isInputFocused ? styles.composerSurfaceFocused : null]}
          >
            <TextInput
              style={[styles.textInput, { maxHeight: Math.min(200, 120 * fontScale) }]}
              placeholder="Ask Nomzo or log a meal"
              placeholderTextColor={Colors.textSlate600}
              value={inputQuery}
              onChangeText={setInputQuery}
              onSubmitEditing={() => handleSendMessage()}
              submitBehavior="submit"
              returnKeyType="send"
              multiline
              maxFontSizeMultiplier={0}
              selectionColor={Colors.primary}
              cursorColor={Colors.primaryDeep}
              textAlignVertical="center"
              accessibilityLabel="Message Nomzo"
              onFocus={() => {
                setIsInputFocused(true);
                onComposerFocusChange?.(true);
                scheduleFollow(80);
              }}
              onBlur={() => {
                setIsInputFocused(false);
                onComposerFocusChange?.(false);
              }}
            />
            <PressableScale
              size="small"
              haptic="light"
              style={[styles.sendBtn, canSend ? styles.sendBtnActive : null]}
              onPress={() => handleSendMessage()}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSend }}
              accessibilityLabel="Send message to Nomzo"
            >
              <Ionicons
                name="arrow-up"
                size={20}
                color={canSend ? Colors.onPrimary : Colors.textSecondary}
              />
            </PressableScale>
          </View>
        </Animated.View>
      </ChatKeyboardAvoidingView>
      {showNewConversationConfirm ? (
        <Animated.View
          style={styles.confirmOverlay}
          entering={Enter.fade(MotionDurations.emphasized)}
          exiting={Exit.fade(MotionDurations.emphasized)}
        >
          <Pressable
            style={styles.confirmBackdrop}
            onPress={() => setShowNewConversationConfirm(false)}
            accessibilityLabel="Dismiss new conversation confirmation"
          />
          <View style={styles.confirmCard} accessibilityViewIsModal>
            <Text style={styles.confirmEyebrow}>NEW CONVERSATION</Text>
            <Text style={styles.confirmTitle}>Start fresh with Nomzo?</Text>
            <Text style={styles.confirmBody}>
              Your current conversation will be saved in recent history.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                style={styles.confirmCancel}
                onPress={() => setShowNewConversationConfirm(false)}
              >
                <Text style={styles.confirmCancelText}>Keep chatting</Text>
              </Pressable>
              <Pressable style={styles.confirmPrimary} onPress={confirmNewConversation}>
                <Text style={styles.confirmPrimaryText}>Start new</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      ) : null}
      {showConversationHistory ? (
        // The screen doesn't shrink for the keyboard (Android edge-to-edge, iOS), so lift the sheet above it
        <Animated.View
          style={styles.historyOverlay}
          entering={Enter.fade(MotionDurations.emphasized)}
          exiting={Exit.fade(MotionDurations.emphasized)}
        >
          <Pressable
            style={styles.confirmBackdrop}
            onPress={() => setShowConversationHistory(false)}
            accessibilityLabel="Dismiss conversation history"
          />
          <Animated.View style={[styles.historyCard, historyCardStyle]} accessibilityViewIsModal>
            <View style={styles.historyHeader}>
              <View>
                <Text style={styles.confirmEyebrow}>NOMZO AI COACH</Text>
                <Text style={styles.historyTitle}>Conversations</Text>
              </View>
              <Pressable
                style={styles.historyClose}
                onPress={() => setShowConversationHistory(false)}
                accessibilityRole="button"
                accessibilityLabel="Close conversation history"
              >
                <Ionicons name="close" size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.historyTabs}>
              <SegmentThumb
                index={historyTab === 'recent' ? 0 : 1}
                count={2}
                inset={0}
                gap={6}
                style={styles.historyTabActive}
              />
              <Pressable
                style={styles.historyTab}
                onPress={() => setHistoryTab('recent')}
                accessibilityRole="tab"
                accessibilityState={{ selected: historyTab === 'recent' }}
              >
                <Text
                  style={[
                    styles.historyTabText,
                    historyTab === 'recent' ? styles.historyTabTextActive : null,
                  ]}
                >
                  Recent
                </Text>
              </Pressable>
              <Pressable
                style={styles.historyTab}
                onPress={() => setHistoryTab('archived')}
                accessibilityRole="tab"
                accessibilityState={{ selected: historyTab === 'archived' }}
              >
                <Text
                  style={[
                    styles.historyTabText,
                    historyTab === 'archived' ? styles.historyTabTextActive : null,
                  ]}
                >
                  Archived
                </Text>
              </Pressable>
            </View>
            {visibleConversations.length > 0 || historySearch ? (
              <View style={styles.historySearchField}>
                <Ionicons name="search-outline" size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.historySearchInput}
                  value={historySearch}
                  onChangeText={setHistorySearch}
                  placeholder="Search conversations"
                  accessibilityLabel="Search conversations"
                  placeholderTextColor={Colors.textMuted}
                  returnKeyType="search"
                />
              </View>
            ) : null}
            {visibleConversations.length > 0 ? (
              <ScrollView
                style={styles.historyList}
                contentContainerStyle={styles.historyListContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {visibleConversations.map(conversation => (
                  <Pressable
                    key={conversation.id}
                    style={({ pressed }) => [
                      styles.historyItem,
                      pressed ? styles.historyItemPressed : null,
                    ]}
                    onPress={() => openConversation(conversation)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open conversation ${conversation.title}`}
                  >
                    <View style={styles.historyItemIcon}>
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={17}
                        color={Colors.primary}
                      />
                    </View>
                    <View style={styles.historyItemCopy}>
                      <Text style={styles.historyItemTitle} numberOfLines={1}>
                        {conversation.title}
                      </Text>
                      <Text style={styles.historyItemDate}>
                        {formatConversationDate(conversation.updatedAt)}
                      </Text>
                    </View>
                    <Pressable
                      style={styles.historyItemMenu}
                      onPress={event => {
                        event.stopPropagation();
                        setConversationActionTarget(conversation);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Manage conversation ${conversation.title}`}
                    >
                      <Ionicons name="ellipsis-horizontal" size={17} color={Colors.textSecondary} />
                    </Pressable>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.historyEmpty}>
                <Ionicons name="time-outline" size={28} color={Colors.textMuted} />
                <Text style={styles.historyEmptyTitle}>
                  {historySearch
                    ? 'No matching conversations'
                    : historyTab === 'archived'
                      ? 'No archived conversations'
                      : 'No previous conversations'}
                </Text>
                <Text style={styles.historyEmptyBody}>
                  {historySearch
                    ? 'Try a different search term.'
                    : historyTab === 'archived'
                      ? 'Archive a conversation from its menu to keep it here.'
                      : 'Your current chat is saved here when you start a new one.'}
                </Text>
              </View>
            )}
          </Animated.View>
        </Animated.View>
      ) : null}
      {conversationActionTarget ? (
        <Animated.View
          style={styles.historyActionOverlay}
          entering={Enter.fade(MotionDurations.emphasized)}
          exiting={Exit.fade(MotionDurations.emphasized)}
        >
          <Pressable
            style={styles.confirmBackdrop}
            onPress={() => {
              setShowDeleteConversationConfirm(false);
              setConversationActionTarget(null);
            }}
            accessibilityLabel="Dismiss conversation actions"
          />
          <View style={styles.historyActionCard} accessibilityViewIsModal>
            <Text style={styles.confirmEyebrow}>CONVERSATION</Text>
            <Text style={styles.historyActionTitle} numberOfLines={1}>
              {conversationActionTarget.title}
            </Text>
            {showDeleteConversationConfirm ? (
              <>
                <Text style={styles.historyDeleteBody}>
                  This conversation will be permanently removed from this device.
                </Text>
                <View style={styles.confirmActions}>
                  <Pressable
                    style={styles.confirmCancel}
                    onPress={() => setShowDeleteConversationConfirm(false)}
                  >
                    <Text style={styles.confirmCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable style={styles.historyDeleteButton} onPress={deleteConversation}>
                    <Text style={styles.confirmPrimaryText}>Delete</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Pressable
                  style={styles.historyActionRow}
                  onPress={
                    conversationActionTarget.archived ? restoreConversation : archiveConversation
                  }
                >
                  <Ionicons
                    name={
                      conversationActionTarget.archived ? 'arrow-undo-outline' : 'archive-outline'
                    }
                    size={19}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.historyActionText}>
                    {conversationActionTarget.archived
                      ? 'Restore conversation'
                      : 'Archive conversation'}
                  </Text>
                </Pressable>
                <Pressable style={styles.historyActionRow} onPress={requestDeleteConversation}>
                  <Ionicons name="trash-outline" size={19} color={Colors.errorDark} />
                  <Text style={styles.historyDeleteText}>Delete conversation</Text>
                </Pressable>
              </>
            )}
            <Pressable
              style={styles.historyActionCancel}
              onPress={() => {
                setShowDeleteConversationConfirm(false);
                setConversationActionTarget(null);
              }}
            >
              <Text style={styles.confirmCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  connectContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 20,
  },
  connectContentCompact: { paddingTop: 14, paddingBottom: 12 },
  connectAvatar: {
    width: 64,
    height: 64,
    marginBottom: 16,
  },
  welcomeHero: { alignItems: 'center', paddingTop: 4 },
  welcomeAvatarWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  welcomeAvatar: { width: 66, height: 66 },
  welcomeAvatarWrapCompact: { width: 66, height: 66, borderRadius: 33, marginBottom: 10 },
  welcomeAvatarCompact: { width: 50, height: 50 },
  connectTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.7,
    color: Colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  connectBody: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSlate600,
  },
  welcomeBody: { textAlign: 'center', maxWidth: 320 },
  featureList: {
    marginTop: 28,
    gap: 16,
  },
  featureListCompact: { marginTop: 16, gap: 10 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCopy: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  featureBody: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSlate600,
  },
  // Pushes the connect card to the bottom on tall screens, keeps a gap on short ones
  connectSpacer: {
    flexGrow: 1,
    minHeight: 28,
  },
  connectSpacerCompact: { minHeight: 12 },
  connectCardCompact: { padding: 14, gap: 9 },
  connectCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 18,
    gap: 14,
  },
  connectCardHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  connectSparkle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  connectCardCopy: { flex: 1, gap: 2 },
  connectCardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    lineHeight: 22,
    color: Colors.textPrimary,
  },
  connectCardBody: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupPrimaryBtn: { backgroundColor: Colors.primaryDeep },
  keyHelp: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  keyHelpText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.primaryDeep },
  primaryBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  primaryBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.onPrimary,
  },
  keyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  keyNoteText: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSlate600,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerAvatar: {
    width: 44,
    height: 44,
  },
  headerTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  headerName: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    color: Colors.textPrimary,
  },
  headerSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  headerActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  pressedCloseBtn: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  todayStripLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSlate600,
  },
  todayStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
  },
  todayStripText: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSlate600,
  },
  todayStripItem: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  todayStripValue: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
  todayStripDivider: {
    width: 1,
    height: 14,
    backgroundColor: Colors.borderSubtle,
  },
  timelineShell: {
    flex: 1,
    position: 'relative',
  },
  newChatContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 24,
  },
  chatContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 16,
  },
  greetingBlock: {
    gap: 6,
  },
  greetingTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: Colors.textPrimary,
  },
  greetingBody: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSlate600,
  },
  greetingStrong: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.textPrimary,
  },
  // Two cards per row at any phone width: each grows from a 40% basis to fill the row
  starterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  starterCard: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: 108,
    padding: 14,
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
  },
  starterIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starterText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  seeAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.primaryDeep,
  },
  recentList: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    overflow: 'hidden',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  recentRowDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
  },
  recentRowPressed: {
    backgroundColor: Colors.cardHover,
  },
  recentCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  recentTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  recentDate: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  dateLabel: {
    alignSelf: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  // Nomzo's turns: avatar + white bubble on the left, mirroring the user's peach bubble.
  // An action card shares the bubble (frameless, under a hairline) and widens it to full width.
  riaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
    gap: 8,
    paddingRight: 8,
  },
  riaAvatar: {
    width: 28,
    height: 28,
    marginTop: 2,
  },
  riaColumn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  riaBubble: {
    maxWidth: '100%',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 18,
    borderTopLeftRadius: 4,
    borderCurve: 'continuous',
    elevation: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    backgroundColor: Colors.primaryLight,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  messageTextRia: {
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textPrimary,
  },
  messageTextUser: {
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textPrimary,
  },
  errorBubble: {
    borderWidth: 1,
    borderColor: Colors.errorContainer,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  errorLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.errorDark,
  },
  errorHint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  errorActionBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    marginTop: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryDeep,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  errorActionText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
  riaBubbleWithCard: {
    alignSelf: 'stretch',
  },
  cardWrapper: {
    width: '100%',
  },
  cardWrapperDivided: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  timestamp: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
    color: Colors.textSlate600,
  },
  timestampRia: {
    marginLeft: 4,
  },
  timestampUser: {
    textAlign: 'right',
    color: Colors.textSlate600,
  },
  streamingIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  streamingLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  scrollLatestButton: {
    position: 'absolute',
    right: 12,
    bottom: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  pressedScrollLatestButton: {
    transform: [{ scale: 0.95 }],
    opacity: 0.88,
  },
  stopGeneratingRow: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  stopBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  quickChipsWrapper: {
    flexGrow: 0,
    flexShrink: 0,
  },
  quickChipsScroll: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 8,
  },
  quickChip: {
    minHeight: 48,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  quickChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  inputBar: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 12,
  },
  composerSurface: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 4,
    backgroundColor: Colors.card,
    borderRadius: 26,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  composerSurfaceFocused: {
    borderColor: Colors.primary,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 0,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.textPrimary,
    includeFontPadding: false,
    ...(Platform.OS === 'web'
      ? ({
          outlineStyle: 'none',
          outlineWidth: 0,
        } as any)
      : {}),
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  sendBtnActive: {
    backgroundColor: Colors.primaryDeep,
  },
  confirmOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 20,
  },
  confirmBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlayScrim,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  confirmEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1,
    color: Colors.primary,
  },
  confirmTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 19,
    lineHeight: 24,
    color: Colors.textPrimary,
    marginTop: 6,
  },
  confirmBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },
  confirmCancel: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  confirmCancelText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  confirmPrimary: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryDeep,
  },
  confirmPrimaryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.onPrimary,
  },
  historyOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    zIndex: 21,
  },
  historyCard: {
    width: '100%',
    maxWidth: 390,
    maxHeight: '72%',
    flexShrink: 1,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderInset,
  },
  historyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 19,
    lineHeight: 24,
    color: Colors.textPrimary,
    marginTop: 5,
  },
  historyTabs: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
    alignSelf: 'flex-start',
    position: 'relative',
  },
  historyTab: {
    minHeight: 48,
    width: 84,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 15,
    borderCurve: 'continuous',
  },
  historyTabActive: {
    backgroundColor: '#FFF3EE',
    borderRadius: 15,
    borderCurve: 'continuous',
  },
  historyTabText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  historyTabTextActive: {
    color: Colors.primaryDeep,
  },
  historySearchField: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: 8,
    paddingHorizontal: 10,
    gap: 7,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.surfaceLow,
  },
  historySearchInput: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 0,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : {}),
  },
  historyClose: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  historyListContent: {
    paddingTop: 8,
    gap: 4,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 10,
  },
  historyItemPressed: {
    backgroundColor: Colors.surfaceLow,
  },
  historyItemIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderCurve: 'continuous',
    backgroundColor: '#FFF3EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyItemCopy: {
    flex: 1,
    gap: 2,
  },
  historyItemTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    lineHeight: 17,
    color: Colors.textPrimary,
  },
  historyItemDate: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textMuted,
  },
  historyItemMenu: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyEmpty: {
    alignItems: 'center',
    paddingVertical: 34,
    paddingHorizontal: 20,
    gap: 6,
  },
  historyEmptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 18,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  historyEmptyBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  historyActionOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingBottom: 22,
    zIndex: 22,
  },
  historyActionCard: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    gap: 4,
  },
  historyActionTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    lineHeight: 21,
    color: Colors.textPrimary,
    marginTop: 4,
    marginBottom: 8,
  },
  historyActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 10,
    paddingHorizontal: 4,
  },
  historyActionText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  historyDeleteText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.errorDark,
  },
  historyDeleteBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  historyDeleteButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.errorDark,
  },
  historyActionCancel: {
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.borderInset,
  },
});

export const RiaChatModal = React.memo(RiaChatModalComponent);
