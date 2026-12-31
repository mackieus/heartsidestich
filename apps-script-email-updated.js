// Heartside Stitch — order email relay via Gmail (Google Apps Script), updated Dec 20, 2026
// Paste this whole file over the existing "Heartside Stitch Order Email" script
// at script.google.com (signed in as heartsidestitch@gmail.com), then:
// Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
// Keep "Execute as: Me" and "Who has access: Anyone". The /exec URL does not
// change, so EMAIL_WEBHOOK_URL in the Cloudflare Worker needs no edit.
//
// What changed vs the Nov 5 version:
//  - Buyer gets the branded HTML confirmation (the Dec 19 draft) built from the
//    Worker's buyerConfirmation payload, with a plain-text fallback.
//  - Seller notification uses the Worker's readable summaryText.
//  - Old payloads (no buyerConfirmation) still work, and crewneck lines are
//    priced at $48.99 instead of the old hardcoded $24.99.
// Dedupe by Square payment ID is unchanged.
const SELLER_EMAIL = 'heartsidestitch@gmail.com';

function money(cents) { return '$' + (cents / 100).toFixed(2); }
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function buyerHtml(f) {
  var discountRow = f.discount
    ? '<tr><td>Discount (' + esc(f.promoCode) + ')</td><td align="right">−' + esc(f.discount) + '</td></tr>'
    : '';
  var items = (f.itemLines || []).map(esc).join('<br>');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background:#faf9f5;font-family:Georgia,serif;color:#1b2534">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f5"><tr><td align="center" style="padding:24px 12px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e4e0d6;border-radius:14px;overflow:hidden">' +
    '<tr><td style="background:#142b50;padding:22px 28px"><span style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:.08em">HEARTSIDE STITCH</span><br>' +
    '<span style="color:#c8d2e0;font-size:12.5px">Embroidered shirts &amp; sweatshirts · Based in Raleigh, NC</span></td></tr>' +
    '<tr><td style="padding:26px 28px 8px">' +
    '<h1 style="font-size:24px;margin:0 0 10px;color:#142b50">Thank you — your order is confirmed.</h1>' +
    '<p style="font-size:15px;line-height:1.65;margin:0 0 14px">Hi ' + esc(f.firstName) + ', thanks for ordering from Heartside Stitch. Your order is confirmed and will be embroidered to order just for you.</p>' +
    '<p style="font-size:14px;margin:0 0 18px"><strong>Order reference:</strong> ' + esc(f.orderReference) + '<br>' +
    '<span style="color:#677080">Keep this reference for any questions about your order. Your Square payment receipt is a separate email from Square.</span></p>' +
    '<h2 style="font-size:16px;margin:18px 0 8px;color:#142b50">Your items</h2>' +
    '<p style="font-size:15px;line-height:1.7;margin:0">' + items + '</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;margin:16px 0;line-height:1.8">' +
    '<tr><td>Merchandise</td><td align="right">' + esc(f.merchandise) + '</td></tr>' + discountRow +
    '<tr><td>Shipping</td><td align="right">' + esc(f.shipping) + '</td></tr>' +
    '<tr><td style="border-top:1px solid #e4e0d6;padding-top:6px"><strong>Total charged</strong></td>' +
    '<td align="right" style="border-top:1px solid #e4e0d6;padding-top:6px"><strong>' + esc(f.total) + '</strong></td></tr></table>' +
    '<h2 style="font-size:16px;margin:18px 0 8px;color:#142b50">When will it arrive?</h2>' +
    '<p style="font-size:15px;line-height:1.65;margin:0 0 14px">' + esc(f.timeline) + ' Most orders arrive within about 2–3 weeks of ordering. We\'ll email you tracking as soon as your order ships.</p>' +
    '<h2 style="font-size:16px;margin:18px 0 8px;color:#142b50">Shipping to</h2>' +
    '<p style="font-size:15px;line-height:1.65;margin:0 0 18px">' + esc(f.shipName) + '<br>' + esc(f.shipAddress) + '</p>' +
    '<p style="font-size:14px;line-height:1.65;margin:0 0 6px">Questions about your order? Reply to this email or write to ' +
    '<a href="mailto:heartsidestitch@gmail.com" style="color:#7a3b2e">heartsidestitch@gmail.com</a>.</p>' +
    '<p style="font-size:13.5px;line-height:1.65;color:#677080;margin:0 0 18px">Shipping details: ' +
    '<a href="https://heartsidestitch.com/shipping.html" style="color:#7a3b2e">heartsidestitch.com/shipping</a> · Returns &amp; damaged items: ' +
    '<a href="https://heartsidestitch.com/returns.html" style="color:#7a3b2e">heartsidestitch.com/returns</a> — if anything arrives damaged or wrong, tell us within 14 days and we\'ll make it right.</p>' +
    '</td></tr>' +
    '<tr><td style="background:#faf9f5;border-top:1px solid #e4e0d6;padding:16px 28px;font-size:12.5px;color:#677080">© Heartside Stitch · Based in Raleigh, NC · Made to order by our production partner<br>' +
    'Also on <a href="https://heartsidestitch.etsy.com" style="color:#7a3b2e">Etsy</a> · Wholesale via ' +
    '<a href="https://heartsidestitch.faire.com" style="color:#7a3b2e">Faire Direct</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}

function buyerText(f) {
  var lines = [
    'HEARTSIDE STITCH',
    'Embroidered shirts & sweatshirts · Based in Raleigh, NC',
    '',
    'Thank you — your order is confirmed.',
    '',
    'Hi ' + f.firstName + ', thanks for ordering from Heartside Stitch. Your order is',
    'confirmed and will be embroidered to order just for you.',
    '',
    'Order reference: ' + f.orderReference,
    '(Keep this reference for any questions. Your Square payment receipt is a',
    'separate email from Square.)',
    '',
    'YOUR ITEMS'
  ].concat(f.itemLines || []).concat([
    '',
    'Merchandise: ' + f.merchandise
  ]);
  if (f.discount) lines.push('Discount (' + f.promoCode + '): −' + f.discount);
  lines = lines.concat([
    'Shipping: ' + f.shipping,
    'Total charged: ' + f.total,
    '',
    'WHEN WILL IT ARRIVE?',
    f.timeline + ' Most orders arrive within about 2–3 weeks',
    'of ordering. We\'ll email you tracking as soon as your order ships.',
    '',
    'SHIPPING TO',
    f.shipName,
    f.shipAddress,
    '',
    'Questions? Reply to this email or write to heartsidestitch@gmail.com.',
    'Shipping: https://heartsidestitch.com/shipping.html',
    'Returns & damaged items: https://heartsidestitch.com/returns.html — if',
    'anything arrives damaged or wrong, tell us within 14 days and we\'ll make',
    'it right.',
    '',
    '© Heartside Stitch · Based in Raleigh, NC · Made to order by our',
    'production partner · Etsy: https://heartsidestitch.etsy.com'
  ]);
  return lines.join('\n');
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const order = data.order || {};
    const buyer = order.buyer || {};
    if (!order.squarePaymentId || !buyer.email || !Array.isArray(order.items)) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Invalid order' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const props = PropertiesService.getScriptProperties();
    const key = 'order_' + order.squarePaymentId;
    if (props.getProperty(key)) {
      return ContentService.createTextOutput(JSON.stringify({ ok: true, duplicate: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const total = money(order.totalCents || 0);
    const bc = data.buyerConfirmation;
    if (bc && bc.fields) {
      GmailApp.sendEmail(bc.to || buyer.email, bc.subject || ('Your Heartside Stitch order is confirmed — ' + total),
        buyerText(bc.fields),
        { name: 'Heartside Stitch', replyTo: SELLER_EMAIL, htmlBody: buyerHtml(bc.fields) });
    } else {
      // Fallback for old payloads without buyerConfirmation.
      const lines = order.items.map(function (i) {
        var unit = i.garment === 'crewneck' ? 4899 : 2499;
        return i.quantity + 'x ' + i.name + ' (' + i.size + ') — ' + money(i.quantity * unit);
      }).join('\n');
      const shipTo = [buyer.fullName, buyer.address1, buyer.address2 || '',
        buyer.city + ', ' + buyer.state + ' ' + buyer.postalCode].filter(Boolean).join('\n');
      const buyerBody = 'Thank you for your Heartside Stitch order!\n\nPayment: COMPLETED — ' + total +
        '\nSquare payment ID: ' + order.squarePaymentId + '\n\n' + lines +
        '\nMerchandise: ' + money(order.merchandiseCents || 0) +
        '\nShipping: ' + money(order.shippingCents || 0) + '\nTotal: ' + total +
        '\n\nShip to:\n' + shipTo +
        '\n\nMade to order — please allow 7–10 business days for your order to be made, plus transit time for delivery.' +
        '\nWe will email you when your order ships. Questions? Reply to this email or write to heartsidestitch@gmail.com.';
      GmailApp.sendEmail(buyer.email, 'Your Heartside Stitch order is confirmed — ' + total, buyerBody,
        { name: 'Heartside Stitch', replyTo: SELLER_EMAIL });
    }
    const sellerBody = data.summaryText ||
      ('New Heartside Stitch order\nSquare payment ID: ' + order.squarePaymentId +
       '\nBuyer: ' + buyer.fullName + ' <' + buyer.email + '>\nTotal: ' + total);
    GmailApp.sendEmail(SELLER_EMAIL,
      'New Heartside Stitch order ' + order.squarePaymentId + ' — ' + total, sellerBody,
      { name: 'Heartside Stitch' });
    props.setProperty(key, new Date().toISOString());
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
