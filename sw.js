/**
 * FitCheck AI — Minimal Service Worker for 1-Click Phone Install (PWA)
 * Place this file at the root of your project: /sw.js
 */

const CACHE_NAME = 'fitcheck-ai-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.json'];

// Install event: activate immediately and pre-cache the core app shell
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

// Activate event: clean up older caches and take control of open tabs
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

// Fetch event: network-first for pages, never cache /api/ serverless requests
self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);

    // Always let API calls (/api/gemini, /api/traffic) and non-GET requests go straight to the network
    if (req.method !== 'GET' || url.pathname.startsWith('/api/')) {
        return;
    }

    // Network-first strategy with cache fallback for offline resilience
    event.respondWith(
        fetch(req)
            .then((response) => {
                if (response && response.status === 200 && url.origin === self.location.origin) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(req))
    );
});