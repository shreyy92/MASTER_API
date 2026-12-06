import { CategoryDetailWorkspace } from "@/features/categories/CategoryDetailWorkspace";

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CategoryDetailWorkspace slug={slug} />;
}
