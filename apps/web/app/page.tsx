import { redirect } from "next/navigation"
import { cookies } from "next/headers"

export default async function Home() {
  const cookieStore = await cookies()
  const authed =
    cookieStore.has("lumi_access_token") || cookieStore.has("lumi_refresh_token")
  redirect(authed ? "/dashboard" : "/auth/login")
}
