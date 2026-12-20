import { Metadata } from "next"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/app/lib/auth"
import Navbar from "@/app/components/Navbar"
import RoomAvailabilityClient from "./RoomAvailabilityClient"

export const metadata: Metadata = {
  title: "Free Classrooms | Student Dashboard",
  description: "Find empty classrooms for studying or club activities.",
}

export default async function RoomAvailabilityPage() {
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
            Free Classrooms
          </h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Select a day and hour to find empty classrooms across campus.
          </p>
        </div>

        <RoomAvailabilityClient />
      </main>
    </div>
  )
}
