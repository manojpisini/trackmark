export function getToken(): string {
  const el = document.querySelector('meta[name="tm-token"]');
  return el?.getAttribute('content') ?? '';
}

export function getInitPath(): string {
  const el = document.querySelector('meta[name="tm-init-path"]');
  return (el?.getAttribute('content') ?? new URLSearchParams(location.search).get('path') ?? '').trim();
}
