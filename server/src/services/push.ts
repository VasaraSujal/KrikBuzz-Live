import webpush from 'web-push';
import { config } from '../config.js';
import { pool } from '../db/pool.js';

let vapidConfigured = false;
let publicKey = config.vapidPublicKey;

export function initWebPush(): void {
  if (config.vapidPublicKey && config.vapidPrivateKey) {
    webpush.setVapidDetails(config.vapidSubject, config.vapidPublicKey, config.vapidPrivateKey);
    publicKey = config.vapidPublicKey;
    vapidConfigured = true;
  } else {
    const keys = webpush.generateVAPIDKeys();
    webpush.setVapidDetails(config.vapidSubject, keys.publicKey, keys.privateKey);
    publicKey = keys.publicKey;
    vapidConfigured = true;
  }
}

export function getVapidPublicKey(): string {
  if (!vapidConfigured) initWebPush();
  return publicKey;
}

export async function sendWicketPushNotifications(
  matchId: string,
  title: string,
  body: string
): Promise<void> {
  if (!vapidConfigured) initWebPush();
  try {
    const res = await pool.query<{ id: number; endpoint: string; keys_json: webpush.PushSubscription['keys'] }>(
      'SELECT id, endpoint, keys_json FROM push_subscriptions WHERE match_id = $1',
      [matchId]
    );
    const payload = JSON.stringify({ title, body, matchId, tag: `wicket-${matchId}` });

    await Promise.all(
      res.rows.map(async (row) => {
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: row.keys_json },
            payload
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [row.id]);
          }
        }
      })
    );
  } catch (err) {
    console.error('Push notification error:', err);
  }
}
