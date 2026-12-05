/**
 * PostgREST returns at most 1,000 rows per request by default. Reports must be
 * exact, so page through until a short batch arrives. Callers pass a builder
 * that applies `.range(offset, offset + limit - 1)` to a fresh query.
 */
export async function fetchAllRows<T = any>(
  makeQuery: (offset: number, limit: number) => any,
  pageSize = 1000
): Promise<{ rows: T[]; error: { message?: string } | null }> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await makeQuery(offset, pageSize);
    if (error) return { rows, error };
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) return { rows, error: null };
  }
}

export function chunkArray<T>(values: T[], size: number): T[][] {
  if (size <= 0) return [values];
  const chunks: T[][] = [];
  for (let i = 0; i < values.length; i += size) chunks.push(values.slice(i, i + size));
  return chunks;
}
