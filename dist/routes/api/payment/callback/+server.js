import { json } from '@sveltejs/kit';
import { handlePaymentCallback } from '../../../../server/payment.js';

export async function POST({ request, url }) {
  let payload = {};
  const contentType = request.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    payload = await request.json().catch(() => ({}));
  } else if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    if (form) payload = Object.fromEntries(form.entries());
  } else {
    const text = await request.text().catch(() => '');
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = Object.fromEntries(url.searchParams.entries());
      }
    }
  }

  const result = await handlePaymentCallback(payload);
  return json({ received: true, ...result }, { status: 200 });
}

export async function GET({ url }) {
  const payload = Object.fromEntries(url.searchParams.entries());
  console.log(payload)
  const result = await handlePaymentCallback(payload);
  return json({ received: true, ...result }, { status: 200 });
}