import React, { useEffect, useRef } from "react";
import { Lane, Role, RoundResolution } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface ArenaCanvasProps {
  myRole: Role;
  selectedMove: Lane;
  selectedAim: Lane;
  lockedIn: boolean;
  resolution: RoundResolution | null;
  onSelectMove: (lane: Lane) => void;
  onSelectAim: (lane: Lane) => void;
  onResolutionAnimationDone: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

// Calibrated directly to arena-bg.jpg (1344x756 / 16:9) asphalt curb perspective
const NEAR_LANE_X = [0.29, 0.5, 0.71] as const;
const FAR_LANE_X = [0.435, 0.5, 0.565] as const;

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  myRole,
  selectedMove,
  selectedAim,
  lockedIn,
  resolution,
  onSelectMove,
  onSelectAim,
  onResolutionAnimationDone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const policeImgRef = useRef<HTMLImageElement | null>(null);
  const thiefImgRef = useRef<HTMLImageElement | null>(null);
  const barricadeImgsRef = useRef<(HTMLImageElement | null)[]>([null, null, null]);

  const stateRef = useRef({
    myRole,
    selectedMove,
    selectedAim,
    lockedIn,
    visualPlayerX: NEAR_LANE_X[selectedMove],
    lastDustTime: 0,
    particles: [] as Particle[],
    screenSplatAlpha: 0,
    screenSplatColor: "#ea580c",
    muzzleFlashAlpha: 0,
    muzzleFlashPos: { x: 0, y: 0 },
    shakeTime: 0,
    replayActive: false,
    replayStart: 0,
    replayResolution: null as RoundResolution | null,
    playedMyShotSfx: false,
    playedMyImpactSfx: false,
    playedEnemyShotSfx: false,
    playedEnemyImpactSfx: false,
  });

  useEffect(() => {
    stateRef.current.myRole = myRole;
    stateRef.current.selectedMove = selectedMove;
    stateRef.current.selectedAim = selectedAim;
    stateRef.current.lockedIn = lockedIn;
  }, [myRole, selectedMove, selectedAim, lockedIn]);

  useEffect(() => {
    if (!resolution) return;
    const s = stateRef.current;
    s.replayActive = true;
    s.replayStart = performance.now();
    s.replayResolution = resolution;
    s.playedMyShotSfx = false;
    s.playedMyImpactSfx = false;
    s.playedEnemyShotSfx = false;
    s.playedEnemyImpactSfx = false;
  }, [resolution]);

  useEffect(() => {
    const loadImg = (src: string, onLoad: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.src = src;
      img.onload = () => onLoad(img);
    };

    loadImg("/assets/arena-bg.jpg", (img) => {
      bgImgRef.current = img;
    });
    loadImg("/assets/police-hero.png", (img) => {
      policeImgRef.current = img;
    });
    loadImg("/assets/thief-hero.png", (img) => {
      thiefImgRef.current = img;
    });
    loadImg("/assets/barricade-concrete.png", (img) => {
      barricadeImgsRef.current[0] = img;
    });
    loadImg("/assets/barricade-sandbag.png", (img) => {
      barricadeImgsRef.current[1] = img;
    });
    loadImg("/assets/barricade-wood.png", (img) => {
      barricadeImgsRef.current[2] = img;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;

    const spawnBurst = (
      x: number,
      y: number,
      color: string,
      count: number,
      spread = 5.4,
      gravity = 0.22
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 1.2 + Math.random() * spread;
        stateRef.current.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.1,
          radius: 3 + Math.random() * 7.5,
          color,
          alpha: 1,
          life: 0,
          maxLife: 28 + Math.random() * 20,
          gravity,
        });
      }
    };

    /**
     * Draws a grounded road barricade with baseY sitting directly on the asphalt floor,
     * contact ambient occlusion, and angled directional sun shadow matching arena-bg.jpg.
     */
    const drawGroundedBarricade = (
      lane: Lane,
      cx: number,
      baseY: number,
      targetWidth: number,
      isSelected: boolean,
      highlightColor: string,
      isNear: boolean
    ) => {
      const sprite = barricadeImgsRef.current[lane];
      const aspect = sprite ? sprite.height / sprite.width : lane === 1 ? 0.34 : 0.48;
      const drawW = targetWidth;
      const drawH = targetWidth * aspect;

      ctx.save();

      // 1. Flat tactical selection pad on the asphalt floor under the barricade
      if (isSelected) {
        ctx.save();
        ctx.fillStyle = isNear ? "rgba(59, 130, 246, 0.16)" : "rgba(239, 68, 68, 0.16)";
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = isNear ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 2, drawW * 0.58, drawW * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 2. Directional sun cast shadow on the asphalt (angled down-left matching palm shadows)
      ctx.save();
      ctx.fillStyle = "rgba(12, 16, 24, 0.34)";
      if (lane === 2) {
        // Wood A-frame sawhorse has two left/right legs touching the ground
        const legSpread = drawW * 0.36;
        [-legSpread, legSpread].forEach((lx) => {
          ctx.beginPath();
          ctx.ellipse(cx + lx - drawW * 0.06, baseY + 2, drawW * 0.13, drawW * 0.04, -0.15, 0, Math.PI * 2);
          ctx.fill();
        });
        // Soft crossbar shadow strip slightly offset on tarmac
        ctx.fillStyle = "rgba(12, 16, 24, 0.18)";
        ctx.beginPath();
        ctx.ellipse(cx - drawW * 0.08, baseY + 5, drawW * 0.44, drawW * 0.055, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Solid concrete / sandbag base cast shadow
        ctx.beginPath();
        ctx.ellipse(cx - drawW * 0.07, baseY + 2, drawW * 0.52, drawW * 0.085, -0.04, 0, Math.PI * 2);
        ctx.fill();

        // Tight dark ambient-occlusion contact crease right where barrier meets asphalt
        ctx.fillStyle = "rgba(6, 9, 14, 0.58)";
        ctx.beginPath();
        ctx.ellipse(cx, baseY, drawW * 0.47, drawW * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Draw barricade anchored at (cx - drawW / 2, baseY - drawH) so bottom edge sits ON baseY
      if (sprite) {
        ctx.drawImage(sprite, cx - drawW / 2, baseY - drawH, drawW, drawH);
      } else {
        // Fallback shaded concrete block grounded at baseY
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(cx - drawW / 2, baseY - drawH, drawW, drawH);
      }

      ctx.restore();
      return { topY: baseY - drawH, height: drawH, width: drawW };
    };

    const drawTacticalReticle = (
      cx: number,
      cy: number,
      selected: boolean,
      pulse: number,
      label: string
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      const r = selected ? 17 + Math.sin(pulse * 5.5) * 1.8 : 13;

      // Outer tactical ring
      ctx.fillStyle = selected ? "rgba(220, 38, 38, 0.86)" : "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = selected ? "#fde047" : "rgba(248, 113, 113, 0.85)";
      ctx.lineWidth = selected ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
      ctx.stroke();

      // Precision crosshairs
      ctx.beginPath();
      ctx.moveTo(-r - 3, 0);
      ctx.lineTo(-4, 0);
      ctx.moveTo(4, 0);
      ctx.lineTo(r + 3, 0);
      ctx.moveTo(0, -r - 3);
      ctx.lineTo(0, -4);
      ctx.moveTo(0, 4);
      ctx.lineTo(0, r + 3);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, -r - 9);
      ctx.restore();
    };

    /**
     * Draws character with boots planted firmly at baseY on the asphalt road.
     */
    const drawGroundedCharacter = (
      img: HTMLImageElement | null,
      fallbackColor: string,
      cx: number,
      baseY: number,
      height: number,
      bob: number,
      leanRad: number,
      flipX = false
    ) => {
      ctx.save();

      // Contact & directional shadow directly under boots on the asphalt
      ctx.fillStyle = "rgba(8, 12, 20, 0.45)";
      ctx.beginPath();
      ctx.ellipse(cx - height * 0.08, baseY, height * 0.28, height * 0.055, -0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, baseY + bob);
      ctx.rotate(leanRad);
      if (flipX) ctx.scale(-1, 1);

      if (img) {
        const aspect = img.width / img.height;
        const w = height * aspect;
        ctx.drawImage(img, -w / 2, -height, w, height);
      } else {
        ctx.fillStyle = fallbackColor;
        ctx.beginPath();
        ctx.roundRect(-22, -height, 44, height, 12);
        ctx.fill();
      }
      ctx.restore();
    };

    const render = (now: number) => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;

      const farBaseY = h * 0.56;
      const nearBaseY = h * 0.915;

      // Smooth slide across asphalt lanes + realistic road dust puffs when moving
      const targetX = NEAR_LANE_X[s.selectedMove];
      const moveDiff = targetX - s.visualPlayerX;
      s.visualPlayerX += moveDiff * 0.22;
      if (Math.abs(moveDiff) > 0.018 && now - s.lastDustTime > 55) {
        s.lastDustTime = now;
        spawnBurst(w * s.visualPlayerX, nearBaseY - 10, "rgba(214, 186, 152, 0.65)", 3, 1.8, 0.05);
      }

      // Replay camera timeline
      let camZoom = 1;
      let camTargetX = w / 2;
      let camTargetY = h / 2;
      let replayPhase: "none" | "my-shot" | "enemy-shot" = "none";
      let phaseProgress = 0;

      if (s.replayActive && s.replayResolution) {
        const elapsed = (now - s.replayStart) / 1000;
        const res = s.replayResolution;
        const myHit = s.myRole === "police" ? res.policeHit : res.thiefHit;
        const enemyHit = s.myRole === "police" ? res.thiefHit : res.policeHit;
        const myColor = s.myRole === "police" ? "#3b82f6" : "#f97316";
        const enemyColor = s.myRole === "police" ? "#f97316" : "#3b82f6";
        const enemyAim = s.myRole === "police" ? res.thiefAim : res.policeAim;

        if (elapsed < 1.35) {
          replayPhase = "my-shot";
          phaseProgress = elapsed / 1.35;
          const aimX = w * FAR_LANE_X[s.selectedAim];
          camZoom = 1 + 0.42 * Math.sin(Math.min(1, phaseProgress * 1.35) * Math.PI * 0.5);
          camTargetX = w * 0.5 + (aimX - w * 0.5) * 0.65;
          camTargetY = h * 0.54;

          if (!s.playedMyShotSfx && phaseProgress > 0.1) {
            s.playedMyShotSfx = true;
            soundEngine.playShoot();
            s.muzzleFlashAlpha = 1;
            s.muzzleFlashPos = { x: w * s.visualPlayerX + 18, y: nearBaseY - 96 };
          }
          if (!s.playedMyImpactSfx && phaseProgress > 0.65) {
            s.playedMyImpactSfx = true;
            const impactX = aimX;
            const impactY = farBaseY - 28;
            if (myHit) {
              soundEngine.playHit();
              spawnBurst(impactX, impactY, myColor, 28, 5.2, 0.2);
              s.shakeTime = 0.22;
            } else {
              soundEngine.playBlock();
              spawnBurst(impactX, farBaseY - 14, "#e2e8f0", 14, 3.6, 0.24);
            }
          }
        } else if (elapsed < 2.7) {
          replayPhase = "enemy-shot";
          phaseProgress = (elapsed - 1.35) / 1.35;
          const incomingX = w * NEAR_LANE_X[enemyAim];
          camZoom = 1.12;
          camTargetX = w * 0.5 + (incomingX - w * 0.5) * 0.22;
          camTargetY = h * 0.56;

          if (!s.playedEnemyShotSfx && phaseProgress > 0.1) {
            s.playedEnemyShotSfx = true;
            soundEngine.playShoot();
          }
          if (!s.playedEnemyImpactSfx && phaseProgress > 0.62) {
            s.playedEnemyImpactSfx = true;
            if (enemyHit) {
              soundEngine.playHit();
              s.screenSplatAlpha = 0.8;
              s.screenSplatColor = enemyColor;
              s.shakeTime = 0.32;
              spawnBurst(w * NEAR_LANE_X[s.selectedMove], nearBaseY - 52, enemyColor, 28, 5.8, 0.22);
            } else {
              soundEngine.playBlock();
              spawnBurst(incomingX, nearBaseY - 22, "#cbd5e1", 14, 3.8, 0.24);
            }
          }
        } else {
          s.replayActive = false;
          s.replayResolution = null;
          onResolutionAnimationDone();
        }
      }

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      let shakeX = 0;
      let shakeY = 0;
      if (s.shakeTime > 0) {
        s.shakeTime = Math.max(0, s.shakeTime - 0.016);
        shakeX = (Math.random() - 0.5) * 12;
        shakeY = (Math.random() - 0.5) * 12;
      }
      ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camTargetX, -camTargetY);

      // 1. Exact 16:9 African Urban Street Backdrop
      if (bgImgRef.current) {
        ctx.drawImage(bgImgRef.current, 0, 0, w, h);
      } else {
        ctx.fillStyle = "#334155";
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle atmospheric depth grading on distant asphalt
      const roadContrast = ctx.createLinearGradient(0, h * 0.45, 0, h);
      roadContrast.addColorStop(0, "rgba(15, 23, 42, 0.04)");
      roadContrast.addColorStop(1, "rgba(10, 14, 22, 0.16)");
      ctx.fillStyle = roadContrast;
      ctx.fillRect(0, 0, w, h);

      const myImg = s.myRole === "police" ? policeImgRef.current : thiefImgRef.current;
      const enemyImg = s.myRole === "police" ? thiefImgRef.current : policeImgRef.current;
      const myFallback = s.myRole === "police" ? "#2563eb" : "#ea580c";
      const enemyFallback = s.myRole === "police" ? "#ea580c" : "#2563eb";

      // 2. Rival Character (when revealed by a hit) grounded behind far barricade
      if (replayPhase === "my-shot" && s.replayResolution) {
        const myHit = s.myRole === "police" ? s.replayResolution.policeHit : s.replayResolution.thiefHit;
        if (myHit && phaseProgress > 0.3) {
          const ex = w * FAR_LANE_X[s.selectedAim];
          drawGroundedCharacter(
            enemyImg,
            enemyFallback,
            ex,
            farBaseY - 4,
            h * 0.15,
            0,
            phaseProgress > 0.65 ? 0.22 : 0
          );
        }
      }

      // 3. Far Rival Barricades (sitting ON asphalt road at y=0.56h)
      ([0, 1, 2] as Lane[]).forEach((lane) => {
        const fx = w * FAR_LANE_X[lane];
        const box = drawGroundedBarricade(
          lane,
          fx,
          farBaseY,
          lane === 1 ? 66 : 58,
          !s.replayActive && s.selectedAim === lane,
          "#ef4444",
          false
        );
        if (!s.replayActive) {
          drawTacticalReticle(
            fx,
            box.topY - 18,
            s.selectedAim === lane,
            t,
            `${lane + 1}`
          );
        }
      });

      // Subtle sightline indicator
      if (!s.replayActive) {
        const startX = w * s.visualPlayerX;
        const startY = nearBaseY - 76;
        const endX = w * FAR_LANE_X[s.selectedAim];
        const endY = farBaseY - 44;
        ctx.save();
        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = s.lockedIn
          ? "rgba(250, 204, 21, 0.6)"
          : "rgba(255, 255, 255, 0.24)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Player Character grounded on the road behind the near barricades
      const isMoving = Math.abs(moveDiff) > 0.01;
      const bob = isMoving ? Math.abs(Math.sin(t * 22)) * -7 : Math.sin(t * 3.0) * 2;
      const lean = isMoving ? (moveDiff > 0 ? 0.07 : -0.07) : 0;

      drawGroundedCharacter(
        myImg,
        myFallback,
        w * s.visualPlayerX,
        nearBaseY - 12,
        h * 0.30,
        bob,
        lean,
        s.myRole === "thief"
      );

      // 5. Foreground Player Barricades (sitting ON asphalt road at y=0.915h, overlapping lower legs)
      ([0, 1, 2] as Lane[]).forEach((lane) => {
        const nx = w * NEAR_LANE_X[lane];
        drawGroundedBarricade(
          lane,
          nx,
          nearBaseY,
          lane === 1 ? 188 : 162,
          !s.replayActive && s.selectedMove === lane,
          s.myRole === "police" ? "#3b82f6" : "#f97316",
          true
        );

        // Sleek directional road arrows on unselected cover lanes
        if (!s.replayActive && !s.lockedIn && lane !== s.selectedMove) {
          ctx.save();
          ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nx, nearBaseY - 26, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#34d399";
          ctx.font = "bold 14px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lane < s.selectedMove ? "◀" : "▶", nx, nearBaseY - 25);
          ctx.restore();
        }
      });

      // Muzzle flash
      if (s.muzzleFlashAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = s.muzzleFlashAlpha;
        const grad = ctx.createRadialGradient(
          s.muzzleFlashPos.x,
          s.muzzleFlashPos.y,
          2,
          s.muzzleFlashPos.x,
          s.muzzleFlashPos.y,
          26
        );
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.4, s.myRole === "police" ? "#60a5fa" : "#fb923c");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.muzzleFlashPos.x, s.muzzleFlashPos.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        s.muzzleFlashAlpha = Math.max(0, s.muzzleFlashAlpha - 0.14);
      }

      // 6. Ballistic Paint Projectile during replay
      if (replayPhase === "my-shot" && phaseProgress >= 0.1 && phaseProgress <= 0.67) {
        const p = (phaseProgress - 0.1) / 0.57;
        const sx = w * s.visualPlayerX;
        const sy = nearBaseY - 94;
        const ex = w * FAR_LANE_X[s.selectedAim];
        const ey = farBaseY - 24;
        const px = sx + (ex - sx) * p;
        const py = sy + (ey - sy) * p - Math.sin(p * Math.PI) * 42;
        ctx.fillStyle = s.myRole === "police" ? "#3b82f6" : "#f97316";
        ctx.beginPath();
        ctx.arc(px, py, 8 * (1 - p * 0.45), 0, Math.PI * 2);
        ctx.fill();
      } else if (replayPhase === "enemy-shot" && s.replayResolution && phaseProgress >= 0.1 && phaseProgress <= 0.64) {
        const p = (phaseProgress - 0.1) / 0.54;
        const enemyAim = s.myRole === "police" ? s.replayResolution.thiefAim : s.replayResolution.policeAim;
        const sx = w * 0.5;
        const sy = farBaseY - 36;
        const ex = w * NEAR_LANE_X[enemyAim];
        const ey = nearBaseY - 46;
        const px = sx + (ex - sx) * p;
        const py = sy + (ey - sy) * p - Math.sin(p * Math.PI) * 34;
        ctx.fillStyle = s.myRole === "police" ? "#f97316" : "#3b82f6";
        ctx.beginPath();
        ctx.arc(px, py, 5 + p * 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Particles (dust + paint bursts + ricochet chips)
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += pt.gravity;
        pt.life += 1;
        pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (pt.life >= pt.maxLife) s.particles.splice(i, 1);
      }

      ctx.restore();

      // 8. Screen Paint Splat Overlay on direct hit
      if (s.screenSplatAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = s.screenSplatAlpha;
        ctx.fillStyle = s.screenSplatColor;
        const blobs = [
          [w * 0.26, h * 0.24, 84],
          [w * 0.72, h * 0.30, 102],
          [w * 0.49, h * 0.48, 118],
          [w * 0.35, h * 0.68, 76],
          [w * 0.67, h * 0.66, 88],
        ];
        blobs.forEach(([bx, by, br]) => {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
        s.screenSplatAlpha = Math.max(0, s.screenSplatAlpha - 0.02);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [onResolutionAnimationDone]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (stateRef.current.lockedIn || stateRef.current.replayActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const isTargetZone = ny < 0.68;
    const lanes = isTargetZone ? FAR_LANE_X : NEAR_LANE_X;

    let closestLane: Lane = 0;
    let bestDist = Infinity;
    lanes.forEach((lx, idx) => {
      const d = Math.abs(nx - lx);
      if (d < bestDist) {
        bestDist = d;
        closestLane = idx as Lane;
      }
    });

    if (isTargetZone) {
      soundEngine.playClick();
      onSelectAim(closestLane);
    } else {
      soundEngine.playMove();
      onSelectMove(closestLane);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={540}
      onClick={handleCanvasClick}
      className="aspect-video w-full cursor-crosshair rounded-2xl border border-white/20 bg-[#0b101b] shadow-[0_24px_60px_rgba(0,0,0,0.65)] touch-manipulation"
    />
  );
};
