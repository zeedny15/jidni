import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { RadiologyLab } from "@/components/labs/radiologi/lab";
export const metadata: Metadata = { title: "Laboratorium Radiologi" };
export default function Page() { return <LabPage module="radiologi"><RadiologyLab /></LabPage>; }
