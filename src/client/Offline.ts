// Build-time switch: the offline build never talks to any server.
export const OFFLINE: boolean = process.env.OFFLINE_BUILD === "1";

/** fetch for server/API calls. In the offline build it always fails like "no connection". */
export const netFetch: typeof fetch = (...args) =>
  OFFLINE ? Promise.reject(new TypeError("offline")) : fetch(...args);
