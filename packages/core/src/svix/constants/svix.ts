export const SVIX_REGIONS = ["us", "eu", "ca", "au", "in"] as const;
export const SVIX_DEFAULT_URL = "https://api.svix.com";
export const SVIX_PAGE_SIZE = 250;
export const SVIX_MAX_CHANNELS = 10;
export const SVIX_MAX_GRACE_SECONDS = 7 * 24 * 60 * 60;
export const SVIX_STATUS = {
  succeeded: 0,
  pending: 1,
  failed: 2,
  delivering: 3,
  cancelled: 4,
} as const;
