import initSqlJs, { Database as SqlJsDb } from 'sql.js';
import fs from 'fs';
import path from 'path';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl?: string;
  available: boolean;
}

class CatalogModule {
  private db!: SqlJsDb;
  private dbPath: string;
  private ready: Promise<void>;

  constructor(clientId: string) {
    const dir = path.join(__dirname, '..', '..', 'data');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.dbPath = path.join(dir, `${clientId}_catalog.db`);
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
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price REAL NOT NULL,
        category TEXT NOT NULL DEFAULT 'General',
        image_url TEXT,
        available INTEGER NOT NULL DEFAULT 1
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

  async getAllProducts(): Promise<Product[]> {
    await this.ensureReady();
    const stmt = this.db.prepare('SELECT * FROM products WHERE available = 1 ORDER BY category, name');
    const products: Product[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as Record<string, unknown>;
      products.push(this.mapRow(row));
    }
    stmt.free();
    return products;
  }

  async getByCategory(category: string): Promise<Product[]> {
    await this.ensureReady();
    const stmt = this.db.prepare('SELECT * FROM products WHERE available = 1 AND category = ? ORDER BY name');
    stmt.bind([category]);
    const products: Product[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as Record<string, unknown>;
      products.push(this.mapRow(row));
    }
    stmt.free();
    return products;
  }

  async getCategories(): Promise<string[]> {
    await this.ensureReady();
    const stmt = this.db.prepare('SELECT DISTINCT category FROM products WHERE available = 1 ORDER BY category');
    const cats: string[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as Record<string, unknown>;
      cats.push(row.category as string);
    }
    stmt.free();
    return cats;
  }

  async getById(id: number): Promise<Product | undefined> {
    await this.ensureReady();
    const stmt = this.db.prepare('SELECT * FROM products WHERE id = ?');
    stmt.bind([id]);
    if (stmt.step()) {
      const row = stmt.getAsObject() as Record<string, unknown>;
      stmt.free();
      return this.mapRow(row);
    }
    stmt.free();
    return undefined;
  }

  async addProduct(product: Omit<Product, 'id'>): Promise<void> {
    await this.ensureReady();
    this.db.run(
      'INSERT INTO products (name, description, price, category, image_url, available) VALUES (?, ?, ?, ?, ?, ?)',
      [product.name, product.description, product.price, product.category, product.imageUrl ?? null, product.available ? 1 : 0]
    );
    this.save();
  }

  async formatCatalog(): Promise<string> {
    const products = await this.getAllProducts();
    if (products.length === 0) {
      return '📭 No hay productos disponibles en este momento.';
    }

    const categories = await this.getCategories();
    let catalog = '🛍️ *Nuestro Catálogo*\n\n';

    for (const cat of categories) {
      catalog += `📂 *${cat}*\n`;
      const items = products.filter((p) => p.category === cat);
      for (const item of items) {
        catalog += `  • ${item.name} - $${item.price.toFixed(2)}\n`;
        if (item.description) catalog += `    ${item.description}\n`;
      }
      catalog += '\n';
    }

    catalog += 'Para pedir, escribe el nombre del producto o di "Quiero ordenar"';
    return catalog;
  }

  async close(): Promise<void> {
    await this.ensureReady();
    this.save();
    this.db.close();
  }

  private mapRow(row: Record<string, unknown>): Product {
    return {
      id: row.id as number,
      name: row.name as string,
      description: row.description as string,
      price: row.price as number,
      category: row.category as string,
      imageUrl: row.image_url as string | undefined,
      available: (row.available as number) === 1,
    };
  }
}

export { CatalogModule };
