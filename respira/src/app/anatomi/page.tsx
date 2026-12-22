import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { AnatomyLab } from "@/components/labs/anatomi/lab";
export const metadata: Metadata = { title: "Anatomi 3D" };
export default function Page() { return <LabPage module="anatomi"><AnatomyLab /></LabPage>; }
