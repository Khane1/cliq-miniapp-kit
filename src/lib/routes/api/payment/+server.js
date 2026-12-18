import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

const API_BASE = ("https://createorder-zguub3kvaa-uc.a.run.app").replace(/\/+$/, '');
// const API_BASE = ("http://localhost:7000/api/createorder").replace(/\/+$/, '');


const DEFAULT_BID = 'biz&UasD1u5qpJYYpqrW6Mftal2e';

export async function POST({ request, cookies, locals, url }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const token = cookies.get('customToken');
  if (!token) {
    return json({ error: 'Missing auth token. Please sign in again.' }, { status: 401 });
  }

  const senderId = (body?.senderId || body?.uid || locals.user?.uid || '').toString().trim();
  const amount = Number(body?.amount);
  const currency = (body?.currency || 'UGX').toString().trim().toUpperCase();
  const bid = (body?.bid || body?.Buid || env.CLIQ_BUSINESS_UID || DEFAULT_BID).toString().trim();
  const phoneNumber = (body?.phoneNumber || locals.user?.phoneNumber || '').toString().trim();
  const paymentMethod = (body?.paymentMethod || 'mobile_money').toString().trim();
  const transactionId = (
    body?.transactionId ||
    `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  ).toString().trim();
  const email = (body?.email || locals.user?.email || '').toString().trim();

  const reference = (body?.reference || transactionId).toString().trim();
  const reason = (body?.reason || `Payment for order ${transactionId}`).toString().trim();
  const businessIds =
    body?.businessIds && typeof body.businessIds === 'object'
      ? body.businessIds
      : [bid];

  const baseRedirect = (body?.redirect_url || `${url.origin}/payment/redirect`).toString().trim();
  const sep = baseRedirect.includes('?') ? '&' : '?';
  const redirect_url = `${baseRedirect}${sep}transactionId=${encodeURIComponent(transactionId)}&amount=${encodeURIComponent(amount)}`;
  const callback_url = (body?.callback_url || `${url.origin}/api/payment/callback`).toString().trim();

  if (!senderId) return json({ error: 'Missing user id (senderId).' }, { status: 400 });
  if (!Number.isFinite(amount) || amount <= 0) return json({ error: 'Invalid payment amount.' }, { status: 400 });
  if (!phoneNumber) return json({ error: 'Missing phoneNumber.' }, { status: 400 });

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: token
  };
  if (env.proxykey) {
    headers['x-vercel-bypass-key'] = env.proxykey;
  }
  const cartItems = Array.isArray(body?.cartItems) ? body.cartItems : [];
  const shippingInfo = body?.shippingInfo || {
    phone: phoneNumber,
    address: body?.address || ""
  };

  const paymentPayload = {
    // Fields for createStoreOrder:
    cartItems,
    shippingInfo,
    productCollection: "products",
    orderType: "retail",
    // Fields for Cliq Pay:
    amount,
    currency,
    senderId,
    uid: body.uid,
    paymentMethod,
    phoneNumber,
    businessIds,
    reference,
    bid,
    email,
    reason,
    transactionId,
    escrow: body?.escrow ?? true,
    callback_url,
    redirect_url
  };

  let response;
  try {
    response = await fetch(API_BASE, {
      method: 'POST',
      headers,
      body: JSON.stringify(paymentPayload)
    });
  } catch (error) {
    console.error('Payment API unreachable:', error);
    return json({ error: 'Payment service is unreachable. Please try again.' }, { status: 502 });
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    return json(
      { error: data?.message || `Payment failed (${response.status})` },
      { status: response.status }
    );
  }

  const status = data?.status == null ? null : Number(data.status);
  if (status !== null && !Number.isNaN(status) && status !== 200) {
    return json(
      { error: data?.message || 'Payment initiation failed' },
      { status: 400 }
    );
  }

  const paymentUrl = data?.url || data?.data?.url || data?.payment_url || data?.link || null;

  return json({
    success: true,
    message: data?.message || 'Payment initiated successfully.',
    transactionId,
    amount,
    paymentUrl,
    redirect_url: paymentMethod === 'mobile_money' ? paymentUrl : paymentUrl,
    isRedirect: !!paymentUrl,
    data: data ?? {}
  });
}