function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function packshot(
  kind: 'bottle' | 'can' | 'carton' | 'bag' | 'box' | 'jar',
  color: string,
  accent = '#fff',
): string {
  const body =
    kind === 'bottle'
      ? `<rect x="46" y="18" width="36" height="18" rx="4" fill="${accent}"/><rect x="40" y="34" width="48" height="78" rx="14" fill="${color}"/>`
      : kind === 'can'
        ? `<rect x="38" y="22" width="52" height="86" rx="12" fill="${color}"/><ellipse cx="64" cy="28" rx="24" ry="8" fill="${accent}"/>`
        : kind === 'carton'
          ? `<path d="M36 28h56l8 18v64H28V46z" fill="${color}"/><rect x="36" y="28" width="56" height="16" fill="${accent}"/>`
          : kind === 'bag'
            ? `<path d="M34 36h60l-6 76H40z" fill="${color}"/><rect x="48" y="22" width="32" height="18" rx="4" fill="${accent}"/>`
            : kind === 'jar'
              ? `<rect x="44" y="18" width="40" height="14" rx="3" fill="${accent}"/><rect x="36" y="32" width="56" height="76" rx="10" fill="${color}"/>`
              : `<rect x="28" y="28" width="72" height="72" rx="8" fill="${color}"/><rect x="36" y="36" width="56" height="16" fill="${accent}"/>`;

  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="16" fill="#f4f1ea"/>${body}</svg>`,
  );
}
