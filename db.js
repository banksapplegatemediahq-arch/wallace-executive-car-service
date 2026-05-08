const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, 'bookings.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    confirmation_code TEXT UNIQUE NOT NULL,
    service_type TEXT NOT NULL,
    pickup_date TEXT NOT NULL,
    pickup_time TEXT NOT NULL,
    pickup_address TEXT NOT NULL,
    dropoff_address TEXT NOT NULL,
    passengers INTEGER NOT NULL DEFAULT 1,
    flight_number TEXT,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    client_phone TEXT NOT NULL,
    special_requests TEXT,
    estimated_price TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'WEC-';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

module.exports = {
  createBooking(data) {
    const code = generateCode();
    const stmt = db.prepare(`
      INSERT INTO bookings
        (confirmation_code, service_type, pickup_date, pickup_time, pickup_address,
         dropoff_address, passengers, flight_number, client_name, client_email,
         client_phone, special_requests, estimated_price)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      code, data.service_type, data.pickup_date, data.pickup_time, data.pickup_address,
      data.dropoff_address, data.passengers, data.flight_number ?? null, data.client_name,
      data.client_email, data.client_phone, data.special_requests ?? null, data.estimated_price ?? null
    );
    return code;
  },

  getAllBookings(status) {
    if (status && status !== 'all') {
      return db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY pickup_date ASC, pickup_time ASC').all(status);
    }
    return db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all();
  },

  getBookingByCode(code) {
    return db.prepare('SELECT * FROM bookings WHERE confirmation_code = ?').get(code);
  },

  updateStatus(id, status, notes) {
    db.prepare('UPDATE bookings SET status = ?, notes = ? WHERE id = ?').run(status, notes ?? null, id);
  },

  getStats() {
    return {
      total:     db.prepare("SELECT COUNT(*) as n FROM bookings").get().n,
      pending:   db.prepare("SELECT COUNT(*) as n FROM bookings WHERE status='pending'").get().n,
      confirmed: db.prepare("SELECT COUNT(*) as n FROM bookings WHERE status='confirmed'").get().n,
      completed: db.prepare("SELECT COUNT(*) as n FROM bookings WHERE status='completed'").get().n,
      today:     db.prepare("SELECT COUNT(*) as n FROM bookings WHERE date(pickup_date)=date('now')").get().n,
    };
  }
};
