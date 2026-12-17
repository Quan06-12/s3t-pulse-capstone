/// <reference types="vite/client" />

// Typed client env. Only public VITE_* values live here; secrets never reach the browser bundle.
// More keys (Firebase, Pusher, Sentry) are added with the features that need them.
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
