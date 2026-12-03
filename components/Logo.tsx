import Image from 'next/image';

export type LogoVariant = 'icon' | 'mark';

const MARK_SRC: Record<LogoVariant, string> = {
	// Padded tile for in-app display; the edge-to-edge favicon variant lives
	// in app/icon.svg (Next.js serves it as /icon) and is tab-size only.
	icon: '/verity-icon.svg',
	// Transparent background for dark surfaces: Privy modals, emails, footer.
	mark: '/verity-mark.svg',
};

interface LogoMarkProps {
	size?: number;
	variant?: LogoVariant;
	className?: string;
}

/**
 * The Iris: the eye artwork, served as static files. The component only picks
 * the variant and size; all geometry lives in public/verity-*.svg.
 *
 * The mark is three shapes (two cream arcs, one lime pupil), so unlike
 * the old 52KB path it stays crisp at any size. The padded tile gets rounded
 * corners, a hairline ring, and a soft shadow to sit on paper like an app
 * icon; the transparent mark is for dark surfaces and needs none of that.
 */
export function LogoMark({ size = 40, variant = 'icon', className }: LogoMarkProps) {
	const framed = variant === 'icon';
	return (
		<Image
			src={MARK_SRC[variant]}
			alt="Verity logo"
			width={size}
			height={size}
			className={`${framed ? 'rounded-[22%] shadow-[0_1px_2px_rgba(16,20,15,0.18)] ring-1 ring-linestrong' : ''}${className ? ` ${className}` : ''}`}
		/>
	);
}

interface LogoLockupProps {
	/** 'light' = eye tile for light surfaces; 'dark' = flat mark for dark surfaces. The wordmark follows the theme ink either way. */
	variant?: 'light' | 'dark';
	/** Height of the eye tile in px; the wordmark scales with it. */
	height?: number;
	className?: string;
}

/**
 * Full lockup: the Iris eye tile plus VERITY as styled HTML text, never a
 * baked-in SVG wordmark. The old lockup SVGs drew the previous name as
 * vector paths and were only renamed, never redrawn, so they are deleted
 * and this component replaces them. Text stays crisp at every size, follows
 * the light/dark theme ink, and can never ship a stale wordmark again.
 */
export function LogoLockup({ variant = 'light', height = 30, className }: LogoLockupProps) {
	return (
		<span
			className={`inline-flex items-center gap-2.5 leading-none ${className ?? ''}`}
			style={{ height }}
			role="img"
			aria-label="Verity"
		>
			<LogoMark size={height} variant={variant === 'light' ? 'icon' : 'mark'} className="shrink-0" />
			<span
				aria-hidden
				style={{ fontSize: Math.round(height * 0.42), letterSpacing: '0.22em', fontWeight: 700, transform: 'translateY(1px)' }}
				className="font-sans text-ivory"
			>
				VERITY
			</span>
		</span>
	);
}
