/** Marks that image generators leave in their files, and what each one shows. */
const MARKS: ReadonlyArray<readonly [RegExp, string]> = [
    [/Signature: [A-Za-z0-9+/]{40}/, "a signature in the form that Grok (xAI) writes"],
    [/trainedAlgorithmicMedia/i, "a statement that AI made some or all of it (trainedAlgorithmicMedia)"],
    [/Steps: \d+, Sampler: /, "settings of a Stable Diffusion image generator"],
    [
        /Adobe Firefly|ChatGPT|ComfyUI|DALL[-·\u2022]E|Made with Google AI|Midjourney|NovelAI|OpenAI|Stable Diffusion/i,
        "the name of an image generator",
    ],
    [/jumb[^]{0,200}c2pa/, "content credentials (C2PA), which may say whether AI was used"],
]

/**
 * Looks for signs in a file that an image generator made it. Finding none proves nothing, since most programs discard them.
 * @param comments Text that is compressed within the file.
 */
export const findGeneratorMarks = (data: Buffer, comments: readonly string[] = []): readonly string[] => {
    const text = [data.toString("latin1"), ...comments].join("\n")
    return MARKS.flatMap(([pattern, meaning]) => {
        const found = pattern.exec(text)?.[0]
        if (found === undefined) {
            return []
        }
        // Binary data is of no use to the reader.
        return [/[^\x20-\x7e]/.test(found) ? meaning : `${meaning}: "${found.slice(0, 40)}"`]
    })
}
