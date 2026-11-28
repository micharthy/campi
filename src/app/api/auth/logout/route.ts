import { NextResponse } from "next/server";
import { HOST_SESSION_COOKIE, revokeCurrentHostSession } from "@/lib/auth";

export async function POST() {
  await revokeCurrentHostSession();

  const res = NextResponse.json({ ok: true });
  res.cookies.set(HOST_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
  return res;
}
