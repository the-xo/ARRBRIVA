import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, initSchema, seedInitialData } from './server/db';
import { extractAuth } from './server/auth';
import storefrontRoutes from './server/routes/storefront';
import customerRoutes from './server/routes/customer';
import adminRoutes from './server/routes/admin';

initSchema();
seedInitialData();

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // Razorpay Webhook endpoint MUST read raw body before express.json() parses it
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
      if (!webhookSecret) {
        res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
        return;
      }
      const signature = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
        return;
      }

      const event = JSON.parse(rawBody.toString('utf8')) as {
        event?: string;
        payload?: {
          payment?: { entity?: { id?: string; order_id?: string; status?: string; amount?: number } };
          refund?: { entity?: { payment_id?: string; amount?: number; status?: string } };
        };
      };

      const eventId = String(req.headers['x-razorpay-event-id'] || `${event.event}:${event.payload?.payment?.entity?.id || ''}`);
      if (eventId) {
        const dup = db.prepare('SELECT id FROM payments WHERE webhook_event_id = ?').get(eventId);
        if (dup) {
          res.json({ status: 'duplicate_ignored' });
          return;
        }
      }

      const paymentEntity = event.payload?.payment?.entity;
      if (paymentEntity?.order_id) {
        const paymentRec = db
          .prepare('SELECT * FROM payments WHERE gateway_order_id = ?')
          .get(paymentEntity.order_id) as { id: number; order_id: number } | undefined;

        if (paymentRec) {
          if (event.event === 'payment.captured') {
            db.prepare(
              `UPDATE payments SET gateway_payment_id = ?, status = 'paid', webhook_event_id = ?, raw_response_json = ?, updated_at = datetime('now')
               WHERE id = ?`
            ).run(paymentEntity.id || null, eventId || null, rawBody.toString('utf8'), paymentRec.id);
            db.prepare(
              'UPDATE orders SET payment_status = \'paid\', order_status = CASE WHEN order_status = \'Order Placed\' THEN \'Confirmed\' ELSE order_status END, updated_at = datetime(\'now\') WHERE id = ?'
            ).run(paymentRec.order_id);
          } else if (event.event === 'payment.failed') {
            db.prepare(
              'UPDATE payments SET status = \'failed\', webhook_event_id = ?, updated_at = datetime(\'now\') WHERE id = ?'
            ).run(eventId || null, paymentRec.id);
            db.prepare(
              'UPDATE orders SET payment_status = \'failed\', updated_at = datetime(\'now\') WHERE id = ? AND payment_status = \'pending\''
            ).run(paymentRec.order_id);
          } else if (event.event === 'refund.processed' && event.payload?.refund?.entity) {
            const refund = event.payload.refund.entity;
            db.prepare(
              `UPDATE payments SET refund_status = 'processed', refund_amount = ?, status = 'refunded', webhook_event_id = ?, updated_at = datetime('now')
               WHERE id = ?`
            ).run((refund.amount ?? 0) / 100, eventId || null, paymentRec.id);
            db.prepare(
              'UPDATE orders SET payment_status = \'refunded\', updated_at = datetime(\'now\') WHERE id = ?'
            ).run(paymentRec.order_id);
          }
        }
      }

      res.json({ status: 'ok' });
    }
  );

  app.use(express.json({ limit: '8mb' }));
  app.use(extractAuth);

  // Serve public assets & user uploads
  app.use(express.static(path.resolve(process.cwd(), 'public')));
  app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src', 'assets')));

  // SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const products = db.prepare('SELECT slug, updated_at FROM products WHERE is_active = 1').all() as {
      slug: string;
      updated_at: string;
    }[];
    const categories = db.prepare('SELECT slug FROM categories WHERE is_active = 1').all() as { slug: string }[];
    const staticPaths = ['/', '/shop', '/about', '/contact', '/faqs', '/shipping-policy', '/return-policy', '/privacy-policy', '/terms', '/track-order'];

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
      ...categories.map((c) => `<url><loc>${baseUrl}/category/${c.slug}</loc></url>`),
      ...products.map((p) => `<url><loc>${baseUrl}/product/${p.slug}</loc></url>`),
    ].join('');

    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });

  // Mount API routes
  app.use('/api', storefrontRoutes);
  app.use('/api', customerRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  }

  // Global error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[server error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARRBRIVA full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
