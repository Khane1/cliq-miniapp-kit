// routes/payment/redirect/+page.server.js
import { handlePaymentRedirect } from '$lib/server/payment.js';

export async function load({ url }) {
  return await handlePaymentRedirect(url.searchParams);
}