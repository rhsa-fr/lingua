import type { Metadata } from "next";
import { CatalogClient } from "@/components/catalog-client";

export const metadata: Metadata = {
  title: "Katalog",
};

export default function CatalogPage() {
  return <CatalogClient />;
}
