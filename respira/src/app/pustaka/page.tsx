import type { Metadata } from "next";
import { Library } from "@/components/pustaka";
export const metadata: Metadata = { title: "Pustaka Belajar" };
export default function Page() { return <Library />; }
