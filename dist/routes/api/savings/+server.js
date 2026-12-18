import { json } from '@sveltejs/kit';
import { initiateSaveForProduct } from '../../../savingsApi.js';

/**
 * POST /api/savings
 * Starts a savings goal for a product. The API token is read from the
 * httpOnly `customToken` cookie that hooks.server.js writes, so it never
 * touches the browser.
 */
export async function POST({ request, cookies, locals }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const product = body?.product;
  if (!product || product.id == null) {
    return json({ error: 'A product is required' }, { status: 400 });
  }

  const token = cookies.get('customToken');
  if (!token) {
    return json({ error: 'Missing auth token. Please sign in again.' }, { status: 401 });
  }

  const uid = body.uid || locals.user?.uid;
  const phoneNumber = body.phoneNumber || locals.user?.phoneNumber;
  if (!uid) {
    return json({ error: 'Missing user id. Please sign in again.' }, { status: 401 });
  }

  try {
    const goal = await initiateSaveForProduct(product, uid,phoneNumber, body.plan ?? null, token);
    console.log(goal)

    return json({ success: true, goal: goal ?? null, user: { uid, phoneNumber } });
  } catch (error) {
    console.error('POST /api/savings failed:', error);
    return json(
      { error: error?.message || 'Failed to start savings goal' },
      { status: 502 }
    );
  }
}
