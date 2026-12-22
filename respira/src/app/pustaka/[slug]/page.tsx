import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DiseaseView } from "@/components/pustaka/disease";
import { DISEASES, diseaseOf } from "@/data/diseases";
export const dynamicParams = false;
export const generateStaticParams = () => DISEASES.map((d) => ({ slug: d.id }));
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = diseaseOf((await params).slug); return { title: d?.name, description: d?.sum }; }
export default async function Page({ params }: P) { const { slug } = await params; if (!diseaseOf(slug)) notFound(); return <DiseaseView id={slug} />; }
