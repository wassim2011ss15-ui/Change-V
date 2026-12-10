import { PlatformPage } from "../../../components/platform-page";

const supportedPlatforms = ["efootball", "freefire", "tiktok", "instagram", "facebook"];

export function generateStaticParams() {
  return supportedPlatforms.map((platform) => ({ platform }));
}

export const dynamicParams = false;

export default async function Page({ params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  return <PlatformPage platform={platform} />;
}
