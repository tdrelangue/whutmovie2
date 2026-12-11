// The two players compared on the test page.
export const MODES = {
  new: { label: "New: crop + next video pre-loaded", prewarm: true, shieldMs: 0 },
  old: { label: "Old: cold load + 4 s cover", prewarm: false, shieldMs: 4000 },
};
