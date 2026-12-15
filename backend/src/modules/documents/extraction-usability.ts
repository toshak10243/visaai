/** Processing completion is separate from having values a student can confirm. */
export function hasStructuredExtraction(data: any): boolean {
  return Boolean(
    data?.fields?.some((field: any) => [field.normalized, field.original].some(value => typeof value === 'string' && value.trim())) ||
    data?.tables?.some((table: any) => table.rows?.some((row: any) => row.cells?.some((cell: unknown) => String(cell ?? '').trim()))) ||
    ['education','employment','skills','projects','certifications','professionalLinks'].some(key => data?.resume?.[key]?.length),
  );
}
