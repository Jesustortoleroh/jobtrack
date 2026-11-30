<script lang="ts">
  type SkeletonVariant = 'text' | 'rectangular' | 'circular';

  let {
    variant = 'rectangular',
    width = '100%',
    height,
    radius,
    animated = true,
  }: {
    variant?: SkeletonVariant;
    width?: string;
    height?: string;
    radius?: string;
    animated?: boolean;
  } = $props();

  const defaultHeights: Record<SkeletonVariant, string | undefined> = {
    text: '1em',
    rectangular: '100px',
    circular: undefined,
  };
</script>

<span
  class="skeleton"
  class:text={variant === 'text'}
  class:rectangular={variant === 'rectangular'}
  class:circular={variant === 'circular'}
  class:animated
  style:width
  style:height={height ?? defaultHeights[variant]}
  style:border-radius={radius}
  aria-hidden="true"
></span>

<style>
  .skeleton {
    position: relative;
    display: block;
    max-width: 100%;
    overflow: hidden;
    background: #e4e3dc;
  }

  .skeleton.text {
    border-radius: 3px;
    transform: scaleY(0.72);
    transform-origin: center;
  }

  .skeleton.rectangular {
    border-radius: 4px;
  }

  .skeleton.circular {
    aspect-ratio: 1;
    border-radius: 50%;
  }

  .skeleton.animated::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent, #ffffff75, transparent);
    content: '';
    transform: translateX(-100%);
    animation: shimmer 1.5s ease-in-out infinite;
  }

  @keyframes shimmer {
    to {
      transform: translateX(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .skeleton.animated::after {
      animation: none;
    }
  }
</style>
