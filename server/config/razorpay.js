const Razorpay = require('razorpay');

const PLACEHOLDER_VALUES = new Set([
  '',
  'rzp_test_replace_me',
  'rzp_test_placeholder',
  'replace_with_razorpay_secret',
  'razorpay_secret_placeholder',
]);

let cachedClient = null;
let cachedKeyPair = '';

function hasLiveRazorpayKeys() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return !PLACEHOLDER_VALUES.has(keyId) && !PLACEHOLDER_VALUES.has(keySecret);
}

/**
 * Return a configured Razorpay SDK instance from environment credentials.
 */
function getRazorpayClient() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    const err = new Error('Razorpay credentials are not configured on the server.');
    err.statusCode = 500;
    throw err;
  }

  const keyPair = `${keyId}:${keySecret}`;
  if (!cachedClient || cachedKeyPair !== keyPair) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyPair = keyPair;
  }

  return cachedClient;
}

module.exports = {
  getRazorpayClient,
  hasLiveRazorpayKeys,
};
