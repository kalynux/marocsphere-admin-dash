import qrcode from 'qrcode-generator';

/** The quiet border the readers need, in modules. */
const QUIET = 4;
/** Room for the number under the code, in modules. */
const TEXT = 6;

/** The label to print: the QR code of `url`, and the number under it. Black on white, as sharp as the printer allows. */
export function qrLabel(url: string, caption: string): string {
  const code = qrcode(0, 'Q');
  code.addData(url);
  code.make();
  const modules = code.getModuleCount();
  let path = '';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) if (code.isDark(row, col)) path += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
  }
  const width = modules + 2 * QUIET;
  const text = caption.replace(/[<>&]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${width + TEXT}" width="${width * 8}" height="${(width + TEXT) * 8}"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000" shape-rendering="crispEdges"/><text x="${width / 2}" y="${width + 2}" font-family="Arial, sans-serif" font-size="3" font-weight="700" text-anchor="middle" fill="#000">${text}</text></svg>`;
}
