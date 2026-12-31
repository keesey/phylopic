import { spawn } from "node:child_process"
import sharp from "sharp"
import { findGeneratorMarks } from "./findGeneratorMarks.mts"

export type SourceFile = Readonly<{ data: Buffer; type: string }>

export type Rendering = Readonly<{
    /** The source file's own size. */
    file: Readonly<{ bytes: number; height: number; type: string; width: number }>
    height: number
    notes: readonly string[]
    png: Buffer
    width: number
}>

const MAX_DENSITY = 2400
const LABEL_HEIGHT = 28
const GAP = 8

/** Sharp cannot read BMP files, but contributors may upload them. ImageMagick is already needed for publishing. */
const convertBMP = (data: Buffer) =>
    new Promise<Buffer>((resolve, reject) => {
        const child = spawn("magick", ["bmp:-", "png:-"], { stdio: ["pipe", "pipe", "ignore"], timeout: 30_000 })
        const chunks: Buffer[] = []
        child.stdout.on("data", chunk => chunks.push(chunk))
        child.once("error", () => reject(new Error("ImageMagick is needed for viewing BMP files.")))
        child.once("close", code =>
            code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error("The BMP file could not be read.")),
        )
        // The process may exit before reading everything; its exit code is what matters.
        child.stdin.on("error", () => undefined)
        child.stdin.end(data)
    })

/** Opens a file for drawing at a given size. */
export const openImage = async ({ data, type }: SourceFile, size: number) => {
    const input = type === "image/bmp" ? await convertBMP(data) : data
    // Reading the size of a very large vector file is harmless, since it is not drawn at that size.
    const metadata = await sharp(input, { limitInputPixels: false }).metadata()
    const { height, width } = metadata
    // Vector files are drawn at the size needed, instead of being enlarged afterward.
    const density =
        metadata.format === "svg"
            ? Math.min(MAX_DENSITY, Math.max(1, ((metadata.density ?? 72) * size) / Math.max(width, height)))
            : undefined
    const image = () =>
        sharp(input, { density })
            .autoOrient()
            .resize({ fit: "inside", height: size, width: size, withoutEnlargement: false })
    return { image, metadata }
}

/** Fits an image into a square, on a background that it can be seen against. */
export const render = async (file: SourceFile, size: number): Promise<Rendering> => {
    const { image, metadata } = await openImage(file, size)
    const { height, width } = metadata
    const draw = (background: string) =>
        image().flatten({ background }).toColorspace("srgb").png().toBuffer({ resolveWithObject: true })
    const notes: string[] = []
    let output = await draw("#fff")
    const isUniform = async (png: Buffer) => (await sharp(png).stats()).channels.every(({ max, min }) => max - min < 8)
    if (await isUniform(output.data)) {
        output = await draw("#777")
        notes.push(
            (await isUniform(output.data))
                ? "The image appears to be blank."
                : "Shown on gray, since it cannot be seen on white.",
        )
    }
    const marks = findGeneratorMarks(
        file.data,
        metadata.comments?.map(({ keyword, text }) => `${keyword}: ${text}`),
    )
    notes.push(...marks.map(mark => `Check whether this is AI-generated: the file contains ${mark}.`))
    if ((metadata.pages ?? 1) > 1) {
        notes.push(`Only the first of ${metadata.pages} frames is shown.`)
    }
    return {
        file: { bytes: file.data.length, height, type: file.type, width },
        height: output.info.height,
        notes,
        png: output.data,
        width: output.info.width,
    }
}

/** Arranges renderings in a grid, labeled with their numbers, starting at 1. */
export const arrange = async (renderings: readonly (Rendering | null)[], tileSize: number) => {
    const columns = Math.min(renderings.length, renderings.length <= 4 ? 2 : renderings.length <= 9 ? 3 : 4)
    const rows = Math.ceil(renderings.length / columns)
    const width = columns * (tileSize + GAP) + GAP
    const height = rows * (tileSize + LABEL_HEIGHT + GAP) + GAP
    const tiles = renderings.map((rendering, index) => ({
        left: GAP + (index % columns) * (tileSize + GAP),
        rendering,
        top: GAP + Math.floor(index / columns) * (tileSize + LABEL_HEIGHT + GAP),
    }))
    const labels = tiles
        .map(
            ({ left, rendering, top }, index) =>
                `<rect x="${left}" y="${top}" width="${tileSize}" height="${tileSize + LABEL_HEIGHT}" fill="#fff" stroke="#999"/>` +
                `<text x="${left + 8}" y="${top + 21}" font-family="sans-serif" font-size="20" font-weight="bold" fill="#c00">${index + 1}${rendering ? "" : " (no image)"}</text>`,
        )
        .join("")
    return await sharp({ create: { background: "#ddd", channels: 3, height, width } })
        .composite([
            {
                input: Buffer.from(
                    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${labels}</svg>`,
                ),
                left: 0,
                top: 0,
            },
            ...tiles.flatMap(({ left, rendering, top }) =>
                rendering
                    ? [
                          {
                              input: rendering.png,
                              left: left + Math.floor((tileSize - rendering.width) / 2),
                              top: top + LABEL_HEIGHT + Math.floor((tileSize - rendering.height) / 2),
                          },
                      ]
                    : [],
            ),
        ])
        .png()
        .toBuffer()
}
