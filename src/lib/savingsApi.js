
import { browser, dev } from '$app/environment';

// --------------------------------------
// CONFIGURATION
// --------------------------------------

const API_BASE = (
  import.meta.env.VITE_CHEST_API_BASE ||
  (dev ? 'http://localhost:3000' : 'https://cliqpayapi.cliqbygemswift.com')

).replace(/\/+$/, '');

const GOAL_PATH = (
  import.meta.env.VITE_CHEST_GOAL_PATH ||
  '/cliq.api/business/chest/chestGoal/'
);

const API_PATH = GOAL_PATH.startsWith('/')
  ? GOAL_PATH
  : `/${GOAL_PATH}`;

const GOAL_ENDPOINT = API_PATH.endsWith('/')
  ? API_PATH
  : `${API_PATH}/`;


// --------------------------------------
// 1. PREPARE PRODUCT DATA
// --------------------------------------

function createPayload(product, uid, phoneNumber, plan) {
  if (!product || product.id == null) {
    throw new Error('Missing product');
  }
 let goalId = uid.substring(0, 5) +
        '.goal.' + Math.random(14);
  return {
    emoji:'🛍️',
    chestType:'goalChest',
    expiryDate: null,
    productId: product.id,
    name: product.title,
    goalAmt: plan?.targetAmount ?? product.price,
    totalSaved:0,
    quantity: plan?.quantity ?? 1,
    plan: plan
      ? {
        months: plan.months,
        monthlyAmount: plan.monthlyAmount
      }
      : null,
    uid,
    phoneNumber,
    currency: 'UGX',
    imageUrl: product.imageUrl,
    category: product.mainCategory || product.category || 'Product',
    createdAt: new Date().toISOString(),
    goalId
  };
}


// --------------------------------------
// 2. MAIN FUNCTION
// --------------------------------------

export async function initiateSaveForProduct(
  product,
  uid = null,
  phoneNumber = null,
  plan = null,
  token = null
) {
  console.log(uid)
  const payload = createPayload(product, uid, phoneNumber, plan);

  // Browser uses our local API.
  if (browser && !token) {
    return await saveFromBrowser(product, payload, plan);
  }

  // Server uses the external API directly.
  return await saveFromServer(payload, token);
}


// --------------------------------------
// 3. BROWSER FLOW
// --------------------------------------

async function saveFromBrowser(product, payload, plan) {
  const { db } = await import('$lib/firebase.js');

  const {
    collection,
    addDoc,
    updateDoc,
    getDocs,
    query,
    where
  } = await import('firebase/firestore');

  const goals = collection(db, 'savingsGoals');

  // Check if this user already has this product.
  const existing = await findExistingGoal(
    goals,
    payload.productId,
    payload.uid,
    getDocs,
    query,
    where
  );

  // Do not create a duplicate saved goal.
  if (existing?.data.status === 'saved') {
    return {
      success: true,
      alreadySaved: true,
      goalId: existing.id,
      goal: existing.data
    };
  }

  // Create or reuse the Firebase record.
  const goalRef = existing
    ? existing.ref
    : await addDoc(goals, {
      ...payload,
      status: 'pending'
    });

  try {
    // Ask our SvelteKit endpoint to contact the Chest API.
    const result = await createGoalOnServer(product, payload, plan);

    // Backend succeeded.
    await updateDoc(goalRef, { status: 'saved' });

    return result;

  } catch (error) {
    // Backend failed.
    await updateDoc(goalRef, { status: 'failed' });

    throw error;
  }
}


// --------------------------------------
// 4. FIND EXISTING FIREBASE GOAL
// --------------------------------------

async function findExistingGoal(
  goals,
  productId,
  uid,
  getDocs,
  query,
  where
) {
  if (!uid) return null;

  const snapshot = await getDocs(
    query(goals, where('productId', '==', productId))
  );

  const existing = snapshot.docs.find(
    doc => (doc.data().uid ?? null) === uid
  );

  if (!existing) return null;

  return {
    id: existing.id,
    ref: existing.ref,
    data: existing.data()
  };
}


// --------------------------------------
// 5. CALL OUR LOCAL SERVER
// --------------------------------------

async function createGoalOnServer(product, payload, plan) {
  const response = await fetch('/api/savings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      uid: payload.uid,
      phoneNumber: payload.phoneNumber,
      product,
      plan
    })
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error || 'Failed to initiate savings plan'
    );
  }

  return data;
}


// --------------------------------------
// 6. SERVER FLOW
// --------------------------------------

async function saveFromServer(payload, token) {
  const url = `${API_BASE}${GOAL_ENDPOINT}${payload.uid ?? ''}`;

  let response;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token || ''
      },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    console.error('Chest API unreachable:', error);

    throw new Error(
      'Savings service is unreachable. Please try again.'
    );
  }

  const text = await response.text();

  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  // Check HTTP response.
  if (!response.ok) {
    throw new Error(
      data?.message || `Savings service error (${response.status})`
    );
  }

  // Check API response.
  // This API can return HTTP 200 even when the operation fails.
  const status = data?.status == null
    ? null
    : Number(data.status);

  if (status !== null && !Number.isNaN(status) && status !== 200) {
    throw new Error(
      data?.message || 'Failed to initiate savings plan'
    );
  }

  return data ?? { success: true };
}

