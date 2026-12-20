"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import type { Session as TimetableSession } from "@/types/timetable"
import { getCourseColor } from "@/components/lib/colors"
import { useAlertSound } from "@/app/hooks/useAlertSound"
import clsx from "clsx"

const DAYS = ["M", "T", "W", "Th", "F", "S"]
const DAY_NAMES: Record<string, string> = {
  M: "Monday",
  T: "Tuesday",
  W: "Wednesday",
  Th: "Thursday",
  F: "Friday",
  S: "Saturday",
}

const OFFSET_OPTIONS = [
  { value: 0, label: "Off" },
  { value: 5, label: "5 mins before" },
  { value: 10, label: "10 mins before" },
  { value: 15, label: "15 mins before" },
  { value: 30, label: "30 mins before" },
]

function getAlarmKey(s: TimetableSession) {
  return `class-${s.courseCode}-${s.day}-${s.startTime}`
}

function getAlarmsStorageKey(isGuest?: boolean) {
  return isGuest ? "student_dashboard_alarms_guest" : "student_dashboard_alarms"
}

export default function AlarmsClient() {
  const { data: session, status } = useSession()
  const [sessions, setSessions] = useState<TimetableSession[]>([])
  const [alarms, setAlarms] = useState<Record<string, number>>({})
  const [permission, setPermission] = useState<NotificationPermission>("default")
  const [toast, setToast] = useState<string | null>(null)
  const [isAndroid, setIsAndroid] = useState(false)
  const [selectedDay, setSelectedDay] = useState<string>("ALL")
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const playAlert = useAlertSound()

  const isGuest = session?.user?.isGuest
  const canTestAlarms =
    session?.user?.email === "f20241022@hyderabad.bits-pilani.ac.in"

  useEffect(() => {
    setIsAndroid(/android/i.test(navigator.userAgent))
    if ("Notification" in window) {
      setPermission(Notification.permission)
    }

    if (status === "loading") return

    try {
      const sessionsKey = isGuest
        ? "student_dashboard_sessions_guest"
        : "student_dashboard_sessions"
      const storedSessions = localStorage.getItem(sessionsKey)
      setSessions(storedSessions ? JSON.parse(storedSessions) : [])

      const storedAlarms = localStorage.getItem(getAlarmsStorageKey(isGuest))
      setAlarms(storedAlarms ? JSON.parse(storedAlarms) : {})
    } catch (e) {
      console.error("Failed to load alarms data", e)
    }
  }, [status, isGuest])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showToast = (msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }

  const saveAlarms = (next: Record<string, number>) => {
    setAlarms(next)
    localStorage.setItem(getAlarmsStorageKey(isGuest), JSON.stringify(next))
  }

  const requestPermission = async () => {
    if (!("Notification" in window)) {
      showToast("Browser notifications are not supported here")
      return
    }
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === "granted") {
      new Notification("Notifications Enabled!", {
        body: "You can now receive alerts before your classes start.",
        icon: "/icon",
      })
      showToast("Notifications enabled")
    } else if (result === "denied") {
      showToast("Notifications blocked — enable them in browser settings")
    }
  }

  const handleSetAlarm = (sessionObj: TimetableSession, offset: number) => {
    const key = getAlarmKey(sessionObj)
    const next = { ...alarms }

    if (offset === 0) {
      delete next[key]
    } else {
      next[key] = offset
    }

    saveAlarms(next)
    showToast(
      offset === 0
        ? `Alarm turned off for ${sessionObj.courseCode}`
        : `Alarm set ${offset} mins before ${sessionObj.courseCode}`
    )
  }

  const handleSetAll = (offset: number) => {
    const targetSessions =
      selectedDay === "ALL"
        ? sessions
        : sessions.filter((s) => s.day === selectedDay)

    const next = { ...alarms }
    targetSessions.forEach((s) => {
      const key = getAlarmKey(s)
      if (offset === 0) {
        delete next[key]
      } else {
        next[key] = offset
      }
    })

    saveAlarms(next)
    const scope =
      selectedDay === "ALL" ? "all classes" : `${DAY_NAMES[selectedDay]} classes`
    showToast(
      offset === 0
        ? `Cleared alarms for ${scope}`
        : `Set ${offset} min alarm for ${scope}`
    )
  }

  const handleTestAlarm = () => {
    playAlert()
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Test Class Alarm", {
        body: "Your class alarm sound and notifications are working!",
        icon: "/icon",
      })
    }
    showToast("Playing test alarm sound")
  }

  const getAndroidClockIntentUrl = (sessionObj: TimetableSession) => {
    const key = getAlarmKey(sessionObj)
    const offset = alarms[key] || 10
    const [h, m] = sessionObj.startTime.split(":").map(Number)

    const totalMinutes = (h * 60 + m - offset + 1440) % 1440
    const alarmH = Math.floor(totalMinutes / 60)
    const alarmM = totalMinutes % 60

    const message = encodeURIComponent(
      `${sessionObj.courseCode}${sessionObj.room ? ` in ${sessionObj.room}` : ""}`
    )

    // Omit hardcoded component= so Android resolves whichever Clock app is installed
    return `intent:#Intent;action=android.intent.action.SET_ALARM;category=android.intent.category.BROWSABLE;S.android.intent.extra.alarm.MESSAGE=${message};i.android.intent.extra.alarm.HOUR=${alarmH};i.android.intent.extra.alarm.MINUTES=${alarmM};B.android.intent.extra.alarm.SKIP_UI=false;end`
  }

  const downloadClassIcs = (sessionObj: TimetableSession) => {
    const key = getAlarmKey(sessionObj)
    const offset = alarms[key] || 10
    const dayToJs: Record<string, number> = {
      S: 6,
      M: 1,
      T: 2,
      W: 3,
      Th: 4,
      F: 5,
    }
    const dayToRrule: Record<string, string> = {
      M: "MO",
      T: "TU",
      W: "WE",
      Th: "TH",
      F: "FR",
      S: "SA",
    }

    const now = new Date()
    const targetDay = dayToJs[sessionObj.day] ?? 1
    const diff = (targetDay - now.getDay() + 7) % 7
    const start = new Date(now)
    start.setDate(now.getDate() + diff)
    const [sh, sm] = sessionObj.startTime.split(":").map(Number)
    const [eh, em] = (sessionObj.endTime || sessionObj.startTime).split(":").map(Number)
    start.setHours(sh, sm, 0, 0)
    const end = new Date(start)
    end.setHours(eh, em, 0, 0)
    if (end <= start) end.setHours(start.getHours() + 1)

    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
        d.getDate()
      ).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(
        d.getMinutes()
      ).padStart(2, "0")}00`

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Student Dashboard//Class Alarms//EN",
      "BEGIN:VEVENT",
      `UID:${key}@student-dashboard`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${dayToRrule[sessionObj.day] || "MO"}`,
      `SUMMARY:${sessionObj.courseCode} (${sessionObj.type})`,
      `LOCATION:${sessionObj.room || ""}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${sessionObj.courseCode} starts in ${offset} minutes`,
      `TRIGGER:-PT${offset}M`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${sessionObj.courseCode.replace(/\s+/g, "_")}_${sessionObj.day}.ics`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Downloaded calendar alarm for ${sessionObj.courseCode}`)
  }

  // Group sessions by day
  const grouped = useMemo(() => {
    return DAYS.reduce((acc, day) => {
      acc[day] = sessions
        .filter((s) => s.day === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
      return acc
    }, {} as Record<string, TimetableSession[]>)
  }, [sessions])

  const activeAlarmCount = useMemo(() => {
    return sessions.filter((s) => (alarms[getAlarmKey(s)] || 0) > 0).length
  }, [sessions, alarms])

  const visibleDays =
    selectedDay === "ALL"
      ? DAYS.filter((d) => grouped[d].length > 0)
      : DAYS.filter((d) => d === selectedDay && grouped[d].length > 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Class Alarms
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            {sessions.length > 0
              ? `${activeAlarmCount} active alarm${activeAlarmCount === 1 ? "" : "s"} across ${sessions.length} weekly class${sessions.length === 1 ? "" : "es"}.`
              : "Get notified with sound before your classes start."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canTestAlarms && (
            <Link
              href="/dashboard/test-alarms"
              className="px-4 py-2 text-sm font-medium rounded-xl border transition-all hover:opacity-90"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-accent)",
              }}
            >
              🧪 Test Alarms
            </Link>
          )}
          <button
            type="button"
            onClick={handleTestAlarm}
            className="px-4 py-2 text-sm font-medium rounded-xl border transition-all hover:opacity-90"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            🔊 Test Sound
          </button>

          {permission !== "granted" ? (
            <button
              type="button"
              onClick={requestPermission}
              id="enable-notifications-btn"
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-xl transition-all hover:opacity-90 shadow-md"
              style={{ backgroundColor: "var(--bg-accent)" }}
            >
              🔔 Enable Notifications
            </button>
          ) : (
            <div
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border"
              style={{
                backgroundColor: "rgba(16,185,129,0.08)",
                borderColor: "rgba(16,185,129,0.3)",
                color: "rgb(5,150,105)",
              }}
            >
              <svg
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
              Notifications on
            </div>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      {sessions.length > 0 && (
        <div
          className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          {/* Day Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDay("ALL")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border"
              style={{
                backgroundColor:
                  selectedDay === "ALL" ? "var(--bg-accent)" : "var(--bg-main)",
                borderColor:
                  selectedDay === "ALL"
                    ? "var(--bg-accent)"
                    : "var(--border-subtle)",
                color: selectedDay === "ALL" ? "white" : "var(--text-primary)",
              }}
            >
              All Days
            </button>
            {DAYS.map((day) => {
              const count = grouped[day].length
              if (count === 0) return null
              const active = selectedDay === day
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border"
                  style={{
                    backgroundColor: active
                      ? "var(--bg-accent)"
                      : "var(--bg-main)",
                    borderColor: active
                      ? "var(--bg-accent)"
                      : "var(--border-subtle)",
                    color: active ? "white" : "var(--text-primary)",
                  }}
                >
                  {day} ({count})
                </button>
              )
            })}
          </div>

          {/* Bulk Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              className="text-xs font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              Bulk set:
            </span>
            {[5, 10, 15].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleSetAll(mins)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:opacity-80 transition-opacity"
                style={{
                  backgroundColor: "var(--bg-main)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {mins}m
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleSetAll(0)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:opacity-80 transition-opacity"
              style={{
                backgroundColor: "rgba(239,68,68,0.08)",
                borderColor: "rgba(239,68,68,0.3)",
                color: "rgb(239,68,68)",
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-xl border px-5 py-3 text-sm font-medium flex items-center gap-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <span className="h-2 w-2 rounded-full bg-green-500 inline-block" />
          {toast}
        </div>
      )}

      {/* Empty state */}
      {sessions.length === 0 ? (
        <div
          className="text-center py-16 px-4 rounded-2xl border border-dashed flex flex-col items-center gap-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="h-16 w-16 rounded-2xl flex items-center justify-center text-3xl shadow-md text-white"
            style={{ backgroundColor: "var(--bg-accent)" }}
          >
            🔔
          </div>
          <div>
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
              No classes in your timetable
            </p>
            <p
              className="text-sm mt-1"
              style={{ color: "var(--text-muted)" }}
            >
              Save your courses on the Timetable page first to set class alarms.
            </p>
          </div>
          <Link
            href="/dashboard/timetable"
            className="mt-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--bg-accent)" }}
          >
            Go to Timetable
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleDays.map((day) => {
            const daySessions = grouped[day]

            return (
              <div key={day} className="space-y-3">
                <h2
                  className="text-base font-bold pb-2 border-b flex items-center gap-2"
                  style={{
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <span
                    className="h-6 min-w-6 px-1 rounded-md flex items-center justify-center text-[11px] font-black text-white"
                    style={{ backgroundColor: "var(--bg-accent)" }}
                  >
                    {day}
                  </span>
                  {DAY_NAMES[day]}
                  <span
                    className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: "var(--bg-selected)",
                      color: "var(--text-accent)",
                    }}
                  >
                    {daySessions.length} class{daySessions.length !== 1 ? "es" : ""}
                  </span>
                </h2>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {daySessions.map((s, idx) => {
                    const key = getAlarmKey(s)
                    const currentOffset = alarms[key] || 0
                    const isActive = currentOffset > 0

                    return (
                      <div
                        key={`${key}-${idx}`}
                        className={clsx(
                          "p-4 rounded-2xl border flex flex-col gap-3 transition-all",
                          isActive ? "shadow-md" : "opacity-90 hover:opacity-100"
                        )}
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: isActive
                            ? "var(--bg-accent)"
                            : "var(--border-subtle)",
                          boxShadow: isActive
                            ? "0 0 0 1px var(--bg-accent), var(--shadow-sm)"
                            : "var(--shadow-sm)",
                        }}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <div
                              className={clsx(
                                "text-[11px] font-bold px-2 py-0.5 rounded-md w-fit mb-1.5",
                                getCourseColor(s.courseCode)
                              )}
                            >
                              {s.type}
                            </div>
                            <h3
                              className="font-bold text-sm tracking-tight truncate"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {s.courseCode}
                            </h3>
                            <p
                              className="text-xs mt-0.5"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {s.startTime} – {s.endTime}
                              {s.room ? ` · ${s.room}` : ""}
                            </p>
                          </div>
                          {isActive && (
                            <div
                              className="h-2.5 w-2.5 rounded-full animate-pulse mt-1 ml-2 shrink-0"
                              style={{
                                backgroundColor: "var(--bg-accent)",
                                boxShadow: "0 0 8px var(--bg-accent)",
                              }}
                            />
                          )}
                        </div>

                        {/* Alarm controls */}
                        <div
                          className="mt-auto pt-2 border-t flex items-center justify-between gap-2"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <span
                            className="text-xs font-medium"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Remind me:
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => downloadClassIcs(s)}
                              className="p-1.5 rounded-lg transition-all hover:opacity-80"
                              style={{
                                backgroundColor: "rgba(59,130,246,0.1)",
                                color: "rgb(37,99,235)",
                              }}
                              title="Add weekly reminder to Calendar (.ics)"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                <line x1="16" y1="2" x2="16" y2="6" />
                                <line x1="8" y1="2" x2="8" y2="6" />
                                <line x1="3" y1="10" x2="21" y2="10" />
                              </svg>
                            </button>
                            {isAndroid && (
                              <a
                                href={getAndroidClockIntentUrl(s)}
                                className="p-1.5 rounded-lg transition-all hover:opacity-80"
                                style={{
                                  backgroundColor: "rgba(16,185,129,0.1)",
                                  color: "rgb(5,150,105)",
                                }}
                                title="Try opening Android Clock App"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <circle cx="12" cy="12" r="10" />
                                  <polyline points="12 6 12 12 16 14" />
                                </svg>
                              </a>
                            )}
                            <select
                              value={currentOffset}
                              onChange={(e) =>
                                handleSetAlarm(s, Number(e.target.value))
                              }
                              className="border text-xs rounded-lg px-2 py-1.5 font-medium outline-none focus:ring-2 transition-all"
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            >
                              {OFFSET_OPTIONS.map((opt) => (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  style={{
                                    backgroundColor: "var(--bg-surface)",
                                    color: "var(--text-primary)",
                                  }}
                                >
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
