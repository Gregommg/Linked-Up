const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSubscription, normalizeSubscriptionReference } = require('../server/push');

test('Web Push accepts HTTPS endpoints from supported push services', () => {
  const normalized = normalizeSubscription({
    platform: 'web',
    subscription: {
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/subscription-id',
      keys: { auth: 'auth-key', p256dh: 'public-key' }
    }
  });

  assert.equal(normalized.platform, 'web');
  assert.equal(normalized.endpoint, 'https://updates.push.services.mozilla.com/wpush/v2/subscription-id');
  assert.deepEqual(normalized.subscription.keys, { auth: 'auth-key', p256dh: 'public-key' });
});

test('Web Push rejects insecure and untrusted endpoints', () => {
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/token',
    'https://localhost/push',
    'https://127.0.0.1/push',
    'https://attacker.example/push'
  ]) {
    assert.throws(() => normalizeSubscription({
      platform: 'web',
      subscription: { endpoint, keys: { auth: 'auth-key', p256dh: 'public-key' } }
    }), { status: 400 });
  }
});

test('Firebase subscriptions require a non-empty registration token', () => {
  assert.deepEqual(normalizeSubscription({ platform: 'android', token: 'fcm:registration_token' }), {
    platform: 'android',
    token: 'fcm:registration_token'
  });
  assert.throws(() => normalizeSubscription({ platform: 'android', token: ' bad token ' }), { status: 400 });
  assert.throws(() => normalizeSubscription({ platform: 'android', token: '' }), { status: 400 });
});

test('subscription removal validates the matching platform reference', () => {
  assert.deepEqual(
    normalizeSubscriptionReference({
      platform: 'web',
      endpoint: 'https://fcm.googleapis.com/fcm/send/token',
      keys: { auth: 'auth-key', p256dh: 'public-key' }
    }),
    { platform: 'web', endpoint: 'https://fcm.googleapis.com/fcm/send/token' }
  );
  assert.deepEqual(
    normalizeSubscriptionReference({ platform: 'android', token: 'fcm:registration_token' }),
    { platform: 'android', token: 'fcm:registration_token' }
  );
});
