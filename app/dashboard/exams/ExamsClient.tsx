"use client"

import React, { useMemo, useState, Fragment, useRef } from "react"
import { useRouter } from "next/navigation"
import AddExamModal from "@/app/components/AddExamModal"
import type { ExamItem } from "./page"
import { toPng } from "html-to-image"

/* ---------------- TYPES ---------------- */

type CourseOption = {
  code: string
  title: string
}

type ExamsClientProps = {
  beforeMidsem: ExamItem[]
  midsems: ExamItem[]
  afterMidsem: ExamItem[]
  endsems: ExamItem[]
  midsemCalendarDates: string[]
  compreCalendarDates: string[]
  academicYear: number
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/* ---------------- HELPERS ---------------- */

function parseStartMinutes(startTime: string): number {
  const [rawH, rawM] = startTime.split(":").map(Number)
  let h = Number.isFinite(rawH) ? rawH : 0
  const m = Number.isFinite(rawM) ? rawM : 0
  // Normalize non-24h afternoon times (e.g. "2:00" -> 14:00)
  if (h > 0 && h < 8) h += 12
  return h * 60 + m
}

function toDateTime(exam: ExamItem, year: number) {
  const [day, month] = exam.date.split("/").map(Number)
  const mins = parseStartMinutes(exam.startTime)
  return new Date(year, month - 1, day, Math.floor(mins / 60), mins % 60).getTime()
}

function sortChronologically(exams: ExamItem[], year: number) {
  return [...exams].sort((a, b) => toDateTime(a, year) - toDateTime(b, year))
}

function formatGridDate(raw: string, year: number) {
  const [day, month] = raw.split("/").map(Number)
  const dateObj = new Date(year, month - 1, day)
  return {
    raw,
    dateStr: `${day} ${MONTH_NAMES[month - 1] ?? ""}`,
    dayStr: DAY_NAMES[dateObj.getDay()] ?? "",
  }
}

/* ---------------- COMPONENT ---------------- */

export default function ExamsClient({
  beforeMidsem,
  midsems,
  afterMidsem,
  endsems,
  midsemCalendarDates,
  compreCalendarDates,
  academicYear,
}: ExamsClientProps) {
  const router = useRouter()
  const [showAdd, setShowAdd] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  /* ---------- SORT ---------- */

  const sortedBefore = useMemo(
    () => sortChronologically(beforeMidsem, academicYear),
    [beforeMidsem, academicYear]
  )

  const sortedMid = useMemo(
    () => sortChronologically(midsems, academicYear),
    [midsems, academicYear]
  )

  const sortedAfter = useMemo(
    () => sortChronologically(afterMidsem, academicYear),
    [afterMidsem, academicYear]
  )

  const sortedEnd = useMemo(
    () => sortChronologically(endsems, academicYear),
    [endsems, academicYear]
  )

  /* ---------- COURSE OPTIONS FOR MODAL ---------- */

  const courseOptions: CourseOption[] = useMemo(() => {
    const map = new Map<string, string>()

    ;[...beforeMidsem, ...midsems, ...afterMidsem, ...endsems].forEach((e) => {
      if (!map.has(e.courseCode)) {
        map.set(e.courseCode, e.courseTitle ?? "")
      }
    })

    return Array.from(map.entries()).map(([code, title]) => ({
      code,
      title,
    }))
  }, [beforeMidsem, midsems, afterMidsem, endsems])

  /* ---------- DELETE ---------- */

  async function deleteExam(id: string) {
    setDeletingId(id)
    try {
      const res = await fetch("/api/exams/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        alert("Failed to delete exam. Please try again.")
        return
      }
      router.refresh()
    } catch (err) {
      console.error("Failed to delete exam", err)
      alert("Failed to delete exam. Please try again.")
    } finally {
      setDeletingId(null)
    }
  }

  /* ---------- EXPORT ---------- */

  async function exportToPng() {
    if (!containerRef.current || isExporting) return
    try {
      setIsExporting(true)
      // Wait for React to apply 'w-max' and remove 'overflow-x-auto'
      await new Promise((resolve) => setTimeout(resolve, 150))

      const resolvedBg =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--bg-main")
          .trim() || "#ffffff"

      const dataUrl = await toPng(containerRef.current, {
        backgroundColor: resolvedBg,
        pixelRatio: 2,
      })
      const link = document.createElement("a")
      link.download = "exam-schedule.png"
      link.href = dataUrl
      link.click()
    } catch (err) {
      console.error("Failed to export schedule to PNG", err)
      alert("Failed to export schedule.")
    } finally {
      setIsExporting(false)
    }
  }

  /* ---------- RENDER HELPERS ---------- */

  function renderSection(title: string, exams: ExamItem[]) {
    return (
      <section className="mb-8">
        <h2 className="text-base sm:text-lg font-semibold mb-3">{title}</h2>

        {exams.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            No exams scheduled.
          </p>
        ) : (
          <div className="space-y-3">
            {exams.map((exam, idx) => (
              <div
                key={exam.id ?? `${exam.courseCode}-${exam.date}-${exam.startTime}-${idx}`}
                className="rounded-lg p-3 sm:p-4"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                  <div>
                    <p className="font-semibold text-sm">{exam.courseCode}</p>
                    {exam.courseTitle && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {exam.courseTitle}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium">{exam.type}</span>

                    {exam.id && (
                      <button
                        onClick={() => deleteExam(exam.id!)}
                        disabled={deletingId === exam.id}
                        className="text-xs disabled:opacity-50"
                        style={{ color: "rgb(239 68 68)" }}
                      >
                        {deletingId === exam.id ? "Deleting..." : "Delete"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 text-sm">
                  📅 {exam.date} &nbsp; ⏰ {exam.startTime} – {exam.endTime}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    )
  }

  function renderSlotCell(cellKey: string, cellExams: ExamItem[]) {
    const hasClash = cellExams.length > 1

    return (
      <div
        key={cellKey}
        className="rounded-lg flex flex-col items-center justify-center p-1.5 min-h-[64px] gap-1.5 transition-colors border"
        style={{
          backgroundColor: hasClash
            ? "rgba(239, 68, 68, 0.08)"
            : "var(--bg-main)",
          borderColor: hasClash
            ? "rgba(239, 68, 68, 0.5)"
            : "var(--border-subtle)",
        }}
      >
        {cellExams.length > 0 ? (
          <>
            {hasClash && (
              <span className="text-[9px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                Clash ({cellExams.length})
              </span>
            )}
            {cellExams.map((exam, idx) => (
              <div
                key={exam.id ?? `${exam.courseCode}-${idx}`}
                className="w-full flex flex-col items-center"
              >
                <div
                  className="px-2 py-2 rounded-md tracking-wide w-full text-center flex flex-col items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: hasClash
                      ? "rgb(220 38 38)"
                      : "var(--bg-accent)",
                    color: "white",
                  }}
                  title={exam.courseTitle || exam.courseCode}
                >
                  <span className="font-bold text-[12px]">
                    {exam.courseCode}
                  </span>
                  {exam.courseTitle && (
                    <span className="text-[9px] leading-[1.1] mt-0.5 opacity-90 truncate w-full px-1">
                      {exam.courseTitle}
                    </span>
                  )}
                </div>
                {exam.id && (
                  <button
                    onClick={() => deleteExam(exam.id!)}
                    disabled={deletingId === exam.id}
                    className="text-[10px] mt-1 text-red-500/80 hover:text-red-500 disabled:opacity-50 transition-colors uppercase tracking-wider"
                  >
                    {deletingId === exam.id ? "Deleting..." : "Delete"}
                  </button>
                )}
              </div>
            ))}
          </>
        ) : (
          <div className="w-full h-full rounded-md opacity-20" />
        )}
      </div>
    )
  }

  function renderOtherExams(title: string, otherExams: ExamItem[]) {
    if (otherExams.length === 0) return null
    return (
      <div
        className="mt-6 pt-4 border-t"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h3
          className="text-[10px] font-bold mb-3 uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          {title}
        </h3>
        <div className="flex flex-wrap gap-2">
          {otherExams.map((e, idx) => (
            <div
              key={e.id ?? `${e.courseCode}-${e.date}-${idx}`}
              className="px-3 py-2 rounded-lg border"
              style={{
                backgroundColor: "var(--bg-main)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="font-bold text-[12px] mb-1"
                style={{ color: "var(--text-accent)" }}
              >
                {e.courseCode}
              </div>
              <div
                className="text-[10px]"
                style={{ color: "var(--text-muted)" }}
              >
                {e.date} • {e.startTime} – {e.endTime}
              </div>
              {e.id && (
                <button
                  onClick={() => deleteExam(e.id!)}
                  disabled={deletingId === e.id}
                  className="text-[9px] mt-2 text-red-500/80 hover:text-red-500 disabled:opacity-50 uppercase tracking-wider"
                >
                  {deletingId === e.id ? "Deleting..." : "Delete"}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      {/* HEADER ACTIONS */}
      <div className="flex justify-end items-center gap-3 mb-6">
        <button
          onClick={exportToPng}
          disabled={isExporting}
          className="px-3 py-1.5 rounded text-sm transition-opacity hover:opacity-80 disabled:opacity-50"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {isExporting ? "Exporting..." : "⬇ Export PNG"}
        </button>
        <button
          onClick={() => setShowAdd(true)}
          className="px-3 py-1.5 rounded text-sm transition-opacity hover:opacity-80"
          style={{
            backgroundColor: "var(--bg-accent)",
            color: "white",
          }}
        >
          + Add Exam
        </button>
      </div>

      <div
        ref={containerRef}
        className={`rounded-xl ${isExporting ? "w-max pr-8" : ""}`}
        style={{ backgroundColor: "var(--bg-main)" }}
      >
        <div className="p-1 sm:p-2">
          {renderSection("Before Midsem Evaluations", sortedBefore)}

          {/* MIDSEM TABLE */}
          {(() => {
            if (sortedMid.length === 0)
              return renderSection("Midsem Exams", sortedMid)

            const dynamicMidDates = Array.from(
              new Set(sortedMid.map((e) => e.date))
            ).sort((a, b) => {
              const [da, ma] = a.split("/").map(Number)
              const [db, mb] = b.split("/").map(Number)
              return ma !== mb ? ma - mb : da - db
            })

            const midsemDates =
              midsemCalendarDates.length > 0
                ? midsemCalendarDates
                : dynamicMidDates
            const formattedDates = midsemDates.map((d) =>
              formatGridDate(d, academicYear)
            )
            const rangeLabel =
              formattedDates.length > 0
                ? `${formattedDates[0].dateStr} – ${formattedDates[formattedDates.length - 1].dateStr}`
                : "Scheduled Dates"

            const slots = [
              { label: "FN1", time: "9:30-11:00", startMinutes: 9 * 60 + 30 },
              { label: "FN2", time: "11:30-1:00", startMinutes: 11 * 60 + 30 },
              { label: "AN1", time: "2:00-3:30", startMinutes: 14 * 60 },
              { label: "AN2", time: "4:00-5:30", startMinutes: 16 * 60 },
            ]

            const otherMidExams = sortedMid.filter(
              (e) => !midsemDates.includes(e.date)
            )

            return (
              <section
                className="mb-8 rounded-xl overflow-hidden shadow-sm border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="pt-6 pb-4 px-4 sm:px-6">
                  <div
                    className="text-center text-[10px] sm:text-[11px] font-bold tracking-widest mb-6 uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Midsem Week • {rangeLabel} • Only the exam week is shown
                  </div>

                  <div
                    className={`${isExporting ? "" : "overflow-x-auto"} pb-2`}
                  >
                    <div
                      className="grid gap-[8px]"
                      style={{
                        gridTemplateColumns: `100px repeat(${midsemDates.length}, minmax(140px, 1fr))`,
                        minWidth: `${100 + midsemDates.length * 140}px`,
                      }}
                    >
                      <div />
                      {formattedDates.map((d) => (
                        <div key={d.raw} className="text-center pb-2">
                          <div className="font-bold text-[14px]">
                            {d.dateStr}
                          </div>
                          <div
                            className="text-[12px] font-medium mt-0.5"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {d.dayStr}
                          </div>
                        </div>
                      ))}

                      {slots.map((slot) => (
                        <Fragment key={slot.label}>
                          <div
                            className="flex flex-col justify-center px-3 py-2 rounded-lg border"
                            style={{
                              backgroundColor: "var(--bg-main)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            <span className="font-bold text-[14px]">
                              {slot.label}
                            </span>
                            <span
                              className="text-[11px] whitespace-nowrap font-medium mt-0.5"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {slot.time}
                            </span>
                          </div>

                          {midsemDates.map((date) => {
                            const matching = sortedMid.filter((e) => {
                              if (e.date !== date) return false
                              const tMin = parseStartMinutes(e.startTime)
                              return Math.abs(tMin - slot.startMinutes) < 30
                            })
                            return renderSlotCell(
                              `${slot.label}-${date}`,
                              matching
                            )
                          })}
                        </Fragment>
                      ))}
                    </div>
                  </div>

                  {renderOtherExams("Other Midsem Exams", otherMidExams)}
                </div>
              </section>
            )
          })()}

          {renderSection("After Midsem Evaluations", sortedAfter)}

          {/* COMPRE TABLE */}
          {(() => {
            if (sortedEnd.length === 0)
              return renderSection("Endsem Exams", sortedEnd)

            const dynamicDates = Array.from(
              new Set(sortedEnd.map((e) => e.date))
            ).sort((a, b) => {
              const [da, ma] = a.split("/").map(Number)
              const [db, mb] = b.split("/").map(Number)
              return ma !== mb ? ma - mb : da - db
            })

            const dates =
              compreCalendarDates.length > 0
                ? compreCalendarDates
                : dynamicDates
            const formattedDates = dates.map((d) =>
              formatGridDate(d, academicYear)
            )
            const rangeLabel =
              formattedDates.length > 0
                ? `${formattedDates[0].dateStr} – ${formattedDates[formattedDates.length - 1].dateStr}`
                : "Scheduled Dates"

            const slots = [
              { label: "Morning", time: "9:00 - 12:00" },
              { label: "Afternoon", time: "2:00 - 5:00" },
            ]

            const otherCompreExams = sortedEnd.filter(
              (e) => !dates.includes(e.date)
            )

            return (
              <section
                className="mb-8 rounded-xl overflow-hidden shadow-sm border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="pt-6 pb-4 px-4 sm:px-6">
                  <div
                    className="text-center text-[10px] sm:text-[11px] font-bold tracking-widest mb-6 uppercase"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Comprehensive Exams • {rangeLabel}
                  </div>

                  <div
                    className={`${isExporting ? "" : "overflow-x-auto"} pb-2`}
                  >
                    <div
                      className="grid gap-[8px]"
                      style={{
                        gridTemplateColumns: `100px repeat(${dates.length}, minmax(140px, 1fr))`,
                        minWidth: `${100 + dates.length * 140}px`,
                      }}
                    >
                      <div />
                      {formattedDates.map((d) => (
                        <div key={d.raw} className="text-center pb-2">
                          <div className="font-bold text-[14px]">
                            {d.dateStr}
                          </div>
                          <div
                            className="text-[12px] font-medium mt-0.5"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {d.dayStr}
                          </div>
                        </div>
                      ))}

                      {slots.map((slot) => (
                        <Fragment key={slot.label}>
                          <div
                            className="flex flex-col justify-center px-3 py-2 rounded-lg border"
                            style={{
                              backgroundColor: "var(--bg-main)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            <span className="font-bold text-[14px]">
                              {slot.label}
                            </span>
                            <span
                              className="text-[11px] whitespace-nowrap font-medium mt-0.5"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {slot.time}
                            </span>
                          </div>

                          {dates.map((date) => {
                            const matching = sortedEnd.filter((e) => {
                              if (e.date !== date) return false
                              const tMin = parseStartMinutes(e.startTime)
                              if (slot.label === "Morning")
                                return tMin < 13 * 60
                              return tMin >= 13 * 60
                            })
                            return renderSlotCell(
                              `${slot.label}-${date}`,
                              matching
                            )
                          })}
                        </Fragment>
                      ))}
                    </div>
                  </div>

                  {renderOtherExams("Other Endsem Exams", otherCompreExams)}
                </div>
              </section>
            )
          })()}
        </div>
      </div>

      {showAdd && (
        <AddExamModal
          onClose={() => setShowAdd(false)}
          courses={courseOptions}
        />
      )}
    </>
  )
}
