const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

const SERVICE_LABELS = {
  airport: 'Airport Transfer',
  hourly:  'Hourly Service',
  corporate: 'Corporate Full Day',
  event:   'Special Event',
  wedding: 'Wedding / Formal',
};

async function sendBookingNotification(booking) {
  const t = getTransporter();
  if (!t) {
    console.log('[mailer] No SMTP configured — skipping email. Booking:', booking.confirmation_code);
    return;
  }

  const service = SERVICE_LABELS[booking.service_type] || booking.service_type;
  const subject = `New Booking — ${booking.confirmation_code} | ${service}`;

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#f9f9f9;padding:32px;border-radius:8px;">
      <h2 style="color:#C9A84C;margin-bottom:4px;">New Booking Request</h2>
      <p style="color:#666;margin-top:0;">Confirmation: <strong>${booking.confirmation_code}</strong></p>
      <table style="width:100%;border-collapse:collapse;margin-top:20px;">
        ${row('Service', service)}
        ${row('Date', booking.pickup_date)}
        ${row('Time', booking.pickup_time)}
        ${row('Pickup', booking.pickup_address)}
        ${row('Dropoff', booking.dropoff_address)}
        ${row('Passengers', booking.passengers)}
        ${booking.flight_number ? row('Flight #', booking.flight_number) : ''}
        ${row('Estimate', booking.estimated_price || 'TBD')}
        <tr><td colspan="2" style="padding:12px 0;border-bottom:1px solid #eee;"><strong style="color:#333;">CLIENT</strong></td></tr>
        ${row('Name', booking.client_name)}
        ${row('Phone', booking.client_phone)}
        ${row('Email', booking.client_email)}
        ${booking.special_requests ? row('Requests', booking.special_requests) : ''}
      </table>
      <p style="margin-top:24px;font-size:13px;color:#999;">Manage bookings at your admin dashboard.</p>
    </div>
  `;

  await t.sendMail({
    from: `"${process.env.FROM_NAME || 'Wallace Executive'}" <${process.env.SMTP_USER}>`,
    to: process.env.NOTIFY_EMAIL || process.env.SMTP_USER,
    subject,
    html,
  });
}

async function sendClientConfirmation(booking) {
  const t = getTransporter();
  if (!t) return;

  const service = SERVICE_LABELS[booking.service_type] || booking.service_type;

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0A0A0A;padding:40px;border-radius:8px;color:#F5F5F0;">
      <div style="text-align:center;margin-bottom:32px;">
        <h1 style="color:#C9A84C;font-size:28px;margin-bottom:4px;">Wallace Executive</h1>
        <p style="color:#888;margin:0;letter-spacing:2px;font-size:12px;text-transform:uppercase;">Car Service · Los Angeles</p>
      </div>
      <h2 style="color:#F5F5F0;margin-bottom:8px;">Booking Received</h2>
      <p style="color:#aaa;">Thank you, ${booking.client_name}. We've received your reservation request and will confirm within 1 hour.</p>
      <div style="background:#1E1E1E;border:1px solid #333;border-radius:8px;padding:24px;margin:24px 0;">
        <p style="color:#C9A84C;font-size:12px;letter-spacing:2px;text-transform:uppercase;margin:0 0 16px;">Your Confirmation</p>
        <p style="font-size:32px;font-weight:700;color:#C9A84C;margin:0 0 16px;letter-spacing:4px;">${booking.confirmation_code}</p>
        ${rowDark('Service', service)}
        ${rowDark('Date', booking.pickup_date)}
        ${rowDark('Time', booking.pickup_time)}
        ${rowDark('Pickup', booking.pickup_address)}
        ${rowDark('Dropoff', booking.dropoff_address)}
        ${rowDark('Passengers', booking.passengers)}
        ${booking.estimated_price ? rowDark('Estimate', booking.estimated_price) : ''}
      </div>
      <p style="color:#aaa;font-size:14px;">Questions? Call or text directly. We look forward to serving you.</p>
      <div style="border-top:1px solid #333;margin-top:32px;padding-top:20px;text-align:center;">
        <p style="color:#555;font-size:12px;">Wallace Executive Car Service · Los Angeles, CA</p>
      </div>
    </div>
  `;

  await t.sendMail({
    from: `"${process.env.FROM_NAME || 'Wallace Executive Car Service'}" <${process.env.SMTP_USER}>`,
    to: booking.client_email,
    subject: `Booking Confirmed — ${booking.confirmation_code} | Wallace Executive`,
    html,
  });
}

function row(label, value) {
  return `<tr>
    <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#666;font-size:13px;width:140px;">${label}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#333;font-size:13px;">${value}</td>
  </tr>`;
}

function rowDark(label, value) {
  return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #2a2a2a;">
    <span style="color:#888;font-size:13px;">${label}</span>
    <span style="color:#F5F5F0;font-size:13px;">${value}</span>
  </div>`;
}

module.exports = { sendBookingNotification, sendClientConfirmation };
