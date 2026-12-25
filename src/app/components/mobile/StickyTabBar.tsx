import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMobileEmbed } from "./MobileEmbed";

/**
 * 移动端页签吸顶容器。
 *
 * 未吸附时页签按页面内边距（16px）缩进、顶部圆角；滚动到顶部导航（56px）下方吸附后，
 * 页签横向铺满视口、去掉圆角，与顶部导航对齐（样式见 tdesign-patches.css 的 `.km-sticky-tabs`）。
 * 吸附状态由一个 16px 高的哨兵元素判断（它同时承担页签上方的 16px 间距）。
 * 页面由文档滚动，容器的任何上层都不能设置 overflow，否则 sticky 会失效。
 */
const NAV_HEIGHT = 56;

export function StickyTabBar({ children }: { children: ReactNode }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const tabBar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  // 嵌入 Web 卡片时没有顶部导航：以卡片内的滚动容器为参照，吸附在其顶部（top 0）。
  const { embedded, scrollRoot } = useMobileEmbed();
  const root = embedded ? scrollRoot : null;
  const offset = embedded ? 0 : NAV_HEIGHT;

  useEffect(() => {
    const element = sentinel.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) + offset),
      { root, rootMargin: `-${offset}px 0px 0px 0px`, threshold: [0, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [root, offset]);

  // TDesign 在初次渲染时按页内 16px 缩进的宽度计算指示条；吸顶后容器扩展至全屏，
  // 需按当前激活项重新计算，否则等宽页签的蓝条会保留旧宽度并向左偏移。
  useEffect(() => {
    const container = tabBar.current;
    if (!container) return;
    let frame = 0;
    const alignIndicator = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const active = container.querySelector<HTMLElement>(".t-tabs__nav-item.t-is-active");
        const indicator = container.querySelector<HTMLElement>(".t-tabs__bar");
        if (!active || !indicator) return;
        const activeRect = active.getBoundingClientRect();
        const indicatorRect = indicator.getBoundingClientRect();
        const transform = window.getComputedStyle(indicator).transform;
        const matrix = transform === "none" ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
        const indicatorOrigin = indicatorRect.left - matrix.m41;
        indicator.style.width = `${activeRect.width}px`;
        indicator.style.transform = `translateX(${activeRect.left - indicatorOrigin}px)`;
      });
    };
    const resizeObserver = new ResizeObserver(alignIndicator);
    resizeObserver.observe(container);
    alignIndicator();
    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [stuck]);
  return (
    <>
      <div ref={sentinel} aria-hidden="true" className="h-4" />
      <div ref={tabBar} className="km-sticky-tabs" data-stuck={stuck} style={embedded ? { top: 0 } : undefined}>{children}</div>
    </>
  );
}
