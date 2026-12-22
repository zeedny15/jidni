import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { GasLab } from "@/components/labs/gas/lab";
export const metadata: Metadata = { title: "Laboratorium Pertukaran Gas" };
export default function Page() { return <LabPage module="pertukaran-gas"><GasLab /></LabPage>; }
