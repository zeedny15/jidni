"use client";
import { CameraControls } from "@react-three/drei";
import { Stage } from "@/components/three/stage";
import { AnatomyModel } from "@/components/three/anatomy-model";
export default function Page() {
  return <div className="h-[80dvh]"><Stage label="uji" camera={{ position: [0, 0, 9] }}><AnatomyModel groups={["core", "airway", "vessels", "skeleton", "muscles", "skin", "upper"]} breath={(t) => 0.5 - 0.5 * Math.cos(t)} onPick={(n) => console.log("PICK", n)} style={(n) => n.startsWith("lobe") ? { opacity: 0.9, xray: true } : n === "skin" ? { opacity: 0.12, xray: true, pick: false } : ["skull","clavicle_scapula","scm","scalene","pectoralis_minor","serratus_anterior","intercostal_external","intercostal_internal","external_nose","sternum","costal_cartilage"].includes(n) ? null : n === "ribs" ? { opacity: 0.25, xray: true } : { opacity: 1 }} /><CameraControls /></Stage></div>;
}
