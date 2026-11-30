import { readBubbleRegions, thresholdVersion } from './marks.js';
import { registerMarkerless, markerlessThresholdVersion } from './markerless-registration.js';
import { toGrayImage } from './omr-image.js';
import { createMarkerlessProfile } from './profile-authoring.js';

export const profileAlgorithmVersion = 'markerless-profile-2';

export function readProfileSheet(image, profile, options = {}) {
  const header = { captureId: image.id, profile: profile ? { id: profile.id, revision: profile.revision } : null,
    algorithmVersion: profileAlgorithmVersion, thresholdVersion, registrationThresholdVersion: markerlessThresholdVersion };
  let validated;
  try {
    if (profile?.strategy !== 'markerless' || profile.schemaVersion !== 1) throw new TypeError('Unsupported profile.');
    validated = createMarkerlessProfile(profile);
  } catch {
    return { ...header, status: 'retake', registration: { status: 'retake', reasons: ['invalid-profile'] }, items: [] };
  }
  const registration = registerMarkerless(image, validated, options);
  const partial=options.allowPartialKey===true&&registration.status==='partial'&&registration.authorization==='key-review-only';
  if (registration.status !== 'registered'&&!partial) return { ...header, status: 'retake', registration, items: [] };
  const gray = toGrayImage(image);
  const items = validated.components.filter(b=>!partial||registration.verifiedRegionIds.includes(b.id)).flatMap(({ id, items }) => {
    const refined = registration.refinedBlocks?.find((block) => block.id === id);
    return readBubbleRegions(gray, refined?.matrix ?? registration.pageToSource, items);
  });
  return { ...header, status: partial?'partial':'read', registration, items };
}
