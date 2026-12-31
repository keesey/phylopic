import sharp from "sharp"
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
    /** How much the area of gaps and markings inside the outlines differs, as a percentage of the whole. */
    interiorDifference: number
    mirrored: boolean
    /** How much of each shape lies within the other, once aligned, ignoring slight differences at the edges. */
    percent: number
    /** Degrees, from -180 to 180. */
    rotated: number
}>

const TRACE_SIZE = 384
const MAX_ZOOM = 12
const COARSE_GRID = 72
const FINE_GRID = 256
const RADIANS = Math.PI / 180

const getContrast = (data: Buffer, background: readonly number[]) => {
    const values = new Float64Array(data.length / 4)
    for (let i = 0; i < values.length; ++i) {
        const alpha = data[i * 4 + 3] / 255
        values[i] = Math.hypot(...background.map((value, channel) => (data[i * 4 + channel] - value) * alpha))
    }
    return values
}

/** Finds the shape by contrast with the background, or by transparency if it has none, as for white on transparent. */
const findShape = (data: Buffer, width: number, height: number) => {
    const count = width * height
    const edges: number[] = []
    let transparent = 0
    for (let i = 0; i < count; ++i) {
        const x = i % width
        if (x === 0 || x === width - 1 || i < width || i >= count - width) {
            edges.push(i)
        }
        transparent += data[i * 4 + 3] < 128 ? 1 : 0
    }
    const hasTransparency = transparent >= count * 0.01
    // A file with transparency may still have a white page drawn behind the shape, so treat both as white.
    const background = hasTransparency
        ? [255, 255, 255]
        : [0, 1, 2].map(channel => edges.map(i => data[i * 4 + channel]).sort((a, b) => a - b)[edges.length >> 1])
    let values = getContrast(data, background)
    const getMax = () => values.reduce((a, b) => Math.max(a, b), 0)
    if (getMax() < 32 && hasTransparency) {
        values = Float64Array.from({ length: count }, (_, i) => data[i * 4 + 3])
    }
    const max = getMax()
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

type Area = Readonly<{ height: number; left: number; top: number; width: number }>

const readShape = async (file: SourceFile, size: number, area?: Area) => {
    const { image } = await openImage(file, size)
    const resized = await image().ensureAlpha().toColorspace("srgb").raw().toBuffer({ resolveWithObject: true })
    const { data, info } = area
        ? await sharp(resized.data, { raw: { channels: 4, height: resized.info.height, width: resized.info.width } })
              .extract(area)
              .raw()
              .toBuffer({ resolveWithObject: true })
        : resized
    return { height: info.height, shape: findShape(data, info.width, info.height), width: info.width }
}

/** Returns `null` if the image appears to be blank. */
export const trace = async (file: SourceFile): Promise<Outline | null> => {
    let { height, shape, width } = await readShape(file, TRACE_SIZE)
    if (!shape) {
        return null
    }
    let [left, top, right, bottom] = [width, height, 0, 0]
    shape.forEach((value, i) => {
        if (value) {
            const x = i % width
            const y = (i - x) / width
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
        }
    })
    // Look closer at a small drawing on a large canvas, or its details would be lost.
    const zoom = Math.min(MAX_ZOOM, TRACE_SIZE / Math.max(right - left + 1, bottom - top + 1))
    if (zoom > 1.25) {
        const size = Math.round(TRACE_SIZE * zoom)
        const margin = 2
        const rescale = (value: number) => Math.round((value * size) / Math.max(width, height))
        const area = {
            left: rescale(Math.max(0, left - margin)),
            top: rescale(Math.max(0, top - margin)),
        }
        // Rounding may leave the enlarged image a pixel short, so stay inside it.
        const closer = await readShape(file, size, {
            ...area,
            height: rescale(Math.min(height, bottom + 1 + margin)) - area.top - 1,
            width: rescale(Math.min(width, right + 1 + margin)) - area.left - 1,
        })
        if (closer.shape) {
            ;({ height, shape, width } = closer as typeof closer & { shape: typeof shape })
        }
    }
    return {
        filled: measureShape(fill(shape, width, height), width, height),
        open: measureShape(shape, width, height),
    }
}

const matchShapes = (a: Shape, b: Shape): Omit<OutlineMatch, "interiorDifference"> => {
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

/** The share of the filled outline that is open: patterns, eyes, and gaps. */
const getOpenShare = ({ filled, open }: Outline) => {
    const getArea = ({ pixels }: Shape) => pixels.reduce((sum, pixel) => sum + (pixel === 2 ? 1 : 0), 0)
    return 1 - getArea(open) / getArea(filled)
}

/** Compares outlines regardless of position, size, rotation, and mirroring. */
export const matchOutlines = (a: Outline, b: Outline): OutlineMatch => {
    const filled = matchShapes(a.filled, b.filled)
    const open = matchShapes(a.open, b.open)
    const interiorDifference = Math.round(Math.abs(getOpenShare(a) - getOpenShare(b)) * 10_000) / 100
    return { ...(open.percent > filled.percent ? open : filled), interiorDifference }
}

/** Two lists of numbers, for the filled and open versions of an outline. */
export type OutlineDescription = readonly [readonly number[], readonly number[]]

const DESCRIPTION_RINGS = 14
const DESCRIPTION_STEPS = 96
const DESCRIPTION_TERMS = 6

/** The magnitudes of angular Fourier terms in rings around the center, which rotating and mirroring do not change. */
const describeShape = ({ height, pixels, radius, scale, width, x, y }: Shape) => {
    const description: number[] = []
    const round = (value: number) => Math.round(value * 1e4) / 1e4
    for (let ring = 0; ring < DESCRIPTION_RINGS; ++ring) {
        const real = new Array<number>(DESCRIPTION_TERMS).fill(0)
        const imaginary = new Array<number>(DESCRIPTION_TERMS).fill(0)
        for (let circle = 0; circle < 3; ++circle) {
            const r = ((ring + (circle + 0.5) / 3) / DESCRIPTION_RINGS) * radius * scale
            for (let step = 0; step < DESCRIPTION_STEPS; ++step) {
                const angle = (step / DESCRIPTION_STEPS) * 2 * Math.PI
                const px = Math.round(x + r * Math.cos(angle))
                const py = Math.round(y + r * Math.sin(angle))
                if (px >= 0 && px < width && py >= 0 && py < height && pixels[py * width + px] === 2) {
                    for (let term = 0; term < DESCRIPTION_TERMS; ++term) {
                        real[term] += Math.cos(term * angle)
                        imaginary[term] += Math.sin(term * angle)
                    }
                }
            }
        }
        description.push(...real.map((value, i) => round(Math.hypot(value, imaginary[i]) / (3 * DESCRIPTION_STEPS))))
    }
    return [...description, round(radius)]
}

/** Describes an outline briefly, regardless of position, size, rotation, and mirroring, for searching many at once. */
export const describeOutline = ({ filled, open }: Outline): OutlineDescription => [
    describeShape(filled),
    describeShape(open),
]

/** Smaller for outlines that are more alike. Only a rough guide: use `matchOutlines` on the closest ones. */
export const getDescriptionDistance = (a: OutlineDescription, b: OutlineDescription) =>
    Math.min(...[0, 1].map(i => Math.hypot(...a[i].map((value, j) => value - b[i][j]))))
