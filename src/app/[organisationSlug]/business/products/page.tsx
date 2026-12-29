import type { Metadata } from "next";

import { ProductsScreen } from "@/features/business/components/products-screen";

export const metadata: Metadata = { title: "Products and services" };

export default function ProductsPage() {
  return <ProductsScreen />;
}
