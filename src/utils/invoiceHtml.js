const CLOUD_LOGO_URL = 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_420/v1797407124/yug-provision/site/site_logo.png';

export async function fetchLogoDataUrl() {
  try {
    const res = await fetch(CLOUD_LOGO_URL);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(CLOUD_LOGO_URL);
      reader.readAsDataURL(blob);
    });
  } catch {
    return CLOUD_LOGO_URL;
  }
}

export function buildStandaloneInvoiceHtml(order, settings, logoSrc = CLOUD_LOGO_URL) {
  const isPickup = order.fulfillment_type === 'pickup';
  const items = order.items || [];
  const totalMrpSavings = items.reduce(
    (s, it) => s + Math.max(0, (Number(it.mrp) || Number(it.price)) - Number(it.price)) * Number(it.qty),
    0
  );
  const totalSavings = totalMrpSavings + (Number(order.discount) || 0);

  const itemRows =
    order.order_type === 'parchhi' && items.length === 0
      ? `<tr>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">1</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">
            <strong>Kirana Parchhi Order</strong><br/>
            <span style="font-size:12px;color:#475569;white-space:pre-wrap;">${escapeHtml(order.parchhi_text || 'Handwritten Parchhi Items')}</span>
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">As per list</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;">1</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">₹${Number(order.total || 0).toFixed(2)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;">₹${Number(order.total || 0).toFixed(2)}</td>
        </tr>`
      : items
          .map((it, idx) => {
            const mrp = Number(it.mrp) || Number(it.price);
            const price = Number(it.price);
            const qty = Number(it.qty) || 1;
            return `<tr>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;color:#64748b;">${idx + 1}</td>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#0f172a;">${escapeHtml(it.product_name)}</td>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;color:#013d35;font-weight:600;">${escapeHtml(it.unit || '-')}</td>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;font-weight:700;">${qty}</td>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">
                ₹${price.toFixed(2)}
                ${mrp > price ? `<br/><span style="font-size:11px;color:#94a3b8;text-decoration:line-through;">₹${mrp.toFixed(2)}</span>` : ''}
              </td>
              <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;color:#0f172a;">₹${(price * qty).toFixed(2)}</td>
            </tr>`;
          })
          .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.order_number)} - ${escapeHtml(settings.store_name || 'Yug Provision')}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: 'Segoe UI', Arial, sans-serif; background: #f4f6f4; color: #0f172a; }
    .sheet { max-width: 780px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
    .header { background: #013d35; color: #ffffff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .logo { height: 54px; width: auto; object-fit: contain; }
    .badge { background: #a6e75b; color: #013d35; padding: 6px 14px; border-radius: 999px; font-weight: 800; font-size: 12px; letter-spacing: 0.5px; display: inline-block; }
    .body { padding: 24px 28px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { background: #f8faf9; border: 1px solid #e5eae7; border-radius: 12px; padding: 14px; font-size: 13px; line-height: 1.5; }
    .box h4 { margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #013d35; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th { background: #013d35; color: #a6e75b; text-align: left; padding: 10px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary { margin-top: 20px; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; }
    .totals { min-width: 260px; margin-left: auto; background: #f8faf9; border: 1px solid #e5eae7; border-radius: 12px; padding: 14px; font-size: 13px; }
    .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .grand { border-top: 2px solid #013d35; padding-top: 8px; margin-top: 8px; font-size: 18px; font-weight: 800; color: #013d35; }
    .footer { background: #f8faf5; border-top: 1px solid #e2e8f0; padding: 16px 28px; text-align: center; font-size: 12px; color: #475569; }
    @media print {
      body { padding: 0; background: #ffffff; }
      .sheet { box-shadow: none; border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <img src="${logoSrc}" alt="Yug Provision" class="logo" />
        <div style="font-size:12px;color:#d1fae5;margin-top:6px;">
          ${escapeHtml(settings.address || 'Main Market, Jawahar Marg, Jobat, MP 457990')}<br/>
          Phone: ${escapeHtml(settings.phone || '')} • UPI: ${escapeHtml(settings.upi_id || '')}
        </div>
      </div>
      <div style="text-align:right;">
        <span class="badge">RETAIL INVOICE / BILL</span>
        <div style="font-size:20px;font-weight:800;margin-top:8px;">#${escapeHtml(order.order_number)}</div>
        <div style="font-size:12px;color:#a6e75b;">${escapeHtml(order.created_at || '')}</div>
      </div>
    </div>

    <div class="body">
      <div class="grid">
        <div class="box">
          <h4>Billed To (Customer)</h4>
          <strong style="font-size:14px;">${escapeHtml(order.customer_name)}</strong><br/>
          Mobile: +91 ${escapeHtml(order.customer_phone)}<br/>
          ${isPickup ? `<strong>Mode:</strong> Self Store Pickup (Jobat Counter)` : `${escapeHtml(order.address)}${order.landmark ? ` (${escapeHtml(order.landmark)})` : ''}<br/>Area: ${escapeHtml(order.area)}`}
        </div>
        <div class="box">
          <h4>Order &amp; Payment Info</h4>
          <strong>Order Type:</strong> ${isPickup ? 'Self Store Pickup' : 'Doorstep Delivery'}<br/>
          <strong>Slot:</strong> ${escapeHtml(order.delivery_slot || '-')}<br/>
          <strong>Payment:</strong> ${escapeHtml(order.payment_method)} (${escapeHtml(order.payment_status || 'Pending')})<br/>
          <strong>Status:</strong> ${escapeHtml(order.status)}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:36px;">#</th>
            <th>Product Name</th>
            <th>Weight / Unit</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Rate</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div class="summary">
        ${
          totalSavings > 0
            ? `<div style="background:#e9f8d5;color:#013d35;padding:10px 14px;border-radius:10px;font-size:12px;font-weight:700;">
                🎉 Total Savings on this Order: ₹${totalSavings.toFixed(2)}
              </div>`
            : '<div></div>'
        }
        <div class="totals">
          ${order.subtotal > 0 ? `<div class="row"><span>Items Subtotal</span><span>₹${Number(order.subtotal).toFixed(2)}</span></div>` : ''}
          ${order.discount > 0 ? `<div class="row" style="color:#15803d;font-weight:700;"><span>Coupon (${escapeHtml(order.coupon_code || '')})</span><span>-₹${Number(order.discount).toFixed(2)}</span></div>` : ''}
          ${
            order.order_type !== 'parchhi'
              ? `<div class="row"><span>${isPickup ? 'Store Pickup Fee' : 'Delivery Charge'}</span><span>${Number(order.delivery_fee) === 0 ? 'FREE' : `₹${Number(order.delivery_fee).toFixed(2)}`}</span></div>`
              : ''
          }
          <div class="row grand"><span>Grand Total</span><span>₹${Number(order.total || 0).toFixed(2)}</span></div>
        </div>
      </div>
    </div>

    <div class="footer">
      <strong>Dhanyawad! Thank you for shopping with ${escapeHtml(settings.store_name || 'Yug Provision')}, Jobat 🙏</strong><br/>
      Fresh Kirana • Wholesale Rates • 15–20 Min Doorstep Delivery &amp; Self Store Pickup
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function downloadInvoicePng(order, settings) {
  const items = order.items || [];
  const isPickup = order.fulfillment_type === 'pickup';
  const totalMrpSavings = items.reduce(
    (s, it) => s + Math.max(0, (Number(it.mrp) || Number(it.price)) - Number(it.price)) * Number(it.qty),
    0
  );
  const totalSavings = totalMrpSavings + (Number(order.discount) || 0);

  const width = 900;
  const rowCount = order.order_type === 'parchhi' && items.length === 0 ? 1 : items.length;
  const height = 560 + rowCount * 54;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  ctx.fillStyle = '#013d35';
  ctx.fillRect(0, 0, width, 155);

  // Draw Logo if loaded
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((res) => {
      img.onload = res;
      img.onerror = res;
      img.src = CLOUD_LOGO_URL;
    });
    if (img.naturalWidth > 0) {
      const h = 58;
      const w = (img.naturalWidth / img.naturalHeight) * h;
      ctx.drawImage(img, 36, 26, w, h);
    }
  } catch (_) {}

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
  ctx.fillText(settings.address || 'Main Market, Jawahar Marg, Jobat, MP 457990', 36, 108);
  ctx.fillText(`Phone: ${settings.phone || ''}  •  UPI: ${settings.upi_id || ''}`, 36, 130);

  // Badge & Order #
  ctx.fillStyle = '#a6e75b';
  ctx.beginPath();
  ctx.roundRect(width - 210, 26, 174, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#013d35';
  ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RETAIL INVOICE / BILL', width - 123, 45);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`#${order.order_number}`, width - 36, 92);
  ctx.fillStyle = '#a6e75b';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(order.created_at || '', width - 36, 118);

  // Info Boxes
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8faf9';
  ctx.strokeStyle = '#e5eae7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(36, 178, 405, 110, 12);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(459, 178, 405, 110, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#013d35';
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BILLED TO (CUSTOMER)', 54, 202);
  ctx.fillText('ORDER & PAYMENT DETAILS', 477, 202);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText(order.customer_name || '', 54, 226);
  ctx.font = '500 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(`Mobile: +91 ${order.customer_phone || ''}`, 54, 248);
  const addrLine = isPickup ? 'Self Store Pickup (Jobat Counter)' : `${order.address || ''}, ${order.area || ''}`;
  ctx.fillText(addrLine.slice(0, 52), 54, 268);

  ctx.fillText(`Type: ${isPickup ? 'Self Store Pickup' : 'Doorstep Delivery'}`, 477, 226);
  ctx.fillText(`Payment: ${order.payment_method} (${order.payment_status})`, 477, 248);
  ctx.fillText(`Slot: ${order.delivery_slot || '-'}  •  Status: ${order.status}`, 477, 268);

  // Table Header
  let y = 310;
  ctx.fillStyle = '#013d35';
  ctx.beginPath();
  ctx.roundRect(36, y, width - 72, 38, 8);
  ctx.fill();

  ctx.fillStyle = '#a6e75b';
  ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
  ctx.fillText('#', 50, y + 23);
  ctx.fillText('ITEM NAME', 88, y + 23);
  ctx.fillText('WEIGHT / UNIT', 450, y + 23);
  ctx.textAlign = 'center';
  ctx.fillText('QTY', 605, y + 23);
  ctx.textAlign = 'right';
  ctx.fillText('RATE', 725, y + 23);
  ctx.fillText('AMOUNT', width - 50, y + 23);

  y += 46;
  ctx.textAlign = 'left';

  const drawRow = (idx, name, unit, qty, rate, amt) => {
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(idx), 50, y + 24);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(name).slice(0, 38), 88, y + 24);
    ctx.fillStyle = '#013d35';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(unit || '-'), 450, y + 24);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(String(qty), 605, y + 24);
    ctx.textAlign = 'right';
    ctx.font = '500 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`₹${Number(rate).toFixed(2)}`, 725, y + 24);
    ctx.font = '800 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`₹${Number(amt).toFixed(2)}`, width - 50, y + 24);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(36, y + 44);
    ctx.lineTo(width - 36, y + 44);
    ctx.stroke();
    y += 52;
  };

  if (order.order_type === 'parchhi' && items.length === 0) {
    drawRow(1, `Kirana Parchhi (${(order.parchhi_text || 'List').replace(/\n/g, ', ')})`, 'As per list', 1, order.total || 0, order.total || 0);
  } else {
    items.forEach((it, idx) => {
      const rate = Number(it.price);
      const qty = Number(it.qty) || 1;
      drawRow(idx + 1, it.product_name, it.unit, qty, rate, rate * qty);
    });
  }

  // Savings Pill & Grand Total Box
  y += 14;
  if (totalSavings > 0) {
    ctx.fillStyle = '#e9f8d5';
    ctx.beginPath();
    ctx.roundRect(36, y, 300, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#013d35';
    ctx.font = '800 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`🎉 Total Savings: ₹${totalSavings.toFixed(2)}`, 54, y + 26);
  }

  ctx.fillStyle = '#f8faf9';
  ctx.strokeStyle = '#013d35';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(width - 340, y, 304, 84, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(isPickup ? 'Store Pickup Fee:' : 'Delivery Charge:', width - 320, y + 28);
  ctx.textAlign = 'right';
  ctx.fillText(Number(order.delivery_fee) === 0 ? 'FREE' : `₹${Number(order.delivery_fee).toFixed(2)}`, width - 54, y + 28);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#013d35';
  ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Grand Total:', width - 320, y + 64);
  ctx.textAlign = 'right';
  ctx.fillText(`₹${Number(order.total || 0).toFixed(2)}`, width - 54, y + 64);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Dhanyawad! Thank you for shopping with ${settings.store_name || 'Yug Provision'}, Jobat`, width / 2, height - 26);

  const dataUrl = canvas.toDataURL('image/png');
  const fileName = `YugProvision-Invoice-${order.order_number}.png`;

  // 1. Native Android WebView bridge -> save directly into Phone Downloads folder
  if (typeof window !== 'undefined' && window.YugAndroidBridge?.saveBase64File) {
    window.YugAndroidBridge.saveBase64File(dataUrl, fileName);
    return { dataUrl, fileName, method: 'android-bridge' };
  }

  // Convert canvas to PNG Blob for iOS Share Sheet ("Save Image" / "Save to Files") & clean blob download
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (blob && isIOS && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `Invoice #${order.order_number}`,
          text: `${settings.store_name || 'Yug Provision'} Retail Bill`,
        });
        return { dataUrl, fileName, method: 'ios-share' };
      } catch (err) {
        // User cancelled or iOS disallowed -> caller will show saveable PNG preview
        return { dataUrl, fileName, method: 'ios-preview', cancelled: err?.name === 'AbortError' };
      }
    }
    return { dataUrl, fileName, method: 'ios-preview' };
  }

  // Standard Desktop / Android Chrome download
  const href = blob ? URL.createObjectURL(blob) : dataUrl;
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (blob) setTimeout(() => URL.revokeObjectURL(href), 5000);
  return { dataUrl, fileName, method: 'download' };
}

export async function shareInvoicePngDataUrl(dataUrl, order, settings) {
  const fileName = `YugProvision-Invoice-${order.order_number}.png`;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: `Invoice #${order.order_number}`,
      text: `${settings.store_name || 'Yug Provision'} Retail Bill`,
    });
    return true;
  }
  return false;
}
