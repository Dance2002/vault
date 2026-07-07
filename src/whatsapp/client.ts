import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import path from 'path';
import fs from 'fs';
import type { ClientConfig } from '../config';

type MessageHandler = (phone: string, text: string) => Promise<void>;

class WhatsAppClient {
  private config: ClientConfig;
  private sock!: WASocket;
  private onMessage: MessageHandler | null = null;
  private sessionPath: string;

  constructor(config: ClientConfig) {
    this.config = config;
    this.sessionPath = path.join(__dirname, '..', '..', 'sessions', config.id);

    if (!fs.existsSync(this.sessionPath)) {
      fs.mkdirSync(this.sessionPath, { recursive: true });
    }
  }

  onIncomingMessage(handler: MessageHandler): void {
    this.onMessage = handler;
  }

  async connect(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState(this.sessionPath);

    const logger = pino({ level: 'silent' });
    const { version } = await fetchLatestBaileysVersion();

    this.sock = makeWASocket({
      auth: state,
      version,
      syncFullHistory: false,
      logger,
    });

    this.sock.ev.on('creds.update', saveCreds);

    this.sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;
      const errorMsg = (lastDisconnect?.error as any)?.output?.statusCode;

      if (qr) {
        console.log(`\n═══════════════════════════════════════════`);
        console.log(`  📱 ESCANEA ESTE QR CON WHATSAPP`);
        console.log(`  ${this.config.name}`);
        console.log(`═══════════════════════════════════════════\n`);
        qrcode.generate(qr, { small: true });
      }

      if (connection === 'open') {
        console.log(`✅ ${this.config.name} conectado a WhatsApp!`);
      }

      if (connection === 'close') {
        const shouldReconnect =
          (lastDisconnect?.error as any)?.output?.statusCode !== DisconnectReason.loggedOut;

        if (shouldReconnect) {
          console.log('🔄 Reconectando en 5 segundos...');
          setTimeout(() => this.connect(), 5000);
        } else {
          console.log('❌ Sesión cerrada. Elimina la carpeta sessions/ y escanea de nuevo.');
        }
      }
    });

    this.sock.ev.on('messages.upsert', async (msgEvent) => {
      for (const msg of msgEvent.messages) {
        if (!msg.key || msg.key.fromMe) continue;

        const phone = msg.key.remoteJid?.replace('@s.whatsapp.net', '') || '';
        const text =
          msg.message?.conversation ||
          msg.message?.extendedTextMessage?.text ||
          '';

        if (!text) continue;

        console.log(`📩 ${phone}: ${text.substring(0, 60)}`);

        if (this.onMessage) {
          await this.onMessage(phone, text);
        }
      }
    });
  }

  async sendText(to: string, text: string): Promise<void> {
    const jid = `${to}@s.whatsapp.net`;
    await this.sock.sendMessage(jid, { text });
  }

  async sendImage(to: string, imageUrl: string, caption?: string): Promise<void> {
    const jid = `${to}@s.whatsapp.net`;
    await this.sock.sendMessage(jid, {
      image: { url: imageUrl },
      caption,
    });
  }

  async sendButtons(to: string, text: string, buttons: { id: string; text: string }[]): Promise<void> {
    const jid = `${to}@s.whatsapp.net`;
    await this.sock.sendMessage(jid, {
      text,
      footer: this.config.name,
      buttons: buttons.map((b) => ({
        buttonId: b.id,
        buttonText: { displayText: b.text },
        type: 1,
      })),
      headerType: 1,
    } as any);
  }

  async sendList(
    to: string,
    title: string,
    description: string,
    sections: { title: string; rows: { id: string; title: string; description?: string }[] }[]
  ): Promise<void> {
    const jid = `${to}@s.whatsapp.net`;
    await this.sock.sendMessage(jid, {
      text: title,
      footer: description,
      title,
      buttonText: 'Ver opciones',
      sections,
    } as any);
  }

  async markAsRead(from: string, key: any): Promise<void> {
    await this.sock.readMessages([key]);
  }

  getConnectedJid(): string | undefined {
    return this.sock?.user?.id;
  }

  async logout(): Promise<void> {
    await this.sock?.logout();
  }
}

export { WhatsAppClient };
