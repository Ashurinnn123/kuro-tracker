"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { headers, cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"

async function getClientIp() {
  const reqHeaders = await headers()
  return (
    reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    reqHeaders.get("x-real-ip") ||
    "unknown"
  )
}

export async function login(formData: FormData) {
  const clientIp = await getClientIp()
  // Max 5 attempts per 1 minute
  if (!checkRateLimit(`login:${clientIp}`, 5, 60 * 1000)) {
    redirect(`/login?error=${encodeURIComponent("Too many login attempts. Please wait a minute and try again.")}`)
  }

  const supabase = await createClient()

  const cfToken = formData.get("cf-turnstile-response") as string
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY

  if (turnstileSecret) {
    if (!cfToken) {
      redirect(`/login?error=${encodeURIComponent("Please complete the Cloudflare Turnstile verification.")}`)
    }

    try {
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: cfToken,
        }),
      })

      const outcome = await res.json()
      if (!outcome.success) {
        redirect(`/login?error=${encodeURIComponent("Cloudflare verification failed. Please try again.")}`)
      }
    } catch {
      redirect(`/login?error=${encodeURIComponent("Cloudflare verification error. Please try again.")}`)
    }
  }

  const data = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    const msg =
      error.code === "email_not_confirmed"
        ? "Please confirm your email first — check your inbox."
        : error.code === "invalid_credentials"
          ? "Wrong email or password."
          : error.message
    redirect(`/login?error=${encodeURIComponent(msg)}`)
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signup(formData: FormData) {
  const clientIp = await getClientIp()
  // Max 3 signups per 5 minutes per IP to prevent bot spam
  if (!checkRateLimit(`signup:${clientIp}`, 3, 5 * 60 * 1000)) {
    redirect(`/signup?error=${encodeURIComponent("Too many signup attempts. Please wait a few minutes and try again.")}`)
  }

  const supabase = await createClient()

  const cfToken = formData.get("cf-turnstile-response") as string
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY

  if (turnstileSecret) {
    if (!cfToken) {
      redirect(`/signup?error=${encodeURIComponent("Please complete the Cloudflare Turnstile verification.")}`)
    }

    try {
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: cfToken,
        }),
      })

      const outcome = await res.json()
      if (!outcome.success) {
        redirect(`/signup?error=${encodeURIComponent("Cloudflare verification failed. Please try again.")}`)
      }
    } catch {
      redirect(`/signup?error=${encodeURIComponent("Cloudflare verification error. Please try again.")}`)
    }
  }

  const origin = (await headers()).get("origin") ?? "http://localhost:3000"

  const data = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { full_name: ((formData.get("full_name") as string) || "").trim() || null },
    },
  }

  const { error } = await supabase.auth.signUp(data)

  if (error) {
    let msg = error.message
    if (error.code === "over_email_send_rate_limit") {
      msg = "Too many signup attempts. Wait about an hour and try again."
    } else if (error.code === "user_already_exists") {
      msg = "This email is already registered. Try logging in instead."
    } else if (error.code === "weak_password") {
      msg = "Password too weak. Use at least 6 characters."
    }
    redirect(`/signup?error=${encodeURIComponent(msg)}`)
  }

  // Always require email confirmation before the account is usable.
  redirect("/login?message=Account created! Check your email to confirm, then log in.")
}

export async function signInWithGoogle() {
  const origin = (await headers()).get("origin") ?? "http://localhost:3000"
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      // ponytail: no prompt=consent/access_type — forced re-consent slows the
      // round-trip enough to trip Supabase's OAuth state expiry on slow SSOs.
    },
  })
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`)
  if (data.url) redirect(data.url)
}

// Send the reset email; Supabase redirects the user to /auth/callback
// with a recovery code, which lands them on /reset-password.
export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient()
  const origin = (await headers()).get("origin") ?? "http://localhost:3000"

  const { error } = await supabase.auth.resetPasswordForEmail(
    (formData.get("email") as string).trim(),
    { redirectTo: `${origin}/auth/callback?next=/reset-password` }
  )

  if (error) {
    redirect(`/forgot-password?error=${encodeURIComponent(error.message)}`)
  }

  redirect(
    "/login?message=" +
      encodeURIComponent("Password reset link sent! Check your inbox (and spam folder).")
  )
}

// Set the new password. Requires the user to still hold the recovery session.
export async function updatePassword(formData: FormData) {
  const password = formData.get("password") as string

  if (!password || password.length < 6) {
    redirect(`/reset-password?error=${encodeURIComponent("Password must be at least 6 characters.")}`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "Link expired or invalid — request a new reset email."
      )}`
    )
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function logout() {
  const supabase = await createClient()
  try {
    await Promise.race([
      supabase.auth.signOut({ scope: "local" }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ])
  } catch {
    // Revoke call failed; explicit cookie cleanup below still logs the device out.
  }
  // Guarantee the session cookies are gone even if signOut threw before
  // the SSR client removed them.
  const cookieStore = await cookies()
  cookieStore.getAll().forEach((c) => {
    if (c.name.startsWith("sb-")) cookieStore.delete(c.name)
  })
  redirect("/login")
}
