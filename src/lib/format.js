export function formatUGX(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return 'UGX 0';
  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0
  }).format(amount);
}

// Resize Unsplash images so cards don't download 800px+ files.
export function optimizeImage(url, width = 400) {
  if (!url) return '';
  if (!url.includes('images.unsplash.com')) return url;
  let out = url.replace(/w=\d+/, `w=${width}`).replace(/q=\d+/, 'q=75');
  if (!out.includes('auto=format')) out += '&auto=format';
  return out;
}

export function discountPercent(product) {
  if (!product?.oldPrice || product.oldPrice <= product.price) return 0;
  return Math.round((1 - product.price / product.oldPrice) * 100);
}

// One place that decides how stock is described everywhere.
export function stockInfo(stock) {
  if (typeof stock !== 'number') return { label: 'In stock', tone: 'ok', max: 99 };
  if (stock <= 0) return { label: 'Out of stock', tone: 'out', max: 0 };
  if (stock <= 5) return { label: `Only ${stock} left`, tone: 'low', max: stock };
  return { label: 'In stock', tone: 'ok', max: stock };
}

export const stockTone = {
  ok: 'text-emerald-700',
  low: 'text-amber-700',
  out: 'text-red-600'
};

// ---- Coupons (discount cards + gift cards) and variants ----
export const isCoupon = (p) => p?.mainCategory === 'Coupon';

export const isGiftCard = (p) =>
  isCoupon(p) && (p.specs?.cardType === 'gift' || p.subCategory === 'Gift Card');

export const giftAmounts = (p) => [...(p?.specs?.denominations || [])].sort((a, b) => a - b);

// "Black · UK 8" style text for a cart/order line (ignores the default "Standard").
export function variantText(item) {
  return [item?.selectedColor, item?.selectedSize].filter((v) => v && v !== 'Standard').join(' · ');
}

export function normalizePaymentStatus(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return 'pending';
  if (['success', 'successful', 'succeeded', 'completed', 'complete', 'paid', 'approved', 'ok', '200'].includes(s)) {
    return 'paid';
  }
  if (['cancelled', 'canceled', 'aborted'].includes(s)) {
    return 'cancelled';
  }
  if (['failed', 'fail', 'error', 'declined', 'rejected', 'expired'].includes(s)) {
    return 'failed';
  }
  return 'pending';
}