/** Maps items in order, with a limited number in progress at once. Starts no more after `isDone`, leaving gaps. */
export const mapConcurrently = async <T, U>(
    items: readonly T[],
    limit: number,
    map: (item: T) => Promise<U>,
    isDone = () => false,
): Promise<U[]> => {
    const results: U[] = new Array(items.length)
    let next = 0
    const work = async () => {
        while (next < items.length && !isDone()) {
            const index = next++
            results[index] = await map(items[index])
        }
    }
    await Promise.all(Array.from({ length: limit }, work))
    return results
}
