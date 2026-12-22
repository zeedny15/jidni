import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { VentLab } from "@/components/labs/ventilator/lab";
export const metadata: Metadata = { title: "Simulator Ventilator" };
export default function Page() { return <LabPage module="ventilator"><VentLab /></LabPage>; }
