import { NextResponse } from "next/server";
import { getMasterTT, getSemesterMeta, SEMESTERS } from "@/app/lib/timetable/semesters";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const semesterParam = searchParams.get("semester");
    if (searchParams.get("list") === "true") {
        return NextResponse.json({ semesters: SEMESTERS });
    }
    const meta = getSemesterMeta(semesterParam);
    const masterTT = getMasterTT(meta.id);
    return NextResponse.json(masterTT, {
        headers: { "X-Timetable-Semester": meta.id },
    });
}
