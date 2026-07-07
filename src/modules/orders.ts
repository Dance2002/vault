import initSqlJs, { Database as SqlJsDb } from 'sql.js';
import fs from 'fs';
import path from 'path';

export interface Order {
  id: number;
  customerPhone: string;
  customerName: string;
  items: string;
  total: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

class OrdersModule {
  private db!: SqlJsDb;
  private dbPath: string;
  private ready: Promise<void>;

  constructor(clientId: string) {
    const dir = path.join(__dirname, '..', '..', 'data');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.dbPath = path.join(dir, `${clientId}_orders.db`);
    this.ready = this.initialize();
  }

  private async initialize(): Promise<void> {
    const SQL = await initSqlJs();
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
    }

    this.db.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_phone TEXT NOT NULL,
        customer_name TEXT NOT NULL DEFAULT '',
        items TEXT NOT NULL DEFAULT '',
        total REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      )
    `);
    this.save();
  }

  private save(): void {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
  }

  private async ensureReady(): Promise<void> {
    await this.ready;
  }

  async createOrder(phone: string, name: string, items: string, total: number, notes?: string): Promise<Order> {
    await this.ensureReady();
    this.db.run(
      `INSERT INTO orders (customer_phone, customer_name, items, total, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [phone, name, items, total, notes || '']
    );
    this.save();

    const stmt = this.db.prepare('SELECT * FROM orders WHERE id = last_insert_rowid()');
    stmt.step();
    const row = stmt.getAsObject() as Record<string, unknown>;
    stmt.free();
    return this.mapRow(row);
  }

  async getOrdersByPhone(phone: string): Promise<Order[]> {
    await this.ensureReady();
    const stmt = this.db.prepare('SELECT * FROM orders WHERE customer_phone = ? ORDER BY id DESC');
    stmt.bind([phone]);
    const orders: Order[] = [];
    while (stmt.step()) {
      orders.push(this.mapRow(stmt.getAsObject() as Record<string, unknown>));
    }
    stmt.free();
    return orders;
  }

  async getAllOrders(status?: string): Promise<Order[]> {
    await this.ensureReady();
    let stmt: import('sql.js').Statement;
    if (status) {
      stmt = this.db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC');
      stmt.bind([status]);
    } else {
      stmt = this.db.prepare('SELECT * FROM orders ORDER BY id DESC');
    }

    const orders: Order[] = [];
    while (stmt.step()) {
      orders.push(this.mapRow(stmt.getAsObject() as Record<string, unknown>));
    }
    stmt.free();
    return orders;
  }

  async updateStatus(orderId: number, status: Order['status']): Promise<void> {
    await this.ensureReady();
    this.db.run(
      "UPDATE orders SET status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?",
      [status, orderId]
    );
    this.save();
  }

  formatOrderConfirmation(order: Order): string {
    return `✅ *Pedido Confirmado #${order.id}*\n\n` +
      `📋 *Productos:*\n${order.items}\n\n` +
      `💰 *Total: $${order.total.toFixed(2)}*\n` +
      `📅 ${order.createdAt}\n\n` +
      `Te notificaremos cuando esté listo. Gracias por tu compra 🙌`;
  }

  async close(): Promise<void> {
    await this.ensureReady();
    this.save();
    this.db.close();
  }

  private mapRow(row: Record<string, unknown>): Order {
    return {
      id: row.id as number,
      customerPhone: row.customer_phone as string,
      customerName: row.customer_name as string,
      items: row.items as string,
      total: row.total as number,
      status: row.status as Order['status'],
      notes: row.notes as string,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }
}

export { OrdersModule };
