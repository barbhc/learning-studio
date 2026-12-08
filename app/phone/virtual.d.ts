/** The phone build's content: every topic, checked and packed when the app is built (vite.config.ts). */
declare module "virtual:phone-content" {
  const packed: import("../../server/content.ts").PackedTopic[];
  export default packed;
}
