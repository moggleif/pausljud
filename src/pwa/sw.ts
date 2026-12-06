/// <reference lib="webworker" />
/**
 * Service workern (#34). Kopplar bara ihop `self` med logiken i worker.ts, som
 * main.tsx gör för appen. Bygget byter ut BUILD mot versionen och filerna.
 */
import { activate, handles, install, respond } from './worker';

const BUILD = '__PAUSLJUD_BUILD__';
const { version, assets } = JSON.parse(BUILD) as { version: string; assets: string[] };

const sw = self as unknown as ServiceWorkerGlobalScope;
const env = { caches: sw.caches, fetch: (request: Request) => sw.fetch(request) };

sw.addEventListener('install', (event) => {
  event.waitUntil(
    install(env, { version, base: sw.registration.scope, assets }).then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(activate(env, version).then(() => sw.clients.claim()));
});

sw.addEventListener('fetch', (event) => {
  if (!handles(event.request, sw.location.origin)) return;
  event.respondWith(respond(env, event.request, version));
});
