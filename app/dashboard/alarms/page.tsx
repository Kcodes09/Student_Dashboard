import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/app/lib/auth"
import Navbar from "@/app/components/Navbar"
import AlarmsClient from "./AlarmsClient"

export const metadata = {
  title: "Alarms | Student Dashboard",
  description: "Configure custom alarms and reminders for your classes",
}

export default async function AlarmsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect("/login")

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-main)" }}>
      <Navbar user={session.user} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <AlarmsClient />
      </main>
    </div>
  )
}
