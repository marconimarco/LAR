/// <reference lib="webworker" />

import { BackgroundSyncPlugin } from 'workbox-background-sync';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';

declare let self: ServiceWorkerGlobalScope;

const SYNC_TAG = 'lar-sync-queue';
const BASE_URL = import.meta.env.BASE_URL || '/';
const OFFLINE_FALLBACK_URL = `${BASE_URL}offline.html`;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches.open('lar-offline-fallback-v1').then((cache) => {
      return cache.addAll([OFFLINE_FALLBACK_URL, BASE_URL]);
    })
  );
  void self.skipWaiting();
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(self.clients.claim());
});

// Cache-First per asset statici (stili, script, immagini, font)
registerRoute(
  ({ request }) =>
    request.destination === 'style' ||
    request.destination === 'script' ||
    request.destination === 'image' ||
    request.destination === 'font',
  new CacheFirst({
    cacheName: 'lar-static-assets-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 120,
        maxAgeSeconds: 60 * 60 * 24 * 30,
      }),
    ],
  })
);

// Cache-First per Google Fonts
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'lar-google-fonts-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
    ],
  })
);

// Network-First per API con fallback e coda Background Sync ("lar-sync-queue")
const apiSyncPlugin = new BackgroundSyncPlugin(SYNC_TAG, {
  maxRetentionTime: 24 * 60,
});

registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new NetworkFirst({
    cacheName: 'lar-api-cache-v1',
    networkTimeoutSeconds: 4,
    plugins: [
      apiSyncPlugin,
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 60 * 60 * 24,
      }),
    ],
  }),
  'GET'
);

registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new NetworkFirst({
    cacheName: 'lar-api-mutations-v1',
    networkTimeoutSeconds: 4,
    plugins: [apiSyncPlugin],
  }),
  'POST'
);

// Navigazione SPA con fallback offline.html quando la rete non risponde
const navigationStrategy = new NetworkFirst({
  cacheName: 'lar-pages-cache-v1',
  networkTimeoutSeconds: 3,
});

const navigationRoute = new NavigationRoute(async (params) => {
  try {
    const response = await navigationStrategy.handle(params);
    if (response) return response;
  } catch {
    // Fallback gestito sotto
  }
  const cachedHome = await caches.match(BASE_URL);
  if (cachedHome) return cachedHome;
  const offlineFallback = await caches.match(OFFLINE_FALLBACK_URL);
  return (
    offlineFallback ??
    new Response('Modalità Offline attiva.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  );
});

registerRoute(navigationRoute);

// Gestione esplicita evento Background Sync per tag "lar-sync-queue"
interface SyncEvent extends ExtendableEvent {
  readonly tag: string;
}

self.addEventListener('sync', (event: Event) => {
  const syncEvent = event as SyncEvent;
  if (syncEvent.tag === SYNC_TAG) {
    syncEvent.waitUntil(
      (async () => {
        const allClients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of allClients) {
          client.postMessage({
            type: 'LAR_SYNC_TRIGGERED',
            tag: SYNC_TAG,
            timestamp: new Date().toISOString(),
          });
        }
      })()
    );
  }
});
