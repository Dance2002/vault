import OpenAI from 'openai';
import type { ClientConfig } from '../config';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

class AIService {
  private openai: OpenAI;
  private config: ClientConfig;
  private conversationHistory: Map<string, ChatMessage[]> = new Map();

  constructor(config: ClientConfig) {
    this.config = config;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
  }

  private getHistory(phone: string): ChatMessage[] {
    if (!this.conversationHistory.has(phone)) {
      this.conversationHistory.set(phone, [
        { role: 'system', content: this.config.systemPrompt },
      ]);
    }
    return this.conversationHistory.get(phone)!;
  }

  async processMessage(phone: string, message: string): Promise<string> {
    const history = this.getHistory(phone);
    history.push({ role: 'user', content: message });

    const maxHistory = 20;
    if (history.length > maxHistory) {
      const systemMsg = history[0];
      this.conversationHistory.set(phone, [
        systemMsg,
        ...history.slice(-(maxHistory - 1)),
      ]);
    }

    const completion = await this.openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: this.conversationHistory.get(phone)!,
      temperature: 0.7,
      max_tokens: 500,
    });

    const reply = completion.choices[0]?.message?.content || 'Lo siento, no pude procesar tu mensaje.';
    history.push({ role: 'assistant', content: reply });

    return reply;
  }

  detectIntent(message: string): 'question' | 'order' | 'catalog' | 'human' | 'greeting' {
    const lower = message.toLowerCase();

    if (/\b(hola|buenos días|buenas tardes|buenas noches|hey|saludos)\b/.test(lower)) {
      return 'greeting';
    }
    if (/\b(hablar con|humano|asesor|persona|agente|representante)\b/.test(lower)) {
      return 'human';
    }
    if (/\b(comprar|pedir|ordenar|quiero|quisiera|orden|pedido|compro)\b/.test(lower)) {
      return 'order';
    }
    if (/\b(catálogo|productos|precios|qué tienen|listado|menú)\b/.test(lower)) {
      return 'catalog';
    }

    return 'question';
  }

  clearHistory(phone: string): void {
    this.conversationHistory.delete(phone);
  }
}

export { AIService };
