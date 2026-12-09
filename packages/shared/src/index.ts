export const PLATFORMS = [
  "efootball",
  "freefire",
  "instagram",
  "tiktok",
  "facebook",
] as const;

export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  efootball: "eFootball",
  freefire: "Free Fire",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
};
