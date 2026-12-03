const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

export function formatNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? NUMBER_FORMAT.format(value)
    : "--";
}

export function shortName(name: string, limit = 18): string {
  if (name.length <= limit) {
    return name;
  }
  return `${name.slice(0, limit - 3)}...`;
}
