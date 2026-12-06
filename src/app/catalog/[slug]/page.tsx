import { CatalogDetailWorkspace } from "@/features/catalog/CatalogDetailWorkspace";

export default async function CatalogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CatalogDetailWorkspace slug={slug} />;
}
