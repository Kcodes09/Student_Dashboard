export const dynamic = "force-dynamic"

import Navbar from "@/app/components/Navbar"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/app/lib/auth"

import { getServerSemester } from "@/app/lib/timetable/getServerSemester"
import { getOfficialExams, getSemesterMeta } from "@/app/lib/timetable/semesters"
import academicCalendar from "@/lib/data/academic_calendar.json"
import { getCachedTimetable, getCachedExams } from "@/lib/cachedData"

import ExamsClient from "./ExamsClient"

/* ---------------- TYPES ---------------- */

export type ExamItem = {
  id?: string
  courseCode: string
  courseTitle?: string
  type: string
  date: string // DD/MM
  startTime: string
  endTime: string
}

/* ---------------- HELPERS ---------------- */

function normalizeCourseCode(code: string) {
  return code.replace(/\s+/g, "").toUpperCase()
}

function cleanText(text?: string) {
  return text ? text.replace(/\s+/g, " ").trim() : ""
}

function toDate(exam: ExamItem, year: number) {
  const [day, month] = exam.date.split("/").map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function getFirstMidsemDate(year: number) {
  const yearStr = String(year)
  const midsemDays = academicCalendar.days.filter(
    d => d.date.startsWith(yearStr) && d.label.toLowerCase().includes("mid-semester examinations")
  )

  if (midsemDays.length === 0) return null

  return new Date(
    Math.min(
      ...midsemDays.map(d => {
        const [y, m, day] = d.date.split("-").map(Number)
        return Date.UTC(y, m - 1, day)
      })
    )
  )
}

function getCalendarDates(year: number) {
  const yearStr = String(year)
  const holidayDates = new Set(
    academicCalendar.days
      .filter(d => d.date.startsWith(yearStr) && d.holiday)
      .map(d => d.date)
  )

  const midsemDays = academicCalendar.days
    .filter(
      d =>
        d.date.startsWith(yearStr) &&
        d.label.toLowerCase().includes("mid-semester examinations") &&
        !holidayDates.has(d.date)
    )
    .map(d => {
      const [, m, day] = d.date.split("-")
      return `${day}/${m}`
    })

  // Compre ranges from begin to end
  const compreBegin = academicCalendar.days.find(d => d.label.toLowerCase().includes("comprehensive examinations begin") && d.date.startsWith(yearStr))
  const compreEnd = academicCalendar.days.find(d => d.label.toLowerCase().includes("comprehensive examinations end") && d.date.startsWith(yearStr))
  
  const compreDays: string[] = []
  if (compreBegin && compreEnd) {
    let current = new Date(compreBegin.date)
    const end = new Date(compreEnd.date)
    while (current <= end) {
      const iso = current.toISOString().slice(0, 10)
      if (!holidayDates.has(iso)) {
        const day = String(current.getUTCDate()).padStart(2, "0")
        const month = String(current.getUTCMonth() + 1).padStart(2, "0")
        compreDays.push(`${day}/${month}`)
      }
      current.setUTCDate(current.getUTCDate() + 1)
    }
  }

  return { midsemDays, compreDays }
}

/* ---------------- PAGE ---------------- */

export default async function ExamsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) redirect("/login")

  const email = session.user.email
  const semester = await getServerSemester()
  const semesterMeta = getSemesterMeta(semester)
  const officialExams = getOfficialExams(semester)

  /* ---------- TIMETABLE ---------- */

  const tt = await getCachedTimetable(email)

  const ttCourses = tt
    ? Object.entries(tt.data as Record<string, any>)
        .filter(
          ([_, v]) =>
            v &&
            typeof v === "object" &&
            Object.keys(v).length > 0
        )
        .map(([code]) => normalizeCourseCode(code))
    : []

  /* ---------- USER EXAMS ---------- */

  const userExamsRaw = await getCachedExams(email)

  const userExams: ExamItem[] = userExamsRaw
    .map(e => {
      const d = new Date(e.date)
      return {
        id: e.id,
        courseCode: e.courseCode,
        courseTitle: cleanText(e.courseTitle),
        type: e.type,
        date: `${d
          .getUTCDate()
          .toString()
          .padStart(2, "0")}/${(d.getUTCMonth() + 1)
          .toString()
          .padStart(2, "0")}`,
        startTime: e.startTime,
        endTime: e.endTime,
      }
    })

  /* ---------- OFFICIAL EXAMS ---------- */

  const officialExamsFiltered: ExamItem[] =
    (officialExams as ExamItem[])
      .filter(e =>
        ttCourses.includes(
          normalizeCourseCode(e.courseCode)
        )
      )
      .map(e => ({
        ...e,
        courseTitle: cleanText(e.courseTitle),
      }))

  /* ---------- MERGE ---------- */

  const allExams: ExamItem[] = [
    ...officialExamsFiltered,
    ...userExams,
  ]

  /* ---------- MIDSEM SPLIT ---------- */

  const examsYear = semesterMeta.examsYear
  const firstMidsemDate = getFirstMidsemDate(examsYear)

  const midsems = allExams.filter(
    e => e.type === "MIDSEM"
  )

  const endsems = allExams.filter(
    e => e.type === "ENDSEM"
  )

  const evaluations = allExams.filter(
    e => e.type !== "MIDSEM" && e.type !== "ENDSEM"
  )

  const beforeMidsem = evaluations.filter(e =>
    firstMidsemDate
      ? toDate(e, examsYear) < firstMidsemDate
      : true
  )

  const afterMidsem = evaluations.filter(e =>
    firstMidsemDate
      ? toDate(e, examsYear) >= firstMidsemDate
      : false
  )

  const { midsemDays: midsemCalendarDates, compreDays: compreCalendarDates } = getCalendarDates(examsYear)

  return (
    <>
      <Navbar user={session.user} />

      <main className="max-w-4xl mx-auto px-3 sm:px-4 py-4">
        <h1 className="text-lg sm:text-xl font-semibold mb-5">
          Exams & Evaluations
        </h1>

        {/* CLIENT */}
        <ExamsClient
          beforeMidsem={beforeMidsem}
          midsems={midsems}
          afterMidsem={afterMidsem}
          endsems={endsems}
          midsemCalendarDates={midsemCalendarDates}
          compreCalendarDates={compreCalendarDates}
          academicYear={semesterMeta.examsYear}
        />
      </main>
    </>
  )
}
