export const environment = process.env.APP_ENV || "production";
export const mediaEnabled = process.env.ENABLE_MEDIA
  ? process.env.ENABLE_MEDIA === "1"
  : environment === "development";
