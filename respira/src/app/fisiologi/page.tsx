import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { PhysiologyLab } from "@/components/labs/fisiologi/lab";
export const metadata: Metadata = { title: "Simulator Fisiologi" };
export default function Page() { return <LabPage module="fisiologi"><PhysiologyLab /></LabPage>; }
