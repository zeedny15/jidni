import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { PharmaLab } from "@/components/labs/farmasi/lab";
export const metadata: Metadata = { title: "Laboratorium Farmakologi" };
export default function Page() { return <LabPage module="farmakologi"><PharmaLab /></LabPage>; }
