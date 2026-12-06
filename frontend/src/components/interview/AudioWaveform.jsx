const BAR_HEIGHTS = [35, 65, 90, 55, 100, 72, 48, 88, 60, 40]
const BAR_DELAYS = [0, 120, 240, 80, 190, 310, 150, 60, 260, 110]

export function AudioWaveform({ mode = 'idle', className = '' }) {
  const isSpeaking = mode === 'speaking'
  const isListening = mode === 'listening'
  const isActive = isSpeaking || isListening

  const barColor = isListening
    ? 'bg-emerald-500'
    : isSpeaking
      ? 'bg-indigo-500'
      : 'bg-[var(--border-strong)]'

  return (
    <div
      aria-hidden="true"
      className={`flex h-9 items-center justify-center gap-1.5 ${className}`}
    >
      {BAR_HEIGHTS.map((height, idx) => (
        <span
          key={`wave-bar-${idx}`}
          className={`w-1 rounded-full transition-colors duration-200 ${barColor} ${
            isActive ? 'cp-wave-bar' : 'opacity-50'
          }`}
          style={{
            height: `${isActive ? height : 28}%`,
            animationDelay: isActive ? `${BAR_DELAYS[idx]}ms` : undefined,
          }}
        />
      ))}
    </div>
  )
}
