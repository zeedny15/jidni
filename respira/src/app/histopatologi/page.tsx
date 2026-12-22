import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { HistoLab } from "@/components/labs/histo/lab";
export const metadata: Metadata = { title: "Atlas Histopatologi" };
export default function Page() { return <LabPage module="histopatologi"><HistoLab /></LabPage>; }
