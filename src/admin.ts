import express from 'express';
import { loadClientConfig, type ClientConfig } from './config';
import { CatalogModule } from './modules/catalog';
import { OrdersModule } from './modules/orders';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Admin - WhatsApp Bot</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, sans-serif; background: #f5f5f5; padding: 2rem; }
    .container { max-width: 1000px; margin: 0 auto; }
    h1 { color: #075e54; margin-bottom: 1rem; }
    .card { background: white; border-radius: 8px; padding: 1.5rem; margin-bottom: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.5rem; text-align: left; border-bottom: 1px solid #eee; }
    select { padding: 0.25rem; }
    .btn { background: #075e54; color: white; border: none; padding: 0.25rem 0.75rem; border-radius: 4px; cursor: pointer; }
    .nav { display: flex; gap: 1rem; margin-bottom: 1rem; }
    .nav a { text-decoration: none; padding: 0.5rem 1rem; background: #075e54; color: white; border-radius: 4px; }
    .nav a:hover { opacity: 0.9; }
    form label { display: block; margin-top: 0.5rem; }
    form input, form textarea { width: 100%; padding: 0.4rem; margin-top: 0.2rem; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🤖 Panel de Administración</h1>
    <div class="nav">
      <a href="/admin" onclick="return loadPage('/admin/dashboard')">Dashboard</a>
      <a href="/admin/productos" onclick="return loadPage('/admin/productos')">Productos</a>
      <a href="/admin/pedidos" onclick="return loadPage('/admin/pedidos')">Pedidos</a>
    </div>
    <div id="content"></div>
  </div>
  <script>
    async function loadPage(url) {
      event.preventDefault();
      const res = await fetch(url); const html = await res.text();
      document.getElementById('content').innerHTML = html;
      return false;
    }
    window.onload = () => fetch('/admin/dashboard').then(r => r.text()).then(h => document.getElementById('content').innerHTML = h);
  </script>
</body>
</html>`;

const clientArgIndex = process.argv.indexOf('--client');
const clientId = clientArgIndex !== -1 ? process.argv[clientArgIndex + 1] : undefined;
const config: ClientConfig = loadClientConfig(clientId);
const catalog = new CatalogModule(config.id);
const orders = new OrdersModule(config.id);

app.get('/', (_, res) => res.redirect('/admin'));

app.get('/admin', (_, res) => res.send(DASHBOARD_HTML));

app.get('/admin/dashboard', async (_, res) => {
  const allOrders = await orders.getAllOrders();
  const pendingOrders = allOrders.filter((o) => o.status === 'pending');
  const products = await catalog.getAllProducts();

  res.send(`
    <div class="card">
      <h2>${config.name}</h2>
      <p><strong>ID:</strong> ${config.id}</p>
      <p><strong>Pedidos pendientes:</strong> ${pendingOrders.length}</p>
      <p><strong>Total pedidos:</strong> ${allOrders.length}</p>
      <p><strong>Productos:</strong> ${products.length}</p>
    </div>
  `);
});

app.get('/admin/pedidos', async (_, res) => {
  const allOrders = await orders.getAllOrders();
  let html = '<div class="card"><h2>Pedidos</h2><table><tr><th>ID</th><th>Cliente</th><th>Items</th><th>Total</th><th>Estado</th><th>Fecha</th><th>Acción</th></tr>';

  for (const o of allOrders) {
    html += `<tr>
      <td>#${o.id}</td>
      <td>${o.customerName} (${o.customerPhone})</td>
      <td>${o.items.substring(0, 50)}...</td>
      <td>$${o.total.toFixed(2)}</td>
      <td>
        <select id="status-${o.id}">
          ${['pending','confirmed','preparing','ready','delivered','cancelled'].map(s =>
            `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`
          ).join('')}
        </select>
      </td>
      <td>${o.createdAt}</td>
      <td><button class="btn" onclick="updateStatus(${o.id})">Actualizar</button></td>
    </tr>`;
  }

  html += '</table></div>';
  html += `<script>
    async function updateStatus(id) {
      const status = document.getElementById('status-' + id).value;
      await fetch('/admin/pedidos/' + id + '/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      alert('Estado actualizado');
    }
  </script>`;

  res.send(html);
});

app.post('/admin/pedidos/:id/status', async (req, res) => {
  const { status } = req.body;
  await orders.updateStatus(parseInt(req.params.id), status);
  res.json({ ok: true });
});

app.get('/admin/productos', async (_, res) => {
  const products = await catalog.getAllProducts();
  let html = '<div class="card"><h2>Productos</h2><table><tr><th>ID</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Disponible</th></tr>';

  for (const p of products) {
    html += `<tr><td>${p.id}</td><td>${p.name}</td><td>${p.category}</td><td>$${p.price.toFixed(2)}</td><td>${p.available ? '✅' : '❌'}</td></tr>`;
  }

  html += '</table></div>';

  html += `<div class="card"><h3>Agregar Producto</h3>
    <form id="productForm">
      <label>Nombre: <input name="name" required></label>
      <label>Descripción: <textarea name="description"></textarea></label>
      <label>Precio: <input name="price" type="number" step="0.01" required></label>
      <label>Categoría: <input name="category" required></label>
      <label>URL Imagen: <input name="imageUrl"></label>
      <button class="btn" type="submit" style="margin-top:0.5rem">Agregar</button>
    </form>
    <script>
      document.getElementById('productForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const data = Object.fromEntries(fd.entries());
        data.price = parseFloat(data.price);
        await fetch('/admin/productos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        alert('Producto agregado');
        location.reload();
      };
    </script>
  </div>`;

  res.send(html);
});

app.post('/admin/productos', async (req, res) => {
  await catalog.addProduct({
    name: req.body.name,
    description: req.body.description || '',
    price: parseFloat(req.body.price),
    category: req.body.category || 'General',
    imageUrl: req.body.imageUrl || undefined,
    available: true,
  });
  res.json({ ok: true });
});

const PORT = 4000 + (clientId ? parseInt(clientId.replace(/\D/g, '')) || 0 : 0);
app.listen(PORT, () => {
  console.log(`📊 Panel admin: http://localhost:${PORT}/admin`);
  console.log(`   Cliente: ${config.id}`);
});
