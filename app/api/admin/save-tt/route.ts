import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/lib/auth"
import fs from "fs/promises"
import path from "path"
import { getSemesterMeta } from "@/app/lib/timetable/semesters"

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (
      !session?.user?.email ||
      session.user.email !== "f20241022@hyderabad.bits-pilani.ac.in"
    ) {
      return NextResponse.json(
        { error: "Unauthorized. Admin only." },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { timetableData, semester } = body
    const semesterMeta = getSemesterMeta(semester)

    if (!timetableData || !Array.isArray(timetableData)) {
      return NextResponse.json(
        { error: "Invalid timetable data provided." },
        { status: 400 }
      )
    }

    // Write to the selected semester's master timetable file
    const filePath = path.join(process.cwd(), "data", semesterMeta.fileName)
    let existingData: any[] = []
    try {
      const fileContent = await fs.readFile(filePath, "utf-8")
      existingData = JSON.parse(fileContent)
    } catch (e) {
      // file might not exist or be empty
    }

    const examsFilePath = path.join(process.cwd(), "lib", "data", semesterMeta.examsFileName)
    let existingExams: any[] = []
    try {
      const examsContent = await fs.readFile(examsFilePath, "utf-8")
      existingExams = JSON.parse(examsContent)
    } catch (e) {
      // file might not exist or be empty
    }

    const legacyExamsFilePath = path.join(process.cwd(), "lib", "data", "exams.json")
    let existingLegacyExams: Record<string, any> = {}
    try {
      const legacyExamsContent = await fs.readFile(legacyExamsFilePath, "utf-8")
      existingLegacyExams = JSON.parse(legacyExamsContent)
    } catch (e) {
      // file might not exist
    }

    let updatedCount = 0
    let addedCount = 0
    let updatedExamsCount = 0

    for (const newCourse of timetableData) {
      const extractedExams = newCourse.exams || []
      delete newCourse.exams // keep mastertt.json clean

      if (extractedExams.length > 0) {
        if (!existingLegacyExams[newCourse.courseCode]) {
          existingLegacyExams[newCourse.courseCode] = {
            courseTitle: newCourse.courseTitle,
            midsem: "",
            endsem: ""
          }
        } else {
          existingLegacyExams[newCourse.courseCode].courseTitle = newCourse.courseTitle
        }
      }

      for (const exam of extractedExams) {
         const exIdx = existingExams.findIndex(e => e.courseCode === newCourse.courseCode && e.type === exam.type)
         const examEntry = {
            courseCode: newCourse.courseCode,
            courseTitle: newCourse.courseTitle,
            type: exam.type,
            date: exam.date,
            startTime: exam.startTime,
            endTime: exam.endTime
         }
         if (exIdx !== -1) {
            existingExams[exIdx] = examEntry
         } else {
            existingExams.push(examEntry)
         }
         
         const legacyDateStr = `${exam.date} - ${exam.startTime} - ${exam.endTime}`
         if (exam.type === "MIDSEM") {
           existingLegacyExams[newCourse.courseCode].midsem = legacyDateStr
         } else if (exam.type === "ENDSEM") {
           existingLegacyExams[newCourse.courseCode].endsem = legacyDateStr
         }
         
         updatedExamsCount++
      }

      const idx = existingData.findIndex(c => c.courseCode === newCourse.courseCode)
      if (idx !== -1) {
        existingData[idx] = newCourse
        updatedCount++
      } else {
        existingData.push(newCourse)
        addedCount++
      }
    }

    await fs.writeFile(filePath, JSON.stringify(existingData, null, 2))
    await fs.writeFile(examsFilePath, JSON.stringify(existingExams, null, 2))
    await fs.writeFile(legacyExamsFilePath, JSON.stringify(existingLegacyExams, null, 2))

    return NextResponse.json({
      success: true,
      message: `Successfully updated ${updatedCount} and added ${addedCount} courses in ${semesterMeta.fileName} (${semesterMeta.label}), and processed ${updatedExamsCount} exams!`,
    })
  } catch (err: any) {
    console.error("ADMIN SAVE ERROR:", err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
