import { ProviderDetailWorkspace } from "@/features/providers/ProviderDetailWorkspace";

export default async function ProviderDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProviderDetailWorkspace slug={slug} />;
}
