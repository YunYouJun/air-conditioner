<template>
  <svg
    class="ac-brand-mark"
    width="26"
    height="26"
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect
      x="2.5"
      y="4.5"
      width="23"
      height="11.5"
      rx="3.5"
      fill="var(--vp-c-bg-elv)"
      stroke="currentColor"
      stroke-width="1.75"
    />
    <rect
      class="ac-brand-mark__accent"
      x="6.5"
      y="12"
      width="15"
      height="2"
      rx="1"
    />
    <circle
      class="ac-brand-mark__accent"
      cx="21"
      cy="8.25"
      r="1.25"
    />
    <path
      class="ac-brand-mark__wind"
      d="M8.5 19.2C8 20.8 7.2 22 6.2 23M14 19.2V23.6M19.5 19.2C20 20.8 20.8 22 21.8 23"
      stroke-width="1.8"
      stroke-linecap="round"
    />
  </svg>
</template>

<style scoped>
.ac-brand-mark {
  --ac-mark-accent: var(--ac-cool, #06b6d4);

  display: block;
  flex-shrink: 0;
  color: var(--vp-c-text-1);
}

:global(:root[data-ac-tone='hot']) .ac-brand-mark {
  --ac-mark-accent: var(--ac-heat, #f97316);
}

:global(:root[data-ac-tone='off']) .ac-brand-mark {
  --ac-mark-accent: #94a3b8;
}

.ac-brand-mark__accent {
  fill: var(--ac-mark-accent);
  transition: fill 400ms ease;
}

.ac-brand-mark__wind {
  stroke: var(--ac-mark-accent);
  transition: stroke 400ms ease;
}
</style>
