import type { Metadata } from "next";
import { LabPage } from "@/components/lesson/lab-page";
import { SoundLab } from "@/components/labs/suara/lab";
export const metadata: Metadata = { title: "Laboratorium Suara Paru" };
export default function Page() { return <LabPage module="suara-paru"><SoundLab /></LabPage>; }
