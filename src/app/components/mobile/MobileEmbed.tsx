import { createContext, useContext } from "react";
/**
 * 把移动端页面嵌入 Web 端的手机尺寸卡片（目前是 Web「设备注册」）时的上下文。
 *
 * - `embedded`：吸顶页签改为贴卡片顶部（页面标题栏照常显示，与移动端一致）。
 * - `overlayRoot`：卡片外框；底部面板（Drawer）挂在这里并只盖住卡片，而不是整个浏览器窗口。
 * - `scrollRoot`：卡片内的滚动容器，吸顶判断以它为参照。
 */
export type MobileEmbed = { embedded: boolean; overlayRoot: HTMLElement | null; scrollRoot: HTMLElement | null };
export const MobileEmbedContext = createContext<MobileEmbed>({ embedded: false, overlayRoot: null, scrollRoot: null });
export const useMobileEmbed = () => useContext(MobileEmbedContext);
/** 嵌入时传给 TDesign Drawer 的挂载参数：挂到卡片外框并只在其中显示。 */
export function useEmbeddedDrawerProps() {
  const { embedded, overlayRoot } = useMobileEmbed();
  return embedded && overlayRoot ? { attach: () => overlayRoot, showInAttachedElement: true } : {};
}
