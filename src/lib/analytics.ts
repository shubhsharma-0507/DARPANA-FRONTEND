export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? '';

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export function trackEvent(action: string, params?: Record<string, any>) {
  if (typeof window === 'undefined' || !window.gtag || !GA_ID) return;
  window.gtag('event', action, params);
}

export function trackRegistration(method = 'email') {
  trackEvent('sign_up', { method });
}

export function trackAddToCart(item: { id: string; name: string; price: number }) {
  trackEvent('add_to_cart', {
    currency: 'INR',
    value: item.price,
    items: [{ item_id: item.id, item_name: item.name, price: item.price }],
  });
}

export function trackConversion(orderId: string, value: number) {
  trackEvent('purchase', {
    transaction_id: orderId,
    currency: 'INR',
    value,
  });
}
