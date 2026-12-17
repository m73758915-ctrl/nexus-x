/**
 * The cover of the book, painted into the model's own UV.
 *
 * The authored binder carries a plain brown leather cover with the original
 * maker's mark on it. This paints the NEXUS X cover over that panel: black
 * pebbled leather, gold corner plates and spine bands, the gold X, the
 * wordmark, the line and the credit. Nothing is added as floating geometry,
 * so the type sits in the leather and takes the light with it.
 */
export function paintCoverDesign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  cw: number,
  ch: number,
) {
  const gold = (x0: number, y0: number, x1: number, y1: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#fbf0b8");
    g.addColorStop(0.28, "#e6c464");
    g.addColorStop(0.55, "#b98a2a");
    g.addColorStop(0.78, "#f0dc94");
    g.addColorStop(1, "#8d6118");
    return g;
  };

  // --- black pebbled leather ------------------------------------------------
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = "#0a0b0a";
  ctx.fillRect(x, y, w, h);

  // pebble grain: small light and dark cells, denser than the original leather
  for (let i = 0; i < w * h * 0.02; i += 1) {
    const px = x + Math.random() * w;
    const py = y + Math.random() * h;
    const r = 0.6 + Math.random() * 2.4;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light ? `rgba(150,150,140,${0.02 + Math.random() * 0.05})` : `rgba(0,0,0,${0.05 + Math.random() * 0.1})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // broad wear, so the leather is not uniform
  for (let i = 0; i < 26; i += 1) {
    const px = x + Math.random() * w;
    const py = y + Math.random() * h;
    const r = w * (0.05 + Math.random() * 0.12);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(70,66,52,${0.05 + Math.random() * 0.07})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  // the gold at the corners is real geometry on the book, not paint: the
  // cover itself carries no painted border, only the mark, the wordmark and
  // the credit, centred with a margin on every side
  // --- the X ---------------------------------------------------------------
  const xCentre = cx + cw * 0.5;
  const yCentre = cy + ch * 0.24;
  const size = cw * 0.44;
  const arm = size * 0.3;
  const pts: [number, number][] = [
    [-0.5, -0.5], [-0.5 + arm / size, -0.5], [0, -arm / size / 2], [0.5 - arm / size, -0.5], [0.5, -0.5],
    [0.5, -0.5 + arm / size], [arm / size / 2, 0], [0.5, 0.5 - arm / size], [0.5, 0.5],
    [0.5 - arm / size, 0.5], [0, arm / size / 2], [-0.5 + arm / size, 0.5], [-0.5, 0.5],
    [-0.5, 0.5 - arm / size], [-arm / size / 2, 0], [-0.5, -0.5 + arm / size],
  ];
  ctx.save();
  ctx.translate(xCentre, yCentre);
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const X = px * size;
    const Y = py * size;
    if (i === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = cw * 0.03;
  ctx.shadowOffsetY = cw * 0.008;
  ctx.fillStyle = gold(-size / 2, -size / 2, size / 2, size / 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = Math.max(1, cw * 0.008);
  ctx.strokeStyle = "rgba(255,244,196,0.5)";
  ctx.stroke();
  ctx.restore();

  // --- wordmark, line, credit ---------------------------------------------
  const centre = cx + cw * 0.52;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `600 ${Math.round(cw * 0.125)}px "Times New Roman", Georgia, serif`;
  ctx.fillStyle = gold(centre - cw * 0.3, 0, centre + cw * 0.3, 0);
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = cw * 0.02;
  ctx.fillText("NEXUS X", centre, cy + ch * 0.4);
  ctx.shadowColor = "transparent";

  ctx.font = `500 ${Math.round(cw * 0.058)}px "Times New Roman", Georgia, serif`;
  ctx.fillStyle = "#e9e3cf";
  ctx.fillText("Everything in One Universe", centre, cy + ch * 0.442);

  // divider
  ctx.strokeStyle = "rgba(214,176,92,0.8)";
  ctx.lineWidth = Math.max(1, cw * 0.006);
  ctx.beginPath();
  ctx.moveTo(centre - cw * 0.17, cy + ch * 0.6);
  ctx.lineTo(centre + cw * 0.17, cy + ch * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centre, cy + ch * 0.593);
  ctx.lineTo(centre + cw * 0.017, cy + ch * 0.6);
  ctx.lineTo(centre, cy + ch * 0.607);
  ctx.lineTo(centre - cw * 0.017, cy + ch * 0.6);
  ctx.closePath();
  ctx.fillStyle = gold(centre - 20, 0, centre + 20, 0);
  ctx.fill();

  ctx.font = `400 ${Math.round(cw * 0.052)}px "Times New Roman", Georgia, serif`;
  ctx.fillStyle = "#f2e2b4";
  ctx.fillText("Created by", centre, cy + ch * 0.68);
  ctx.font = `500 ${Math.round(cw * 0.058)}px "Times New Roman", Georgia, serif`;
  ctx.fillStyle = gold(centre - cw * 0.34, 0, centre + cw * 0.34, 0);
  ctx.fillText('Mohammed "Broo" Shehadeh', centre, cy + ch * 0.73);

  ctx.restore();
}
