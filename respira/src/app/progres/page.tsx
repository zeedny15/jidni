import type { Metadata } from "next";
import { Progress } from "@/components/progres";
export const metadata: Metadata = { title: "Progres Saya" };
export default function Page() { return <Progress />; }
