import * as THREE from "three";
import type { SigaGesture, SigaMood } from "@/components/ui/GeoMascot";

export const MOOD_HEX: Record<SigaMood, string> = {
  standby: "#38bdf8",
  scanning: "#60a5fa",
  speaking: "#38bdf8",
  alert: "#f59e0b",
  offline: "#94a3b8",
  safe: "#10b981",
  wink: "#38bdf8",
  curious: "#60a5fa",
  excited: "#22d3ee",
  thinking: "#818cf8",
};

const VISOR_W = 384;
const VISOR_H = 228;

function createShieldShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.86);
  s.bezierCurveTo(0.32, 0.84, 0.66, 0.68, 0.74, 0.48);
  s.bezierCurveTo(0.78, 0.1, 0.72, -0.34, 0.48, -0.62);
  s.bezierCurveTo(0.31, -0.81, 0.12, -0.92, 0, -0.96);
  s.bezierCurveTo(-0.12, -0.92, -0.31, -0.81, -0.48, -0.62);
  s.bezierCurveTo(-0.72, -0.34, -0.78, 0.1, -0.74, 0.48);
  s.bezierCurveTo(-0.66, 0.68, -0.32, 0.84, 0, 0.86);
  return s;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx, cy, cx + size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + size);
  ctx.quadraticCurveTo(cx, cy, cx - size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - size);
  ctx.closePath();
  ctx.fill();
}

export function drawVisorFace(
  ctx: CanvasRenderingContext2D,
  mood: SigaMood,
  timeSec: number,
  reducedMotion: boolean,
) {
  const accent = MOOD_HEX[mood];

  ctx.clearRect(0, 0, VISOR_W, VISOR_H);
  ctx.save();
  drawRoundedRectPath(ctx, 6, 6, VISOR_W - 12, VISOR_H - 12, 64);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, 0, VISOR_H);
  bg.addColorStop(0, "#0f172a");
  bg.addColorStop(1, "#050912");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VISOR_W, VISOR_H);

  const sheen = ctx.createLinearGradient(0, 8, 0, 88);
  sheen.addColorStop(0, "rgba(255,255,255,0.16)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(20, 8, VISOR_W - 40, 80);

  ctx.fillStyle = "rgba(148, 163, 184, 0.045)";
  for (let y = 18; y < VISOR_H; y += 12) {
    ctx.fillRect(0, y, VISOR_W, 1.5);
  }

  ctx.scale(0.75, 0.75);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const leftX = 160;
  const rightX = 352;
  const eyeY = 126;

  const strokeWithHalo = (
    drawPath: () => void,
    coreWidth: number,
    alpha = 1,
  ) => {
    ctx.beginPath();
    drawPath();
    ctx.globalAlpha = 0.22 * alpha;
    ctx.lineWidth = coreWidth + 10;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = coreWidth;
    ctx.stroke();
  };

  if (mood === "standby") {
    const cycle = reducedMotion ? 0 : timeSec % 4.8;
    const isBlink =
      (cycle > 4.2 && cycle < 4.34) || (cycle > 4.46 && cycle < 4.6);
    const blinkScale = isBlink ? 0.14 : 1;
    const gazeX = reducedMotion ? 0 : Math.sin(timeSec * 0.9) * 10;
    const eyeH = 74 * blinkScale;

    drawRoundedRectPath(ctx, leftX + gazeX - 28, eyeY - eyeH / 2, 56, eyeH, 26);
    ctx.fill();
    drawRoundedRectPath(
      ctx,
      rightX + gazeX - 28,
      eyeY - eyeH / 2,
      56,
      eyeH,
      26,
    );
    ctx.fill();

    strokeWithHalo(
      () =>
        ctx.arc(256 + gazeX * 0.4, 214, 42, Math.PI * 0.18, Math.PI * 0.82),
      10,
      0.72,
    );
  } else if (mood === "wink") {
    strokeWithHalo(
      () => ctx.arc(leftX, eyeY + 12, 34, Math.PI * 1.15, Math.PI * 1.85),
      16,
    );
    drawRoundedRectPath(ctx, rightX - 28, eyeY - 38, 56, 76, 26);
    ctx.fill();
    strokeWithHalo(
      () => ctx.arc(256, 208, 48, Math.PI * 0.16, Math.PI * 0.84),
      12,
    );
  } else if (mood === "curious") {
    const pulse = reducedMotion ? 0 : Math.sin(timeSec * 5) * 4;
    drawRoundedRectPath(ctx, leftX - 34, eyeY - 44 - pulse * 0.4, 68, 88, 32);
    ctx.fill();
    drawRoundedRectPath(ctx, rightX - 24, eyeY - 22 + pulse * 0.4, 48, 48, 24);
    ctx.fill();
    strokeWithHalo(() => ctx.arc(256, 224, 14, 0, Math.PI * 2), 10);
  } else if (mood === "excited") {
    const bounce = reducedMotion ? 0 : Math.sin(timeSec * 8) * 5;
    strokeWithHalo(() => {
      ctx.moveTo(leftX - 36, eyeY + 16 + bounce);
      ctx.lineTo(leftX, eyeY - 22 + bounce);
      ctx.lineTo(leftX + 36, eyeY + 16 + bounce);
    }, 16);
    strokeWithHalo(() => {
      ctx.moveTo(rightX - 36, eyeY + 16 + bounce);
      ctx.lineTo(rightX, eyeY - 22 + bounce);
      ctx.lineTo(rightX + 36, eyeY + 16 + bounce);
    }, 16);
    strokeWithHalo(
      () => ctx.arc(256, 198 + bounce, 54, Math.PI * 0.15, Math.PI * 0.85),
      13,
    );
    drawSparkle(ctx, 84, 152 - bounce, 18);
    drawSparkle(ctx, 428, 152 - bounce, 18);
  } else if (mood === "thinking") {
    const shiftX = reducedMotion ? 8 : Math.sin(timeSec * 2.2) * 16;
    drawRoundedRectPath(ctx, leftX + shiftX - 24, eyeY - 38, 48, 56, 24);
    ctx.fill();
    drawRoundedRectPath(ctx, rightX + shiftX - 24, eyeY - 38, 48, 56, 24);
    ctx.fill();
    [0, 1, 2].forEach((i) => {
      const hop = reducedMotion
        ? 0
        : Math.max(0, Math.sin(timeSec * 6 - i * 0.9)) * 16;
      ctx.beginPath();
      ctx.arc(208 + i * 48, 230 - hop, 13, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (mood === "speaking") {
    strokeWithHalo(
      () => ctx.arc(leftX, eyeY + 14, 34, Math.PI * 1.15, Math.PI * 1.85),
      16,
    );
    strokeWithHalo(
      () => ctx.arc(rightX, eyeY + 14, 34, Math.PI * 1.15, Math.PI * 1.85),
      16,
    );
    [0, 1, 2, 3, 4].forEach((i) => {
      const phase = reducedMotion
        ? 0.6
        : Math.sin(timeSec * 10 + i * 1.05) * 0.5 + 0.5;
      const barH = 18 + phase * 44;
      const bx = 188 + i * 34 - 7;
      drawRoundedRectPath(ctx, bx, 222 - barH / 2, 14, barH, 7);
      ctx.fill();
    });
  } else if (mood === "scanning") {
    ctx.globalAlpha = 0.22;
    drawRoundedRectPath(ctx, leftX - 31, eyeY - 29, 62, 48, 22);
    ctx.fill();
    drawRoundedRectPath(ctx, rightX - 31, eyeY - 29, 62, 48, 22);
    ctx.fill();
    ctx.globalAlpha = 1;
    drawRoundedRectPath(ctx, leftX - 26, eyeY - 24, 52, 38, 18);
    ctx.fill();
    drawRoundedRectPath(ctx, rightX - 26, eyeY - 24, 52, 38, 18);
    ctx.fill();

    const sweep = reducedMotion ? 1 : Math.sin(timeSec * 4.8) * 0.25 + 0.85;
    strokeWithHalo(() => {
      ctx.moveTo(96, 222);
      ctx.lineTo(174, 222);
      ctx.lineTo(204, 222 - 46 * sweep);
      ctx.lineTo(246, 222 + 44 * sweep);
      ctx.lineTo(286, 222 - 32 * sweep);
      ctx.lineTo(316, 222);
      ctx.lineTo(416, 222);
    }, 11);
  } else if (mood === "alert") {
    drawRoundedRectPath(ctx, leftX - 30, eyeY - 16, 60, 32, 16);
    ctx.fill();
    drawRoundedRectPath(ctx, rightX - 30, eyeY - 16, 60, 32, 16);
    ctx.fill();
    strokeWithHalo(() => {
      ctx.moveTo(116, 224);
      ctx.lineTo(180, 224);
      ctx.lineTo(208, 188);
      ctx.lineTo(246, 252);
      ctx.lineTo(282, 198);
      ctx.lineTo(310, 224);
      ctx.lineTo(396, 224);
    }, 10);
  } else if (mood === "offline") {
    strokeWithHalo(() => {
      ctx.moveTo(leftX - 30, eyeY);
      ctx.lineTo(leftX + 30, eyeY);
      ctx.moveTo(rightX - 30, eyeY);
      ctx.lineTo(rightX + 30, eyeY);
    }, 15);
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(256, 248, 58, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (mood === "safe") {
    strokeWithHalo(
      () => ctx.arc(leftX, eyeY + 14, 34, Math.PI * 1.15, Math.PI * 1.85),
      16,
    );
    strokeWithHalo(
      () => ctx.arc(rightX, eyeY + 14, 34, Math.PI * 1.15, Math.PI * 1.85),
      16,
    );
    strokeWithHalo(() => {
      ctx.moveTo(212, 220);
      ctx.lineTo(244, 246);
      ctx.lineTo(304, 196);
    }, 13);
  }

  ctx.restore();
}

export interface SigaDroidRig {
  root: THREE.Group;
  applyTheme: (theme: "light" | "dark") => void;
  applyMood: (mood: SigaMood) => void;
  update: (params: {
    t: number;
    gt: number;
    nowMs: number;
    mood: SigaMood;
    gesture: SigaGesture;
    targetRot: { x: number; y: number };
    currentRot: { x: number; y: number };
    reducedMotion: boolean;
    baseScaleMultiplier?: number;
  }) => void;
  dispose: () => void;
}

export function createSigaDroidRig(
  initialMood: SigaMood,
  initialTheme: "light" | "dark",
  reducedMotion: boolean,
): SigaDroidRig {
  const visorCanvas = document.createElement("canvas");
  visorCanvas.width = VISOR_W;
  visorCanvas.height = VISOR_H;
  const visorCtx = visorCanvas.getContext("2d");
  const visorTexture = new THREE.CanvasTexture(visorCanvas);
  visorTexture.colorSpace = THREE.SRGBColorSpace;
  visorTexture.anisotropy = 2;

  if (visorCtx) {
    drawVisorFace(visorCtx, initialMood, 0, reducedMotion);
    visorTexture.needsUpdate = true;
  }

  const isLightInit = initialTheme === "light";
  const shellMat = new THREE.MeshStandardMaterial({
    color: isLightInit ? 0xf1f5f9 : 0x2b3a52,
    roughness: 0.24,
    metalness: 0.36,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: isLightInit ? 0x94a3b8 : 0x64748b,
    roughness: 0.28,
    metalness: 0.72,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    roughness: 0.2,
    metalness: 0.55,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(MOOD_HEX[initialMood]),
    emissive: new THREE.Color(MOOD_HEX[initialMood]),
    emissiveIntensity: 1.5,
    roughness: 0.22,
    metalness: 0.25,
  });

  const ringMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(MOOD_HEX[initialMood]),
    emissive: new THREE.Color(MOOD_HEX[initialMood]),
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.7,
    transparent: true,
    opacity: 0.76,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    map: visorTexture,
    emissiveMap: visorTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.08,
    transparent: true,
    roughness: 0.14,
    metalness: 0.08,
  });

  const root = new THREE.Group();
  const headGroup = new THREE.Group();
  headGroup.position.set(0, -0.14, 0);
  root.add(headGroup);

  const shieldGeo = new THREE.ExtrudeGeometry(createShieldShape(), {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.11,
    bevelSegments: 3,
    curveSegments: 16,
  });
  shieldGeo.center();
  headGroup.add(new THREE.Mesh(shieldGeo, shellMat));

  const bezelGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(1.18, 0.72, 0.24),
    {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    },
  );
  bezelGeo.center();
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.set(0, 0.08, 0.265);
  headGroup.add(bezelMesh);

  const visorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.62),
    visorMat,
  );
  visorMesh.position.set(0, 0.08, 0.345);
  headGroup.add(visorMesh);

  const chinGeo = new THREE.CapsuleGeometry(0.035, 0.22, 4, 10);
  const chinLeft = new THREE.Mesh(chinGeo, accentMat);
  chinLeft.position.set(-0.11, -0.56, 0.3);
  chinLeft.rotation.z = 1.1;
  headGroup.add(chinLeft);

  const chinRight = new THREE.Mesh(chinGeo, accentMat);
  chinRight.position.set(0.11, -0.56, 0.3);
  chinRight.rotation.z = -1.1;
  headGroup.add(chinRight);

  const stemMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.048, 0.26, 12),
    trimMat,
  );
  stemMesh.position.set(0, 1.05, 0);
  headGroup.add(stemMesh);

  const beaconMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 16),
    accentMat,
  );
  beaconMesh.position.set(0, 1.22, 0);
  headGroup.add(beaconMesh);

  const crownHaloMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.018, 8, 32),
    ringMat,
  );
  crownHaloMesh.position.set(0, 1.22, 0);
  crownHaloMesh.rotation.x = Math.PI / 2.6;
  headGroup.add(crownHaloMesh);

  const podGroupLeft = new THREE.Group();
  podGroupLeft.position.set(-1.02, -0.36, 0.08);
  podGroupLeft.rotation.z = 0.24;
  root.add(podGroupLeft);

  const podGroupRight = new THREE.Group();
  podGroupRight.position.set(1.02, -0.36, 0.08);
  podGroupRight.rotation.z = -0.24;
  root.add(podGroupRight);

  const armGeo = new THREE.CapsuleGeometry(0.105, 0.3, 6, 12);
  const armCuffGeo = new THREE.TorusGeometry(0.105, 0.018, 6, 16);
  const armGlowGeo = new THREE.CapsuleGeometry(0.026, 0.16, 4, 8);

  const leftArmCuff = new THREE.Mesh(armCuffGeo, trimMat);
  leftArmCuff.position.set(0, 0.11, 0);
  leftArmCuff.rotation.x = Math.PI / 2;
  const leftPodGlow = new THREE.Mesh(armGlowGeo, accentMat);
  leftPodGlow.position.set(0.035, -0.02, 0.095);
  podGroupLeft.add(new THREE.Mesh(armGeo, shellMat), leftArmCuff, leftPodGlow);

  const rightArmCuff = new THREE.Mesh(armCuffGeo, trimMat);
  rightArmCuff.position.set(0, 0.11, 0);
  rightArmCuff.rotation.x = Math.PI / 2;
  const rightPodGlow = new THREE.Mesh(armGlowGeo, accentMat);
  rightPodGlow.position.set(-0.035, -0.02, 0.095);
  podGroupRight.add(
    new THREE.Mesh(armGeo, shellMat),
    rightArmCuff,
    rightPodGlow,
  );

  let lastMood: SigaMood = initialMood;
  let lastTheme: "light" | "dark" = initialTheme;
  let lastVisorDrawMs = 0;
  const targetScaleVec = new THREE.Vector3(1, 1, 1);

  const applyTheme = (theme: "light" | "dark") => {
    if (theme === lastTheme) return;
    lastTheme = theme;
    const isLight = theme === "light";
    shellMat.color.setHex(isLight ? 0xf1f5f9 : 0x2b3a52);
    trimMat.color.setHex(isLight ? 0x94a3b8 : 0x64748b);
  };

  const applyMood = (mood: SigaMood) => {
    const hex = MOOD_HEX[mood];
    accentMat.color.set(hex);
    accentMat.emissive.set(hex);
    ringMat.color.set(hex);
    ringMat.emissive.set(hex);
  };

  const update: SigaDroidRig["update"] = ({
    t,
    gt,
    nowMs,
    mood,
    gesture,
    targetRot,
    currentRot,
    reducedMotion: rm,
    baseScaleMultiplier = 1,
  }) => {
    const moodChanged = mood !== lastMood;
    if (moodChanged) {
      lastMood = mood;
      applyMood(mood);
    }

    const animatedVisorMood =
      mood !== "offline" && mood !== "safe" && mood !== "alert";
    if (
      visorCtx &&
      (!rm && animatedVisorMood
        ? nowMs - lastVisorDrawMs > 44
        : lastVisorDrawMs === 0 || moodChanged)
    ) {
      drawVisorFace(visorCtx, mood, t, rm);
      visorTexture.needsUpdate = true;
      lastVisorDrawMs = nowMs;
    }

    if (rm) {
      targetScaleVec.set(
        baseScaleMultiplier,
        baseScaleMultiplier,
        baseScaleMultiplier,
      );
      root.scale.copy(targetScaleVec);
      return;
    }

    currentRot.x += (targetRot.x - currentRot.x) * 0.09;
    currentRot.y += (targetRot.y - currentRot.y) * 0.09;

    let gRootY = 0;
    let gRootZ = 0;
    let gRootRotY = 0;
    let gHeadPitch = 0;
    let gHeadYaw = 0;
    let gHeadRoll = 0;
    let gPodLeftY = 0;
    let gPodRightY = 0;
    let gPodRightRoll = 0;
    let gScaleX = 1;
    let gScaleY = 1;

    if (gesture === "hop") {
      const hopWave =
        Math.abs(Math.sin(Math.min(gt, 1.1) * Math.PI * 2.4)) *
        Math.exp(-gt * 1.4);
      gRootY = hopWave * 0.34;
      gScaleY = 1 + hopWave * 0.08;
      gScaleX = 1 - hopWave * 0.04;
    } else if (gesture === "tilt") {
      const env = Math.sin(Math.min(1, gt / 2.2) * Math.PI);
      gHeadRoll = 0.28 * env;
      gPodLeftY = 0.12 * env;
      gPodRightY = -0.08 * env;
    } else if (gesture === "wave") {
      const env =
        Math.min(1, gt * 3.2) * Math.exp(-Math.max(0, gt - 1.4) * 1.6);
      gPodRightY = 0.34 * env;
      gPodRightRoll = (-0.42 + Math.sin(gt * 11) * 0.28) * env;
      gHeadRoll = -0.1 * env;
      gHeadPitch = Math.sin(gt * 6) * 0.06 * env;
    } else if (gesture === "nod") {
      const env = Math.exp(-gt * 1.3);
      gHeadPitch = Math.sin(gt * 12) * 0.22 * env;
    } else if (gesture === "spin") {
      const prog = Math.min(1, gt / 0.95);
      const eased =
        prog < 0.5 ? 2 * prog * prog : 1 - Math.pow(-2 * prog + 2, 2) / 2;
      gRootRotY = eased * Math.PI * 2;
      gRootY = Math.sin(prog * Math.PI) * 0.18;
    } else if (gesture === "peek") {
      const env = Math.sin(Math.min(1, gt / 2.0) * Math.PI);
      gRootZ = 0.26 * env;
      gHeadYaw = Math.sin(gt * 4.5) * 0.34 * env;
    }

    const speakNod = mood === "speaking" ? Math.sin(t * 7.5) * 0.055 : 0;
    const idleSway = Math.sin(t * 1.25) * 0.05;

    root.position.y = Math.sin(t * 2.1) * 0.06 + gRootY;
    root.position.z = gRootZ;
    root.rotation.y += (gRootRotY - root.rotation.y) * 0.16;

    headGroup.rotation.x = currentRot.x + speakNod + gHeadPitch;
    headGroup.rotation.y = currentRot.y + idleSway + gHeadYaw;
    headGroup.rotation.z = -currentRot.y * 0.15 + gHeadRoll;

    const moodScale = mood === "speaking" || mood === "excited" ? 1.035 : 1.0;
    const totalScale = moodScale * baseScaleMultiplier;
    targetScaleVec.set(totalScale * gScaleX, totalScale * gScaleY, totalScale);
    root.scale.lerp(targetScaleVec, 0.18);

    podGroupLeft.position.y =
      -0.36 + Math.sin(t * 2.4 - 0.8) * 0.075 + gPodLeftY;
    podGroupRight.position.y =
      -0.36 + Math.sin(t * 2.4 - 1.1) * 0.075 + gPodRightY;
    podGroupRight.rotation.z = -0.24 + gPodRightRoll;

    const ringBoost = gesture === "spin" || mood === "scanning" ? 2.1 : 0.65;
    crownHaloMesh.rotation.z = t * ringBoost;

    accentMat.emissiveIntensity =
      mood === "speaking" || mood === "scanning" || mood === "excited"
        ? 1.5 + Math.sin(t * 6) * 0.3
        : 1.35;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    visorTexture.dispose();
    shellMat.dispose();
    trimMat.dispose();
    bezelMat.dispose();
    accentMat.dispose();
    ringMat.dispose();
    visorMat.dispose();
  };

  return {
    root,
    applyTheme,
    applyMood,
    update,
    dispose,
  };
}
