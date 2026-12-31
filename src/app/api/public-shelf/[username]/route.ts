import { NextRequest, NextResponse } from "next/server"
import { getPublicShelf } from "@/lib/public-shelf"

// Public shelf API — no auth required. Only serves data when the profile
// owner opted in (is_library_public). Shelf fields only; never notes.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params
  const shelf = await getPublicShelf(username)
  if (!shelf) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  return NextResponse.json(shelf)
}
