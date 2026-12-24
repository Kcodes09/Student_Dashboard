import { prisma } from "@/lib/prisma"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/lib/auth"

import { NextResponse } from "next/server"
import { getServerSemester } from "@/app/lib/timetable/getServerSemester"
import { getOfficialExams, getSemesterMeta } from "@/app/lib/timetable/semesters"

type Exam = {
  courseCode: string
  courseTitle: string
  type: string
  date: string
  startTime: string
  endTime: string
}

function toDateTime(date: string, time: string, year: number) {
  const [day, month] = date.split("/")
  const paddedTime = time.length === 4 ? `0${time}` : time
  return new Date(`${year}-${month}-${day}T${paddedTime}`)
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const semesterParam = searchParams.get("semester")
    const semester = semesterParam || (await getServerSemester())
    const semesterMeta = getSemesterMeta(semester)
    const exams = getOfficialExams(semesterMeta.id)

    // 1️⃣ Load saved timetable
    const tt = await prisma.timetable.findUnique({
      where: {
        userEmail: session.user.email,
      },
    })

    const selectedCourses = tt
      ? Object.keys(tt.data as Record<string, any>)
      : []

    // 2️⃣ Filter exams
    const filteredExams = (exams as Exam[])
      .filter(exam =>
        selectedCourses.includes(exam.courseCode)
      )
      .sort((a, b) => {
        const da = toDateTime(a.date, a.startTime, semesterMeta.examsYear).getTime()
        const db = toDateTime(b.date, b.startTime, semesterMeta.examsYear).getTime()
        return da - db
      })

    return NextResponse.json(filteredExams)
  } catch (err) {
    console.error("EXAMS ROUTE ERROR:", err)
    return NextResponse.json(
      { error: "Failed to load exams" },
      { status: 500 }
    )
  }
}
