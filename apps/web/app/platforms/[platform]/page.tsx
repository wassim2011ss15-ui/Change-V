import { PlatformPage } from "../../../components/platform-page";

export default async function Page({ params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  return <PlatformPage platform={platform} />;
}
