// Legacy entry point for already-cached HTML. New pages declare the sole light
// palette in CSS; old documents also fall back to light until refreshed.
document.documentElement.dataset.theme = 'light';
