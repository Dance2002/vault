import { loadClientConfig } from './config';
import { WhatsAppClient } from './whatsapp/client';
import { AIService } from './ai/openai';
import { CatalogModule } from './modules/catalog';
import { OrdersModule } from './modules/orders';
import type { ClientConfig } from './config';

const clientArgIndex = process.argv.indexOf('--client');
const clientId = clientArgIndex !== -1 ? process.argv[clientArgIndex + 1] : undefined;

const config: ClientConfig = loadClientConfig(clientId);
const whatsapp = new WhatsAppClient(config);
const ai = new AIService(config);
const catalog = new CatalogModule(config.id);
const orders = new OrdersModule(config.id);

whatsapp.onIncomingMessage(async (phone, text) => {
  const intent = ai.detectIntent(text);

  try {
    switch (intent) {
      case 'catalog':
        await whatsapp.sendText(phone, await catalog.formatCatalog());
        break;

      case 'order':
        await handleOrder(phone, text);
        break;

      case 'human':
        await whatsapp.sendText(
          phone,
          'Te comunico con un asesor humano en breve. Gracias por tu paciencia 🙌'
        );
        console.log(`🔔 Cliente ${phone} solicita humano: "${text}"`);
        break;

      default: {
        const reply = await ai.processMessage(phone, text);
        await whatsapp.sendText(phone, reply);
      }
    }
  } catch (err) {
    console.error(`Error con ${phone}:`, err);
    await whatsapp.sendText(
      phone,
      'Ocurrió un error. Un asesor te atenderá pronto.'
    );
  }
});

async function handleOrder(phone: string, message: string): Promise<void> {
  const aiReply = await ai.processMessage(phone, message);
  const lower = message.toLowerCase();

  if (/\b(confirmo|confirmar|si|adelante|listo)\b/.test(lower)) {
    const newOrder = await orders.createOrder(phone, 'Cliente', message, 0);
    await whatsapp.sendText(phone, orders.formatOrderConfirmation(newOrder));
    return;
  }

  await whatsapp.sendText(phone, aiReply);
}

console.log(`\n🤖 ${config.name} - Iniciando...`);
console.log(`📱 Escanea el QR con WhatsApp para conectar`);
if (clientId) console.log(`👤 Cliente: ${clientId}`);

whatsapp.connect().catch((err) => {
  console.error('Error al conectar:', err);
  process.exit(1);
});

export { whatsapp };
