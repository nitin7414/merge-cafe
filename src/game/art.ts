import { getTierDef, MAX_TIER } from './tiers';

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws pure code-generated vector art for each café tier inside a [-1, 1] unit square.
 */
export function drawItemIllustration(ctx: CanvasRenderingContext2D, tier: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (tier) {
    case 1:
      drawCoffeeBean(ctx);
      break;
    case 2:
      drawEspressoCup(ctx);
      break;
    case 3:
      drawCafeLatte(ctx);
      break;
    case 4:
      drawCroissant(ctx);
      break;
    case 5:
      drawCakeSlice(ctx);
      break;
    case 6:
      drawWholeCake(ctx);
      break;
    case 7:
      drawMacaronBox(ctx);
      break;
    case 8:
      drawAffogatoSundae(ctx);
      break;
    case 9:
      drawArtisanTart(ctx);
      break;
    case 10:
    default:
      drawGrandPatisserie(ctx);
      break;
  }

  ctx.restore();
}

// Tier 1: Roasted Coffee Bean
function drawCoffeeBean(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.rotate(-0.42);

  // Soft base shadow
  ctx.fillStyle = 'rgba(43, 33, 27, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0.05, 0.12, 0.48, 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main roasted body
  const grad = ctx.createLinearGradient(-0.45, -0.5, 0.45, 0.55);
  grad.addColorStop(0, '#8C5832');
  grad.addColorStop(0.55, '#643A1E');
  grad.addColorStop(1, '#442511');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.46, 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3B1F0E';
  ctx.lineWidth = 0.06;
  ctx.stroke();

  // Glossy left highlight
  ctx.fillStyle = 'rgba(255, 232, 205, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-0.2, -0.18, 0.12, 0.28, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Signature S-curve center crease
  ctx.strokeStyle = '#2A1408';
  ctx.lineWidth = 0.085;
  ctx.beginPath();
  ctx.moveTo(0.04, -0.55);
  ctx.bezierCurveTo(-0.18, -0.2, 0.22, 0.2, -0.04, 0.55);
  ctx.stroke();

  // Inner golden crema crease edge
  ctx.strokeStyle = '#B87C4F';
  ctx.lineWidth = 0.028;
  ctx.beginPath();
  ctx.moveTo(0.08, -0.48);
  ctx.bezierCurveTo(-0.12, -0.18, 0.25, 0.2, 0.01, 0.48);
  ctx.stroke();

  ctx.restore();
}

// Tier 2: Espresso Cup
function drawEspressoCup(ctx: CanvasRenderingContext2D): void {
  // Saucer
  ctx.fillStyle = '#DCD3C6';
  ctx.beginPath();
  ctx.ellipse(0, 0.52, 0.66, 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8F7E6D';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Cup handle
  ctx.strokeStyle = '#FBF9F5';
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  ctx.arc(0.42, 0.14, 0.2, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();
  ctx.strokeStyle = '#8F7E6D';
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.arc(0.42, 0.14, 0.24, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  // Porcelain cup body
  ctx.fillStyle = '#FDFBF7';
  ctx.beginPath();
  ctx.moveTo(-0.44, -0.1);
  ctx.lineTo(0.44, -0.1);
  ctx.quadraticCurveTo(0.4, 0.48, 0, 0.5);
  ctx.quadraticCurveTo(-0.4, 0.48, -0.44, -0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7E6D5D';
  ctx.lineWidth = 0.05;
  ctx.stroke();

  // Subtle shaded side
  ctx.fillStyle = 'rgba(138, 118, 98, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0.1, -0.08);
  ctx.lineTo(0.42, -0.08);
  ctx.quadraticCurveTo(0.38, 0.46, 0.02, 0.48);
  ctx.closePath();
  ctx.fill();

  // Coffee crema surface
  ctx.fillStyle = '#5B341A';
  ctx.beginPath();
  ctx.ellipse(0, -0.1, 0.42, 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#B8783E';
  ctx.beginPath();
  ctx.ellipse(-0.04, -0.11, 0.28, 0.075, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rising steam wisps
  ctx.strokeStyle = 'rgba(132, 108, 88, 0.58)';
  ctx.lineWidth = 0.055;
  ctx.beginPath();
  ctx.moveTo(-0.15, -0.34);
  ctx.quadraticCurveTo(-0.24, -0.5, -0.12, -0.66);
  ctx.moveTo(0.12, -0.36);
  ctx.quadraticCurveTo(0.22, -0.52, 0.1, -0.68);
  ctx.stroke();
}

// Tier 3: Café Latte with Heart Art
function drawCafeLatte(ctx: CanvasRenderingContext2D): void {
  // Warm ceramic cup handle
  ctx.strokeStyle = '#C98A54';
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  ctx.arc(0.44, 0.14, 0.21, -Math.PI * 0.45, Math.PI * 0.48);
  ctx.stroke();
  ctx.strokeStyle = '#73441F';
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.arc(0.44, 0.14, 0.26, -Math.PI * 0.45, Math.PI * 0.48);
  ctx.stroke();

  // Tall mug body
  const mugGrad = ctx.createLinearGradient(-0.46, 0, 0.46, 0);
  mugGrad.addColorStop(0, '#D99B63');
  mugGrad.addColorStop(0.65, '#C07A42');
  mugGrad.addColorStop(1, '#9E5E2C');
  ctx.fillStyle = mugGrad;

  ctx.beginPath();
  ctx.moveTo(-0.48, -0.26);
  ctx.lineTo(0.48, -0.26);
  ctx.lineTo(0.36, 0.56);
  ctx.quadraticCurveTo(0, 0.68, -0.36, 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6A3D1A';
  ctx.lineWidth = 0.05;
  ctx.stroke();

  // Cream band detail on mug
  ctx.fillStyle = '#F7EFE3';
  ctx.fillRect(-0.41, 0.12, 0.82, 0.16);

  // Foam top
  ctx.fillStyle = '#9D6234';
  ctx.beginPath();
  ctx.ellipse(0, -0.26, 0.47, 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6A3D1A';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Velvety milk heart in latte foam
  ctx.fillStyle = '#FFF9F0';
  ctx.beginPath();
  ctx.moveTo(0, -0.15);
  ctx.bezierCurveTo(-0.24, -0.24, -0.22, -0.39, 0, -0.31);
  ctx.bezierCurveTo(0.22, -0.39, 0.24, -0.24, 0, -0.15);
  ctx.fill();

  // Gentle glossy mug highlight
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.42)';
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  ctx.moveTo(-0.32, -0.05);
  ctx.lineTo(-0.26, 0.44);
  ctx.stroke();
}

// Tier 4: Butter Croissant
function drawCroissant(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(0, 0.04);

  // Outer curled tips
  const drawSegment = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    color1: string,
    color2: string
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(0, -ry, 0, ry);
    g.addColorStop(0, color1);
    g.addColorStop(1, color2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#874B14';
    ctx.lineWidth = 0.048;
    ctx.stroke();
    ctx.restore();
  };

  // Back tips
  drawSegment(-0.56, 0.22, 0.2, 0.15, -0.65, '#E4A042', '#B7681D');
  drawSegment(0.56, 0.22, 0.2, 0.15, 0.65, '#E4A042', '#B7681D');

  // Mid flaky lobes
  drawSegment(-0.34, 0.04, 0.26, 0.28, -0.45, '#F0B354', '#C67623');
  drawSegment(0.34, 0.04, 0.26, 0.28, 0.45, '#F0B354', '#C67623');

  // Center plump pastry crown
  drawSegment(0, -0.08, 0.34, 0.36, 0, '#F7C76D', '#CF7E28');

  // Golden butter glaze highlight
  ctx.fillStyle = 'rgba(255, 248, 224, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-0.04, -0.22, 0.16, 0.09, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Tier 5: Strawberry Shortcake Slice
function drawCakeSlice(ctx: CanvasRenderingContext2D): void {
  // Base sponge wedge
  ctx.fillStyle = '#F2C97D';
  ctx.beginPath();
  ctx.moveTo(-0.56, 0.48);
  ctx.lineTo(0.58, 0.48);
  ctx.lineTo(0.58, -0.08);
  ctx.lineTo(-0.56, 0.08);
  ctx.closePath();
  ctx.fill();

  // Middle cream & berry filling stripe
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(-0.54, 0.16, 1.1, 0.14);
  ctx.fillStyle = '#D94C5E';
  ctx.fillRect(-0.54, 0.25, 1.1, 0.07);

  // Side outline
  ctx.strokeStyle = '#7A4A26';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(-0.56, 0.48);
  ctx.lineTo(0.58, 0.48);
  ctx.lineTo(0.58, -0.08);
  ctx.lineTo(-0.56, 0.08);
  ctx.closePath();
  ctx.stroke();

  // Top frosting triangle
  ctx.fillStyle = '#FFF9F2';
  ctx.beginPath();
  ctx.moveTo(-0.58, 0.08);
  ctx.lineTo(0.58, -0.08);
  ctx.lineTo(0.18, -0.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B89B82';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Whipped cream dollop
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0.1, -0.26, 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Fresh strawberry on top
  ctx.fillStyle = '#D63D52';
  ctx.beginPath();
  ctx.moveTo(0.1, -0.62);
  ctx.bezierCurveTo(0.28, -0.58, 0.26, -0.28, 0.1, -0.24);
  ctx.bezierCurveTo(-0.06, -0.28, -0.08, -0.58, 0.1, -0.62);
  ctx.fill();
  ctx.strokeStyle = '#8C1F2F';
  ctx.lineWidth = 0.04;
  ctx.stroke();

  // Tiny mint leaves on strawberry
  ctx.fillStyle = '#4B965E';
  ctx.beginPath();
  ctx.ellipse(0.03, -0.6, 0.09, 0.045, -0.4, 0, Math.PI * 2);
  ctx.ellipse(0.17, -0.6, 0.09, 0.045, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Tier 6: Whole Frosted Cake
function drawWholeCake(ctx: CanvasRenderingContext2D): void {
  // Ceramic cake plate
  ctx.fillStyle = '#EAE3D8';
  ctx.beginPath();
  ctx.ellipse(0, 0.48, 0.72, 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8F7F70';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Cake cylinder side
  ctx.fillStyle = '#F7DAE4';
  ctx.beginPath();
  ctx.moveTo(-0.56, -0.14);
  ctx.lineTo(-0.56, 0.36);
  ctx.ellipse(0, 0.36, 0.56, 0.17, 0, Math.PI, 0, true);
  ctx.lineTo(0.56, -0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8F4663';
  ctx.lineWidth = 0.05;
  ctx.stroke();

  // Middle cream ribbon
  ctx.strokeStyle = '#FFFDF9';
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 0.14, 0.53, 0.14, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();

  // Glossy chocolate glaze top
  ctx.fillStyle = '#6D3B26';
  ctx.beginPath();
  ctx.ellipse(0, -0.14, 0.56, 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glaze drips
  const drips = [-0.42, -0.18, 0.08, 0.34];
  drips.forEach((dx, i) => {
    const h = i % 2 === 0 ? 0.24 : 0.16;
    ctx.fillStyle = '#6D3B26';
    ctx.beginPath();
    ctx.arc(dx, -0.02 + h * 0.65, 0.085, 0, Math.PI * 2);
    ctx.fill();
  });

  // Piped cream tufts & cherries on top
  const cherries = [
    [-0.24, -0.22],
    [0.24, -0.22],
    [0, -0.34],
  ];
  cherries.forEach(([cx, cy]) => {
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(cx, cy + 0.07, 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#CF364C';
    ctx.beginPath();
    ctx.arc(cx, cy - 0.02, 0.095, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(cx - 0.03, cy - 0.05, 0.028, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Tier 7: Patisserie Macaron Box
function drawMacaronBox(ctx: CanvasRenderingContext2D): void {
  // Open cream box base
  roundedRectPath(ctx, -0.66, -0.46, 1.32, 0.96, 0.16);
  ctx.fillStyle = '#FBF7EF';
  ctx.fill();
  ctx.strokeStyle = '#517A60';
  ctx.lineWidth = 0.06;
  ctx.stroke();

  // Inner box border
  roundedRectPath(ctx, -0.56, -0.36, 1.12, 0.76, 0.1);
  ctx.fillStyle = '#EFE9DD';
  ctx.fill();

  // Three colorful French macarons
  const macarons: Array<[number, string, string]> = [
    [-0.34, '#7FB88C', '#4B8258'], // Pistachio
    [0, '#E48DA0', '#B65068'],     // Raspberry
    [0.34, '#E8C56E', '#B58B32'],  // Vanilla caramel
  ];

  macarons.forEach(([x, fill, edge]) => {
    // Top & bottom shells
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, -0.1, 0.15, 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.04;
    ctx.stroke();

    // Cream center filling
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(x - 0.045, -0.32, 0.09, 0.44);

    // Subtle sheen
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(x - 0.06, -0.17, 0.035, 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Silk ribbon band across lower box
  ctx.fillStyle = '#3F825C';
  ctx.fillRect(-0.66, 0.2, 1.32, 0.15);

  // Ribbon bow center
  ctx.fillStyle = '#2E6747';
  ctx.beginPath();
  ctx.arc(0, 0.275, 0.11, 0, Math.PI * 2);
  ctx.fill();
}

// Tier 8: Affogato Sundae
function drawAffogatoSundae(ctx: CanvasRenderingContext2D): void {
  // Wafer biscuit sticking diagonally out
  ctx.save();
  ctx.translate(0.3, -0.36);
  ctx.rotate(0.45);
  roundedRectPath(ctx, -0.09, -0.32, 0.18, 0.56, 0.06);
  ctx.fillStyle = '#D99E57';
  ctx.fill();
  ctx.strokeStyle = '#7E4D1E';
  ctx.lineWidth = 0.04;
  ctx.stroke();
  ctx.restore();

  // Vanilla gelato scoops
  ctx.fillStyle = '#FFF7E6';
  ctx.beginPath();
  ctx.arc(-0.2, -0.16, 0.26, 0, Math.PI * 2);
  ctx.arc(0.18, -0.14, 0.25, 0, Math.PI * 2);
  ctx.arc(0, -0.34, 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B9A389';
  ctx.lineWidth = 0.04;
  ctx.stroke();

  // Espresso drizzle over top scoop
  ctx.fillStyle = '#6A3A1E';
  ctx.beginPath();
  ctx.arc(0, -0.39, 0.21, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(0.12, -0.22, 0.04, -0.28);
  ctx.quadraticCurveTo(-0.04, -0.15, -0.11, -0.27);
  ctx.closePath();
  ctx.fill();

  // Cherry on top
  ctx.fillStyle = '#C93046';
  ctx.beginPath();
  ctx.arc(0, -0.58, 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Glass coupe stem & base
  ctx.fillStyle = '#D8D4EC';
  ctx.beginPath();
  ctx.ellipse(0, 0.62, 0.34, 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5E539B';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  ctx.fillRect(-0.07, 0.34, 0.14, 0.26);

  // Glass coupe bowl
  const glassGrad = ctx.createLinearGradient(-0.5, -0.05, 0.5, 0.36);
  glassGrad.addColorStop(0, '#E9E6F7');
  glassGrad.addColorStop(1, '#BFB8E2');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(-0.54, -0.06);
  ctx.lineTo(0.54, -0.06);
  ctx.quadraticCurveTo(0.46, 0.4, 0, 0.4);
  ctx.quadraticCurveTo(-0.46, 0.4, -0.54, -0.06);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5E539B';
  ctx.lineWidth = 0.05;
  ctx.stroke();
}

// Tier 9: Artisan Berry Tart
function drawArtisanTart(ctx: CanvasRenderingContext2D): void {
  // Fluted golden tart crust
  const flutes = 12;
  ctx.fillStyle = '#D89238';
  ctx.beginPath();
  for (let i = 0; i < flutes; i++) {
    const angle = (i / flutes) * Math.PI * 2;
    const x = Math.cos(angle) * 0.58;
    const y = Math.sin(angle) * 0.46 + 0.06;
    ctx.moveTo(x + 0.16, y);
    ctx.arc(x, y, 0.16, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.fillStyle = '#E6A64E';
  ctx.beginPath();
  ctx.ellipse(0, 0.06, 0.62, 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#844C14';
  ctx.lineWidth = 0.05;
  ctx.stroke();

  // Vanilla custard filling
  ctx.fillStyle = '#FFF2C9';
  ctx.beginPath();
  ctx.ellipse(0, 0.04, 0.48, 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glazed berries ring
  const berryCount = 6;
  for (let i = 0; i < berryCount; i++) {
    const a = (i / berryCount) * Math.PI * 2 - 0.3;
    const bx = Math.cos(a) * 0.27;
    const by = Math.sin(a) * 0.2 + 0.04;
    ctx.fillStyle = i % 2 === 0 ? '#C9384F' : '#3E4B8C';
    ctx.beginPath();
    ctx.arc(bx, by, 0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(bx - 0.035, by - 0.035, 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center golden glaze + mint leaf
  ctx.fillStyle = '#4B965E';
  ctx.beginPath();
  ctx.ellipse(-0.08, -0.02, 0.14, 0.07, -0.5, 0, Math.PI * 2);
  ctx.ellipse(0.08, 0.08, 0.13, 0.065, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Gold leaf accent
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(0.02, 0.02, 0.075, 0, Math.PI * 2);
  ctx.fill();
}

// Tier 10: Grand Patisserie (3-Tier Crown Centerpiece)
function drawGrandPatisserie(ctx: CanvasRenderingContext2D): void {
  // Subtle warm golden glow behind tier 10
  const halo = ctx.createRadialGradient(0, -0.05, 0.1, 0, -0.05, 0.78);
  halo.addColorStop(0, 'rgba(244, 196, 78, 0.42)');
  halo.addColorStop(1, 'rgba(244, 196, 78, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -0.05, 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Gilded cake pedestal
  ctx.fillStyle = '#D9A036';
  ctx.beginPath();
  ctx.ellipse(0, 0.62, 0.62, 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7A4F0B';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Tier 1 (bottom)
  roundedRectPath(ctx, -0.54, 0.24, 1.08, 0.34, 0.09);
  ctx.fillStyle = '#FFF8EC';
  ctx.fill();
  ctx.strokeStyle = '#9C6B1E';
  ctx.lineWidth = 0.045;
  ctx.stroke();

  // Tier 2 (middle)
  roundedRectPath(ctx, -0.4, -0.06, 0.8, 0.3, 0.08);
  ctx.fillStyle = '#FBE2E8';
  ctx.fill();
  ctx.stroke();

  // Tier 3 (top)
  roundedRectPath(ctx, -0.25, -0.34, 0.5, 0.28, 0.07);
  ctx.fillStyle = '#FFF8EC';
  ctx.fill();
  ctx.stroke();

  // Gold ribbon trims on all three tiers
  ctx.fillStyle = '#E0A834';
  ctx.fillRect(-0.52, 0.45, 1.04, 0.07);
  ctx.fillRect(-0.38, 0.14, 0.76, 0.065);
  ctx.fillRect(-0.23, -0.14, 0.46, 0.06);

  // Ruby berry pearls on tiers
  const pearls = [
    [-0.28, 0.34],
    [0, 0.34],
    [0.28, 0.34],
    [-0.16, 0.04],
    [0.16, 0.04],
  ];
  ctx.fillStyle = '#C9384F';
  pearls.forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 0.055, 0, Math.PI * 2);
    ctx.fill();
  });

  // Golden star crown topper
  ctx.fillStyle = '#F5BC38';
  ctx.strokeStyle = '#7A4F0B';
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  const spikes = 5;
  const outerR = 0.21;
  const innerR = 0.095;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r - 0.54;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Offscreen sprite cache for all 10 item tiles so 60fps rendering stays effortless
 * on low-end mobile phones and 4GB Chromebooks.
 */
export class ItemSpriteCache {
  private cache = new Map<number, HTMLCanvasElement>();
  private pixelSize = 0;

  public ensureSize(pixelSize: number): void {
    const quantized = Math.max(32, Math.round(pixelSize));
    if (quantized === this.pixelSize && this.cache.size === MAX_TIER) {
      return;
    }

    this.pixelSize = quantized;
    this.cache.clear();

    for (let tier = 1; tier <= MAX_TIER; tier++) {
      this.cache.set(tier, this.renderTileSprite(tier, quantized));
    }
  }

  public getSprite(tier: number): HTMLCanvasElement | undefined {
    return this.cache.get(tier);
  }

  private renderTileSprite(tier: number, size: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const def = getTierDef(tier);
    const pad = size * 0.06;
    const box = size - pad * 2;
    const radius = box * 0.22;

    // Subtle elevation shadow baked softly at bottom edge
    ctx.save();
    ctx.fillStyle = 'rgba(43, 33, 27, 0.11)';
    roundedRectPath(ctx, pad, pad + size * 0.03, box, box, radius);
    ctx.fill();
    ctx.restore();

    // Tile surface
    roundedRectPath(ctx, pad, pad, box, box, radius);
    ctx.fillStyle = def.tileBg;
    ctx.fill();

    // Top inner highlight bevel
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(pad, pad, box, box * 0.12);
    ctx.restore();

    // Crisp border
    roundedRectPath(ctx, pad, pad, box, box, radius);
    ctx.strokeStyle = def.tileBorder;
    ctx.lineWidth = Math.max(1.5, size * 0.025);
    ctx.stroke();

    // Item vector art centered inside tile
    ctx.save();
    ctx.translate(size * 0.5, size * 0.47);
    const artScale = box * 0.38;
    ctx.scale(artScale, artScale);
    drawItemIllustration(ctx, tier);
    ctx.restore();

    // Compact tier numeral in bottom-right corner for instant accessibility & scanability
    const fontSize = Math.max(10, Math.round(size * 0.165));
    ctx.save();
    ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = def.badgeText;
    ctx.globalAlpha = 0.85;
    ctx.fillText(String(tier), pad + box - size * 0.07, pad + box - size * 0.045);
    ctx.restore();

    return canvas;
  }
}

/**
 * Draws a crisp standalone tile sprite (or bare item icon) into an existing canvas.
 */
export function renderItemIconToCanvas(
  canvas: HTMLCanvasElement,
  tier: number,
  cssSize: number,
  withTileFrame = false
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.max(24, Math.round(cssSize * dpr));
  if (canvas.width !== px || canvas.height !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, px, px);

  if (withTileFrame) {
    const def = getTierDef(tier);
    const pad = px * 0.06;
    const box = px - pad * 2;
    const radius = box * 0.22;

    roundedRectPath(ctx, pad, pad, box, box, radius);
    ctx.fillStyle = def.tileBg;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(pad, pad, box, box * 0.12);
    ctx.restore();

    roundedRectPath(ctx, pad, pad, box, box, radius);
    ctx.strokeStyle = def.tileBorder;
    ctx.lineWidth = Math.max(1.5, px * 0.025);
    ctx.stroke();

    ctx.save();
    ctx.translate(px * 0.5, px * 0.47);
    const artScale = box * 0.38;
    ctx.scale(artScale, artScale);
    drawItemIllustration(ctx, tier);
    ctx.restore();

    const fontSize = Math.max(10, Math.round(px * 0.165));
    ctx.save();
    ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = def.badgeText;
    ctx.globalAlpha = 0.85;
    ctx.fillText(String(tier), pad + box - px * 0.07, pad + box - px * 0.045);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(px * 0.5, px * 0.52);
  const scale = px * 0.43;
  ctx.scale(scale, scale);
  drawItemIllustration(ctx, tier);
  ctx.restore();
}
