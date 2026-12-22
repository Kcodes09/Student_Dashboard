import { cookies } from "next/headers"
import {
  normalizeSemester,
  SEMESTER_COOKIE_NAME,
  type SemesterId,
} from "./semesters"

export async function getServerSemester(): Promise<SemesterId> {
  const cookieStore = await cookies()
  return normalizeSemester(cookieStore.get(SEMESTER_COOKIE_NAME)?.value)
}
