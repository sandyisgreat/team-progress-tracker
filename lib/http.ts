function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export async function withRetry<T>(
    operation: () => Promise<T>,
    attempts: number,
    baseDelayMs: number,
    context: string
): Promise<T> {
    let lastError: unknown;
    for (let tryIndex = 1; tryIndex <= attempts; tryIndex += 1) {
        try {
            return await operation();
        } catch (error) {
            lastError = error;
            if (tryIndex < attempts) {
                const delay = baseDelayMs * Math.pow(2, tryIndex - 1);
                console.warn(`${context} failed (attempt ${tryIndex}/${attempts}). Retrying in ${delay}ms...`);
                await sleep(delay);
            }
        }
    }

    throw lastError;
}

export async function mapWithConcurrency<T, R>(
    items: T[],
    limit: number,
    mapper: (item: T) => Promise<R>
): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let cursor = 0;

    async function worker() {
        while (true) {
            const index = cursor;
            cursor += 1;
            if (index >= items.length) {
                return;
            }
            results[index] = await mapper(items[index]!);
        }
    }

    const workerCount = Math.min(limit, items.length) || 1;
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    return results;
}
