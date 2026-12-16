import { SecureKeyStorage } from './storage/SecureKeyStorage';
import { ConversationMemoryManager } from './memory/ConversationMemoryManager';
import { FastLoopMemoryExtractor } from './memory/FastLoopMemoryExtractor';
import { GeminiProvider } from './providers/GeminiProvider';
import { AIErrorMapper } from './errors/AIErrorMapper';
import { AI_CONFIG } from './config/AIConfig';
import {
  ChatMessage,
  ConversationRecord,
  ValidationResult,
  UserNutritionContext,
  FoodVisionResult,
  MealPhotoContext,
  MealPhotoResult,
} from './types/ai.types';

class AIServiceFacade {
  async isKeyConfigured(): Promise<boolean> {
    return SecureKeyStorage.hasApiKey();
  }

  async getMaskedKey(): Promise<string> {
    const key = await SecureKeyStorage.getApiKey();
    return SecureKeyStorage.getMaskedKey(key);
  }

  sanitizeKey(rawKey: string): string {
    return GeminiProvider.sanitizeKey(rawKey);
  }

  /**
   * 5-Stage validation handshake, saving only on success.
   */
  async validateAndSaveKey(rawKey: string): Promise<ValidationResult> {
    const sanitized = GeminiProvider.sanitizeKey(rawKey);
    const validation = await GeminiProvider.validateKey(sanitized);
    if (validation.isValid) {
      await SecureKeyStorage.saveApiKey(sanitized);
    }
    return validation;
  }

  /**
   * Re-checks the stored key with a live test call. Never saves or changes the key.
   */
  async testStoredKey(): Promise<ValidationResult> {
    const storedKey = await SecureKeyStorage.getApiKey();
    if (!storedKey) {
      return {
        isValid: false,
        error: AIErrorMapper.createError('NO_KEY_CONFIGURED', 'No key currently stored.'),
      };
    }
    return GeminiProvider.validateKey(storedKey);
  }

  async disconnectKey(): Promise<void> {
    await SecureKeyStorage.removeApiKey();
  }

  /**
   * Streams a conversation turn with Ria with full memory & budget protection.
   */
  async streamChat(
    prompt: string,
    history: ChatMessage[],
    context: UserNutritionContext,
    onChunk: (accumulatedText: string) => void,
    signal?: AbortSignal,
    userId?: string
  ): Promise<string> {
    const apiKey = await SecureKeyStorage.getApiKey();
    if (!apiKey) {
      throw AIErrorMapper.createError(
        'NO_KEY_CONFIGURED',
        'Please connect your Gemini API key in Settings to chat with Nomzo.'
      );
    }

    // Loaded together: each may wait on a Firestore read before the first token
    const [activeFacts, activeSummary] = await Promise.all([
      context.userFacts ?? FastLoopMemoryExtractor.loadFacts(userId),
      ConversationMemoryManager.loadSummary(userId),
    ]);
    const { updatedFacts, newlyDiscovered } = FastLoopMemoryExtractor.extractFactsFromText(
      prompt,
      activeFacts
    );
    if (newlyDiscovered.length > 0) {
      FastLoopMemoryExtractor.saveFacts(updatedFacts, userId).catch(() => {});
    }

    const enrichedContext: UserNutritionContext = {
      ...context,
      userFacts: updatedFacts,
    };

    const summaryText = activeSummary?.text || '';
    // Turns already folded into the summary aren't sent again.
    // shortcut: the index can drift if the 30-message cap trims a reloaded chat; key it to message ids if that matters
    const summarizedUpTo = Math.min(activeSummary?.lastSummarizedIndex ?? 0, history.length);
    const recentHistory = summaryText ? history.slice(summarizedUpTo) : history;

    const completedText = await GeminiProvider.streamChat(
      apiKey,
      prompt,
      recentHistory,
      enrichedContext,
      onChunk,
      signal,
      summaryText
    );

    // Fold the oldest unsummarized turns into the summary once enough have piled up,
    // so this second call runs about every 6 messages instead of on every turn
    if (history.length - summarizedUpTo >= AI_CONFIG.MEMORY.SUMMARIZATION_THRESHOLD) {
      this.triggerBackgroundSummarization(
        apiKey,
        history,
        summaryText,
        summaryText ? summarizedUpTo : 0,
        userId
      ).catch(() => {});
    }

    return completedText;
  }

  /**
   * Analyzes food from a base64 image string with Atwater consistency check.
   */
  async analyzeFoodImage(
    rawBase64Data: string,
    mimeType: string = 'image/jpeg'
  ): Promise<FoodVisionResult> {
    const apiKey = await SecureKeyStorage.getApiKey();
    if (!apiKey) {
      throw AIErrorMapper.createError(
        'NO_KEY_CONFIGURED',
        'Please connect your Gemini API key to use the AI Food Camera.'
      );
    }

    return GeminiProvider.analyzeFoodImage(apiKey, rawBase64Data, mimeType);
  }

  /**
   * Reads a meal photo as a list of foods with household portions, grams and macros.
   */
  async analyzeMealPhoto(
    rawBase64Data: string,
    mimeType: string = 'image/jpeg',
    context: MealPhotoContext = {}
  ): Promise<MealPhotoResult> {
    const apiKey = await SecureKeyStorage.getApiKey();
    if (!apiKey) {
      throw AIErrorMapper.createError(
        'NO_KEY_CONFIGURED',
        'Please connect your Gemini API key to use the AI Food Camera.'
      );
    }

    return GeminiProvider.analyzeMealPhoto(apiKey, rawBase64Data, mimeType, context);
  }

  async loadChatHistory(userId?: string): Promise<ChatMessage[]> {
    return ConversationMemoryManager.loadHistory(userId);
  }

  async saveChatHistory(messages: ChatMessage[], userId?: string): Promise<void> {
    return ConversationMemoryManager.saveHistory(messages, userId);
  }

  async clearChatHistory(userId?: string): Promise<void> {
    return ConversationMemoryManager.clearAll(userId);
  }

  async loadAllConversations(userId?: string): Promise<ConversationRecord[]> {
    return ConversationMemoryManager.loadAllConversations(userId);
  }

  async saveConversation(conversation: ConversationRecord, userId?: string): Promise<void> {
    return ConversationMemoryManager.saveConversation(conversation, userId);
  }

  async archiveConversation(conversationId: string, userId?: string): Promise<void> {
    return ConversationMemoryManager.archiveConversation(conversationId, userId);
  }

  async restoreConversation(conversationId: string, userId?: string): Promise<void> {
    return ConversationMemoryManager.restoreConversation(conversationId, userId);
  }

  async deleteConversation(conversationId: string, userId?: string): Promise<void> {
    return ConversationMemoryManager.deleteConversation(conversationId, userId);
  }

  /**
   * Background task to condense older messages into a summary without blocking UI.
   */
  private async triggerBackgroundSummarization(
    apiKey: string,
    history: ChatMessage[],
    existingSummary: string,
    fromIndex: number,
    userId?: string
  ): Promise<void> {
    try {
      const oldestTurns = history.slice(fromIndex, fromIndex + AI_CONFIG.MEMORY.SUMMARY_BATCH);
      const newSummary = await GeminiProvider.generateConversationSummary(
        apiKey,
        oldestTurns,
        existingSummary
      );
      // Unchanged text means the call was skipped or failed; don't mark those turns as summarized
      if (newSummary && newSummary !== existingSummary) {
        await ConversationMemoryManager.saveSummary(
          {
            text: newSummary,
            lastSummarizedIndex: fromIndex + AI_CONFIG.MEMORY.SUMMARY_BATCH,
            updatedAt: new Date().toISOString(),
          },
          userId
        );
      }
    } catch {
      // Silent background catch
    }
  }
}

export const AIService = new AIServiceFacade();
