"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import { motion } from "framer-motion"
import { Search, Clock, MapPin, X, User } from "lucide-react"
import { useSemester } from "@/app/components/SemesterProvider"
import type { SemesterId } from "@/app/lib/timetable/semesters"

interface SessionInfo {
  courseCode: string
  courseTitle: string
  section: string
  type: string
  day: string
  hour: number
  startTime: string
  endTime: string
  room: string
}

const DAYS = [
  { code: "M", label: "Monday", short: "Mon" },
  { code: "T", label: "Tuesday", short: "Tue" },
  { code: "W", label: "Wednesday", short: "Wed" },
  { code: "Th", label: "Thursday", short: "Thu" },
  { code: "F", label: "Friday", short: "Fri" },
  { code: "S", label: "Saturday", short: "Sat" },
]

const HOURS = Array.from({ length: 11 }, (_, i) => i + 1)

function getHourLabel(hour: number) {
  const startH = (hour + 7).toString().padStart(2, "0")
  return `${startH}:00 – ${startH}:50`
}

function cleanText(text: string) {
  return text.replace(/\s+/g, " ").trim()
}

export default function FacultyAvailabilityClient() {
  const { semester, semesters, masterTT, setSemester } = useSemester()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedFaculty, setSelectedFaculty] = useState<string | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Process masterTT to map each instructor to their sessions
  const facultyData = useMemo(() => {
    const map = new Map<string, SessionInfo[]>()

    ;(masterTT as any[]).forEach((course) => {
      const courseTitle = cleanText(course.courseTitle || "")
      course.sections?.forEach((section: any) => {
        section.instructors?.forEach((instructor: string) => {
          const name = cleanText(instructor).toUpperCase()
          if (!name) return

          if (!map.has(name)) {
            map.set(name, [])
          }

          section.sessions?.forEach((session: any) => {
            map.get(name)?.push({
              courseCode: course.courseCode,
              courseTitle,
              section: section.section,
              type: section.type,
              day: session.day,
              hour: session.hour,
              startTime: session.startTime,
              endTime: session.endTime,
              room: cleanText(session.room || ""),
            })
          })
        })
      })
    })

    return map
  }, [masterTT])

  const facultyNames = useMemo(
    () => Array.from(facultyData.keys()).sort(),
    [facultyData]
  )

  const filteredFaculty = useMemo(() => {
    const query = searchQuery.trim().toUpperCase()
    if (!query) return []
    return facultyNames.filter((name) => name.includes(query)).slice(0, 12)
  }, [searchQuery, facultyNames])

  const selectedSchedule = useMemo(() => {
    if (!selectedFaculty) return null
    return facultyData.get(selectedFaculty) || []
  }, [selectedFaculty, facultyData])

  const coursesTaught = useMemo(() => {
    if (!selectedSchedule) return []
    const seen = new Map<string, { code: string; title: string }>()
    selectedSchedule.forEach((s) => {
      if (!seen.has(s.courseCode)) {
        seen.set(s.courseCode, { code: s.courseCode, title: s.courseTitle })
      }
    })
    return Array.from(seen.values())
  }, [selectedSchedule])

  const getSessions = (day: string, hour: number) => {
    return selectedSchedule?.filter((s) => s.day === day && s.hour === hour) || []
  }

  const busySlotCount = useMemo(() => {
    if (!selectedSchedule) return 0
    const unique = new Set(selectedSchedule.map((s) => `${s.day}-${s.hour}`))
    return unique.size
  }, [selectedSchedule])

  const clearSelection = () => {
    setSearchQuery("")
    setSelectedFaculty(null)
    setDropdownOpen(false)
  }

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <div
        ref={searchContainerRef}
        className="p-4 sm:p-6 rounded-2xl border relative z-20 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Timetable Semester
          </span>
          <select
            aria-label="Select faculty timetable semester"
            value={semester}
            onChange={(e) => {
              setSemester(e.target.value as SemesterId)
              setDropdownOpen(false)
            }}
            className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {semesters.map((s) => (
              <option
                key={s.id}
                value={s.id}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                }}
              >
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            placeholder={`Search ${facultyNames.length} professors (e.g. SAYAN DAS)...`}
            value={searchQuery}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              const value = e.target.value
              setSearchQuery(value)
              setDropdownOpen(true)
              if (selectedFaculty && value.trim().toUpperCase() !== selectedFaculty) {
                setSelectedFaculty(null)
              }
            }}
            className="w-full pl-11 pr-10 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all bg-transparent text-sm sm:text-base"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
              caretColor: "var(--bg-accent)",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{ color: "var(--text-muted)" }}
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Autocomplete Dropdown */}
          {dropdownOpen && searchQuery.trim() && !selectedFaculty && (
            <div
              className="absolute w-full mt-2 rounded-xl border overflow-hidden max-h-72 overflow-y-auto"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                boxShadow: "var(--shadow-lg)",
              }}
            >
              {filteredFaculty.length > 0 ? (
                filteredFaculty.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="w-full text-left px-4 py-3 text-sm hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center justify-between"
                    style={{ color: "var(--text-primary)" }}
                    onClick={() => {
                      setSelectedFaculty(name)
                      setSearchQuery(name)
                      setDropdownOpen(false)
                    }}
                  >
                    <span className="font-medium">{name}</span>
                    <span
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {facultyData.get(name)?.length || 0} slots
                    </span>
                  </button>
                ))
              ) : (
                <div
                  className="px-4 py-4 text-sm text-center"
                  style={{ color: "var(--text-muted)" }}
                >
                  No faculty found matching &ldquo;{searchQuery.trim()}&rdquo;.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {!selectedFaculty && (
        <div
          className="rounded-2xl border border-dashed p-10 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <User
            className="w-10 h-10 mx-auto mb-3 opacity-50"
            style={{ color: "var(--text-muted)" }}
          />
          <p
            className="font-medium text-sm sm:text-base"
            style={{ color: "var(--text-primary)" }}
          >
            Select a professor to view their schedule
          </p>
          <p className="text-xs sm:text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Busy lecture/lab slots and open hours will appear here.
          </p>
        </div>
      )}

      {/* Schedule Grid */}
      {selectedFaculty && selectedSchedule && (
        <motion.div
          key={selectedFaculty}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          {/* Header */}
          <div
            className="p-4 sm:p-5 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div>
              <h2
                className="text-lg font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {selectedFaculty}
              </h2>
              <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
                {busySlotCount} busy hour{busySlotCount === 1 ? "" : "s"} &bull;{" "}
                {DAYS.length * HOURS.length - busySlotCount} open hour
                {DAYS.length * HOURS.length - busySlotCount === 1 ? "" : "s"} per week
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Busy
              </span>
              <span className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                Free
              </span>
            </div>
          </div>

          {/* Courses Taught */}
          {coursesTaught.length > 0 && (
            <div
              className="px-4 sm:px-5 py-3 border-b flex flex-wrap gap-2"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-main)",
              }}
            >
              {coursesTaught.map((c) => (
                <span
                  key={c.code}
                  title={c.title}
                  className="text-xs font-medium px-2.5 py-1 rounded-lg border"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {c.code}
                </span>
              ))}
            </div>
          )}

          {/* Grid */}
          <div className="overflow-x-auto p-4">
            <div className="min-w-[860px]">
              <div className="grid grid-cols-7 gap-2 mb-2">
                <div
                  className="font-semibold text-center text-xs uppercase tracking-wider py-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  Time
                </div>
                {DAYS.map((day) => (
                  <div
                    key={day.code}
                    className="font-semibold text-center text-sm py-2"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <span className="hidden lg:inline">{day.label}</span>
                    <span className="lg:hidden">{day.short}</span>
                  </div>
                ))}
              </div>

              {HOURS.map((hour) => (
                <div key={hour} className="grid grid-cols-7 gap-2 mb-2">
                  <div
                    className="flex flex-col items-center justify-center text-xs font-medium rounded-lg border py-2 px-1"
                    style={{
                      backgroundColor: "var(--bg-main)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      Hour {hour}
                    </span>
                    <span className="text-[10px] whitespace-nowrap mt-0.5">
                      {getHourLabel(hour)}
                    </span>
                  </div>

                  {DAYS.map((day) => {
                    const sessions = getSessions(day.code, hour)

                    if (sessions.length > 0) {
                      return (
                        <div
                          key={`${day.code}-${hour}`}
                          className="p-2 rounded-lg border text-xs flex flex-col gap-1.5"
                          style={{
                            backgroundColor: "rgba(239, 68, 68, 0.06)",
                            borderColor: "rgba(239, 68, 68, 0.25)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {sessions.map((session, idx) => (
                            <div
                              key={`${session.courseCode}-${session.section}-${idx}`}
                              className={
                                idx > 0
                                  ? "pt-1.5 border-t border-red-500/20"
                                  : ""
                              }
                            >
                              <div className="font-bold flex items-center justify-between gap-1">
                                <span className="truncate">{session.courseCode}</span>
                                <span className="text-[10px] opacity-75 shrink-0">
                                  {session.section}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] opacity-80 mt-0.5">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {session.room || "TBA"}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] opacity-80">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span className="whitespace-nowrap">
                                  {session.startTime}–{session.endTime}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    }

                    return (
                      <div
                        key={`${day.code}-${hour}`}
                        className="rounded-lg border border-dashed flex items-center justify-center min-h-[58px]"
                        style={{
                          borderColor: "rgba(34, 197, 94, 0.3)",
                          backgroundColor: "rgba(34, 197, 94, 0.03)",
                        }}
                      >
                        <span className="text-[10px] font-medium text-green-600/60 dark:text-green-400/50">
                          Free
                        </span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}
