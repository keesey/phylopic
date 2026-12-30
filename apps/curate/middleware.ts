import { NextResponse, type NextRequest } from "next/server"
import { isAuthorized } from "~/auth/isAuthorized"

export const config = { matcher: "/api/:path*" }

/** Guards every API route, so that a new route cannot be left open by omission. */
export const middleware = async (request: NextRequest) => {
    if (await isAuthorized(request.headers.get("authorization"), process.env.CURATE_API_TOKEN)) {
        return NextResponse.next()
    }
    return NextResponse.json({ message: "Unauthorized." }, { headers: { "www-authenticate": "Bearer" }, status: 401 })
}
