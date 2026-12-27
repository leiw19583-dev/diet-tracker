import { motion } from 'motion/react';

export type EggMood = 'happy' | 'celebrate' | 'scanning' | 'oops' | 'sleepy';

interface EggMascotProps {
  mood?: EggMood;
  size?: number;
  className?: string;
}

/**
 * 延续 wahaw 原创「微笑鸡蛋」IP 的动态矢量吉祥物：
 * 深松绿描边、奶白蛋壳、暖阳蛋黄，根据当日热量进度与 AI 识图状态变换表情。
 */
export function EggMascot({ mood = 'happy', size = 48, className = '' }: EggMascotProps) {
  const isScanning = mood === 'scanning';
  const isCelebrate = mood === 'celebrate';
  const isOops = mood === 'oops';
  const isSleepy = mood === 'sleepy';

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={className}
      animate={
        isScanning
          ? { y: [0, -3, 0], rotate: [-2, 2, -2] }
          : isCelebrate
            ? { y: [0, -4, 0], scale: [1, 1.04, 1] }
            : { y: [0, -1.5, 0] }
      }
      transition={{
        duration: isScanning ? 1.4 : 2.8,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    >
      {/* 柔和地面投影 */}
      <ellipse cx="50" cy="91" rx="22" ry="4.5" fill="currentColor" opacity="0.1" />

      {/* 奶白蛋形主体 + 深松绿手绘感描边 */}
      <path
        d="M50 11C31 11 19 36 19 59C19 77 32.5 88 50 88C67.5 88 81 77 81 59C81 36 69 11 50 11Z"
        fill="#FFFDF8"
        stroke="#1E5A3E"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* 暖阳蛋黄肚肚 */}
      <motion.circle
        cx="50"
        cy="63"
        r="17"
        fill={isOops ? '#FB7185' : '#F6B93B'}
        animate={isScanning ? { scale: [1, 1.09, 1], opacity: [0.9, 1, 0.9] } : undefined}
        transition={{ duration: 1.2, repeat: Infinity }}
      />
      {/* 蛋黄高光 */}
      <ellipse cx="43.5" cy="56.5" rx="4.2" ry="2.4" transform="rotate(-28 43.5 56.5)" fill="#FFF8E1" opacity="0.75" />

      {/* 腮红 */}
      <ellipse cx="32" cy="46" rx="4.5" ry="2.5" fill="#FDA4AF" opacity={isOops ? 0.85 : 0.5} />
      <ellipse cx="68" cy="46" rx="4.5" ry="2.5" fill="#FDA4AF" opacity={isOops ? 0.85 : 0.5} />

      {/* 眼睛 */}
      {isCelebrate ? (
        <>
          <path d="M35 40C37 36 41 36 43 40" stroke="#1B241F" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M57 40C59 36 63 36 65 40" stroke="#1B241F" strokeWidth="3.4" strokeLinecap="round" />
        </>
      ) : isSleepy ? (
        <>
          <path d="M35 40H43" stroke="#1B241F" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M57 40H65" stroke="#1B241F" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="39" cy="39" r="3.4" fill="#1B241F" />
          <circle cx="61" cy="39" r="3.4" fill="#1B241F" />
          <circle cx="40.2" cy="37.7" r="1.1" fill="#FFFFFF" />
          <circle cx="62.2" cy="37.7" r="1.1" fill="#FFFFFF" />
        </>
      )}

      {/* 嘴巴 */}
      {isOops ? (
        <path
          d="M44 48C46 45 48 45 50 47.5C52 45 54 45 56 48"
          stroke="#1B241F"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : isScanning ? (
        <circle cx="50" cy="47" r="3" fill="#1B241F" />
      ) : isSleepy ? (
        <path d="M46 47H54" stroke="#1B241F" strokeWidth="2.8" strokeLinecap="round" />
      ) : (
        <path
          d="M43 45.5C45.5 49.5 54.5 49.5 57 45.5"
          stroke="#1B241F"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}

      {/* 超标汗滴 / 庆祝星星 */}
      {isOops && (
        <path
          d="M77 25C77 25 82 31 82 34.5C82 37.5 79.8 39.5 77 39.5C74.2 39.5 72 37.5 72 34.5C72 31 77 25 77 25Z"
          fill="#60A5FA"
        />
      )}
      {isCelebrate && (
        <>
          <path d="M84 18L85.8 22.2L90 24L85.8 25.8L84 30L82.2 25.8L78 24L82.2 22.2L84 18Z" fill="#F59E0B" />
          <path d="M16 22L17.4 25.1L20.5 26.5L17.4 27.9L16 31L14.6 27.9L11.5 26.5L14.6 25.1L16 22Z" fill="#2F855A" />
        </>
      )}
    </motion.svg>
  );
}
