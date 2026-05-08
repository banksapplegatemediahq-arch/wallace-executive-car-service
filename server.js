require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');
const { sendBookingNotification, sendClientConfirmation } = require('./mailer');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'wallace2026';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Booking submission ──────────────────────────────────────────────────────
app.post('/api/bookings', async (req, res) => {
  const {
    service_type, pickup_date, pickup_time, pickup_address, dropoff_address,
    passengers, flight_number, client_name, client_email, client_phone,
    special_requests, estimated_price
  } = req.body;

  if (!service_type || !pickup_date || !pickup_time || !pickup_address ||
      !dropoff_address || !client_name || !client_email || !client_phone) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const code = db.createBooking({
      service_type, pickup_date, pickup_time, pickup_address, dropoff_address,
      passengers: parseInt(passengers) || 1, flight_number: flight_number || null,
      client_name, client_email, client_phone,
      special_requests: special_requests || null,
      estimated_price: estimated_price || null
    });

    const booking = db.getBookingByCode(code);

    // Fire emails without blocking the response
    Promise.all([
      sendBookingNotification(booking),
      sendClientConfirmation(booking)
    ]).catch(err => console.error('[mailer error]', err.message));

    res.json({ success: true, confirmation_code: code });
  } catch (err) {
    console.error('[booking error]', err);
    res.status(500).json({ error: 'Could not save booking' });
  }
});

// ── Admin auth ──────────────────────────────────────────────────────────────
app.post('/api/admin/login', (req, res) => {
  if (req.body.password === ADMIN_PASSWORD) {
    res.json({ token: Buffer.from(`admin:${Date.now()}`).toString('base64') });
  } else {
    res.status(401).json({ error: 'Wrong password' });
  }
});

function adminAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = Buffer.from(auth, 'base64').toString();
    if (decoded.startsWith('admin:')) return next();
  } catch {}
  res.status(401).json({ error: 'Unauthorized' });
}

// ── Admin routes ────────────────────────────────────────────────────────────
app.get('/api/admin/bookings', adminAuth, (req, res) => {
  res.json(db.getAllBookings(req.query.status));
});

app.get('/api/admin/stats', adminAuth, (req, res) => {
  res.json(db.getStats());
});

app.patch('/api/admin/bookings/:id', adminAuth, (req, res) => {
  const { status, notes } = req.body;
  db.updateStatus(req.params.id, status, notes);
  res.json({ success: true });
});

// ── SPA fallback ────────────────────────────────────────────────────────────
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public/admin.html')));

app.listen(PORT, () => {
  console.log(`\n  Wallace Executive Car Service`);
  console.log(`  ─────────────────────────────`);
  console.log(`  Website:  http://localhost:${PORT}`);
  console.log(`  Admin:    http://localhost:${PORT}/admin`);
  console.log(`  Password: ${ADMIN_PASSWORD}\n`);
});
