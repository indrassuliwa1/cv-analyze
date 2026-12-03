"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  FileText,
  MousePointerClick,
  UploadCloud,
  Volume2,
  VolumeX,
} from "lucide-react";

const INVALID_SHAKE_MS = 450;
const SCORE_HOLD_MS = 1200;
const RESET_DELAY_MS = 950;

const MAX_DRAG = 180;
const MIN_DRAG = 22;
const AIM_THRESHOLD = 18;
const POWER_SCALE = 7.4;
const GRAVITY = 1400;

const BALL_RADIUS = 22;
const SCORE_HALF_WIDTH = 25;
const RIM_Y = 140;
const RIM_HALF_WIDTH = 46;

const DOC_WIDTH = 86;
const DOC_HEIGHT = 112;
const DESKTOP_DOC_SCALE = 0.5;
const MOBILE_DOC_SCALE = 0.48;
const VISUAL_FLIGHT_RATIO = 0.7;

type Phase = "idle" | "ready" | "moving" | "aiming" | "flying" | "scored" | "missed";

type ParticleStyle = CSSProperties & {
  "--tx": string;
  "--ty": string;
  "--delay": string;
  "--size": string;
};

type Point = { x: number; y: number };

const PARTICLES = [
  { tx: -48, ty: -18, delay: "0.01s", size: 8, color: "bg-blue-400" },
  { tx: 46, ty: -22, delay: "0.03s", size: 7, color: "bg-indigo-400" },
  { tx: -30, ty: 26, delay: "0.05s", size: 7, color: "bg-sky-400" },
  { tx: 32, ty: 28, delay: "0.02s", size: 8, color: "bg-blue-500" },
  { tx: -62, ty: 4, delay: "0.06s", size: 6, color: "bg-indigo-300" },
  { tx: 60, ty: 2, delay: "0.04s", size: 6, color: "bg-sky-300" },
  { tx: -18, ty: -46, delay: "0s", size: 7, color: "bg-blue-300" },
  { tx: 20, ty: -44, delay: "0.05s", size: 6, color: "bg-indigo-400" },
  { tx: 2, ty: 44, delay: "0.02s", size: 7, color: "bg-blue-400" },
  { tx: -44, ty: 38, delay: "0.07s", size: 6, color: "bg-sky-400" },
  { tx: 42, ty: 40, delay: "0.01s", size: 7, color: "bg-indigo-300" },
  { tx: 8, ty: -56, delay: "0.04s", size: 6, color: "bg-blue-500" },
];

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  if (!sharedAudioContext) {
    const AudioContextClass =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioContextClass) return null;
    sharedAudioContext = new AudioContextClass();
  }

  if (sharedAudioContext.state === "suspended") {
    void sharedAudioContext.resume();
  }

  return sharedAudioContext;
}

function playTone(
  frequency: number,
  delaySeconds: number,
  durationSeconds: number,
  volume: number,
  type: OscillatorType = "sine"
) {
  const context = getAudioContext();
  if (!context) return;

  const start = context.currentTime + delaySeconds;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSeconds);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + durationSeconds + 0.05);
}

function playSwishSound() {
  const context = getAudioContext();
  if (!context) return;

  const duration = 0.32;
  const frameCount = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < frameCount; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / frameCount);
  }

  const now = context.currentTime;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  source.buffer = buffer;
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(2200, now);
  filter.frequency.exponentialRampToValueAtTime(600, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter).connect(gain).connect(context.destination);
  source.start(now);
}

function playScoreSound() {
  playSwishSound();
  playTone(523.25, 0.02, 0.32, 0.055, "triangle");
  playTone(659.25, 0.1, 0.32, 0.05, "triangle");
  playTone(783.99, 0.18, 0.4, 0.05, "triangle");
  playTone(1046.5, 0.3, 0.55, 0.035, "sine");
}

function playBounceSound(intensity: number) {
  playTone(150 + Math.random() * 35, 0, 0.09, 0.035 * intensity, "triangle");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function buildTrajectory(
  startX: number,
  startY: number,
  velocityX: number,
  velocityY: number,
  sceneWidth: number,
  sceneHeight: number
): Point[] {
  const points: Point[] = [{ x: startX, y: startY }];
  const step = 0.028;
  let x = startX;
  let y = startY;
  const vx = velocityX;
  let vy = velocityY;

  for (let index = 0; index < 72; index += 1) {
    vy += GRAVITY * step;
    x += vx * step;
    y += vy * step;

    if (x < -50 || x > sceneWidth + 50 || y > sceneHeight + 50) break;
    points.push({ x, y });
  }

  return points;
}

function BackboardSvg() {
  return (
    <svg
      viewBox="0 0 240 190"
      className="absolute top-3 left-1/2 -translate-x-1/2 w-[240px] h-auto z-10"
      aria-hidden="true"
    >
      <rect
        x="45"
        y="6"
        width="150"
        height="105"
        rx="9"
        fill="#ffffff"
        stroke="#cbd5e1"
        strokeWidth="4"
      />
      <rect
        x="97"
        y="42"
        width="46"
        height="40"
        rx="4"
        fill="#eff6ff"
        stroke="#93c5fd"
        strokeWidth="4"
      />
      <line x1="96" y1="111" x2="96" y2="124" stroke="#cbd5e1" strokeWidth="4" />
      <line x1="144" y1="111" x2="144" y2="124" stroke="#cbd5e1" strokeWidth="4" />
    </svg>
  );
}

function RimSvg({ scoring }: { scoring: boolean }) {
  return (
    <svg
      viewBox="0 0 240 190"
      className="absolute top-3 left-1/2 -translate-x-1/2 w-[240px] h-auto pointer-events-none z-30"
      aria-hidden="true"
    >
      <g className={scoring ? "hoop-wobble" : undefined}>
        <ellipse
          cx="120"
          cy="128"
          rx="46"
          ry="11"
          fill="none"
          stroke="#2563eb"
          strokeWidth="5"
        />
        <ellipse
          cx="120"
          cy="126"
          rx="46"
          ry="11"
          fill="none"
          stroke="#93c5fd"
          strokeWidth="1.5"
        />
      </g>
      <g
        className={scoring ? "net-swoosh" : undefined}
        fill="none"
        stroke="#93c5fd"
        strokeWidth="2.2"
      >
        <path d="M76 130 L96 180" />
        <path d="M98 134 L108 183" />
        <path d="M120 139 L120 185" />
        <path d="M142 134 L132 183" />
        <path d="M164 130 L144 180" />
        <path d="M86 158 Q120 170 154 158" />
        <path d="M98 180 Q120 189 144 180" />
      </g>
    </svg>
  );
}

function PdfDocument() {
  return (
    <div className="relative w-[86px] h-[112px] rounded-lg bg-white border border-slate-200 shadow-[0_18px_35px_-12px_rgba(15,23,42,0.45)]">
      <div className="absolute -top-px -right-px w-6 h-6 rounded-bl-md bg-slate-50 border-l border-b border-slate-200" />
      <div className="px-3 pt-9">
        <div className="rounded-md bg-red-500 text-white text-[10px] font-bold tracking-widest text-center py-1">
          PDF
        </div>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1.5 rounded-full bg-slate-200" />
          <div className="h-1.5 rounded-full bg-slate-200 w-4/5" />
          <div className="h-1.5 rounded-full bg-slate-100" />
          <div className="h-1.5 rounded-full bg-slate-100 w-3/5" />
        </div>
      </div>
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1">
        <span className="w-2 h-2 rounded-full bg-red-100" />
        <span className="h-1 flex-1 rounded-full bg-slate-100" />
      </div>
    </div>
  );
}

function PlaceholderDocument() {
  return (
    <div className="relative w-[86px] h-[112px] rounded-lg border-2 border-dashed border-blue-200 bg-white/70 flex flex-col items-center justify-center gap-2 text-blue-400 shadow-[0_12px_28px_-16px_rgba(37,99,235,0.45)]">
      <UploadCloud className="w-6 h-6" />
      <span className="text-[10px] font-bold tracking-[0.2em]">PDF</span>
    </div>
  );
}

interface PdfHoopUploadProps {
  maxFileMb: number;
  /** Validasi tetap dijalankan oleh parent (aturan yang sama seperti sebelumnya). */
  onValidate: (file: File) => boolean;
  /** Hanya dipanggil setelah PDF benar-benar masuk ke ring. */
  onAccepted: (file: File) => void;
  onBusyChange?: (busy: boolean) => void;
}

export default function PdfHoopUpload({
  maxFileMb,
  onValidate,
  onAccepted,
  onBusyChange,
}: PdfHoopUploadProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [power, setPower] = useState(0);
  const [trajectory, setTrajectory] = useState<Point[]>([]);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [isInvalid, setIsInvalid] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const sceneRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const timersRef = useRef<number[]>([]);
  const frameRef = useRef<number | null>(null);
  const sceneSizeRef = useRef({ width: 0, height: 0 });
  const anchorRef = useRef({ x: 0, y: 0 });
  const ballVisualRef = useRef({ x: 0, y: 0, rotation: 0, scale: 1 });
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    anchorX: 0,
    anchorY: 0,
    pointerOffsetX: 0,
    pointerOffsetY: 0,
    pullX: 0,
    pullY: 0,
  });
  const flightRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0,
    spin: 0,
    last: 0,
    elapsed: 0,
    bounces: 0,
    lastBounceSound: 0,
    scored: false,
    active: false,
  });

  const phaseRef = useRef<Phase>("idle");
  const selectedFileRef = useRef<File | null>(null);
  const acceptedRef = useRef(false);
  const scoredRef = useRef(false);
  const mutedRef = useRef(false);
  const callbacksRef = useRef({ onValidate, onAccepted, onBusyChange });

  useEffect(() => {
    callbacksRef.current = { onValidate, onAccepted, onBusyChange };
  }, [onValidate, onAccepted, onBusyChange]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");
    const handleViewportChange = () => setIsMobileViewport(mediaQuery.matches);
    handleViewportChange();
    mediaQuery.addEventListener("change", handleViewportChange);
    return () => mediaQuery.removeEventListener("change", handleViewportChange);
  }, []);

  const getVisualScale = useCallback(
    () => (isMobileViewport ? MOBILE_DOC_SCALE : DESKTOP_DOC_SCALE),
    [isMobileViewport]
  );

  useEffect(() => {
    const timers = timersRef.current;

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
      callbacksRef.current.onBusyChange?.(false);
    };
  }, []);

  const clampToScene = useCallback((x: number, y: number) => {
    const { width, height } = sceneSizeRef.current;
    if (width < 10 || height < 10) return { x, y };

    return {
      x: clamp(x, DOC_WIDTH / 2 + 8, width - DOC_WIDTH / 2 - 8),
      y: clamp(y, 48, height - DOC_HEIGHT / 2 - 8),
    };
  }, []);

  const applyBallTransform = useCallback(() => {
    const element = ballRef.current;
    if (!element) return;

    const visual = ballVisualRef.current;
    element.style.transform = `translate3d(${visual.x - DOC_WIDTH / 2}px, ${
      visual.y - DOC_HEIGHT / 2
    }px, 0) rotate(${visual.rotation}deg) scale(${visual.scale})`;
    element.style.opacity = "1";
  }, []);

  const positionBallAtAnchor = useCallback(() => {
    const anchor = anchorRef.current;
    const clamped = clampToScene(anchor.x, anchor.y);
    anchorRef.current = clamped;
    ballVisualRef.current = {
      x: clamped.x,
      y: clamped.y,
      rotation: 0,
      scale: getVisualScale(),
    };
    applyBallTransform();
  }, [applyBallTransform, clampToScene, getVisualScale]);

  const updateGeometry = useCallback(() => {
    const element = sceneRef.current;
    if (!element) return;

    const { width, height } = element.getBoundingClientRect();
    if (width < 10 || height < 10) return;

    sceneSizeRef.current = { width, height };

    if (anchorRef.current.x === 0 && anchorRef.current.y === 0) {
      anchorRef.current = {
        x: width / 2 - Math.min(140, width * 0.32),
        y: height - 116,
      };
    }

    if (
      phaseRef.current !== "flying" &&
      phaseRef.current !== "scored" &&
      phaseRef.current !== "aiming" &&
      phaseRef.current !== "moving"
    ) {
      positionBallAtAnchor();
    }
  }, [positionBallAtAnchor]);

  useEffect(() => {
    const element = sceneRef.current;
    if (!element) return;

    const observer = new ResizeObserver(() => updateGeometry());
    observer.observe(element);
    updateGeometry();

    return () => observer.disconnect();
  }, [updateGeometry]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.length = 0;
  }, []);

  const schedule = useCallback((callback: () => void, delay: number) => {
    const timer = window.setTimeout(callback, delay);
    timersRef.current.push(timer);
  }, []);

  const setGamePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const completeUpload = useCallback(() => {
    if (acceptedRef.current) return;

    const file = selectedFileRef.current;
    if (!file) return;

    acceptedRef.current = true;
    callbacksRef.current.onBusyChange?.(false);
    callbacksRef.current.onAccepted(file);
  }, []);

  const handleScore = useCallback(() => {
    if (scoredRef.current) return;

    scoredRef.current = true;
    flightRef.current.scored = true;
    setGamePhase("scored");
    setPower(0);
    setTrajectory([]);

    if (!mutedRef.current) playScoreSound();
    schedule(completeUpload, SCORE_HOLD_MS);
  }, [completeUpload, schedule, setGamePhase]);

  const endMiss = useCallback(() => {
    if (phaseRef.current !== "flying") return;

    setGamePhase("missed");
    setPower(0);
    setTrajectory([]);

    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    schedule(() => {
      if (phaseRef.current !== "missed") return;
      positionBallAtAnchor();
      setGamePhase("ready");
    }, RESET_DELAY_MS);
  }, [positionBallAtAnchor, schedule, setGamePhase]);

  const launchShot = useCallback(
    (velocityX: number, velocityY: number) => {
      const { width: sceneWidth, height: sceneHeight } = sceneSizeRef.current;
      if (sceneWidth < 10 || sceneHeight < 10) return;

      clearTimers();
      setAttempts((current) => current + 1);
      setPower(0);
      setTrajectory([]);

      const origin = ballVisualRef.current;
      const visualScale = getVisualScale();
      ballVisualRef.current = {
        x: origin.x,
        y: origin.y,
        rotation: origin.rotation,
        scale: visualScale * VISUAL_FLIGHT_RATIO,
      };
      applyBallTransform();

      flightRef.current = {
        x: origin.x,
        y: origin.y,
        vx: velocityX,
        vy: velocityY,
        rotation: origin.rotation,
        spin: velocityX * 0.11,
        last: performance.now(),
        elapsed: 0,
        bounces: 0,
        lastBounceSound: 0,
        scored: false,
        active: true,
      };

      setGamePhase("flying");
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }

      const hoopCenterX = sceneWidth / 2;
      const floorY = sceneHeight - 6;

      const step = (now: number) => {
        const flight = flightRef.current;
        if (!flight.active) return;

        const delta = Math.min(0.04, (now - flight.last) / 1000);
        flight.last = now;
        const subSteps = Math.max(1, Math.ceil(delta / 0.008));
        const subDelta = delta / subSteps;

        for (let index = 0; index < subSteps; index += 1) {
          const previousY = flight.y;

          flight.vy += GRAVITY * subDelta;
          flight.x += flight.vx * subDelta;
          flight.y += flight.vy * subDelta;
          flight.rotation += flight.spin * subDelta;
          flight.elapsed += subDelta;

          if (flight.scored) continue;

          // Score only when the document crosses the rim from above.
          if (
            previousY <= RIM_Y &&
            flight.y >= RIM_Y &&
            flight.vy > 0 &&
            Math.abs(flight.x - hoopCenterX) <= SCORE_HALF_WIDTH
          ) {
            handleScore();
            continue;
          }

          // Rim collision at both ends of the hoop.
          for (const rimX of [hoopCenterX - RIM_HALF_WIDTH, hoopCenterX + RIM_HALF_WIDTH]) {
            const distanceX = flight.x - rimX;
            const distanceY = flight.y - RIM_Y;
            const distance = Math.hypot(distanceX, distanceY);
            const minimumDistance = BALL_RADIUS + 4;

            if (distance < minimumDistance && distance > 0.001) {
              const normalX = distanceX / distance;
              const normalY = distanceY / distance;

              flight.x = rimX + normalX * minimumDistance;
              flight.y = RIM_Y + normalY * minimumDistance;

              const dot = flight.vx * normalX + flight.vy * normalY;
              if (dot < 0) {
                flight.vx -= 1.7 * dot * normalX;
                flight.vy -= 1.7 * dot * normalY;
              }

              flight.vx *= 0.68;
              flight.vy *= 0.68;

              if (now - flight.lastBounceSound > 120) {
                flight.lastBounceSound = now;
                if (!mutedRef.current) playBounceSound(1);
              }
            }
          }

          // Floor bounce.
          if (flight.y + BALL_RADIUS > floorY) {
            flight.y = floorY - BALL_RADIUS;

            if (flight.vy > 90 && now - flight.lastBounceSound > 120) {
              flight.lastBounceSound = now;
              if (!mutedRef.current) playBounceSound(0.5);
            }

            flight.vy *= -0.42;
            flight.vx *= 0.78;
            flight.bounces += 1;
          }

          if (
            flight.x < -100 ||
            flight.x > sceneWidth + 100 ||
            flight.elapsed > 3.4
          ) {
            endMiss();
            return;
          }

          if (
            flight.bounces > 0 &&
            flight.elapsed > 1.1 &&
            Math.abs(flight.vy) < 60 &&
            flight.y + BALL_RADIUS >= floorY - 1
          ) {
            endMiss();
            return;
          }
        }

        if (flight.scored && flight.y > sceneHeight + 120) {
          flight.active = false;
        }

        ballVisualRef.current = {
          x: flight.x,
          y: flight.y,
          rotation: flight.rotation,
          scale: visualScale * VISUAL_FLIGHT_RATIO,
        };
        applyBallTransform();

        if (flight.active) {
          frameRef.current = window.requestAnimationFrame(step);
        } else {
          frameRef.current = null;
        }
      };

      frameRef.current = window.requestAnimationFrame(step);
    },
    [applyBallTransform, clearTimers, endMiss, getVisualScale, handleScore, setGamePhase]
  );

  const openPicker = () => {
    if (phaseRef.current === "flying" || phaseRef.current === "scored") return;
    inputRef.current?.click();
  };

  const acceptFile = (file: File) => {
    if (phaseRef.current === "flying" || phaseRef.current === "scored") return;

    const valid = callbacksRef.current.onValidate(file);
    if (!valid) {
      setIsInvalid(true);
      schedule(() => setIsInvalid(false), INVALID_SHAKE_MS);
      return;
    }

    setIsInvalid(false);

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    // Format non-PDF tetap langsung diteruskan ke alur lama.
    if (!isPdf) {
      clearTimers();
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      dragRef.current.active = false;
      selectedFileRef.current = null;
      setSelectedFile(null);
      setAttempts(0);
      setPower(0);
      setTrajectory([]);
      setGamePhase("idle");
      acceptedRef.current = false;
      scoredRef.current = false;
      anchorRef.current = { x: 0, y: 0 };
      callbacksRef.current.onBusyChange?.(false);
      callbacksRef.current.onAccepted(file);
      return;
    }

    clearTimers();
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    dragRef.current.active = false;

    selectedFileRef.current = file;
    setSelectedFile(file);
    setAttempts(0);
    setPower(0);
    setTrajectory([]);
    setGamePhase("ready");
    acceptedRef.current = false;
    scoredRef.current = false;
    anchorRef.current = { x: 0, y: 0 };
    callbacksRef.current.onBusyChange?.(true);

    updateGeometry();
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) acceptFile(file);
    event.target.value = "";
    setIsFileDragOver(false);
  };

  const handleFileDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (phaseRef.current === "flying" || phaseRef.current === "scored") return;
    setIsFileDragOver(true);
  };

  const handleFileDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const nextTarget = event.relatedTarget as Node | null;
    if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
      setIsFileDragOver(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsFileDragOver(false);
    if (phaseRef.current === "flying" || phaseRef.current === "scored") return;

    const file = event.dataTransfer.files?.[0];
    if (file) acceptFile(file);
  };

  const handleSceneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (phaseRef.current !== "idle") return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!selectedFileRef.current || phaseRef.current !== "ready") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();
    getAudioContext();

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail on older browsers; the game still works.
    }

    const visual = ballVisualRef.current;
    const anchor = anchorRef.current;

    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      anchorX: anchor.x,
      anchorY: anchor.y,
      pointerOffsetX: event.clientX - visual.x,
      pointerOffsetY: event.clientY - visual.y,
      pullX: 0,
      pullY: 0,
    };

    setGamePhase("moving");
    setTrajectory([]);
    setPower(0);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    event.preventDefault();

    const { width: sceneWidth, height: sceneHeight } = sceneSizeRef.current;
    if (sceneWidth < 10 || sceneHeight < 10) return;

    const rawX = event.clientX - drag.pointerOffsetX;
    const rawY = event.clientY - drag.pointerOffsetY;
    const next = clampToScene(rawX, rawY);

    const pullX = next.x - drag.anchorX;
    const pullY = next.y - drag.anchorY;
    const pullLength = Math.hypot(pullX, pullY);

    if (pullLength > AIM_THRESHOLD) {
      let aimX = pullX;
      let aimY = pullY;

      if (pullLength > MAX_DRAG) {
        const ratio = MAX_DRAG / pullLength;
        aimX *= ratio;
        aimY *= ratio;
      }

      drag.pullX = aimX;
      drag.pullY = aimY;

      const x = clamp(drag.anchorX + aimX, DOC_WIDTH / 2 + 8, sceneWidth - DOC_WIDTH / 2 - 8);
      const y = clamp(drag.anchorY + aimY, 48, sceneHeight - DOC_HEIGHT / 2 - 8);

      ballVisualRef.current = {
        x,
        y,
        rotation: clamp(aimX * 0.06, -12, 12),
        scale: getVisualScale(),
      };
      applyBallTransform();

      const powerValue = Math.round(Math.min(1, Math.hypot(aimX, aimY) / MAX_DRAG) * 100);
      setPower(powerValue);
      setTrajectory(
        buildTrajectory(x, y, -aimX * POWER_SCALE, -aimY * POWER_SCALE, sceneWidth, sceneHeight)
      );
      if (phaseRef.current !== "aiming") setGamePhase("aiming");
      return;
    }

    // Reposition mode: move freely, update anchor to follow.
    drag.pullX = 0;
    drag.pullY = 0;
    drag.anchorX = next.x;
    drag.anchorY = next.y;
    anchorRef.current = { x: next.x, y: next.y };

    ballVisualRef.current = { x: next.x, y: next.y, rotation: 0, scale: getVisualScale() };
    applyBallTransform();

    if (phaseRef.current !== "moving") setGamePhase("moving");
    setPower(0);
    setTrajectory([]);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    event.preventDefault();
    drag.active = false;

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }

    const pullLength = Math.hypot(drag.pullX, drag.pullY);

    // Aim release: launch if pulled enough.
    if (phaseRef.current === "aiming" && pullLength >= MIN_DRAG) {
      anchorRef.current = { x: drag.anchorX, y: drag.anchorY };
      getAudioContext();
      launchShot(-drag.pullX * POWER_SCALE, -drag.pullY * POWER_SCALE);
      return;
    }

    // Reposition release or small pull: place document at current anchor.
    anchorRef.current = { x: drag.anchorX, y: drag.anchorY };
    positionBallAtAnchor();
    setGamePhase("ready");
    setPower(0);
    setTrajectory([]);
  };

  const handlePointerCancel = () => {
    const drag = dragRef.current;
    if (!drag.active) return;

    drag.active = false;
    anchorRef.current = { x: drag.anchorX, y: drag.anchorY };
    positionBallAtAnchor();
    setGamePhase("ready");
    setPower(0);
    setTrajectory([]);
  };

  const canChangeFile = phase !== "flying" && phase !== "scored";
  const canInteractWithDocument =
    phase === "ready" || phase === "moving" || phase === "aiming";
  const shotNumber = phase === "ready" || phase === "moving" ? attempts + 1 : Math.max(1, attempts);

  const headline =
    phase === "idle"
      ? "Pilih file PDF, lalu tembak ke ring"
      : phase === "ready"
        ? "Pegang & geser PDF, tarik ke belakang untuk melempar"
        : phase === "moving"
          ? "Geser untuk atur posisi..."
          : phase === "aiming"
            ? "Lepaskan untuk menembak!"
            : phase === "flying"
              ? "Dokumen sedang melayang..."
              : phase === "scored"
                ? "SCORE! Dokumen masuk ring"
                : "Meleset! Coba lagi";

  const subtitle =
    phase === "idle"
      ? `PDF, DOCX, atau TXT (Maks. ${maxFileMb} MB)`
      : phase === "aiming"
        ? `Kekuatan tembakan ${power}%`
        : phase === "scored"
          ? "Menyiapkan file untuk diproses..."
          : phase === "missed"
            ? "Dokumen bisa dipindahkan dan ditembak lagi."
            : selectedFile?.name ?? "";

  return (
    <div
      onDragOver={handleFileDragOver}
      onDragLeave={handleFileDragLeave}
      onDrop={handleDrop}
      className={`relative w-full rounded-2xl border-2 border-dashed transition-all duration-300 ${
        isFileDragOver
          ? "border-blue-500 bg-blue-50/60"
          : "border-slate-300 bg-gradient-to-b from-blue-50/50 to-white"
      } ${isInvalid ? "dunk-shake border-rose-300 bg-rose-50/40" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={handleInputChange}
        className="hidden"
      />

      <div
        ref={sceneRef}
        role={phase === "idle" ? "button" : undefined}
        tabIndex={phase === "idle" ? 0 : undefined}
        aria-label={
          phase === "idle"
            ? "Pilih file PDF untuk memulai mini-game basket"
            : undefined
        }
        onClick={phase === "idle" ? openPicker : undefined}
        onKeyDown={handleSceneKeyDown}
        data-phase={phase}
        className={`relative w-full h-[420px] sm:h-[440px] overflow-hidden rounded-2xl outline-none select-none ${
          phase === "idle"
            ? "cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-300"
            : ""
        }`}
      >
        <BackboardSvg />

        {selectedFile && phase !== "idle" && (
          <span className="absolute top-3 left-3 z-50 rounded-full bg-white/85 backdrop-blur px-2.5 py-1 text-[10px] font-semibold text-slate-500 border border-slate-200 shadow-sm">
            Percobaan {shotNumber}
          </span>
        )}

        <div
          ref={ballRef}
          data-testid="pdf-shooter"
          className={`absolute left-0 top-0 z-20 touch-none select-none ${
            canInteractWithDocument
              ? "cursor-grab active:cursor-grabbing"
              : "pointer-events-none"
          }`}
          style={{
            width: DOC_WIDTH,
            height: DOC_HEIGHT,
            opacity: 0,
            willChange: "transform",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div
            className={
              phase === "idle" || phase === "ready" || phase === "moving"
                ? "doc-idle-inner"
                : ""
            }
            style={{
              width: DOC_WIDTH,
              height: DOC_HEIGHT,
              transform: "perspective(700px) rotateY(-9deg) rotateX(3deg)",
              transformStyle: "preserve-3d",
              filter:
                phase === "moving" || phase === "aiming"
                  ? "drop-shadow(0 14px 18px rgba(37, 99, 235, 0.28))"
                  : undefined,
              transition: "filter 140ms ease",
            }}
          >
            {selectedFile ? <PdfDocument /> : <PlaceholderDocument />}
          </div>
        </div>

        <RimSvg scoring={phase === "scored"} />

        {phase === "aiming" && trajectory.length > 1 && (
          <svg
            className="pointer-events-none absolute inset-0 z-40 w-full h-full"
            aria-hidden="true"
          >
            <polyline
              className="trajectory-line"
              points={trajectory.map((point) => `${point.x},${point.y}`).join(" ")}
              fill="none"
              stroke={power > 85 ? "#4f46e5" : "#3b82f6"}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="5 8"
              opacity="0.78"
            />
            {trajectory
              .filter((_, index) => index > 0 && index % 5 === 0)
              .map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={index === 0 ? 3.5 : 2.2}
                  fill={power > 85 ? "#6366f1" : "#60a5fa"}
                  opacity="0.9"
                />
              ))}
          </svg>
        )}

        {phase === "scored" && (
          <div className="pointer-events-none absolute left-1/2 top-[140px] z-40">
            {PARTICLES.map((particle, index) => (
              <span
                key={index}
                className={`absolute rounded-full ${particle.color} dunk-particle`}
                style={
                  {
                    width: particle.size,
                    height: particle.size,
                    marginLeft: -particle.size / 2,
                    marginTop: -particle.size / 2,
                    "--tx": `${particle.tx}px`,
                    "--ty": `${particle.ty}px`,
                    "--delay": particle.delay,
                    "--size": `${particle.size}px`,
                  } as ParticleStyle
                }
              />
            ))}
          </div>
        )}

        {phase === "scored" && (
          <div className="pointer-events-none absolute inset-x-0 top-[56px] z-50 flex justify-center">
            <span className="score-pop inline-flex items-center rounded-full bg-blue-600 px-5 py-1.5 text-sm font-black italic tracking-[0.18em] text-white shadow-lg shadow-blue-600/30">
              SCORE!
            </span>
          </div>
        )}

        {isFileDragOver && (
          <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-blue-600/5 backdrop-blur-[1px]">
            <span className="px-4 py-2 rounded-full bg-white border border-blue-200 text-blue-700 text-sm font-semibold shadow-sm">
              Lepaskan untuk memilih file
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setIsMuted((current) => !current)}
        className="absolute top-3 right-3 z-50 p-2 rounded-lg bg-white/85 backdrop-blur border border-slate-200 text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-colors cursor-pointer"
        aria-label={isMuted ? "Aktifkan suara" : "Matikan suara"}
        aria-pressed={isMuted}
        title={isMuted ? "Aktifkan suara" : "Matikan suara"}
      >
        {isMuted ? (
          <VolumeX className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>

      <div className="relative z-10 px-4 pb-6 -mt-2 text-center">
        <p
          className="text-sm sm:text-base font-semibold text-slate-800"
          aria-live="polite"
        >
          {headline}
        </p>

        <p className="text-xs text-slate-500 mt-1 truncate">
          {selectedFile && phase !== "idle" ? (
            <span className="inline-flex items-center gap-1.5 max-w-full align-middle">
              <FileText className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="truncate max-w-[260px] sm:max-w-[420px]">
                {selectedFile.name}
              </span>
            </span>
          ) : (
            subtitle
          )}
        </p>



        {phase === "aiming" && (
          <div className="mt-3 mx-auto w-full max-w-xs text-left">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
              <span>Kekuatan tembakan</span>
              <span>{power}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-400 via-indigo-500 to-violet-500 transition-[width] duration-75"
                style={{ width: `${power}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openPicker();
            }}
            disabled={!canChangeFile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 hover:border-blue-300 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200"
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {phase === "idle"
                ? "Pilih File PDF"
                : phase === "scored"
                  ? "Memproses..."
                  : "Ganti File"}
            </span>
          </button>
        </div>

        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
          Pegang PDF, geser untuk atur posisi, atau tarik lalu lepas untuk menembak
        </p>
      </div>
    </div>
  );
}
