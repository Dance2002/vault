# 🤖 WhatsApp AI Bot - Multi-Cliente (v2 - Baileys)

Bot inteligente para WhatsApp con IA (OpenAI), catálogo de productos y gestión de pedidos.
Usa **Baileys** (protocolo WhatsApp Web) — **sin necesidad de API de Meta, sin cuentas business, sin aprobaciones**.

## 🚀 Inicio rápido

```bash
# 1. Instalar dependencias
npm install

# 2. Crear configuración para un cliente
cp clients/ejemplo.json clients/micliente.json
# Editar clients/micliente.json con el nombre y OpenAI key

# 3. Iniciar el bot
npm run start:cliente micliente

# 4. Escanear el QR con el WhatsApp del negocio
```

## 📂 Estructura

```
whatsapp-bot/
├── src/
│   ├── index.ts             # Bot principal (Baileys + AI + módulos)
│   ├── admin.ts             # Panel de administración web
│   ├── config.ts            # Carga configuración por cliente
│   ├── whatsapp/client.ts   # Cliente Baileys (WhatsApp Web)
│   ├── ai/openai.ts         # Integración con OpenAI
│   ├── modules/
│   │   ├── catalog.ts       # Catálogo de productos (SQLite)
│   │   └── orders.ts        # Gestión de pedidos (SQLite)
├── clients/
│   └── ejemplo.json         # Configuración de ejemplo
├── sessions/                # Sesiones de WhatsApp (por cliente)
├── data/                    # Bases de datos SQLite (por cliente)
```

## ⚙️ Configurar un cliente

Crear `clients/micliente.json`:

```json
{
  "name": "Pastelería Delicias",
  "description": "Pastelería artesanal",
  "openaiApiKey": "sk-proj-...",
  "systemPrompt": "Eres el asistente de..."
}
```

## 📊 Panel de administración

Se inicia automáticamente con el bot:
```
http://localhost:4000/admin
```

Permite ver pedidos en tiempo real, cambiar estados y agregar productos.

## 💡 Funcionalidades

| Acción | Comportamiento |
|---|---|
| 🤖 Preguntas | IA responde según el negocio |
| 🛍️ "catálogo" / "productos" | Muestra lista de productos |
| 📦 "quiero pedir" / "comprar" | Toma el pedido |
| 👤 "hablar con humano" | Notifica para atención manual |
| 📊 Panel admin | Gestión completa |

## 🏢 Modelo de negocio para revender

1. Cobras por **configuración inicial** (crear el archivo del cliente, escanear QR, cargar productos)
2. Ofreces **mensualidad** (mantenimiento, hosting, soporte)
3. Cada cliente tiene su **propia sesión** en `sessions/[cliente]/` y su **propia BD** en `data/`
4. Puedes ejecutar múltiples clientes simultáneamente (cada uno en su propia terminal)

## 🔄 Multi-cliente

```bash
# Terminal 1 - Cliente 1
npm run start:cliente cliente1

# Terminal 2 - Cliente 2
npm run start:cliente cliente2
```
