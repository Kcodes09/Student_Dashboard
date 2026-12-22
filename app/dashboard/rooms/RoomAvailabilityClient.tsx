"use client"

import { useState, useMemo } from "react"
import { motion } from "framer-motion"
import { MapPin, Search, X } from "lucide-react"
import { useSemester } from "@/app/components/SemesterProvider"
import type { SemesterId } from "@/app/lib/timetable/semesters"

const DAYS = [
  { code: "M", label: "Monday" },
  { code: "T", label: "Tuesday" },
  { code: "W", label: "Wednesday" },
  { code: "Th", label: "Thursday" },
  { code: "F", label: "Friday" },
  { code: "S", label: "Saturday" },
]

const DAY_LABELS = Object.fromEntries(DAYS.map((d) => [d.code, d.label]))
const HOURS = Array.from({ length: 11 }, (_, i) => i + 1)
const GROUP_ORDER = [
  "Lecture Theatres",
  "FD Block",
  "F Block",
  "G Block",
  "C Block",
  "I Block",
  "J Block",
  "K Block",
  "Other",
]

function getHourLabel(hour: number) {
  const startH = (hour + 7).toString().padStart(2, "0")
  return `${startH}:00 – ${startH}:50`
}

function getRoomGroup(room: string) {
  const upper = room.toUpperCase()
  if (upper.startsWith("FD")) return "FD Block"
  if (upper.startsWith("LT")) return "Lecture Theatres"
  if (upper.startsWith("F")) return "F Block"
  if (upper.startsWith("G")) return "G Block"
  if (upper.startsWith("C")) return "C Block"
  if (upper.startsWith("I")) return "I Block"
  if (upper.startsWith("J")) return "J Block"
  if (upper.startsWith("K")) return "K Block"
  return "Other"
}

function getDefaultSlot(): { day: string; hour: number } {
  const now = new Date()
  const dayMap: Record<number, string> = {
    1: "M",
    2: "T",
    3: "W",
    4: "Th",
    5: "F",
    6: "S",
  }
  const day = dayMap[now.getDay()] || "M"
  const rawHour = now.getHours() - 7 // 8am -> Hour 1
  const hour = rawHour >= 1 && rawHour <= 11 ? rawHour : 1
  return { day, hour }
}

export default function RoomAvailabilityClient() {
  const { semester, semesters, masterTT, setSemester } = useSemester()
  const initialSlot = useMemo(() => getDefaultSlot(), [])
  const [selectedDay, setSelectedDay] = useState<string>(initialSlot.day)
  const [selectedHour, setSelectedHour] = useState<number>(initialSlot.hour)
  const [searchQuery, setSearchQuery] = useState("")

  // Pre-process masterTT to find all rooms and occupied slots
  const { allRooms, occupiedRooms } = useMemo(() => {
    const rooms = new Set<string>()
    const occupied: Record<string, Record<number, Set<string>>> = {}

    DAYS.forEach((d) => {
      occupied[d.code] = {}
      HOURS.forEach((h) => {
        occupied[d.code][h] = new Set()
      })
    })

    ;(masterTT as any[]).forEach((course) => {
      course.sections?.forEach((section: any) => {
        section.sessions?.forEach((session: any) => {
          const room = session.room?.replace(/\s+/g, " ").trim()
          if (!room) return

          rooms.add(room)

          if (occupied[session.day]?.[session.hour]) {
            occupied[session.day][session.hour].add(room)
          }
        })
      })
    })

    return {
      allRooms: Array.from(rooms).sort(),
      occupiedRooms: occupied,
    }
  }, [masterTT])

  const freeRooms = useMemo(() => {
    const occupiedRightNow =
      occupiedRooms[selectedDay]?.[selectedHour] || new Set<string>()
    return allRooms.filter((room) => !occupiedRightNow.has(room))
  }, [allRooms, occupiedRooms, selectedDay, selectedHour])

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return freeRooms
    return freeRooms.filter((room) => room.toLowerCase().includes(q))
  }, [freeRooms, searchQuery])

  // Group rooms in deterministic order, checking FD before F
  const groupedRooms = useMemo(() => {
    const groups: Record<string, string[]> = {}

    filteredRooms.forEach((room) => {
      const prefix = getRoomGroup(room)
      if (!groups[prefix]) groups[prefix] = []
      groups[prefix].push(room)
    })

    return GROUP_ORDER.filter((group) => groups[group]?.length).map(
      (group) => [group, groups[group]] as const
    )
  }, [filteredRooms])

  const dayLabel = DAY_LABELS[selectedDay] || selectedDay

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div
        className="p-4 sm:p-6 rounded-2xl border space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="room-semester-select"
              className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: "var(--text-muted)" }}
            >
              Semester
            </label>
            <select
              id="room-semester-select"
              value={semester}
              onChange={(e) => setSemester(e.target.value as SemesterId)}
              className="w-full px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all text-sm cursor-pointer"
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

          <div>
            <label
              htmlFor="room-day-select"
              className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: "var(--text-muted)" }}
            >
              Day of Week
            </label>
            <select
              id="room-day-select"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {DAYS.map((d) => (
                <option
                  key={d.code}
                  value={d.code}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="room-hour-select"
              className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: "var(--text-muted)" }}
            >
              Hour Slot
            </label>
            <select
              id="room-hour-select"
              value={selectedHour}
              onChange={(e) => setSelectedHour(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {HOURS.map((h) => (
                <option
                  key={h}
                  value={h}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  Hour {h} ({getHourLabel(h)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            placeholder="Filter by room number (e.g. F102, LT1, FD2)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-10 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all bg-transparent text-sm"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
              caretColor: "var(--bg-accent)",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear room filter"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{ color: "var(--text-muted)" }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <motion.div
        key={`${selectedDay}-${selectedHour}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="mb-4 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Available Rooms
          </h2>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            {searchQuery.trim()
              ? `Showing ${filteredRooms.length} of ${freeRooms.length} free rooms`
              : `${freeRooms.length} of ${allRooms.length} rooms free`}{" "}
            on {dayLabel}, Hour {selectedHour} ({getHourLabel(selectedHour)})
          </p>
        </div>

        {groupedRooms.length === 0 ? (
          <div
            className="p-8 text-center rounded-2xl border border-dashed"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            No free rooms found matching your search.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {groupedRooms.map(([group, rooms]) => (
              <div
                key={group}
                className="p-5 rounded-2xl border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                <div
                  className="flex items-center gap-2 mb-4 pb-3 border-b"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <MapPin className="w-5 h-5 text-blue-500 shrink-0" />
                  <h3 className="font-bold" style={{ color: "var(--text-primary)" }}>
                    {group}
                  </h3>
                  <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                    {rooms.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rooms.map((room) => (
                    <span
                      key={room}
                      className="px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border cursor-default"
                      style={{
                        backgroundColor: "var(--bg-main)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {room}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  )
}
