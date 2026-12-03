import type { V2ThemeId } from "../core/types"

/**
 * Scroll-synchronized vector borders, medallions, and botanical/heritage motifs.
 * Stroke dashoffsets and subtle rotations respond continuously to `progress` (0..1)
 * so decorative elements participate in the same choreography as the 3D scene.
 */
export function ThemeOrnaments({
  themeId,
  accent,
  metallic,
  progress,
}: {
  themeId: V2ThemeId
  accent: string
  metallic: string
  progress: number
}) {
  const draw = Math.min(1, Math.max(0.08, progress / 0.44))
  const dash = 420

  if (themeId === "aura") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 800 800"
        className="pointer-events-none fixed inset-0 z-[2] h-full w-full opacity-55"
        preserveAspectRatio="none"
      >
        <path
          d="M-20,160 C210,80 520,240 820,130"
          fill="none"
          stroke={metallic}
          strokeWidth="1"
          strokeDasharray={dash}
          strokeDashoffset={dash * (1 - draw)}
          opacity="0.55"
        />
        <path
          d="M-20,660 C240,560 540,720 820,610"
          fill="none"
          stroke={accent}
          strokeWidth="0.9"
          strokeDasharray={dash}
          strokeDashoffset={dash * (1 - draw)}
          opacity="0.4"
        />
      </svg>
    )
  }

  if (themeId === "solenne") {
    const lift = (1 - Math.min(1, progress * 1.4)) * 18
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 720"
        className="pointer-events-none fixed inset-0 z-[2] mx-auto h-full w-full max-w-[680px] opacity-45"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d="M44,680 L44,230 A156,156 0 0 1 356,230 L356,680"
          fill="none"
          stroke={metallic}
          strokeWidth="1"
          strokeDasharray={1400}
          strokeDashoffset={1400 * (1 - draw)}
          transform={`translate(0 ${lift.toFixed(1)})`}
        />
        <path
          d="M58,680 L58,236 A142,142 0 0 1 342,236 L342,680"
          fill="none"
          stroke={accent}
          strokeWidth="0.7"
          opacity="0.6"
          strokeDasharray={1300}
          strokeDashoffset={1300 * (1 - draw)}
        />
      </svg>
    )
  }

  if (themeId === "petalia") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 800 800"
        className="pointer-events-none fixed inset-0 z-[2] h-full w-full opacity-55"
        preserveAspectRatio="xMidYMid slice"
      >
        <g transform={`translate(0 ${(1 - progress) * 20})`}>
          <path
            d="M0,130 C95,115 150,185 235,175"
            fill="none"
            stroke={accent}
            strokeWidth="1.1"
            strokeDasharray={dash}
            strokeDashoffset={dash * (1 - draw)}
          />
          <path
            d="M800,670 C705,685 650,615 565,625"
            fill="none"
            stroke={accent}
            strokeWidth="1.1"
            strokeDasharray={dash}
            strokeDashoffset={dash * (1 - draw)}
          />
          <circle cx="235" cy="175" r={3.5 * draw} fill={metallic} />
          <circle cx="565" cy="625" r={3.5 * draw} fill={metallic} />
        </g>
      </svg>
    )
  }

  if (themeId === "celeste") {
    const rot = progress * 24
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none fixed inset-0 z-[2] m-auto h-[84vmin] w-[84vmin] opacity-35"
      >
        <g transform={`rotate(${rot.toFixed(2)} 300 300)`}>
          <circle
            cx="300"
            cy="300"
            r="268"
            fill="none"
            stroke={metallic}
            strokeWidth="0.7"
            strokeDasharray="6 10"
          />
          <circle
            cx="300"
            cy="300"
            r="228"
            fill="none"
            stroke={accent}
            strokeWidth="0.8"
            strokeDasharray={1440}
            strokeDashoffset={1440 * (1 - draw)}
          />
        </g>
      </svg>
    )
  }

  // thamira — self-drawing kolam & temple filigree border
  const loops = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 600"
      className="pointer-events-none fixed inset-0 z-[2] m-auto h-[82vmin] w-[82vmin] opacity-22"
    >
      <g transform={`translate(300 300) rotate(${(progress * 18).toFixed(2)})`}>
        {loops.map((deg) => (
          <path
            key={deg}
            d="M0 0 C55 -40 120 -20 155 0 C120 20 55 40 0 0 Z"
            fill="none"
            stroke={metallic}
            strokeWidth="1.1"
            transform={`rotate(${deg})`}
            strokeDasharray={380}
            strokeDashoffset={380 * (1 - draw)}
          />
        ))}
        <circle
          r="195"
          fill="none"
          stroke={accent}
          strokeWidth="0.9"
          strokeDasharray={1230}
          strokeDashoffset={1230 * (1 - draw)}
        />
      </g>
    </svg>
  )
}
