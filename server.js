
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH || '';
const DATA = path.join(VOLUME || path.join(ROOT, 'data'), 'store.json');
const UPLOADS = path.join(VOLUME || ROOT, 'uploads');
const BACKUPS = path.join(VOLUME || ROOT, 'backups');

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'HieuSport@2026';
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || '';
const SESSION_SECRET = process.env.SESSION_SECRET || '';

if (IS_PROD && (!ADMIN_PASSWORD_HASH || !SESSION_SECRET || ADMIN_PASSWORD === 'HieuSport@2026')) {
  console.error('THIEU CAU HINH BAO MAT: production can ADMIN_PASSWORD_HASH va SESSION_SECRET rieng.');
  process.exit(1);
}

const rateBuckets = new Map();
const sessions = new Map();

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  let x = rateBuckets.get(key);

  if (!x || now - x.start > windowMs) {
    x = { start: now, count: 0 };
  }

  x.count++;
  rateBuckets.set(key, x);

  if (rateBuckets.size > 10000) {
    for (const [k, v] of rateBuckets) {
      if (now - v.start > windowMs * 2) rateBuckets.delete(k);
    }
  }

  return x.count <= limit;
}

function verifyPassword(input) {
  if (!ADMIN_PASSWORD_HASH) {
    return !IS_PROD && input === ADMIN_PASSWORD;
  }

  try {
    const [scheme, iterations, salt, expected] = ADMIN_PASSWORD_HASH.split('$');

    if (scheme !== 'pbkdf2') return false;

    const actual = crypto.pbkdf2Sync(
      input,
      salt,
      Number(iterations),
      32,
      'sha256'
    ).toString('hex');

    const a = Buffer.from(actual, 'hex');
    const b = Buffer.from(expected, 'hex');

    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

for (const d of [path.dirname(DATA), UPLOADS, BACKUPS]) {
  fs.mkdirSync(d, { recursive: true });
}

function initial() {
  return {
    products: [],
    orders: [],
    settings: {
      storeName: 'HIEUSPORT',
      hotline: '0900 000 000',
      announcement: 'Chào mừng bạn đến với HIEUSPORT',
      logoUrl: '',
      heroBackgroundUrl: '',
      address: '',
      email: '',
      shippingNote: 'Phí vận chuyển sẽ được xác nhận khi đặt hàng.'
    },
    inventoryLogs: []
  };
}

function save(d) {
  const tmp = DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2), 'utf8');
  fs.renameSync(tmp, DATA);
}

function load() {
  try {
    if (!fs.existsSync(DATA)) {
      const s = initial();
      save(s);
      return s;
    }

    const d = JSON.parse(fs.readFileSync(DATA, 'utf8'));

    return {
      ...initial(),
      ...d,
      products: Array.isArray(d.products) ? d.products : [],
      orders: Array.isArray(d.orders) ? d.orders : [],
      inventoryLogs: Array.isArray(d.inventoryLogs) ? d.inventoryLogs : []
    };
  } catch (e) {
    console.error('Không đọc được data/store.json:', e.message);
    process.exit(1);
  }
}

let db = load();

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function send(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY'
  });

  res.end(JSON.stringify(data));
}

function readBody(req, limit = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let failed = false;

    req.on('data', c => {
      if (failed) return;

      size += c.length;

      if (size > limit) {
        failed = true;
        reject(new Error('Dữ liệu vượt quá giới hạn cho phép.'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });

    req.on('end', () => {
      if (failed) return;

      try {
        resolve(
          chunks.length
            ? JSON.parse(Buffer.concat(chunks).toString('utf8'))
            : {}
        );
      } catch {
        reject(new Error('Dữ liệu gửi lên không hợp lệ.'));
      }
    });

    req.on('error', reject);
  });
}

function auth(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const lastSeen = sessions.get(token);

  if (!lastSeen) return false;

  if (Date.now() - lastSeen > 12 * 60 * 60 * 1000) {
    sessions.delete(token);
    return false;
  }

  sessions.set(token, Date.now());
  return true;
}

function guard(req, res) {
  if (!auth(req)) {
    send(res, 401, {
      error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'
    });
    return false;
  }

  return true;
}

function str(v, max = 300) {
  return String(v ?? '').trim().slice(0, max);
}

function productInput(b, old = {}) {
  const name = str(b.name ?? old.name, 180);
  const cat = str(b.cat ?? old.cat, 80);
  const price = Number(b.price ?? old.price);
  const stock = Number(b.stock ?? old.stock ?? 0);

  if (
    !name ||
    !cat ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    throw Error('Tên, danh mục, giá và tồn kho chưa hợp lệ.');
  }

  return {
    ...old,
    ...b,
    name,
    cat,
    sub: str(b.sub ?? old.sub, 100),
    price,
    old: Math.max(0, Number(b.old ?? old.old ?? price) || 0),
    stock,
    img: str(b.img ?? old.img, 1500),
    badge: str(b.badge ?? old.badge, 40),
    code: str(b.code ?? old.code, 60) || ('HS-' + Date.now()),
    sizes: Array.isArray(b.sizes)
      ? b.sizes.map(x => str(x, 30)).slice(0, 30)
      : (old.sizes || ['Free size']),
    specs: Array.isArray(b.specs) ? b.specs : (old.specs || []),
    more: Array.isArray(b.more) ? b.more : (old.more || []),
    active: b.active === undefined ? old.active !== false : !!b.active
  };
}

function staticFile(res, root, rel) {
  const base = path.resolve(root);
  const file = path.resolve(base, '.' + rel);

  if (!file.startsWith(base + path.sep) && file !== base) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(file, (e, b) => {
    if (e) {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      return res.end('Không tìm thấy trang.');
    }

    const ext = path.extname(file).toLowerCase();

    res.writeHead(200, {
      'Content-Type': mime[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN'
    });

    res.end(b);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const u = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(u.pathname);

  try {
    // KIỂM TRA HỆ THỐNG
    if (req.method === 'GET' && p === '/api/health') {
      return send(res, 200, {
        ok: true,
        app: 'HIEUSPORT',
        version: '5.1-branding-security-baseline',
        storage: 'JSON local (migration to PostgreSQL is a separate deployment step)',
        production: IS_PROD,
        adminSeparateFolder: fs.existsSync(path.join(ROOT, 'admin', 'index.html'))
      });
    }

    // ĐĂNG NHẬP
    if (req.method === 'POST' && p === '/api/login') {
      const ip = req.socket.remoteAddress || 'unknown';

      if (!rateLimit('login:' + ip, 10, 10 * 60 * 1000)) {
        return send(res, 429, {
          error: 'Bạn đăng nhập quá nhiều lần. Vui lòng thử lại sau.'
        });
      }

      const b = await readBody(req, 20 * 1024);
      const username = str(b.username, 100);
      const password = String(b.password || '');

      if (username !== ADMIN_USER || !verifyPassword(password)) {
        return send(res, 401, {
          error: 'Tên đăng nhập hoặc mật khẩu không chính xác.'
        });
      }

      const token = crypto.randomBytes(48).toString('hex');
      sessions.set(token, Date.now());

      return send(res, 200, { ok: true, token });
    }

    // ĐĂNG XUẤT
    if (req.method === 'POST' && p === '/api/logout') {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : '';

      if (token) sessions.delete(token);

      return send(res, 200, { ok: true });
    }

    // SẢN PHẨM CÔNG KHAI
    if (req.method === 'GET' && p === '/api/products') {
      return send(
        res,
        200,
        db.products.filter(x => x.active !== false)
      );
    }

    // CÀI ĐẶT CÔNG KHAI
    if (req.method === 'GET' && p === '/api/storefront/settings') {
      const s = db.settings || {};

      return send(res, 200, {
        storeName: s.storeName || 'HIEUSPORT',
        hotline: s.hotline || '',
        announcement: s.announcement || '',
        logoUrl: s.logoUrl || '',
        heroBackgroundUrl: s.heroBackgroundUrl || '',
        address: s.address || '',
        email: s.email || '',
        shippingNote: s.shippingNote || ''
      });
    }

    // TRA CỨU ĐƠN HÀNG
    if (req.method === 'GET' && p === '/api/orders/track') {
      const ip = req.socket.remoteAddress || 'unknown';

      if (!rateLimit('track:' + ip, 20, 10 * 60 * 1000)) {
        return send(res, 429, {
          error: 'Bạn tra cứu quá nhiều lần. Vui lòng thử lại sau.'
        });
      }

      const phone = str(u.searchParams.get('phone'), 40).replace(/\D/g, '');
      const orderId = str(u.searchParams.get('orderId'), 80);

      if (phone.length < 8) {
        return send(res, 400, {
          error: 'Vui lòng nhập số điện thoại hợp lệ (ít nhất 8 chữ số).'
        });
      }

      if (IS_PROD && !orderId) {
        return send(res, 400, {
          error: 'Vui lòng nhập thêm mã đơn hàng để bảo vệ thông tin cá nhân.'
        });
      }

      const orders = db.orders
        .filter(o =>
          String(o.phone || '').replace(/\D/g, '') === phone &&
          (!orderId || o.id === orderId)
        )
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      if (!orders.length) {
        return send(res, 404, {
          error: 'Không tìm thấy đơn hàng nào với số điện thoại này.'
        });
      }

      return send(res, 200, {
        orders: orders.map(order => ({
          id: order.id,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt || null,
          status: order.status,
          items: order.items,
          total: order.total,
          payment: order.payment,
          customerName: order.customerName,
          address: order.address,
          cancelRequest: order.cancelRequest || null,
          cancelReason: order.cancelReason || '',
          statusHistory: order.statusHistory || []
        }))
      });
    }

    // KHÁCH GỬI YÊU CẦU HỦY ĐƠN
    if (req.method === 'POST' && /^\/api\/orders\/[^/]+\/cancel$/.test(p)) {
      const id = p.split('/')[3];
      const b = await readBody(req);
      const phone = str(b.phone, 40).replace(/\D/g, '');

      const o = db.orders.find(x =>
        x.id === id &&
        String(x.phone || '').replace(/\D/g, '') === phone
      );

      if (!o) {
        return send(res, 404, {
          error: 'Không tìm thấy đơn hàng phù hợp với số điện thoại.'
        });
      }

      if (['Đã hủy', 'Đã giao', 'Hoàn thành'].includes(o.status)) {
        return send(res, 400, {
          error: 'Đơn hàng ở trạng thái hiện tại không thể hủy.'
        });
      }

      if (o.cancelRequest?.status === 'Chờ xử lý') {
        return send(res, 409, {
          error: 'Đơn hàng đã có yêu cầu hủy đang chờ cửa hàng xử lý.'
        });
      }

      const reason = str(b.reason, 300) || 'Khách hàng yêu cầu hủy';
      const now = new Date().toISOString();

      if (o.status === 'Mới') {
        o.status = 'Đã hủy';
        o.cancelReason = reason;
        o.cancelledAt = now;

        for (const line of o.items) {
          const prod = db.products.find(x => x.id === line.productId);

          if (prod) {
            prod.stock = (prod.stock || 0) + line.qty;

            db.inventoryLogs.unshift({
              id: crypto.randomUUID(),
              date: now,
              productId: prod.id,
              productName: prod.name,
              type: 'return',
              change: line.qty,
              note: 'Khách hủy đơn ' + o.id
            });
          }
        }

        (o.statusHistory || (o.statusHistory = [])).push({
          status: 'Đã hủy',
          date: now,
          note: reason,
          by: 'Khách hàng'
        });
      } else {
        o.cancelRequest = {
          status: 'Chờ xử lý',
          reason,
          requestedAt: now
        };

        (o.statusHistory || (o.statusHistory = [])).push({
          status: o.status,
          note: 'Khách gửi yêu cầu hủy: ' + reason,
          date: now,
          by: 'Khách hàng'
        });
      }

      o.updatedAt = now;
      save(db);

      return send(res, 200, {
        ok: true,
        status: o.status,
        cancelRequest: o.cancelRequest || null,
        message: o.status === 'Đã hủy'
          ? 'Đã hủy đơn hàng và hoàn kho.'
          : 'Đã gửi yêu cầu hủy. Cửa hàng sẽ kiểm tra và phản hồi.'
      });
    }

    // TẠO ĐƠN HÀNG
    if (req.method === 'POST' && p === '/api/orders') {
      const ip = req.socket.remoteAddress || 'unknown';

      if (!rateLimit('order:' + ip, 10, 10 * 60 * 1000)) {
        return send(res, 429, {
          error: 'Bạn đã gửi quá nhiều đơn trong thời gian ngắn. Vui lòng thử lại sau.'
        });
      }

      const b = await readBody(req);

      if (
        !str(b.customerName, 120) ||
        !str(b.phone, 40) ||
        !str(b.address, 500) ||
        !Array.isArray(b.items) ||
        !b.items.length
      ) {
        return send(res, 400, {
          error: 'Vui lòng nhập họ tên, số điện thoại, địa chỉ và sản phẩm.'
        });
      }

      const lines = [];

      for (const line of b.items) {
        const prod = db.products.find(
          x => x.id === Number(line.id) && x.active !== false
        );
        const qty = Number(line.qty);

        if (!prod || !Number.isInteger(qty) || qty < 1 || qty > 50) {
          return send(res, 400, {
            error: 'Một sản phẩm trong giỏ hàng không hợp lệ.'
          });
        }

        if ((prod.stock || 0) < qty) {
          return send(res, 409, {
            error: `Sản phẩm “${prod.name}” không đủ tồn kho.`
          });
        }

        lines.push({
          productId: prod.id,
          name: prod.name,
          code: prod.code || '',
          price: prod.price,
          size: str(line.size, 30),
          qty,
          img: prod.img || ''
        });
      }

      const total = lines.reduce(
        (s, x) => s + x.price * x.qty,
        0
      );

      const now = new Date().toISOString();

      const order = {
        id: 'HS' + Date.now().toString().slice(-8) +
          crypto.randomBytes(2).toString('hex').toUpperCase(),
        createdAt: now,
        customerName: str(b.customerName, 120),
        phone: str(b.phone, 40),
        email: str(b.email, 120),
        address: str(b.address, 500),
        note: str(b.note, 1000),
        items: lines,
        total,
        status: 'Mới',
        payment: 'Thanh toán khi nhận hàng',
        statusHistory: [{
          status: 'Mới',
          date: now,
          note: 'Đơn hàng được tạo',
          by: 'Hệ thống'
        }]
      };

      for (const l of lines) {
        const prod = db.products.find(x => x.id === l.productId);
        prod.stock -= l.qty;

        db.inventoryLogs.unshift({
          id: crypto.randomUUID(),
          date: now,
          productId: prod.id,
          productName: prod.name,
          type: 'order',
          change: -l.qty,
          note: 'Đơn hàng ' + order.id
        });
      }

      db.orders.unshift(order);
      save(db);

      return send(res, 201, {
        ok: true,
        orderId: order.id,
        total
      });
    }

    // TOÀN BỘ API ADMIN ĐỀU PHẢI ĐĂNG NHẬP
    if (p.startsWith('/api/admin/')) {
      if (!guard(req, res)) return;

      if (req.method === 'GET' && p === '/api/admin/summary') {
        const paid = db.orders.filter(o =>
          ['Hoàn thành', 'Đã giao'].includes(o.status)
        );

        return send(res, 200, {
          products: db.products.length,
          active: db.products.filter(x => x.active !== false).length,
          orders: db.orders.length,
          pending: db.orders.filter(o =>
            ['Mới', 'Đã xác nhận'].includes(o.status)
          ).length,
          lowStock: db.products.filter(x => (x.stock || 0) <= 5).length,
          revenue: paid.reduce((s, o) => s + o.total, 0)
        });
      }

      if (req.method === 'GET' && p === '/api/admin/products') {
        return send(res, 200, db.products);
      }

      if (req.method === 'POST' && p === '/api/admin/products') {
        const b = await readBody(req);
        const id = Math.max(0, ...db.products.map(x => Number(x.id) || 0)) + 1;
        const item = productInput(b, { id });

        db.products.unshift(item);
        save(db);

        return send(res, 201, item);
      }

      let m = p.match(/^\/api\/admin\/products\/(\d+)$/);

      if (m && req.method === 'PUT') {
        const i = db.products.findIndex(x => x.id === Number(m[1]));

        if (i < 0) {
          return send(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        }

        const b = await readBody(req);
        const before = db.products[i].stock;
        const item = productInput(b, db.products[i]);

        db.products[i] = item;

        if (before !== item.stock) {
          db.inventoryLogs.unshift({
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            productId: item.id,
            productName: item.name,
            type: 'adjustment',
            change: item.stock - before,
            note: 'Điều chỉnh từ Admin'
          });
        }

        save(db);
        return send(res, 200, item);
      }

      if (m && req.method === 'DELETE') {
        const i = db.products.findIndex(x => x.id === Number(m[1]));

        if (i < 0) {
          return send(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        }

        const [removed] = db.products.splice(i, 1);
        save(db);

        return send(res, 200, {
          ok: true,
          deleted: true,
          id: removed.id
        });
      }

      if (req.method === 'GET' && p === '/api/admin/orders') {
        return send(res, 200, db.orders);
      }

      m = p.match(/^\/api\/admin\/orders\/([^/]+)\/cancel-request$/);

      if (m && req.method === 'POST') {
        const o = db.orders.find(x => x.id === m[1]);

        if (!o) {
          return send(res, 404, { error: 'Không tìm thấy đơn hàng.' });
        }

        if (!o.cancelRequest || o.cancelRequest.status !== 'Chờ xử lý') {
          return send(res, 400, {
            error: 'Đơn hàng không có yêu cầu hủy đang chờ.'
          });
        }

        const b = await readBody(req);
        const now = new Date().toISOString();

        if (b.action === 'approve') {
          if (['Đang giao', 'Đã giao', 'Hoàn thành', 'Đã hủy'].includes(o.status)) {
            return send(res, 400, {
              error: 'Đơn đã chuyển sang giao hàng hoặc kết thúc, không thể duyệt hủy.'
            });
          }

          o.status = 'Đã hủy';
          o.cancelReason = o.cancelRequest.reason;
          o.cancelledAt = now;

          for (const line of o.items) {
            const prod = db.products.find(x => x.id === line.productId);

            if (prod) {
              prod.stock = (prod.stock || 0) + line.qty;

              db.inventoryLogs.unshift({
                id: crypto.randomUUID(),
                date: now,
                productId: prod.id,
                productName: prod.name,
                type: 'return',
                change: line.qty,
                note: 'Duyệt hủy đơn ' + o.id
              });
            }
          }

          o.cancelRequest.status = 'Đã chấp nhận';
        } else if (b.action === 'reject') {
          o.cancelRequest.status = 'Từ chối';
          o.cancelRequest.rejectedAt = now;
          o.cancelRequest.adminNote = str(b.note, 300) ||
            'Cửa hàng không thể hủy đơn ở thời điểm này.';
        } else {
          return send(res, 400, { error: 'Thao tác không hợp lệ.' });
        }

        o.updatedAt = now;

        (o.statusHistory || (o.statusHistory = [])).push({
          status: o.status,
          date: now,
          note: b.action === 'approve'
            ? 'Cửa hàng đã chấp nhận yêu cầu hủy.'
            : 'Cửa hàng từ chối yêu cầu hủy: ' + (o.cancelRequest.adminNote || ''),
          by: 'Admin'
        });

        save(db);
        return send(res, 200, o);
      }

      m = p.match(/^\/api\/admin\/orders\/([^/]+)$/);

      if (m && req.method === 'PUT') {
        const o = db.orders.find(x => x.id === m[1]);

        if (!o) {
          return send(res, 404, { error: 'Không tìm thấy đơn hàng.' });
        }

        const b = await readBody(req);
        const allowed = [
          'Mới',
          'Đã xác nhận',
          'Đang chuẩn bị',
          'Đang giao',
          'Đã giao',
          'Hoàn thành',
          'Đã hủy'
        ];

        if (o.status === 'Đã hủy' && b.status !== 'Đã hủy') {
          return send(res, 400, {
            error: 'Đơn đã hủy không thể mở lại; vui lòng tạo đơn mới.'
          });
        }

        if (!allowed.includes(b.status)) {
          return send(res, 400, {
            error: 'Trạng thái đơn hàng không hợp lệ.'
          });
        }

        if (
          b.status === 'Đã hủy' &&
          ['Đang giao', 'Đã giao', 'Hoàn thành'].includes(o.status)
        ) {
          return send(res, 400, {
            error: 'Không thể hủy đơn đã chuyển sang giao hàng hoặc đã hoàn tất.'
          });
        }

        if (b.status === 'Đã hủy' && o.status !== 'Đã hủy') {
          for (const line of o.items) {
            const prod = db.products.find(x => x.id === line.productId);

            if (prod) {
              prod.stock = (prod.stock || 0) + line.qty;

              db.inventoryLogs.unshift({
                id: crypto.randomUUID(),
                date: new Date().toISOString(),
                productId: prod.id,
                productName: prod.name,
                type: 'return',
                change: line.qty,
                note: 'Hoàn kho do hủy ' + o.id
              });
            }
          }
        }

        const previous = o.status;
        o.status = b.status;
        o.updatedAt = new Date().toISOString();

        (o.statusHistory || (o.statusHistory = [])).push({
          status: o.status,
          date: o.updatedAt,
          note: 'Cập nhật trạng thái từ ' + previous + ' sang ' + o.status,
          by: 'Admin'
        });

        save(db);
        return send(res, 200, o);
      }

      if (req.method === 'GET' && p === '/api/admin/settings') {
        return send(res, 200, db.settings);
      }

      if (req.method === 'PUT' && p === '/api/admin/settings') {
        const b = await readBody(req);

        for (const k of [
          'storeName',
          'hotline',
          'announcement',
          'address',
          'email',
          'shippingNote'
        ]) {
          if (b[k] !== undefined) {
            db.settings[k] = str(
              b[k],
              k === 'announcement' || k === 'shippingNote' ? 500 : 180
            );
          }
        }

        for (const k of ['logoUrl', 'heroBackgroundUrl']) {
          if (b[k] !== undefined) {
            const v = str(b[k], 1500);

            if (
              v &&
              !(/^\/uploads\/[a-zA-Z0-9._-]+$/.test(v) || /^https:\/\//i.test(v))
            ) {
              return send(res, 400, {
                error: 'Đường dẫn hình ảnh không hợp lệ.'
              });
            }

            db.settings[k] = v;
          }
        }

        save(db);
        return send(res, 200, db.settings);
      }

      if (req.method === 'GET' && p === '/api/admin/inventory/logs') {
        return send(res, 200, db.inventoryLogs.slice(0, 300));
      }

      if (req.method === 'POST' && p === '/api/admin/inventory/adjust') {
        const b = await readBody(req);
        const prod = db.products.find(x => x.id === Number(b.productId));
        const change = Number(b.change);

        if (
          !prod ||
          !Number.isInteger(change) ||
          !change ||
          prod.stock + change < 0
        ) {
          return send(res, 400, {
            error: 'Sản phẩm hoặc số lượng điều chỉnh không hợp lệ.'
          });
        }

        prod.stock += change;

        db.inventoryLogs.unshift({
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          productId: prod.id,
          productName: prod.name,
          type: 'adjustment',
          change,
          note: str(b.note, 250) || 'Điều chỉnh kho'
        });

        save(db);
        return send(res, 200, prod);
      }

      if (req.method === 'POST' && p === '/api/admin/upload') {
        const b = await readBody(req, 4 * 1024 * 1024);
        const match = String(b.data || '').match(
          /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/
        );

        if (!match) {
          return send(res, 400, {
            error: 'Ảnh không đúng định dạng PNG, JPG hoặc WEBP.'
          });
        }

        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const buf = Buffer.from(match[2], 'base64');

        if (buf.length > 2 * 1024 * 1024) {
          return send(res, 400, { error: 'Ảnh tối đa 2 MB.' });
        }

        const name = Date.now() + '-' +
          crypto.randomBytes(4).toString('hex') + '.' + ext;

        fs.writeFileSync(path.join(UPLOADS, name), buf);

        return send(res, 201, { url: '/uploads/' + name });
      }

      // TẠO BACKUP
      if (req.method === 'POST' && p === '/api/admin/backup') {
        const name = 'hieusport-backup-' +
          new Date().toISOString().replace(/[:.]/g, '-') + '.json';

        fs.copyFileSync(DATA, path.join(BACKUPS, name));

        return send(res, 201, { ok: true, file: name });
      }

      // TẢI BACKUP - CŨNG ĐƯỢC BẢO VỆ BẰNG ĐĂNG NHẬP
      if (req.method === 'GET' && p.startsWith('/api/admin/backup/')) {
        const name = p.slice('/api/admin/backup/'.length);

        if (!/^hieusport-backup-[0-9TZ.-]+\.json$/.test(name)) {
          return send(res, 400, {
            error: 'Tên file sao lưu không hợp lệ.'
          });
        }

        const file = path.join(BACKUPS, name);

        if (!fs.existsSync(file)) {
          return send(res, 404, {
            error: 'Không tìm thấy file sao lưu.'
          });
        }

        const data = fs.readFileSync(file);

        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="' + name + '"',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        });

        return res.end(data);
      }

      return send(res, 404, { error: 'API quản trị không tồn tại.' });
    }

    // ẢNH TẢI LÊN
    if (p.startsWith('/uploads/')) {
      return staticFile(res, UPLOADS, p.slice('/uploads'.length));
    }

    // GIAO DIỆN ADMIN
    if (p === '/admin' || p === '/admin/') {
      return staticFile(res, path.join(ROOT, 'admin'), '/index.html');
    }

    if (p.startsWith('/admin/')) {
      return staticFile(
        res,
        path.join(ROOT, 'admin'),
        p.slice('/admin'.length)
      );
    }

    // GIAO DIỆN CỬA HÀNG
    return staticFile(
      res,
      path.join(ROOT, 'public'),
      p === '/' ? '/index.html' : p
    );

  } catch (e) {
    console.error('Lỗi xử lý yêu cầu:', e);

    if (!res.headersSent && !res.destroyed) {
      send(res, 500, {
        error: e.message || 'Lỗi máy chủ.'
      });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(
    `HIEUSPORT đang chạy trên cổng ${PORT}\n` +
    `Website: http://localhost:${PORT}\n` +
    `Admin: http://localhost:${PORT}/admin`
  );
});
