import { Metadata } from "next"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/app/lib/auth"
import Navbar from "@/app/components/Navbar"
import FacultyAvailabilityClient from "./FacultyAvailabilityClient"

export const metadata: Metadata = {
  title: "Faculty Free Time | Student Dashboard",
  description: "Find available professors and view their weekly schedule.",
}

export default async function FacultyAvailabilityPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect("/login")

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-main)" }}>
      <Navbar user={session.user} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight mb-1"
            style={{ color: "var(--text-primary)" }}
          >
            Faculty Free Time
          </h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Search for your professors to view their weekly classes, busy slots, and free hours.
          </p>
        </div>

        <FacultyAvailabilityClient />
      </main>
    </div>
  )
}
