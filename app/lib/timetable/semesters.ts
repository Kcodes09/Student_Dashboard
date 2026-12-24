import masterTTFirstSem2627 from "@/data/mastertt.json"
import masterTTSecondSem2627 from "@/data/draft_timetable_2026_27.json"
import masterTTSecondSem2526 from "@/data/timetable_converted.json"
import examsFirstSem2627 from "@/lib/data/exams_normalized.json"
import examsSecondSem2627 from "@/lib/data/exams_normalized_2026_27.json"

export type SemesterId = "2026-27-sem1" | "2026-27-sem2" | "2025-26-sem2"

export interface SemesterMeta {
  id: SemesterId
  label: string
  shortLabel: string
  fileName: string
  examsFileName: string
  examsYear: number
  term: "sem1" | "sem2"
  academicYearStart: number
}

export const SEMESTER_COOKIE_NAME = "selected_semester"
export const SEMESTER_STORAGE_KEY = "selected_semester"

export const SEMESTERS: SemesterMeta[] = [
  {
    id: "2026-27-sem1",
    label: "First Sem 2026-27",
    shortLabel: "Sem I 26-27",
    fileName: "mastertt.json",
    examsFileName: "exams_normalized.json",
    examsYear: 2026,
    term: "sem1",
    academicYearStart: 2026,
  },
  {
    id: "2026-27-sem2",
    label: "Second Sem 2026-27",
    shortLabel: "Sem II 26-27",
    fileName: "draft_timetable_2026_27.json",
    examsFileName: "exams_normalized_2026_27.json",
    examsYear: 2027,
    term: "sem2",
    academicYearStart: 2026,
  },
  {
    id: "2025-26-sem2",
    label: "Second Sem 2025-26",
    shortLabel: "Sem II 25-26",
    fileName: "timetable_converted.json",
    examsFileName: "exams_normalized_2026_27.json",
    examsYear: 2026,
    term: "sem2",
    academicYearStart: 2025,
  },
]

export const DEFAULT_SEMESTER: SemesterId = "2026-27-sem1"

const MASTER_TT_MAP: Record<SemesterId, any[]> = {
  "2026-27-sem1": masterTTFirstSem2627 as any[],
  "2026-27-sem2": masterTTSecondSem2627 as any[],
  "2025-26-sem2": masterTTSecondSem2526 as any[],
}

const OFFICIAL_EXAMS_MAP: Record<SemesterId, any[]> = {
  "2026-27-sem1": examsFirstSem2627 as any[],
  "2026-27-sem2": examsSecondSem2627 as any[],
  "2025-26-sem2": examsSecondSem2627 as any[],
}

export function isValidSemester(value?: string | null): value is SemesterId {
  return value === "2026-27-sem1" || value === "2026-27-sem2" || value === "2025-26-sem2"
}

export function normalizeSemester(value?: string | null): SemesterId {
  return isValidSemester(value) ? value : DEFAULT_SEMESTER
}

export function getSemesterMeta(semester?: string | null): SemesterMeta {
  const id = normalizeSemester(semester)
  return SEMESTERS.find((s) => s.id === id) ?? SEMESTERS[0]
}

export function getMasterTT(semester?: string | null): any[] {
  return MASTER_TT_MAP[normalizeSemester(semester)]
}

export function getOfficialExams(semester?: string | null): any[] {
  return OFFICIAL_EXAMS_MAP[normalizeSemester(semester)]
}
