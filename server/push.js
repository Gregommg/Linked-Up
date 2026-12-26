const webpush = require('web-push');
const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');

const publicKey = process.env.WEB_PUSH_PUBLIC_KEY || '';
const privateKey = process.env.WEB_PUSH_PRIVATE_KEY || '';
const subject = process.env.WEB_PUSH_SUBJECT || '';
let webPushEnabled = false;
let firebaseMessaging = null;

if (publicKey || privateKey || subject) {
  if (!publicKey || !privateKey || !subject) {
    console.error('Web Push requires WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY, and WEB_PUSH_SUBJECT.');
  } else {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      webPushEnabled = true;
    } catch (error) {
      console.error('Web Push could not be configured:', error.message);
    }
  }
}

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    const app = getApps().find(existing => existing.name === 'linked-up-push')
      || initializeApp({ credential: cert(serviceAccount) }, 'linked-up-push');
    firebaseMessaging = getMessaging(app);
  } catch (error) {
    console.error('Firebase Cloud Messaging could not be configured:', error.message);
  }
}

function isProviderEnabled(platform) {
  return platform === 'web' ? webPushEnabled : platform === 'android' && !!firebaseMessaging;
}

function getConfig() {
  return {
    webPushEnabled,
    webPushPublicKey: webPushEnabled ? publicKey : null,
    androidPushEnabled: !!firebaseMessaging
  };
}

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function normalizeWebSubscription(subscription) {
  if (!subscription || typeof subscription !== 'object' || Array.isArray(subscription)
    || typeof subscription.endpoint !== 'string' || subscription.endpoint.length > 2048
    || !subscription.keys || typeof subscription.keys !== 'object') {
    throw invalid('A valid Web Push subscription is required.');
  }

  let endpoint;
  try {
    endpoint = new URL(subscription.endpoint);
  } catch {
    throw invalid('The Web Push endpoint is invalid.');
  }

  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host === 'fcm.googleapis.com'
    || host === 'updates.push.services.mozilla.com'
    || host.endsWith('.push.services.mozilla.com')
    || host === 'web.push.apple.com'
    || host.endsWith('.push.apple.com')
    || host.endsWith('.notify.windows.com');
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password
    || (endpoint.port && endpoint.port !== '443') || !allowedHost) {
    throw invalid('The Web Push endpoint host is not supported.');
  }

  const { auth, p256dh } = subscription.keys;
  if (typeof auth !== 'string' || !auth || auth.length > 256
    || typeof p256dh !== 'string' || !p256dh || p256dh.length > 256) {
    throw invalid('The Web Push subscription keys are invalid.');
  }

  return {
    platform: 'web',
    endpoint: endpoint.href,
    subscription: { endpoint: endpoint.href, keys: { auth, p256dh } }
  };
}

function normalizeSubscription(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A push subscription is required.');
  }
  if (body.platform === 'web') return normalizeWebSubscription(body.subscription);
  if (body.platform === 'android') {
    const token = body.token;
    if (typeof token !== 'string' || !token || token.length > 4096 || /\s/.test(token)) {
      throw invalid('A valid Firebase registration token is required.');
    }
    return { platform: 'android', token };
  }
  throw invalid('Choose web or android as the push platform.');
}

function normalizeSubscriptionReference(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A push subscription is required.');
  }
  if (body.platform === 'web') {
    const normalized = normalizeWebSubscription({ endpoint: body.endpoint, keys: body.keys });
    return { platform: 'web', endpoint: normalized.endpoint };
  }
  if (body.platform === 'android') {
    const { token } = normalizeSubscription(body);
    return { platform: 'android', token };
  }
  throw invalid('Choose web or android as the push platform.');
}

async function notifyUser(db, userId, notification) {
  const subscriptions = await db.getPushSubscriptions(userId);
  const title = String(notification.title || 'Linked Up').slice(0, 100);
  const body = String(notification.body || '').slice(0, 240);
  const data = Object.fromEntries(
    Object.entries({ type: notification.type || 'general', ...(notification.data || {}) })
      .filter(([, value]) => value !== null && value !== undefined)
      .map(([key, value]) => [key, String(value)])
  );

  await Promise.all(subscriptions.map(async subscription => {
    if (subscription.platform === 'web' && webPushEnabled) {
      try {
        await webpush.sendNotification(subscription.subscription, JSON.stringify({
          title, body, data
        }), { TTL: 300, urgency: 'high' });
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          try {
            await db.deleteWebPushSubscription(userId, subscription.endpoint);
          } catch (cleanupError) {
            console.error('Could not remove expired Web Push subscription:', cleanupError.message);
          }
        } else {
          console.error('Web Push delivery failed:', error.message);
        }
      }
    } else if (subscription.platform === 'android' && firebaseMessaging) {
      try {
        await firebaseMessaging.send({
          token: subscription.token,
          notification: { title, body },
          data,
          android: { priority: 'high' }
        });
      } catch (error) {
        if (error.code === 'messaging/registration-token-not-registered'
          || error.code === 'messaging/invalid-registration-token') {
          try {
            await db.deleteAndroidPushSubscription(userId, subscription.token);
          } catch (cleanupError) {
            console.error('Could not remove expired Firebase subscription:', cleanupError.message);
          }
        } else {
          console.error('Firebase notification delivery failed:', error.message);
        }
      }
    }
  }));
}

module.exports = {
  getConfig,
  isProviderEnabled,
  normalizeSubscription,
  normalizeSubscriptionReference,
  notifyUser
};
