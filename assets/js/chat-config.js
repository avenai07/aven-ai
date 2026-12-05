// Central configuration for Nemotron 550B Chatbot and Admin AI Content Assistant.
// Uses the deployed Cloudflare Worker CORS + multi-key proxy so AI works directly
// from static hosting (Netlify Drop, GitHub Pages, Firebase Hosting) and local previews.
const WORKER_BASE_URL = 'https://purple-mud-5d5b.prashantexperimentiqw.workers.dev';

window.AVEN_CHAT_CONFIG = {
  CHAT_API_URL: WORKER_BASE_URL,
  HEALTH_URL: `${WORKER_BASE_URL}/health`,
  MODEL: 'nvidia/nemotron-3-ultra-550b-a55b',
  COMPANY_NAME: 'Aven AI',
  DEFAULT_TEMPERATURE: 0.6,
  MAX_HISTORY: 10
};
