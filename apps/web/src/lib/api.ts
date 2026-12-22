/** Base URL of the LabelTruth API. Set VITE_API_URL to point the web app at another server. */
export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:4000";
