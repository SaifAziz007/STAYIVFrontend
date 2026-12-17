/**
 * The backend's public base URL, including its `/api` prefix.
 *
 * Built from `NEXT_PUBLIC_API_URL`, never from `window.location` (the Next.js
 * frontend origin serves no webhook routes). Sent to the backend when
 * connecting a PMS so it can register webhook URLs if `PUBLIC_API_URL` is not
 * configured server-side.
 */
export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/+$/, '');
}
