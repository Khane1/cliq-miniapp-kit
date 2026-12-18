import { writable } from 'svelte/store';
import { browser } from '$app/environment';

function loadCart() {
  if (!browser) return [];
  try {
    const saved = JSON.parse(localStorage.getItem('cart') || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export const cart = writable(loadCart());
export const isCartOpen = writable(false);

if (browser) {
  cart.subscribe((items) => {
    try {
      localStorage.setItem('cart', JSON.stringify(items));
    } catch {}
  });
}

function cap(qty, stock) {
  return typeof stock === 'number' && stock > 0 ? Math.min(qty, stock) : qty;
}

/**
 * @param extra.color   chosen colour name
 * @param extra.price   unit price override (gift card amounts)
 * @param extra.imageUrl photo to show for this line (the chosen colour's photo)
 * @param extra.stock   stock limit for this line (the chosen colour's quantity)
 */
export function addToCart(product, size = 'Standard', quantity = 1, extra = {}) {
  const color = extra.color || '';
  cart.update((items) => {
    const i = items.findIndex(
      (it) => it.id === product.id && it.selectedSize === size && (it.selectedColor || '') === color
    );
    if (i > -1) {
      const next = [...items];
      next[i] = { ...next[i], quantity: cap(next[i].quantity + quantity, next[i].stock) };
      return next;
    }
    return [
      ...items,
      {
        id: product.id,
        title: product.title,
        price: extra.price ?? product.price,
        imageUrl: extra.imageUrl || product.imageUrl,
        stock: extra.stock ?? product.stock,
        selectedSize: size,
        selectedColor: color,
        quantity: cap(quantity, extra.stock ?? product.stock)
      }
    ];
  });
}

export function updateQuantity(index, quantity) {
  cart.update((items) => {
    if (quantity < 1) return items.filter((_, i) => i !== index);
    return items.map((it, i) => (i === index ? { ...it, quantity: cap(quantity, it.stock) } : it));
  });
}

export function removeFromCart(index) {
  cart.update((items) => items.filter((_, i) => i !== index));
}

export function clearCart() {
  cart.set([]);
}