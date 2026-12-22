"use client"

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  DEFAULT_SEMESTER,
  SEMESTER_COOKIE_NAME,
  SEMESTER_STORAGE_KEY,
  SEMESTERS,
  getMasterTT,
  getSemesterMeta,
  isValidSemester,
  type SemesterId,
  type SemesterMeta,
} from "@/app/lib/timetable/semesters"

type SemesterContextType = {
  semester: SemesterId
  semesterMeta: SemesterMeta
  semesters: SemesterMeta[]
  masterTT: any[]
  setSemester: (next: SemesterId) => void
}

const SemesterContext = createContext<SemesterContextType | null>(null)

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`
}

export function SemesterProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [semester, setSemesterState] = useState<SemesterId>(DEFAULT_SEMESTER)

  useEffect(() => {
    const cookieVal = readCookie(SEMESTER_COOKIE_NAME)
    const storageVal = localStorage.getItem(SEMESTER_STORAGE_KEY)
    if (isValidSemester(cookieVal)) {
      setSemesterState(cookieVal)
      if (storageVal !== cookieVal) {
        localStorage.setItem(SEMESTER_STORAGE_KEY, cookieVal)
      }
    } else if (isValidSemester(storageVal)) {
      setSemesterState(storageVal)
      writeCookie(SEMESTER_COOKIE_NAME, storageVal)
      router.refresh()
    }
  }, [router])

  const setSemester = useCallback(
    (next: SemesterId) => {
      if (!isValidSemester(next)) return
      setSemesterState(next)
      localStorage.setItem(SEMESTER_STORAGE_KEY, next)
      writeCookie(SEMESTER_COOKIE_NAME, next)
      router.refresh()
    },
    [router]
  )

  const masterTT = useMemo(() => getMasterTT(semester), [semester])
  const semesterMeta = useMemo(() => getSemesterMeta(semester), [semester])

  return (
    <SemesterContext.Provider
      value={{
        semester,
        semesterMeta,
        semesters: SEMESTERS,
        masterTT,
        setSemester,
      }}
    >
      {children}
    </SemesterContext.Provider>
  )
}

export function useSemester() {
  const ctx = useContext(SemesterContext)
  if (!ctx) {
    throw new Error("useSemester must be used inside SemesterProvider")
  }
  return ctx
}
