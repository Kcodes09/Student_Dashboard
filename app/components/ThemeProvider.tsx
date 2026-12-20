"use client"

import { createContext, useContext, useEffect, useState } from "react"

export type Theme = "light" | "dark"

export const TEAMS = [
  "CSK",
  "MI",
  "RCB",
  "KKR",
  "SRH",
  "RR",
  "DC",
  "PBKS",
  "GT",
  "LSG",
]

export const TEAM_LABELS: Record<string, string> = {
  CSK: "Chennai Super Kings",
  MI: "Mumbai Indians",
  RCB: "Royal Challengers Bengaluru",
  KKR: "Kolkata Knight Riders",
  SRH: "Sunrisers Hyderabad",
  RR: "Rajasthan Royals",
  DC: "Delhi Capitals",
  PBKS: "Punjab Kings",
  GT: "Gujarat Titans",
  LSG: "Lucknow Super Giants",
}

const DEFAULT_TEAM = "SRH"

type ThemeContextType = {
  theme: Theme
  toggleTheme: () => void
  iplMode: boolean
  toggleIplMode: () => void
  activeTeam: string
  setActiveTeam: (team: string) => void
}

const ThemeContext = createContext<ThemeContextType | null>(null)

function toTeamKey(team: string) {
  return team.toLowerCase().replace(/\s+/g, "-")
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light")
  const [iplMode, setIplMode] = useState<boolean>(false)
  const [activeTeam, setActiveTeamState] = useState<string>(DEFAULT_TEAM)

  useEffect(() => {
    const storedTheme = localStorage.getItem("theme") as Theme | null
    const initialTheme = storedTheme ?? "light"
    setTheme(initialTheme)
    document.documentElement.classList.toggle("dark", initialTheme === "dark")

    const storedMode = localStorage.getItem("iplMode") === "true"
    const rawStoredTeam = localStorage.getItem("activeTeam")
    const storedTeam =
      rawStoredTeam && TEAMS.includes(rawStoredTeam) ? rawStoredTeam : DEFAULT_TEAM

    setIplMode(storedMode)
    setActiveTeamState(storedTeam)

    if (storedMode) {
      document.documentElement.dataset.team = toTeamKey(storedTeam)
    } else {
      delete document.documentElement.dataset.team
    }
  }, [])

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light"
      document.documentElement.classList.toggle("dark", next === "dark")
      localStorage.setItem("theme", next)
      return next
    })
  }

  const toggleIplMode = () => {
    setIplMode((prev) => {
      const next = !prev
      localStorage.setItem("iplMode", String(next))
      if (next) {
        document.documentElement.dataset.team = toTeamKey(activeTeam)
      } else {
        delete document.documentElement.dataset.team
      }
      return next
    })
  }

  const setActiveTeam = (team: string) => {
    setActiveTeamState(team)
    localStorage.setItem("activeTeam", team)
    if (iplMode) {
      document.documentElement.dataset.team = toTeamKey(team)
    }
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        iplMode,
        toggleIplMode,
        activeTeam,
        setActiveTeam,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider")
  return ctx
}
