import fs from 'fs';
import path from 'path';

export interface ClientConfig {
  id: string;
  name: string;
  description: string;
  openaiApiKey: string;
  systemPrompt: string;
}

function loadClientConfig(clientId?: string): ClientConfig {
  if (clientId) {
    const filePath = path.join(__dirname, '..', 'clients', `${clientId}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Cliente "${clientId}" no encontrado en clients/${clientId}.json`);
    }
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return {
      id: clientId,
      name: raw.name || 'Mi Negocio',
      description: raw.description || '',
      openaiApiKey: raw.openaiApiKey || process.env.OPENAI_API_KEY || '',
      systemPrompt: raw.systemPrompt || buildDefaultPrompt(raw.name || 'Mi Negocio'),
    };
  }

  return {
    id: 'default',
    name: process.env.BUSINESS_NAME || 'Mi Negocio',
    description: process.env.BUSINESS_DESCRIPTION || '',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    systemPrompt: buildDefaultPrompt(process.env.BUSINESS_NAME || 'Mi Negocio'),
  };
}

function buildDefaultPrompt(businessName: string): string {
  return `Eres un asistente virtual de ${businessName}. Tu objetivo es:
1. Responder preguntas sobre productos y servicios de forma amable y profesional
2. Ayudar a los clientes a realizar pedidos
3. Proporcionar información sobre precios, disponibilidad y horarios
4. Derivar a un humano si el cliente lo solicita o si no puedes resolver

Sé siempre cordial, usa español, y mantén un tono profesional pero cercano.`;
}

export { loadClientConfig };
