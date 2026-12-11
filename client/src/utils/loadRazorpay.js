let razorpayLoadPromise = null;

/**
 * Dynamically load Razorpay Checkout SDK once and cache the load promise.
 */
export default function loadRazorpay() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }

  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;

    script.onload = () => {
      if (window.Razorpay) {
        resolve(true);
      } else {
        script.remove();
        razorpayLoadPromise = null;
        reject(new Error('Razorpay Checkout SDK did not initialize.'));
      }
    };

    script.onerror = () => {
      script.remove();
      razorpayLoadPromise = null;
      reject(new Error('Unable to load Razorpay Checkout. Check your network connection.'));
    };

    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
}
