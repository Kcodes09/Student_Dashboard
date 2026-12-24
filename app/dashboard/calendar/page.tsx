import { getServerSession } from "next-auth"
import { authOptions } from "@/app/lib/auth"

import Navbar from "@/app/components/Navbar"
import CalendarGrid from "@/app/components/CalendarGrid"

import calendar from "@/lib/data/academic_calendar.json"
import { getServerSemester } from "@/app/lib/timetable/getServerSemester"
import { getMasterTT, getOfficialExams, getSemesterMeta } from "@/app/lib/timetable/semesters"

import { generateStudentTT } from "@/app/lib/timetable/generateStudentTT"
import { getCachedTimetable, getCachedExams } from "@/lib/cachedData"
import type {
  Session as CalendarSession,
  WeekDay,
  Exam,
} from "@/types/timetable"

export const revalidate = 60

type SelectedSections = {
  [courseCode: string]: {
    LECTURE?: string
    TUTORIAL?: string
    PRACTICAL?: string
  }
}

/* -------- helpers (ADDITIVE) -------- */

function normalizeCourseCode(code: string) {
  return code.replace(/\s+/g, "").toUpperCase()
}

function formatTime(t: string) {
  let [h, m] = t.split(":").map(Number)
  if (h < 8) h += 12
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
}

export default async function CalendarPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return null

  /* -------- TIMETABLE -------- */

  const tt = await getCachedTimetable(session.user.email)

  const selectedSections =
    (tt?.data as SelectedSections) ?? {}

  /* -------- CLEAN + NORMALIZE COURSES -------- */

  const selectedCourses = Object.entries(selectedSections)
    .filter(
      ([_, v]) =>
        v &&
        typeof v === "object" &&
        Object.keys(v).length > 0
    )
    .map(([code]) => normalizeCourseCode(code))

  /* -------- CLASSES (UNCHANGED LOGIC) -------- */

  const semester = await getServerSemester()
  const semesterMeta = getSemesterMeta(semester)
  const masterTT = getMasterTT(semester)
  const officialExams = getOfficialExams(semester)

  const rawSessions = generateStudentTT(
    masterTT,
    selectedSections
  )

  const sessions: CalendarSession[] = rawSessions.map(
    s => ({
      ...s,
      day: s.day as WeekDay,
      courseCode: normalizeCourseCode(s.courseCode),
    })
  )

  /* -------- OFFICIAL EXAMS -------- */

  const official: Exam[] = (officialExams as any[])
    .filter(e =>
      selectedCourses.includes(
        normalizeCourseCode(e.courseCode)
      )
    )
    .map(e => ({
      courseCode: normalizeCourseCode(e.courseCode),
      date: `${semesterMeta.examsYear}-${e.date
        .split("/")
        .reverse()
        .join("-")}`,
      startTime: formatTime(e.startTime),
      endTime: formatTime(e.endTime),
    }))

  /* -------- USER EXAMS -------- */

  const userExamsRaw = await getCachedExams(session.user.email)

  const user: Exam[] = userExamsRaw
    .map((e: any) => ({
      courseCode: normalizeCourseCode(e.courseCode),
      date: new Date(e.date).toISOString().slice(0, 10),
      startTime: e.startTime,
      endTime: e.endTime,
    }))

  const examList: Exam[] = [...official, ...user]

  const examsYearStr = String(semesterMeta.examsYear)
  const semesterDays = calendar.days.filter(d => d.date.startsWith(examsYearStr))
  const semesterCalendar = {
    year: semesterMeta.examsYear,
    days: semesterDays.length > 0 ? semesterDays : calendar.days,
  }

  const calendarDates = semesterCalendar.days.map(d => d.date).sort()
  const minDateStr = calendarDates[0]
  const maxDateStr = calendarDates[calendarDates.length - 1]

  const today = new Date()
  // Format today's date in local time to avoid UTC shift
  const y = today.getFullYear()
  const m = String(today.getMonth() + 1).padStart(2, "0")
  const d = String(today.getDate()).padStart(2, "0")
  const todayStr = `${y}-${m}-${d}`

  let initialYear = semesterMeta.examsYear
  let initialMonth = semesterMeta.term === "sem2" ? 1 : 8

  if (minDateStr && maxDateStr && todayStr >= minDateStr && todayStr <= maxDateStr) {
    initialYear = today.getFullYear()
    initialMonth = today.getMonth() + 1
  } else if (minDateStr) {
    const firstDateObj = new Date(minDateStr)
    initialYear = firstDateObj.getUTCFullYear()
    initialMonth = firstDateObj.getUTCMonth() + 1
  }

  return (
    <>
      <Navbar user={session.user} />
      <CalendarGrid
        sessions={sessions}
        exams={examList}
        calendar={semesterCalendar}
        initialYear={initialYear}
        initialMonth={initialMonth}
      />
    </>
  )

}
