// Build-time switch: the offline build never talks to any server.
export const OFFLINE: boolean = process.env.OFFLINE_BUILD === "1";
