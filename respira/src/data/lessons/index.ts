import type { Lesson } from "../types";
import { anatomi, fisiologi } from "./dasar";
import { radiologi, suara } from "./klinis";
import { gas, ventilator } from "./gas";
import { farmakologi, histopatologi } from "./jaringan";
export const LESSONS: Lesson[] = [anatomi, fisiologi, suara, radiologi, gas, ventilator, histopatologi, farmakologi];
