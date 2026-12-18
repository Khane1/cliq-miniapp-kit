import { db } from '$lib/firebase.js';
import { normalizePaymentStatus } from '$lib/format.js';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';

export { normalizePaymentStatus };

function serializeOrder(id, data) {
  if (!data) return null;
  const toMillis = (v) => (typeof v?.toMillis === 'function' ? v.toMillis() : v ?? null);
  return {
    id,
    ...data,
    createdAt: toMillis(data.createdAt),
    paidAt: toMillis(data.paidAt),
    updatedAt: toMillis(data.updatedAt)
  };
}

function resolveOrderState(existingOrder, incoming = {}) {
  const existingStatus = normalizePaymentStatus(
    existingOrder?.paymentStatus || existingOrder?.status
  );
  const incomingStatus = normalizePaymentStatus(
    incoming.status ?? incoming.paymentStatus ?? incoming.payment_status ?? incoming.state
  );

  // Prefer an already-confirmed paid state from Firestore, otherwise use incoming if present.
  let paymentStatus = existingStatus;
  if (existingStatus !== 'paid' && incomingStatus !== 'pending') {
    paymentStatus = incomingStatus;
  }

  const transactionId =
    existingOrder?.transactionId ||
    existingOrder?.paymentRef ||
    incoming.transactionId ||
    null;

  const order = existingOrder
    ? {
        ...existingOrder,
        paymentStatus,
        ...(transactionId ? { transactionId, paymentRef: existingOrder.paymentRef || transactionId } : {}),
        ...(incoming.paymentMethod && !existingOrder.paymentMethod
          ? { paymentMethod: String(incoming.paymentMethod) }
          : {})
      }
    : null;

  return { paymentStatus, order, transactionId };
}

export async function findOrderByTransactionOrRef({ transactionId, reference, orderId }) {
  const ordersCol = collection(db, 'orders');

  const extractedOrderId =
    orderId ||
    (typeof reference === 'string' ? reference.match(/ORD-\d+/)?.[0] : null) ||
    null;

  const candidates = [
    transactionId ? ['transactionId', transactionId] : null,
    transactionId ? ['paymentRef', transactionId] : null,
    extractedOrderId ? ['orderId', extractedOrderId] : null,
    reference ? ['orderId', reference] : null,
    reference && reference !== transactionId ? ['transactionId', reference] : null,
    reference && reference !== transactionId ? ['paymentRef', reference] : null
  ].filter(Boolean);

  for (const [field, value] of candidates) {
    try {
      const snap = await getDocs(query(ordersCol, where(field, '==', value), limit(1)));
      if (!snap.empty) {
        const d = snap.docs[0];
        return { docId: d.id, data: serializeOrder(d.id, d.data()) };
      }
    } catch (err) {
      console.error(`Order lookup failed (${field}):`, err?.message || err);
    }
  }

  return null;
}

export async function handlePaymentCallback(payload = {}) {
  const src =
    payload?.data && typeof payload.data === 'object'
      ? { ...payload.data, ...payload }
      : payload || {};

  const transactionId = String(
    src.transactionId || src.transaction_id || src.tx_ref || src.txRef || src.id || ''
  ).trim();
  const reference = String(src.reference || src.ref || src.paymentRef || src.orderRef || '').trim();
  const orderId = String(src.orderId || src.order_id || '').trim();

  const match = await findOrderByTransactionOrRef({ transactionId, reference, orderId });
  if (!match) {
    return {
      ok: true,
      found: false,
      paymentStatus: normalizePaymentStatus(
        src.status ?? src.paymentStatus ?? src.payment_status ?? src.state
      ),
      transactionId: transactionId || null,
      reference: reference || null
    };
  }

  const { paymentStatus, order } = resolveOrderState(match.data, {
    ...src,
    transactionId,
    paymentMethod: src.paymentMethod || src.payment_method
  });

  return {
    ok: true,
    found: true,
    docId: match.docId,
    orderId: order.orderId,
    paymentStatus,
    order
  };
}

export async function handlePaymentRedirect(searchParams) {
  const transactionId = String(
    searchParams.get('transactionId') ||
    searchParams.get('transaction_id') ||
    searchParams.get('tx_ref') ||
    searchParams.get('id') ||
    ''
  ).trim();
  const reference = String(
    searchParams.get('reference') || searchParams.get('ref') || ''
  ).trim();
  const orderId = String(
    searchParams.get('orderId') || searchParams.get('order_id') || ''
  ).trim();
  const rawStatus = String(
    searchParams.get('status') ||
    searchParams.get('payment_status') ||
    searchParams.get('paymentStatus') ||
    searchParams.get('resp') ||
    ''
  ).trim();

  const match = await findOrderByTransactionOrRef({ transactionId, reference, orderId });
  const { paymentStatus, order, transactionId: resolvedTxn } = resolveOrderState(match?.data, {
    transactionId,
    status: rawStatus
  });

  return {
    found: !!match,
    order,
    paymentStatus,
    transactionId: resolvedTxn || transactionId || null,
    reference: reference || order?.orderId || null,
    orderId: order?.orderId || orderId || null
  };
}