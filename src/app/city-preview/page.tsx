import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

const CityPreview = dynamic(() => import("@/components/city/city-preview").then((m) => m.CityPreview));

export const metadata: Metadata = { title: "City preview", robots: { index: false } };

/** Development only. Sample cities for checking the drawing. */
export default function CityPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CityPreview />;
}
