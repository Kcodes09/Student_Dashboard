import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/app/lib/auth"
import Navbar from "@/app/components/Navbar"
import type { ReactNode } from "react"

export const dynamic = "force-dynamic"
export const revalidate = 0

const ALLOWED_TEST_EMAIL = "f20241022@hyderabad.bits-pilani.ac.in"

export default async function TestAlarmsLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.email || session.user.email !== ALLOWED_TEST_EMAIL) {
    redirect("/dashboard")
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-main)" }}>
      <Navbar user={session.user} />
      {children}
    </div>
  )
}
