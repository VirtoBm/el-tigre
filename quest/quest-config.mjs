// Where the Quest app loads the game from, and how the APK is identified.
// The app is a Trusted Web Activity (Meta's Bubblewrap): it opens QUEST.origin + QUEST.path in the Quest Browser engine,
// which is what gives it WebXR passthrough. Override with env vars to host it elsewhere (custom domain, Netlify...).
const origin = (process.env.QUEST_ORIGIN || 'https://virtobm.github.io').replace(/\/$/, '');
const path = (process.env.QUEST_PATH || '/el-tigre/').replace(/^\/?/, '/').replace(/\/?$/, '/');
export const QUEST = {
  origin, path,
  host: new URL(origin).host,
  packageId: process.env.QUEST_PACKAGE_ID || 'com.virtobm.eltigre.quest',
  name: 'El Tigre Adventures',
  launcherName: 'El Tigre',
  // SHA-256 of android/keystore/eltigre.jks (alias eltigre). The CI recomputes it from the keystore it signs with.
  certSha256: 'E5:A2:3B:A6:DD:14:DD:0B:FE:C1:8C:D1:31:83:A9:8B:A9:97:16:11:8F:A4:63:25:C1:C0:F2:BE:CB:73:28:29',
};
