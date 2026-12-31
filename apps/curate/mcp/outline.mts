import { openImage, type SourceFile } from "./render.mts"

/** A silhouette, with the measurements needed to align it with another. */
type Shape = Readonly<{
    angle: number
    /** 0 outside the shape, 1 just outside its edge, and 2 inside. */
    pixels: Uint8Array
    height: number
    radius: number
    scale: number
    width: number
    x: number
    y: number
}>

/** Two versions, since a gap that a tiny difference closes (as between crossed legs) counts as a hole in only one. */
export type Outline = Readonly<Record<"filled" | "open", Shape>>

export type OutlineMatch = Readonly<{
    mirrored: boolean
    /** How much of each shape lies within the other, once aligned, ignoring slight differences at the edges. */
    percent: number
    /** Degrees, from -180 to 180. */
    rotated: number
}>

const TRACE_SIZE = 384
const COARSE_GRID = 72
const FINE_GRID = 256
const RADIANS = Math.PI / 180

/** Finds the shape by transparency if there is any, or else by contrast with the color around the edges. */
const findShape = (data: Buffer, width: number, height: number) => {
    const count = width * height
    const values = new Float64Array(count)
    let transparent = 0
    for (let i = 0; i < count; ++i) {
        values[i] = data[i * 4 + 3]
        transparent += values[i] < 128 ? 1 : 0
    }
    if (transparent < count * 0.01) {
        const edges: number[] = []
        for (let i = 0; i < count; ++i) {
            const x = i % width
            if (x === 0 || x === width - 1 || i < width || i >= count - width) {
                edges.push(i)
            }
        }
        const background = [0, 1, 2].map(
            channel => edges.map(i => data[i * 4 + channel]).sort((a, b) => a - b)[edges.length >> 1],
        )
        for (let i = 0; i < count; ++i) {
            values[i] = Math.hypot(...background.map((value, channel) => data[i * 4 + channel] - value))
        }
    }
    const max = values.reduce((a, b) => Math.max(a, b), 0)
    return max < 32 ? null : values.map(value => (value > max / 2 ? 1 : 0))
}

/** Fills holes, so that only the outer edge counts. Everything not reachable from outside is filled. */
const fill = (shape: Float64Array, width: number, height: number) => {
    const filled = new Uint8Array(width * height).fill(1)
    const stack: number[] = []
    const visit = (x: number, y: number) => {
        const i = y * width + x
        if (x >= 0 && x < width && y >= 0 && y < height && filled[i] && !shape[i]) {
            filled[i] = 0
            stack.push(i)
        }
    }
    for (let x = 0; x < width; ++x) {
        visit(x, 0)
        visit(x, height - 1)
    }
    for (let y = 0; y < height; ++y) {
        visit(0, y)
        visit(width - 1, y)
    }
    for (let i = stack.pop(); i !== undefined; i = stack.pop()) {
        const x = i % width
        const y = (i - x) / width
        visit(x - 1, y)
        visit(x + 1, y)
        visit(x, y - 1)
        visit(x, y + 1)
    }
    return filled
}

const measureShape = (shape: ArrayLike<number>, width: number, height: number): Shape => {
    const pixels = new Uint8Array(width * height)
    let [area, x, y] = [0, 0, 0]
    for (let i = 0; i < pixels.length; ++i) {
        if (shape[i]) {
            const px = i % width
            const py = (i - px) / width
            ++area
            x += px
            y += py
            for (let ny = Math.max(0, py - 1); ny <= Math.min(height - 1, py + 1); ++ny) {
                for (let nx = Math.max(0, px - 1); nx <= Math.min(width - 1, px + 1); ++nx) {
                    pixels[ny * width + nx] ||= 1
                }
            }
            pixels[i] = 2
        }
    }
    x /= area
    y /= area
    let [xx, yy, xy, radius] = [0, 0, 0, 0]
    for (let i = 0; i < pixels.length; ++i) {
        if (pixels[i] === 2) {
            const dx = (i % width) - x
            const dy = Math.floor(i / width) - y
            xx += dx * dx
            yy += dy * dy
            xy += dx * dy
            radius = Math.max(radius, Math.hypot(dx, dy))
        }
    }
    const scale = Math.sqrt(area)
    return { angle: Math.atan2(2 * xy, xx - yy) / 2, height, pixels, radius: radius / scale, scale, width, x, y }
}

/** Returns `null` if the image appears to be blank. */
export const trace = async (file: SourceFile): Promise<Outline | null> => {
    const { image } = await openImage(file, TRACE_SIZE)
    const {
        data,
        info: { height, width },
    } = await image().ensureAlpha().toColorspace("srgb").raw().toBuffer({ resolveWithObject: true })
    const shape = findShape(data, width, height)
    if (!shape) {
        return null
    }
    return {
        filled: measureShape(fill(shape, width, height), width, height),
        open: measureShape(shape, width, height),
    }
}

const matchShapes = (a: Shape, b: Shape): OutlineMatch => {
    const radius = Math.max(a.radius, b.radius)
    const getPixel = ({ height, pixels, scale, width, x, y }: Shape, u: number, v: number) => {
        const px = Math.round(x + u * scale)
        const py = Math.round(y + v * scale)
        return px >= 0 && px < width && py >= 0 && py < height ? pixels[py * width + px] : 0
    }
    const measure = (angle: number, mirrored: boolean, grid: number) => {
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        let [shared, total] = [0, 0]
        for (let row = 0; row < grid; ++row) {
            const v = ((row + 0.5) / grid - 0.5) * 2 * radius
            for (let column = 0; column < grid; ++column) {
                const u = ((column + 0.5) / grid - 0.5) * 2 * radius
                const inA = getPixel(a, u, v)
                const mirroredU = mirrored ? -u : u
                const inB = getPixel(b, mirroredU * cos - v * sin, mirroredU * sin + v * cos)
                total += (inA === 2 ? 1 : 0) + (inB === 2 ? 1 : 0)
                shared += (inA === 2 && inB ? 1 : 0) + (inB === 2 && inA ? 1 : 0)
            }
        }
        return total ? shared / total : 0
    }
    const candidates: { angle: number; mirrored: boolean; score: number }[] = []
    for (const mirrored of [false, true]) {
        // Aligning the long axes finds the exact angle for matching shapes. The rest are for shapes with no long axis.
        const aligned = b.angle - (mirrored ? Math.PI - a.angle : a.angle)
        const angles = [aligned, aligned + Math.PI, ...Array.from({ length: 60 }, (_, i) => i * 6 * RADIANS)]
        candidates.push(...angles.map(angle => ({ angle, mirrored, score: measure(angle, mirrored, COARSE_GRID) })))
    }
    let best = { angle: 0, mirrored: false, score: -1 }
    for (const { angle, mirrored } of candidates.sort((x, y) => y.score - x.score).slice(0, 4)) {
        let local = { angle, mirrored, score: measure(angle, mirrored, FINE_GRID) }
        for (let step = 3; step >= 0.25; step /= 2) {
            for (const direction of [-1, 1]) {
                const next = local.angle + direction * step * RADIANS
                const score = measure(next, mirrored, FINE_GRID)
                if (score > local.score) {
                    local = { angle: next, mirrored, score }
                }
            }
        }
        best = local.score > best.score ? local : best
    }
    const degrees = Math.round(best.angle / RADIANS)
    return {
        mirrored: best.mirrored,
        percent: Math.round(best.score * 1000) / 10,
        rotated: ((((degrees + 180) % 360) + 360) % 360) - 180,
    }
}

/** Compares outlines regardless of position, size, rotation, and mirroring. */
export const matchOutlines = (a: Outline, b: Outline): OutlineMatch => {
    const filled = matchShapes(a.filled, b.filled)
    const open = matchShapes(a.open, b.open)
    return open.percent > filled.percent ? open : filled
}
